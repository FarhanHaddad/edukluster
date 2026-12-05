/**
 * QA RESET PROFILING (R-PROF-13 / BE-PROF-2)
 * HANYA menyentuh 3 tabel isolasi: profiling_recommendation, profiling_cluster_profile, profiling_run.
 * DILARANG menyentuh tabel kmeans/preprocessing atau tabel lain.
 *
 * Penggunaan:
 *   npm run qa:profiling:reset
 *   npm run qa:profiling:reset -- --periodeId=1
 */
'use strict';

require('dotenv').config();
const prisma = require('../../src/lib/prisma');

function parsePeriodeId(argv) {
  for (const arg of argv) {
    if (arg.startsWith('--periodeId=')) {
      const val = Number(arg.slice('--periodeId='.length));
      if (!Number.isInteger(val) || val <= 0) {
        throw new Error(`periodeId tidak valid: ${arg}`);
      }
      return BigInt(val);
    }
  }
  return null;
}

async function main() {
  const periodeId = parsePeriodeId(process.argv.slice(2));

  const runFilter = periodeId
    ? { kmeans_run: { preprocessing_run: { periode_id: periodeId } } }
    : {};

  const result = await prisma.$transaction(async (tx) => {
    const targetRuns = await tx.profiling_run.findMany({
      where: runFilter,
      select: { id: true },
    });
    const runIds = targetRuns.map((r) => r.id);

    if (runIds.length === 0) {
      return { deletedRecs: 0, deletedProfiles: 0, deletedRuns: 0 };
    }

    // Urutan wajib FK: profiling_recommendation -> profiling_cluster_profile -> profiling_run
    const delRec = await tx.profiling_recommendation.deleteMany({
      where: { profiling_run_id: { in: runIds } },
    });
    const delProf = await tx.profiling_cluster_profile.deleteMany({
      where: { profiling_run_id: { in: runIds } },
    });
    const delRun = await tx.profiling_run.deleteMany({
      where: { id: { in: runIds } },
    });

    return {
      deletedRecs: delRec.count,
      deletedProfiles: delProf.count,
      deletedRuns: delRun.count,
    };
  });

  const [remRuns, remProfiles, remRecs] = await Promise.all([
    prisma.profiling_run.count(),
    prisma.profiling_cluster_profile.count(),
    prisma.profiling_recommendation.count(),
  ]);

  console.log(
    JSON.stringify({
      scope: 'ONLY profiling_recommendation, profiling_cluster_profile, profiling_run',
      periodeId: periodeId ? Number(periodeId) : 'ALL',
      deleted: result,
      remaining: {
        profiling_run: remRuns,
        profiling_cluster_profile: remProfiles,
        profiling_recommendation: remRecs,
      },
    })
  );
}

main()
  .catch((err) => {
    console.error('Reset profiling gagal:', err.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
