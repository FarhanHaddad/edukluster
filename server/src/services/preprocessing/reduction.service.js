const prisma = require('../../lib/prisma');
const ApiError = require('../../utils/ApiError');
const { RUN_STATUS, REDUCTION_DROPPED_LABELS, REDUCTION_FEATURE_FIELDS, REDUCTION_FITUR_FINAL } = require('./constants');
const { toNumber } = require('./helpers');
const { resolvePeriode, findLatestRun, assertPeriodeNotLockedByKmeans, resolveCurrentRun } = require('./run.service');
const { assemblePipelineStatus } = require('./pipeline.service');

// ===== BE-PRE-4 Reduksi (FR-D04): PROYEKSI murni transformed_data -> reduced_data.
// Reduksi atribut identitas: kolom Nama/Kelas/Jenis Kelamin TIDAK dialirkan ke reduced_data;
// NIS tetap tersedia sebagai META via join siswa_periode -> siswa (tidak ada kolom identitas di DB).
// PENTING: tidak ada komputasi ulang apa pun — nilai reduced IDENTIK dengan transformed per kolom
// (oracle spot-check selisih 0). Gate: Transformasi SELESAI (transformed_data run AKTIF > 0) else 400.
async function runReduction(adminInfo, query) {
  const startedWall = Date.now();
  const periode = await resolvePeriode(query.periodeId);
  const periodeIdBigInt = periode.id;

  // R-KM-39: re-run reduksi DILARANG saat periode terkunci hasil K-Means COMPLETED -> 409.
  await assertPeriodeNotLockedByKmeans(periodeIdBigInt);

  const activeRun = await resolveCurrentRun(periodeIdBigInt);

  const transformedCount = activeRun
    ? await prisma.transformed_data.count({ where: { preprocessing_run_id: activeRun.id } })
    : 0;
  if (!activeRun || transformedCount === 0) {
    throw new ApiError(400, 'Stage transformasi belum selesai dijalankan. Jalankan transformasi terlebih dahulu sebelum reduksi.');
  }

  const targetRunId = activeRun.id;

  await prisma.$transaction(async (tx) => {
    // Proyeksi 25 kolom + FK siswa_periode_id (select eksplisit = jaminan tidak ada kolom identitas).
    const sourceRows = await tx.transformed_data.findMany({
      where: { preprocessing_run_id: targetRunId },
      select: { siswa_periode_id: true, ...REDUCTION_FEATURE_FIELDS.reduce((acc, f) => ({ ...acc, [f]: true }), {}) },
      orderBy: { siswa_periode_id: 'asc' },
    });

    // Re-run diizinkan: delete+insert dalam SATU transaksi (atomik).
    await tx.reduced_data.deleteMany({ where: { preprocessing_run_id: targetRunId } });
    if (sourceRows.length > 0) {
      await tx.reduced_data.createMany({
        data: sourceRows.map((row) => ({
          preprocessing_run_id: targetRunId,
          siswa_periode_id: row.siswa_periode_id,
          ...REDUCTION_FEATURE_FIELDS.reduce((acc, f) => ({ ...acc, [f]: row[f] }), {}),
        })),
      });
    }

    const finishedAt = new Date();

    // Audit stage reduksi + clear penanda invalidasi milik sendiri.
    // Status run COMPLETED: seluruh tahap pipeline (integrasi..reduksi) sudah menghasilkan data
    // pada run ini dan flag invalidasi hilir bersih (tidak ada stage yang menunggu ulang).
    await tx.preprocessing_run.update({
      where: { id: targetRunId },
      data: {
        completed_at: finishedAt,
        reduced_at: finishedAt,
        reduced_duration_ms: Math.max(0, finishedAt.getTime() - startedWall),
        reduced_invalidated_at: null,
        status: RUN_STATUS.COMPLETED,
      },
    });
  });

  // Response = shape pipeline-status terbaru (kontrak mentor).
  return assemblePipelineStatus(periode);
}

// GET /api/preprocessing/reduction/summary — ringkasan hasil reduksi run TERBARU periode.
// Sumber: count reduced_data + kolom audit run (reduced_at/duration/admin_id) + relasi admin.
// 404 Bahasa Indonesia bila reduksi belum pernah jalan (tidak ada run ATAU reduced_at kosong).
async function getReductionSummary(query) {
  const periode = await resolvePeriode(query.periodeId);
  const run = await findLatestRun(periode.id);

  if (!run || run.reduced_at == null) {
    throw new ApiError(404, 'Reduksi belum pernah dijalankan pada periode ini. Jalankan reduksi terlebih dahulu.');
  }

  const barisDiproses = await prisma.reduced_data.count({ where: { preprocessing_run_id: run.id } });
  const runAdmin = await prisma.admin.findUnique({ where: { id: run.admin_id }, select: { username: true } });

  return {
    barisDiproses: toNumber(barisDiproses),
    kolomDibuang: [...REDUCTION_DROPPED_LABELS],
    fiturFinal: REDUCTION_FITUR_FINAL,
    durasiMs: toNumber(run.reduced_duration_ms),
    adminUsername: runAdmin?.username ?? null,
    waktu: run.reduced_at,
  };
}

module.exports = { runReduction, getReductionSummary };
