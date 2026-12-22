const { Prisma } = require('@prisma/client');
const prisma = require('../../lib/prisma');
const ApiError = require('../../utils/ApiError');
const { NON_AKADEMIK_DEFAULTS } = require('../../utils/excelConstants');
const { RUN_STATUS, NUMERIC_FIELDS, NON_AKADEMIK_FIELDS } = require('./constants');
const { toNumber, decimalToRaw } = require('./helpers');
const { resolvePeriode, resolveCurrentRun, ensureActiveRun } = require('./run.service');
const { assemblePipelineStatus } = require('./pipeline.service');

// ===== GET /api/preprocessing/source-preview — raw values 4 tab sumber (Frame PRE-1D).
const AKADEMIK_JENIS_SET = { rapor: 'rapor', pts: 'pts', pas: 'pas' };

function mapAkademikRow(sp, nilaiRow) {
  const values = {};
  for (const key of NUMERIC_FIELDS) {
    // Raw DB: Decimal -> string presisi penuh; tidak ada row jenis ini -> null.
    values[key] = nilaiRow ? decimalToRaw(nilaiRow[key]) : null;
  }
  return { nis: sp.siswa.nis ?? null, nama: sp.siswa.nama ?? null, values };
}

function mapNonAkademikRow(sp, naRow) {
  const values = {};
  for (const key of NON_AKADEMIK_FIELDS) {
    // Raw value; sel kosong/record absen -> default kamus import ("Tidak Ada"/"Tidak Mengikuti", dst).
    const raw = naRow?.[key];
    values[key] = raw !== null && raw !== undefined && String(raw).trim() !== ''
      ? raw
      : NON_AKADEMIK_DEFAULTS[key];
  }
  return { nis: sp.siswa.nis ?? null, nama: sp.siswa.nama ?? null, values };
}

// Kontrak BE-PRE-FIX-1: periodeId EKSPLISIT dihormati (resolvePeriode memvalidasi
// keberadaan periode -> 404 Bahasa Indonesia 'Periode tidak ditemukan.' bila tidak ada);
// tanpa periodeId -> fallback periode AKTIF. limit sudah dibatasi Zod 1..1000 (default 100).
async function getSourcePreview({ jenis, page, limit, periodeId }) {
  const periode = await resolvePeriode(periodeId);
  const whereSp = { periode_id: periode.id };

  const [total, siswaPeriodes] = await Promise.all([
    prisma.siswa_periode.count({ where: whereSp }),
    prisma.siswa_periode.findMany({
      where: whereSp,
      include: { siswa: { select: { nis: true, nama: true } } },
      orderBy: [{ id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  let rows;
  if (jenis === 'non_akademik') {
    const ids = siswaPeriodes.map((sp) => sp.id);
    const naRows = await prisma.non_akademik.findMany({ where: { siswa_periode_id: { in: ids } } });
    const byId = new Map(naRows.map((r) => [toNumber(r.siswa_periode_id), r]));
    rows = siswaPeriodes.map((sp) => mapNonAkademikRow(sp, byId.get(toNumber(sp.id))));
  } else {
    const ids = siswaPeriodes.map((sp) => sp.id);
    const nilaiRows = await prisma.nilai_akademik.findMany({
      where: { siswa_periode_id: { in: ids }, jenis_nilai: AKADEMIK_JENIS_SET[jenis] },
    });
    const byId = new Map(nilaiRows.map((r) => [toNumber(r.siswa_periode_id), r]));
    rows = siswaPeriodes.map((sp) => mapAkademikRow(sp, byId.get(toNumber(sp.id))));
  }

  return { total: toNumber(total), page, limit, rows };
}

// ===== POST /api/preprocessing/integration — jalankan stage integrasi pada run AKTIF.
// Integrasi = rata-rata aritmetik non-null dari 3 jenis nilai (rapor/pts/pas) per mapel,
// hasil Decimal(8,4) EKSAK (pembulatan HALF_UP ke 4 desimal lewat Prisma.Decimal).
// Non-akademik disalin apa adanya dari tabel non_akademik (null -> default kamus).
// Matriks V-4: re-run Integration -> run lama SUPERSEDED + reset Cleaning+Transformasi+Reduksi.
async function runIntegration(adminInfo, query) {
  const startedWall = Date.now();
  const periode = await resolvePeriode(query.periodeId);
  const periodeIdBigInt = periode.id;

  const siswaCount = await prisma.siswa_periode.count({ where: { periode_id: periodeIdBigInt } });
  if (siswaCount === 0) {
    throw new ApiError(422, 'Belum ada siswa pada periode aktif. Tambahkan atau impor data siswa terlebih dahulu sebelum menjalankan integrasi.');
  }

  // Run TERBARU saat ini (status apa pun: ACTIVE, COMPLETED, dll).
  const latestRun = await resolveCurrentRun(periodeIdBigInt);

  let targetRun = null;
  let isRerun = false;

  if (!latestRun) {
    // Tiada latest -> buat baru (pakai ensureActiveRun utk P2002 race protection)
    targetRun = await ensureActiveRun(periodeIdBigInt, adminInfo.id, adminInfo.username);
  } else {
    const [priorIntegrated, priorCleaned, priorTransformed, priorReduced] = await Promise.all([
      prisma.integrated_data.count({ where: { preprocessing_run_id: latestRun.id } }),
      prisma.cleaned_data.count({ where: { preprocessing_run_id: latestRun.id } }),
      prisma.transformed_data.count({ where: { preprocessing_run_id: latestRun.id } }),
      prisma.reduced_data.count({ where: { preprocessing_run_id: latestRun.id } }),
    ]);

    const everRan =
      priorIntegrated > 0 || priorCleaned > 0 || priorTransformed > 0 || priorReduced > 0 ||
      latestRun.integrated_at != null || latestRun.cleaned_at != null ||
      latestRun.transformed_at != null || latestRun.reduced_at != null;

    if (everRan) {
      // latest ada && pernah dieksekusi (rows/timestamp) -> buat run BARU + set latest lama SUPERSEDED
      isRerun = true;
    } else {
      // latest ada && belum pernah dieksekusi -> pakai latest
      targetRun = latestRun;
    }
  }

  const run = await prisma.$transaction(async (tx) => {
    let target;

    if (isRerun) {
      // Matriks V-4: re-run Integration -> run baru (ACTIVE); run lama SUPERSEDED
      // dengan penanda invalidasi Cleaning+Transformasi+Reduksi di-reset.
      target = await tx.preprocessing_run.create({
        data: {
          periode_id: periodeIdBigInt,
          admin_id: BigInt(adminInfo.id),
          imputation_method: latestRun.imputation_method || 'median',
          status: RUN_STATUS.ACTIVE,
          started_at: null,
        },
      });
      await tx.preprocessing_run.update({
        where: { id: latestRun.id },
        data: {
          status: RUN_STATUS.SUPERSEDED,
          cleaned_at: null,
          cleaned_duration_ms: null,
          transformed_at: null,
          transformed_duration_ms: null,
          reduced_at: null,
          reduced_duration_ms: null,
          // Penanda invalidasi utk audit (stage hilir run lama dianggap di-reset).
          transformed_invalidated_at: new Date(),
          reduced_invalidated_at: new Date(),
        },
      });
    } else {
      // Eksekusi pertama / retry pada run yang sama: bersihkan rows integrasi lama.
      target = targetRun;
      await tx.integrated_data.deleteMany({ where: { preprocessing_run_id: target.id } });
    }

    // Ambil seluruh data mentah periode ini (1 query per tabel, lalu agregat in-memory).
    const [nilaiRows, nonAkRows, spList] = await Promise.all([
      tx.nilai_akademik.findMany({ where: { siswa_periode: { periode_id: periodeIdBigInt } } }),
      tx.non_akademik.findMany({ where: { siswa_periode: { periode_id: periodeIdBigInt } } }),
      tx.siswa_periode.findMany({
        where: { periode_id: periodeIdBigInt },
        select: { id: true },
        orderBy: { id: 'asc' },
      }),
    ]);

    // Index: spId -> { rapor, pts, pas } dan spId -> row non_akademik.
    const nilaiBySp = new Map();
    for (const n of nilaiRows) {
      const k = toNumber(n.siswa_periode_id);
      if (!nilaiBySp.has(k)) nilaiBySp.set(k, {});
      nilaiBySp.get(k)[n.jenis_nilai] = n;
    }
    const nonAkBySp = new Map(nonAkRows.map((r) => [toNumber(r.siswa_periode_id), r]));

    const creates = spList.map((sp) => {
      const k = toNumber(sp.id);
      const byJenis = nilaiBySp.get(k) ?? {};
      const na = nonAkBySp.get(k);

      const row = { preprocessing_run_id: target.id, siswa_periode_id: sp.id };

      // Rata-rata non-null dari jenis yang ADA — Decimal eksak, HALF_UP ke 4 desimal.
      for (const field of NUMERIC_FIELDS) {
        const parts = [];
        for (const jenis of ['rapor', 'pts', 'pas']) {
          const v = byJenis[jenis]?.[field];
          if (v !== null && v !== undefined) parts.push(v);
        }
        if (parts.length === 0) {
          row[field] = null; // tetap null bila tidak ada satu pun jenis (tanpa imputasi di sini)
        } else {
          const sum = parts.reduce((acc, v) => acc.add(v), new Prisma.Decimal(0));
          row[field] = sum.div(parts.length).toDecimalPlaces(4, Prisma.Decimal.ROUND_HALF_UP);
        }
      }

      // Non-akademik: salin raw; kosong -> default kamus (konsisten dgn source-preview).
      for (const field of NON_AKADEMIK_FIELDS) {
        const raw = na?.[field];
        row[field] = raw !== null && raw !== undefined && String(raw).trim() !== ''
          ? raw
          : NON_AKADEMIK_DEFAULTS[field];
      }
      return row;
    });

    if (creates.length > 0) {
      await tx.integrated_data.createMany({ data: creates });
    }

    // Audit stage integrasi pada run target.
    const finishedAt = new Date();
    await tx.preprocessing_run.update({
      where: { id: target.id },
      data: {
        started_at: finishedAt,
        completed_at: null,
        status: RUN_STATUS.ACTIVE,
        integrated_at: finishedAt,
        integrated_duration_ms: Math.max(0, finishedAt.getTime() - startedWall),
      },
    });

    return target;
  });

  // Response = shape pipeline-status TERBARU (kontrak mentor).
  return assemblePipelineStatus(periode);
}

module.exports = { AKADEMIK_JENIS_SET, mapAkademikRow, mapNonAkademikRow, getSourcePreview, runIntegration };
