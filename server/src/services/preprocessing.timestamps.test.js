'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

// Load the actual CommonJS graph in isolated contexts, without touching require.cache
// or importing the live Prisma singleton. Pipeline assembly can be stubbed at its boundary.
function loader(prisma, stubPipeline = true) {
  const cache = new Map();
  const root = path.join(__dirname, 'preprocessing');
  function loadFile(filename) {
    if (cache.has(filename)) return cache.get(filename).exports;
    const module = { exports: {} };
    cache.set(filename, module);
    const localRequire = (name) => {
      if (name === '../../lib/prisma') return prisma;
      if (stubPipeline && name === './pipeline.service') {
        return { assemblePipelineStatus: async () => ({}) };
      }
      if (name.startsWith('.')) {
        let resolved = path.resolve(path.dirname(filename), name);
        if (resolved === root) resolved = path.join(root, 'index.js');
        else if (!resolved.endsWith('.js')) resolved += '.js';
        if (resolved.startsWith(root + path.sep)) return loadFile(resolved);
        return require(resolved);
      }
      return require(name);
    };
    const source = fs.readFileSync(filename, 'utf8');
    vm.runInNewContext(source, { module, exports: module.exports, Date, require: localRequire }, { filename });
    return module.exports;
  }
  return (name) => loadFile(path.join(__dirname, name));
}

function load(prisma) {
  const get = loader(prisma);
  return {
    ...get('preprocessing/index.js'),
    invalidate: get('preprocessing/transform.service.js').invalidateDownstreamIfTransformed,
  };
}

test('reduction writes the same completion timestamp after data persistence', async () => {
  let persisted = false;
  let update;
  const prisma = {
    periode: { findUnique: async () => ({ id: 1n }) },
    kmeans_run: { findFirst: async () => null },
    preprocessing_run: {
      findFirst: async () => ({ id: 1n }),
      update: async (args) => { assert.ok(persisted); update = args.data; },
    },
    transformed_data: { count: async () => 1, findMany: async () => [{ siswa_periode_id: 1n }] },
    reduced_data: { deleteMany: async () => {}, createMany: async () => { persisted = true; } },
  };
  prisma.$transaction = async (fn) => fn(prisma);
  await load(prisma).runReduction({ id: 1 }, { periodeId: '1' });
  assert.equal(update.status, 'COMPLETED');
  assert.equal(update.completed_at, update.reduced_at);
  assert.ok(update.completed_at instanceof Date);
  assert.equal(update.reduced_invalidated_at, null);
});

test('configuration invalidation clears pipeline completion and marks active', async () => {
  let update;
  const tx = {
    transformed_data: { count: async () => 1, deleteMany: async () => {} },
    reduced_data: { deleteMany: async () => {} },
    preprocessing_run: { update: async (args) => { update = args.data; } },
  };
  const now = new Date();
  assert.equal(await load({}).invalidate(tx, 1n, now), true);
  assert.equal(update.status, 'ACTIVE');
  assert.equal(update.completed_at, null);
  assert.equal(update.reduced_invalidated_at, now);
});

test('facade preserves the exact public and internal export contracts', () => {
  const get = loader({}, false);
  const facade = get('preprocessing.service.js');
  assert.equal(facade, get('preprocessing/index.js'));
  assert.deepEqual(Object.keys(facade).sort(), [
    '_internals', 'getPipelineStatus', 'getSourcePreview', 'runIntegration',
    'getCleaningConfig', 'runCleaning', 'getTransformConfig', 'createTransformOption',
    'deleteTransformOption', 'saveTransformAssignments', 'runTransform',
    'runReduction', 'getReductionSummary',
  ].sort());
  assert.deepEqual(Object.keys(facade._internals).sort(), [
    'resolveCurrentRun', 'STAGE_STATE', 'RUN_STATUS', 'buildStages', 'resolvePeriode',
    'computeImputedValue', 'ensureKamusSeeded', 'minMaxNormalizeColumn',
  ].sort());
  const run = get('preprocessing/run.service.js');
  assert.equal(run.resolveCurrentRun, run.findLatestRun);
  assert.equal(facade._internals.resolveCurrentRun, run.findLatestRun);
  for (const [name, value] of Object.entries(facade)) {
    if (name !== '_internals') assert.equal(typeof value, 'function', name);
  }
});

test('integration records shared start and integration timestamps only after persistence', async () => {
  const field = require('../utils/excelConstants').MATA_PELAJARAN_COLUMNS[0].dbKey;
  let persisted = false;
  let inTransaction = false;
  let update;
  const prisma = {
    periode: { findUnique: async () => ({ id: 1n }) },
    siswa_periode: { count: async () => 1, findMany: async () => [{ id: 1n }] },
    preprocessing_run: {
      findFirst: async () => ({ id: 2n }),
      update: async ({ data }) => {
        assert.ok(inTransaction);
        assert.ok(persisted);
        update = data;
      },
    },
    nilai_akademik: { findMany: async () => [
      { siswa_periode_id: 1n, jenis_nilai: 'rapor', [field]: '80' },
      { siswa_periode_id: 1n, jenis_nilai: 'pts', [field]: '75' },
      { siswa_periode_id: 1n, jenis_nilai: 'pas', [field]: '75' },
    ] },
    non_akademik: { findMany: async () => [] },
    integrated_data: {
      count: async () => 0,
      deleteMany: async () => { assert.ok(inTransaction); },
      createMany: async ({ data }) => {
        assert.ok(inTransaction);
        assert.equal(data.length, 1);
        assert.equal(data[0][field].toFixed(4), '76.6667');
        persisted = true;
      },
    },
    cleaned_data: { count: async () => 0 },
    transformed_data: { count: async () => 0 },
    reduced_data: { count: async () => 0 },
  };
  prisma.$transaction = async (fn) => {
    inTransaction = true;
    try { return await fn(prisma); } finally { inTransaction = false; }
  };
  await load(prisma).runIntegration({ id: 1, username: 'admin' }, { periodeId: '1' });
  assert.equal(update.started_at, update.integrated_at);
  assert.ok(update.started_at instanceof Date);
  assert.equal(update.completed_at, null);
  assert.equal(update.status, 'ACTIVE');
  assert.ok(update.integrated_duration_ms >= 0);
});
