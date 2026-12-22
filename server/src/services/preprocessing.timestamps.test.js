'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function load(prisma) {
  const sandbox = { module: { exports: {} }, Date, require: (name) => {
    if (name === '../lib/prisma') return prisma;
    if (name === '../utils/ApiError') return Error;
    return require(name);
  } };
  const source = fs.readFileSync(path.join(__dirname, 'preprocessing.service.js'), 'utf8');
  vm.runInNewContext(source + '\nassemblePipelineStatus = async () => ({}); module.exports.invalidate = invalidateDownstreamIfTransformed;', sandbox);
  return sandbox.module.exports;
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
