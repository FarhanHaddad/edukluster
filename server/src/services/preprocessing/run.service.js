const { Prisma } = require('@prisma/client');
const prisma = require('../../lib/prisma');
const ApiError = require('../../utils/ApiError');
const { RUN_STATUS } = require('./constants');

// Resolusi periode target: ?periodeId= eksplisit ATAU periode AKTIF (FR-B02 konvensi).
async function resolvePeriode(periodeId) {
  if (periodeId !== undefined) {
    const periode = await prisma.periode.findUnique({ where: { id: BigInt(periodeId) } });
    if (!periode) throw new ApiError(404, 'Periode tidak ditemukan.');
    return periode;
  }
  const aktif = await prisma.periode.findFirst({ where: { status: 'AKTIF' } });
  // Kontrak BE-PRE-1: tanpa periode AKTIF -> 400 Bahasa Indonesia.
  if (!aktif) throw new ApiError(400, 'Tidak ada periode aktif. Aktifkan satu periode terlebih dahulu.');
  return aktif;
}

// Run TERBARU per periode (deterministik: started_at desc lalu id desc — sama dgn dashboard).
async function findLatestRun(periodeIdBigInt) {
  return prisma.preprocessing_run.findFirst({
    where: { periode_id: periodeIdBigInt },
    orderBy: [{ started_at: 'desc' }, { id: 'desc' }],
  });
}

// ===== R-KM-39 Guard re-run preprocessing sotto lock K-Means.
// Derivasi lock SATU-SATUNYA: eksistensi kmeans_run status COMPLETED pada run preprocessing
// milik periode target — persis sama dgn derivasi badge lockedByKmeans di assemblePipelineStatus
// dan findCompletedRun di sisi service K-Means (tidak ada kolom lock fisik; tanpa enum DB baru).
async function findCompletedKmeansRun(periodeIdBigInt) {
  return prisma.kmeans_run.findFirst({
    where: { preprocessing_run: { periode_id: periodeIdBigInt }, status: RUN_STATUS.COMPLETED },
    orderBy: [{ completed_at: 'desc' }, { id: 'desc' }],
  });
}

// Entry point POST cleaning/transform/run/reduction/run: periode terkunci hasil K-Means ->
// ApiError 409 Bahasa Indonesia (pesan kontrak tiket; reset hasil K-Means = prasyarat re-run).
async function assertPeriodeNotLockedByKmeans(periodeIdBigInt) {
  const completed = await findCompletedKmeansRun(periodeIdBigInt);
  if (completed) {
    throw new ApiError(
      409,
      'Periode terkunci oleh hasil K-Means; reset hasil K-Means terlebih dahulu.'
    );
  }
}

// Helper resolveCurrentRun = findLatestRun (run TERBARU per periode TANPA filter status)
const resolveCurrentRun = findLatestRun;

// Run AKTIF per periode; bila belum ada, buat baru (status ACTIVE, imputation default median).
async function ensureActiveRun(periodeIdBigInt, adminId, adminUsername) {
  const existing = await prisma.preprocessing_run.findFirst({
    where: { periode_id: periodeIdBigInt, status: RUN_STATUS.ACTIVE },
    orderBy: [{ started_at: 'desc' }, { id: 'desc' }],
  });
  if (existing) return existing;

  return prisma.preprocessing_run.create({
    data: {
      periode_id: periodeIdBigInt,
      admin_id: BigInt(adminId),
      imputation_method: 'median', // default run baru; diubah via config cleaning di tiket berikutnya
      status: RUN_STATUS.ACTIVE,
      started_at: null,
    },
  }).catch(async (err) => {
    // Race dua POST bersamaan: pakai run ACTIVE yang menang, bukan 500.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return prisma.preprocessing_run.findFirst({
        where: { periode_id: periodeIdBigInt, status: RUN_STATUS.ACTIVE },
        orderBy: [{ started_at: 'desc' }, { id: 'desc' }],
      });
    }
    throw err;
  });
}

module.exports = { resolvePeriode, findLatestRun, findCompletedKmeansRun, assertPeriodeNotLockedByKmeans, resolveCurrentRun, ensureActiveRun };
