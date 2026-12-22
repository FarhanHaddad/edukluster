'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { TABLES, parseArgs, resetPipeline } = require('./reset_pipeline');

function mockDatabase(failAt) {
  let state = Object.fromEntries(TABLES.map((name) => [name, 2]));
  const calls = [];
  return {
    calls,
    state: () => ({ ...state }),
    async $transaction(work) {
      const draft = { ...state };
      const tx = Object.fromEntries(TABLES.map((name) => [name, {
        async count() { return draft[name]; },
        async deleteMany(args) {
          assert.deepEqual(args, {});
          calls.push(name);
          if (name === failAt) throw new Error('simulated failure');
          const count = draft[name];
          draft[name] = 0;
          return { count };
        },
      }]));
      const result = await work(tx);
      state = draft;
      return result;
    },
  };
}

test('requires explicit all scope and rejects invalid arguments', () => {
  for (const args of [[], ['--execute'], ['--all', '--typo'], ['--all', '--all'], ['--periodeId=1']]) {
    assert.throws(() => parseArgs(args));
  }
  assert.deepEqual(parseArgs(['--all']), { execute: false, help: false });
  assert.equal(parseArgs(['--all', '--execute']).execute, true);
  assert.equal(parseArgs(['--help']).help, true);
});

test('preview counts all targets without mutation', async () => {
  const db = mockDatabase();
  const result = await resetPipeline(db);
  assert.deepEqual(db.calls, []);
  assert.deepEqual(result.before, db.state());
  assert.equal(result.deleted, undefined);
});

test('execute uses allowlist order, resets categories and is repeatable', async () => {
  const db = mockDatabase();
  const result = await resetPipeline(db, { execute: true });
  assert.deepEqual(db.calls, TABLES);
  assert.equal(result.deleted.category_assignment, 2);
  assert.equal(result.deleted.category_option, 2);
  assert.ok(Object.values(result.remaining).every((n) => n === 0));
  const second = await resetPipeline(db, { execute: true });
  assert.ok(Object.values(second.deleted).every((n) => n === 0));
});

test('failure propagates out of transaction without committing mock state', async () => {
  const db = mockDatabase('preprocessing_run');
  const before = db.state();
  await assert.rejects(resetPipeline(db, { execute: true }), /simulated failure/);
  assert.deepEqual(db.state(), before);
  assert.ok(!db.calls.includes('category_option'));
});

test('schema relations obey child-first deletion and source tables stay excluded', () => {
  const schema = fs.readFileSync(path.join(__dirname, '../../prisma/schema.prisma'), 'utf8');
  const models = [...schema.matchAll(/model\s+(\w+)\s*\{([\s\S]*?)\n\}/g)];
  const names = models.map((match) => match[1]);
  for (const table of TABLES) assert.ok(names.includes(table), table);
  for (const source of ['Admin', 'Periode', 'siswa', 'siswa_periode', 'nilai_akademik', 'non_akademik']) {
    assert.ok(!TABLES.includes(source), source);
  }
  for (const [, child, body] of models) {
    for (const line of body.split('\n').filter((line) => line.includes('@relation('))) {
      const parent = line.trim().split(/\s+/)[1].replace(/[?\[\]]/g, '');
      if (TABLES.includes(parent)) {
        assert.ok(TABLES.includes(child), `Uncovered child: ${child}`);
        assert.ok(TABLES.indexOf(child) < TABLES.indexOf(parent), `${child} before ${parent}`);
      }
    }
  }
});
