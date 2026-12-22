'use strict';

// Explicit allowlist, ordered child-first according to prisma/schema.prisma.
const TABLES = Object.freeze([
  'profiling_recommendation', 'profiling_cluster_profile', 'profiling_run',
  'recommendation', 'cluster_profile', 'cluster_result',
  'cluster_assignment', 'centroid', 'kmeans_iteration', 'kmeans_run',
  'reduced_data', 'transformed_data', 'cleaned_data', 'integrated_data',
  'category_mapping', 'preprocessing_run',
  'category_assignment', 'category_option',
]);

function parseArgs(argv) {
  const allowed = new Set(['--all', '--execute', '--help']);
  const seen = new Set();
  for (const arg of argv) {
    if (!allowed.has(arg) || seen.has(arg)) {
      throw new Error(`Argumen tidak dikenal atau duplikat: ${arg}`);
    }
    seen.add(arg);
  }
  if (!seen.has('--help') && !seen.has('--all')) {
    throw new Error('Wajib --all: reset mencakup SELURUH periode dan konfigurasi kategori.');
  }
  return { execute: seen.has('--execute'), help: seen.has('--help') };
}

async function resetPipeline(prisma, { execute = false } = {}) {
  if (typeof execute !== 'boolean') throw new Error('execute harus boolean.');
  return prisma.$transaction(async (tx) => {
    const before = {};
    for (const table of TABLES) before[table] = await tx[table].count();
    const deleted = {};
    if (execute) {
      for (const table of TABLES) {
        deleted[table] = (await tx[table].deleteMany({})).count;
      }
    }
    const remaining = {};
    if (execute) {
      for (const table of TABLES) remaining[table] = await tx[table].count();
      if (Object.values(remaining).some((count) => count !== 0)) {
        throw new Error('Masih ada data target; transaksi dibatalkan. Hentikan proses pipeline lain.');
      }
    }
    return {
      mode: execute ? 'EXECUTED' : 'PREVIEW (tidak ada penghapusan)',
      scope: 'ALL periods, ALL category configuration',
      before,
      ...(execute ? { deleted, remaining } : {}),
    };
  }, { maxWait: 10000, timeout: 120000, isolationLevel: 'Serializable' });
}

async function main() {
  // Parse before loading Prisma or touching the database.
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log('Preview: npm run qa:preprocessing:reset -- --all\nExecute: npm run qa:preprocessing:reset -- --all --execute\nSeluruh periode DAN kategori direset. Hentikan server/worker sebelum execute.');
    return;
  }
  require('dotenv').config();
  const prisma = require('../../src/lib/prisma');
  try {
    console.log(JSON.stringify(await resetPipeline(prisma, options), null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error('Reset pipeline gagal:', error.message);
    process.exitCode = 1;
  });
}

module.exports = { TABLES, parseArgs, resetPipeline };
