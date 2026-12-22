const prisma = require('../../lib/prisma');
const { RUN_STATUS, STAGE_STATE } = require('./constants');
const { toNumber } = require('./helpers');
const { resolvePeriode, findLatestRun } = require('./run.service');

// ===== Derivasi state 4 stage sesuai matriks invalidasi V-4 revisi.
// - SELESAI   : rows data stage ada pada run.
// - RESET     : penanda *_invalidated_at terisi DAN rows kosong (stage pernah jalan, dihapus).
//               (integrasi/cleaning memakai timestamp eksekusi sebagai penanda pernah jalan.)
// - MENUNGGU  : prasyarat stage sebelumnya SELESAI tapi rows belum ada.
// - TERKUNCI  : prasyarat belum SELESAI.
function buildStages(run, counts, invalidated) {
  const order = ['integrasi', 'cleaning', 'transformasi', 'reduksi'];
  const executedAtField = {
    integrasi: run?.integrated_at ?? null,
    cleaning: run?.cleaned_at ?? null,
    transformasi: run?.transformed_at ?? null,
    reduksi: run?.reduced_at ?? null,
  };
  const durationField = {
    integrasi: run?.integrated_duration_ms ?? null,
    cleaning: run?.cleaned_duration_ms ?? null,
    transformasi: run?.transformed_duration_ms ?? null,
    reduksi: run?.reduced_duration_ms ?? null,
  };
  // Penanda "pernah dieksekusi" utk deteksi RESET: kolom audit / invalidated_at.
  const everRanMarker = {
    integrasi: run?.integrated_at != null,
    cleaning: run?.cleaned_at != null,
    transformasi: invalidated.transformed_invalidated_at != null || run?.transformed_at != null,
    reduksi: invalidated.reduced_invalidated_at != null || run?.reduced_at != null,
  };

  const states = {};
  for (const stage of order) {
    const idx = order.indexOf(stage);
    const prerequisiteDone = idx === 0 ? true : states[order[idx - 1]].state === STAGE_STATE.SELESAI;

    let state;
    if (!prerequisiteDone) {
      state = STAGE_STATE.TERKUNCI;
    } else if (counts[stage] > 0) {
      state = STAGE_STATE.SELESAI;
    } else if (everRanMarker[stage]) {
      state = STAGE_STATE.RESET;
    } else {
      state = STAGE_STATE.MENUNGGU;
    }

    states[stage] = {
      state,
      executedAt: executedAtField[stage] ?? null,
      durationMs: durationField[stage] ?? null,
      adminUsername: executedAtField[stage] != null ? (run?.adminUsername ?? null) : null,
    };
  }
  return states;
}

// Rakit payload pipeline-status dari run + agregat (shape kontrak mentor — jangan diubah).
async function assemblePipelineStatus(periode, adminInfo) {
  const periodeIdBigInt = periode.id;

  const [siswaCount, run] = await Promise.all([
    prisma.siswa_periode.count({ where: { periode_id: periodeIdBigInt } }),
    findLatestRun(periodeIdBigInt),
  ]);

  if (!run) {
    // Empty state (Frame PRE-1D): belum pernah ada run -> semua stage TERKUNCI/MENUNGGU nol.
    return {
      periodeId: toNumber(periodeIdBigInt),
      siswaCount: toNumber(siswaCount),
      lockedByKmeans: false,
      run: null,
    };
  }

  const runIdBigInt = run.id;
  const [integratedCount, cleanedCount, transformedCount, reducedCount, kmeansActiveCount, runAdmin] =
    await Promise.all([
      prisma.integrated_data.count({ where: { preprocessing_run_id: runIdBigInt } }),
      prisma.cleaned_data.count({ where: { preprocessing_run_id: runIdBigInt } }),
      prisma.transformed_data.count({ where: { preprocessing_run_id: runIdBigInt } }),
      prisma.reduced_data.count({ where: { preprocessing_run_id: runIdBigInt } }),
      // R-KM-31: lock K-Means DERIVED dari eksistensi run COMPLETED (bukan kolom; bukan ACTIVE).
      prisma.kmeans_run.count({ where: { preprocessing_run_id: runIdBigInt, status: RUN_STATUS.COMPLETED } }),
      prisma.admin.findUnique({ where: { id: run.admin_id }, select: { username: true } }),
    ]);

  const stages = buildStages(
    { ...run, adminUsername: runAdmin?.username ?? null },
    { integrasi: integratedCount, cleaning: cleanedCount, transformasi: transformedCount, reduksi: reducedCount },
    {
      transformed_invalidated_at: run.transformed_invalidated_at,
      reduced_invalidated_at: run.reduced_invalidated_at,
    }
  );

  return {
    periodeId: toNumber(periodeIdBigInt),
    siswaCount: toNumber(siswaCount),
    lockedByKmeans: kmeansActiveCount > 0,
    run: {
      id: toNumber(run.id),
      imputationMethod: run.imputation_method,
      status: run.status,
      startedAt: run.started_at,
      completedAt: run.completed_at,
      adminUsername: runAdmin?.username ?? null,
      stages,
    },
  };
}

// GET /api/preprocessing/pipeline-status (FR-D01 + badge pipeline + empty state).
async function getPipelineStatus(query, adminInfo) {
  const periode = await resolvePeriode(query.periodeId);
  return assemblePipelineStatus(periode, adminInfo);
}

module.exports = { buildStages, assemblePipelineStatus, getPipelineStatus };
