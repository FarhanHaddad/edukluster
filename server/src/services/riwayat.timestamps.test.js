'use strict';
// Isolated regression tests: no database writes or application credentials.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function loadService(rows) {
  const calls = [];
  const model = {
    count: async (args) => { calls.push(args); return rows.length; },
    findFirst: async (args) => { calls.push(args); return rows[0] ?? null; },
    findMany: async (args) => {
      calls.push(args);
      return args.orderBy[0].reduced_at === 'asc' ? [...rows].reverse() : rows;
    },
  };
  const sandbox = { module: { exports: {} }, require: (name) => {
    if (name === '../lib/prisma') return { preprocessing_run: model };
    if (name === '../utils/ApiError') return Error;
    if (name === './kmeans/kmeans.service') return { decimalTo4: String };
    if (name === './preprocessing.service') return { _internals: { resolvePeriode: async () => ({ id: 1n }) } };
    throw new Error(`Unexpected dependency: ${name}`);
  } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'riwayat.service.js'), 'utf8'), sandbox);
  return { service: sandbox.module.exports, calls };
}

const row = (id, time) => ({ id: BigInt(id), periode_id: 1n, completed_at: null,
  reduced_at: time, imputation_method: 'median', periode: { namaPeriode: '2026' },
  admins: { username: 'local-test' } });

test('legacy null completed_at uses reduction time for summary, rows and ordering', async () => {
  const latest = new Date('2026-11-03T04:28:00Z');
  const { service, calls } = loadService([row(2, latest), row(1, new Date('2026-11-02T04:28:00Z'))]);
  const result = await service.listPreprocessing({ periodeId: 'all', page: 1, pageSize: 10 });
  assert.equal(result.summary.lastRunAt, latest);
  assert.equal(result.data[0].completedAt, latest);
  assert.equal(result.data[0].label, '#2');
  assert.equal(result.data[1].label, '#1');
  for (const call of calls) {
    assert.equal(call.where.status, 'COMPLETED');
    assert.equal(call.where.reduced_at.not, null);
    assert.equal(call.where.reduced_invalidated_at, null);
    assert.equal(call.where.transformed_invalidated_at, null);
  }
  assert.equal(calls[1].orderBy[0].reduced_at, 'desc');
  assert.equal(calls[2].orderBy[0].reduced_at, 'desc');
  assert.equal(calls[3].orderBy[0].reduced_at, 'asc');
});

test('empty history has no completion time or completed status', async () => {
  const { service } = loadService([]);
  const result = await service.listPreprocessing({ periodeId: '1', page: 1, pageSize: 10 });
  assert.equal(result.summary.totalRun, 0);
  assert.equal(result.summary.lastRunAt, null);
  assert.equal(result.summary.statusLabel, null);
  assert.equal(result.data.length, 0);
});
