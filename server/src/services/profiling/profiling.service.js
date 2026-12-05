// Profiling Service — TIKET BE-PROF-2
// Semua business logic profiling: guard, engine call, tulis 3 tabel isolasi, baca hasil.
// ZERO sentuh tabel existing: kmeans_run, cluster_profile, recommendation, preprocessing_*, siswa*.
'use strict';

const { Prisma } = require('@prisma/client');
const prisma = require('../../lib/prisma');
const ApiError = require('../../utils/ApiError');
const { runProfiling, FLAG_KONSELING } = require('./profiling.engine');
const { resolvePeriode } = require('../preprocessing.service')._internals;

// ===== Konstanta internal (string literal, bukan enum DB) =====
const PROF_STATUS = { COMPLETED: 'COMPLETED' };

// ===== Peta nama kolom DB cleaned_data -> nama kanonik engine =====
const MAPEL_DB_TO_ENGINE = {
  agama: 'Agama',
  pkn: 'PKN',
  b_indonesia: 'B.Indo',
  b_inggris: 'B.Ing',
  mtk_wajib: 'Mtk Wajib',
  sejarah: 'Sejarah',
  pjok: 'PJOK',
  seni_rupa: 'S.Rupa',
  b_jepang: 'B.Jepang',
  biologi: 'Biologi',
  fisika: 'Fisika',
  kimia: 'Kimia',
  informatika: 'Informatika',
  mtk_lanjut: 'Mtk Lanjut',
  geografi: 'Geografi',
  sosial: 'Sosial',
  pkwu: 'Pkwu',
  ekonomi: 'Ekonomi',
};

// ===== Helper: Prisma Decimal / number -> string 4 desimal HALF_UP (boundary JSON mapel) =====
function decimalTo4dp(v) {
  if (v === null || v === undefined) return null;
  return new Prisma.Decimal(v).toFixed(4, Prisma.Decimal.ROUND_HALF_UP);
}

// ===== Helper: BigInt / Decimal -> Number aman =====
function toNum(v) {
  if (v === null || v === undefined) return null;
  return Number(v);
}

// ===== Cari kmeans_run COMPLETED terbaru untuk suatu periode =====
async function findCompletedKmeansRun(periodeId) {
  return prisma.kmeans_run.findFirst({
    where: {
      preprocessing_run: { periode_id: BigInt(periodeId) },
      status: 'COMPLETED',
    },
    orderBy: [{ completed_at: 'desc' }, { id: 'desc' }],
  });
}

// ===== Bangun siswaList dari DB (input engine) =====
async function buildSiswaList(kmeansRun) {
  const [clusterResults, cleanedRows, preRun] = await Promise.all([
    prisma.cluster_result.findMany({ where: { kmeans_run_id: kmeansRun.id } }),
    prisma.cleaned_data.findMany({ where: { preprocessing_run_id: kmeansRun.preprocessing_run_id } }),
    prisma.preprocessing_run.findUnique({ where: { id: kmeansRun.preprocessing_run_id } }),
  ]);

  if (!clusterResults.length || !cleanedRows.length || !preRun) {
    throw new ApiError(
      422,
      'Data klaster atau data bersih belum tersedia pada periode ini. Pastikan preprocessing dan K-Means selesai.'
    );
  }

  // Bangun peta kategori: "field:standard_value_lower" -> code integer
  const assigns = await prisma.category_assignment.findMany({
    where: { periode_id: preRun.periode_id },
    include: { option: true },
  });
  const codeMap = new Map(
    assigns.map((a) => [
      `${a.field_name}:${String(a.standard_value).trim().toLowerCase()}`,
      a.option.code,
    ])
  );

  // Peta siswa_periode_id -> cluster_code DB (string '0'..'9')
  const clusterBySp = new Map(
    clusterResults.map((r) => [String(r.siswa_periode_id), r.cluster_code])
  );

  const getCode = (row, field) => {
    const val = codeMap.get(`${field}:${String(row[field] ?? '').trim().toLowerCase()}`);
    if (val === undefined) {
      throw new ApiError(
        422,
        `Mapping kategori tidak ditemukan untuk ${field}="${row[field]}". Jalankan ulang transformasi preprocessing.`
      );
    }
    return val;
  };

  return cleanedRows.map((row) => {
    const rawCode = clusterBySp.get(String(row.siswa_periode_id));
    if (rawCode === undefined || rawCode === null) {
      throw new ApiError(
        422,
        'Data hasil klaster tidak lengkap untuk seluruh siswa pada periode ini. Jalankan ulang K-Means.'
      );
    }
    // Konversi kode cluster DB ('0'..'9') -> konvensi engine ('C1'..'C10')
    const cluster = `C${Number(rawCode) + 1}`;

    const mapel = {};
    for (const [dbKey, engKey] of Object.entries(MAPEL_DB_TO_ENGINE)) {
      mapel[engKey] = Number(row[dbKey]);
    }

    return {
      siswa_periode_id: row.siswa_periode_id,
      cluster,
      mapel,
      ekstrakurikuler: getCode(row, 'ekstrakurikuler'),
      prestasi: getCode(row, 'prestasi'),
      kemampuan: getCode(row, 'kemampuan'),
      organisasi: getCode(row, 'organisasi'),
      kursus: getCode(row, 'kursus'),
      jurusan1: row.jurusan_1,
      jurusan2: row.jurusan_2,
    };
  });
}

// ===== Format skor fitur relevansi (integer) & mapel kandidat (4 desimal string) =====
function buildClusterRecordData(runId, c, now) {
  const p = c.hitungBobot.prioritas;
  const a = c.hitungBobot.alternatif;
  const mapSkor = (sf) => ({
    ekstrakurikuler: Math.round(sf.ekstrakurikuler.skor),
    prestasi: Math.round(sf.prestasi.skor),
    kemampuan: Math.round(sf.kemampuan.skor),
    organisasi: Math.round(sf.organisasi.skor),
    kursus: Math.round(sf.kursus.skor),
  });
  const mapKandidat = (kList) =>
    kList.map((k) => ({ name: k.name, value: decimalTo4dp(k.value) }));

  return {
    profiling_run_id: runId,
    cluster_code: c.cluster,
    bidang_1_kode: c.tabel1.kode,
    bidang_1_nama: c.tabel1.nama,
    bidang_2_kode: c.tabel2.kode,
    bidang_2_nama: c.tabel2.nama,
    jurusan_prioritas: p.jurusan,
    jurusan_alternatif: a.jurusan,
    bidang_prioritas_kode: p.bidang,
    bidang_alternatif_kode: a.bidang,
    mapel_prioritas_nama: p.mapelName,
    mapel_prioritas_value: new Prisma.Decimal(p.mapelValue),
    mapel_alternatif_nama: a.mapelName,
    mapel_alternatif_value: new Prisma.Decimal(a.mapelValue),
    modus_ekstrakurikuler_kode: c.tabel5.ekstrakurikuler.kode,
    modus_ekstrakurikuler_label: c.tabel5.ekstrakurikuler.nama,
    modus_prestasi_kode: c.tabel5.prestasi.kode,
    modus_prestasi_label: c.tabel5.prestasi.nama,
    modus_kemampuan_kode: c.tabel5.kemampuan.kode,
    modus_kemampuan_label: c.tabel5.kemampuan.nama,
    modus_organisasi_kode: c.tabel5.organisasi.kode,
    modus_organisasi_label: c.tabel5.organisasi.nama,
    modus_kursus_kode: c.tabel5.kursus.kode,
    modus_kursus_label: c.tabel5.kursus.nama,
    skor_relevansi: { prioritas: mapSkor(p.skorFitur), alternatif: mapSkor(a.skorFitur) },
    non_akademik_prioritas: Math.round(p.nonAkademik),
    non_akademik_alternatif: Math.round(a.nonAkademik),
    bobot_prioritas: Math.round(p.bobot),
    bobot_alternatif: Math.round(a.bobot),
    audit: {
      tieFlags: {
        bidang1: c.tabel1.tie,
        bidang2: c.tabel2.tie,
        jurusan1: c.tabel3.tie,
        jurusan2: c.tabel4.tie,
      },
      fallback_flag: Boolean(c.tabel4.kondisi3?.trigger),
      fallbackLangkah: c.tabel4.kondisi3?.langkah ?? null,
      tabel1: { ...c.tabel1, mean: c.tabel1.mean.map((m) => decimalTo4dp(m)) },
      tabel2: { ...c.tabel2, mean: c.tabel2.mean.map((m) => decimalTo4dp(m)) },
      tabel3: c.tabel3,
      tabel4: c.tabel4,
      tabel5: c.tabel5,
      hitungBobot: {
        prioritas: { mapelKandidat: mapKandidat(p.kandidat) },
        alternatif: { mapelKandidat: mapKandidat(a.kandidat) },
      },
    },
    created_at: now,
    updated_at: now,
  };
}

// ===== Format respons satu profil cluster =====
function formatProfile(p) {
  const skorRel = p.skor_relevansi ?? {};
  return {
    cluster: p.cluster_code,
    bidangPrioritas: { kode: p.bidang_1_kode, nama: p.bidang_1_nama },
    bidangAlternatif: { kode: p.bidang_2_kode, nama: p.bidang_2_nama },
    rekomendasiPrioritas: {
      jurusan: p.jurusan_prioritas,
      bidangKode: p.bidang_prioritas_kode,
      mapel: {
        nama: p.mapel_prioritas_nama,
        value: decimalTo4dp(p.mapel_prioritas_value),
      },
      skorFitur: skorRel.prioritas ?? null,
      nonAkademik: p.non_akademik_prioritas,
      minat: 100,
      bobot: p.bobot_prioritas,
    },
    rekomendasiAlternatif: {
      jurusan: p.jurusan_alternatif,
      bidangKode: p.bidang_alternatif_kode,
      mapel: {
        nama: p.mapel_alternatif_nama,
        value: decimalTo4dp(p.mapel_alternatif_value),
      },
      skorFitur: skorRel.alternatif ?? null,
      nonAkademik: p.non_akademik_alternatif,
      minat: 100,
      bobot: p.bobot_alternatif,
    },
    modusNonAkademik: {
      ekstrakurikuler: { kode: p.modus_ekstrakurikuler_kode, label: p.modus_ekstrakurikuler_label },
      prestasi: { kode: p.modus_prestasi_kode, label: p.modus_prestasi_label },
      kemampuan: { kode: p.modus_kemampuan_kode, label: p.modus_kemampuan_label },
      organisasi: { kode: p.modus_organisasi_kode, label: p.modus_organisasi_label },
      kursus: { kode: p.modus_kursus_kode, label: p.modus_kursus_label },
    },
    audit: p.audit,
  };
}

// ===== Ambil dan format run + summary + 10 profil + recommendations (opsional filter ?siswaId=) =====
async function fetchRunResponse(run, siswaId) {
  const recWhere = siswaId != null
    ? { profiling_run_id: run.id, siswa_periode: { siswa_id: BigInt(siswaId) } }
    : { profiling_run_id: run.id };

  const [profiles, recs, totalRecCount] = await Promise.all([
    prisma.profiling_cluster_profile.findMany({
      where: { profiling_run_id: run.id },
    }),
    prisma.profiling_recommendation.findMany({
      where: recWhere,
      orderBy: { siswa_periode_id: 'asc' },
      include: {
        siswa_periode: {
          include: { siswa: { select: { nis: true, nama: true } } },
        },
      },
    }),
    siswaId != null
      ? prisma.profiling_recommendation.count({ where: { profiling_run_id: run.id } })
      : Promise.resolve(null),
  ]);

  // Urutkan C1..C10 secara numerik
  const sortedProfiles = profiles.slice().sort(
    (a, b) => Number(a.cluster_code.slice(1)) - Number(b.cluster_code.slice(1))
  );

  return {
    runId: toNum(run.id),
    kmeansRunId: toNum(run.kmeans_run_id),
    status: run.status,
    startedAt: run.started_at,
    completedAt: run.completed_at,
    summary: {
      totalClusters: sortedProfiles.length,
      totalStudents: totalRecCount ?? recs.length,
      fallbackCount: sortedProfiles.filter((p) => Boolean(p.audit?.fallback_flag)).length,
    },
    profiles: sortedProfiles.map(formatProfile),
    recommendations: recs.map((r) => ({
      siswaId: toNum(r.siswa_periode.siswa_id),
      siswaPeriodeId: toNum(r.siswa_periode_id),
      nis: r.siswa_periode.siswa?.nis ?? null,
      nama: r.siswa_periode.siswa?.nama ?? null,
      kelas: r.siswa_periode.kelas ?? null,
      cluster: r.cluster_code,
      jurusanPrioritas: r.jurusan_prioritas,
      bobotPrioritas: r.bobot_prioritas,
      jurusanAlternatif: r.jurusan_alternatif,
      bobotAlternatif: r.bobot_alternatif,
    })),
  };
}

// =====================================================================
// USE CASE 1: executeProfilingRun — POST /profiling/runs
// =====================================================================
async function executeProfilingRun(periodeId) {
  const periode = await resolvePeriode(periodeId);

  // Guard 1: kmeans_run COMPLETED wajib ada (422 Bahasa Indonesia)
  const kmeansRun = await findCompletedKmeansRun(periode.id);
  if (!kmeansRun) {
    throw new ApiError(
      422,
      'K-Means belum selesai dijalankan pada periode ini. Jalankan K-Means terlebih dahulu sebelum memulai profiling.'
    );
  }

  // Guard 2 (R-PROF-13): profiling_run COMPLETED sudah ada -> 409 derived lock
  const existing = await prisma.profiling_run.findUnique({
    where: { kmeans_run_id: kmeansRun.id },
  });
  if (existing && existing.status === PROF_STATUS.COMPLETED) {
    throw new ApiError(
      409,
      'Profiling sudah pernah dijalankan dan selesai pada periode ini. Reset terlebih dahulu (R-PROF-13) untuk menjalankan ulang.'
    );
  }

  const siswaList = await buildSiswaList(kmeansRun);
  const profResult = runProfiling(siswaList);

  // Guard 3 (R-PROF-14): ada cluster KONSELING_MANUAL -> 422 + daftar cluster + rollback penuh
  const konselingClusters = profResult.clusters.filter((c) => c.flag === FLAG_KONSELING);
  if (konselingClusters.length > 0) {
    const err = new ApiError(
      422,
      `Profiling tidak dapat diselesaikan: ${konselingClusters.length} cluster memerlukan konseling manual.`
    );
    err.payload = {
      konselingManual: konselingClusters.map((c) => ({
        cluster: c.cluster,
        alasan: c.alasan ?? 'Konseling manual diperlukan',
      })),
    };
    throw err;
  }

  const now = new Date();
  const profileByCluster = new Map(
    profResult.clusters.map((c) => [c.cluster, c.outputFinal])
  );

  // Tulis 3 tabel isolasi dalam satu transaksi atomik
  const profRun = await prisma.$transaction(async (tx) => {
    const run = await tx.profiling_run.create({
      data: {
        kmeans_run_id: kmeansRun.id,
        status: PROF_STATUS.COMPLETED,
        started_at: now,
        completed_at: now,
        created_at: now,
        updated_at: now,
      },
    });

    await tx.profiling_cluster_profile.createMany({
      data: profResult.clusters.map((c) => buildClusterRecordData(run.id, c, now)),
    });

    await tx.profiling_recommendation.createMany({
      data: siswaList.map((s) => {
        const prof = profileByCluster.get(s.cluster);
        return {
          profiling_run_id: run.id,
          siswa_periode_id: s.siswa_periode_id,
          cluster_code: s.cluster,
          jurusan_prioritas: prof.rekomendasiPrioritas,
          bobot_prioritas: Math.round(prof.bobotPrioritas),
          jurusan_alternatif: prof.rekomendasiAlternatif,
          bobot_alternatif: Math.round(prof.bobotAlternatif),
          created_at: now,
        };
      }),
    });

    return run;
  });

  return fetchRunResponse(profRun, null);
}

// =====================================================================
// USE CASE 2: getLatestProfilingRun — GET /profiling/runs/latest
// =====================================================================
async function getLatestProfilingRun(periodeId, siswaId) {
  const periode = await resolvePeriode(periodeId);

  const kmeansRun = await findCompletedKmeansRun(periode.id);
  if (!kmeansRun) {
    throw new ApiError(404, 'Belum ada run K-Means yang selesai pada periode ini.');
  }

  const run = await prisma.profiling_run.findUnique({
    where: { kmeans_run_id: kmeansRun.id },
  });
  if (!run || run.status !== PROF_STATUS.COMPLETED) {
    throw new ApiError(
      404,
      'Belum ada run profiling pada periode ini. Jalankan POST /profiling/runs terlebih dahulu.'
    );
  }

  return fetchRunResponse(run, siswaId);
}

module.exports = { executeProfilingRun, getLatestProfilingRun };
