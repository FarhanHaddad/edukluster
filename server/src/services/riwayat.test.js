'use strict';
// Read-only integration: node --test server/src/services/riwayat.test.js
require('../config/env');
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const express = require('express');
const prisma = require('../lib/prisma');
const { decimalTo4 } = require('./kmeans/kmeans.service');
const app = express();
app.use(express.json());
app.use('/api', require('../routes'));
app.use(require('../middleware/error.middleware').errorHandler);
const server = app.listen(0);
after(async () => { await new Promise((resolve) => server.close(resolve)); await prisma.$disconnect(); });

test('boot smoke + execute every riwayat.rest block (token never logged)', async () => {
  if (!server.listening) await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api`;
  assert.equal((await fetch(`${base}/health`)).status, 200);
  console.log('BOOT SMOKE: GET /api/health -> 200');
  const text = fs.readFileSync(path.join(__dirname, '../../http/riwayat.rest'), 'utf8');
  // Same local Owner credentials as existing collection, in-memory only.
  const existing = fs.readFileSync(path.join(__dirname, '../../http/profiling.rest'), 'utf8');
  const credentials = JSON.parse(existing.match(/\{ "username":.*\}/)[0]);
  const vars = { baseUrl: base, periodeGanjilId: '1' };
  const responses = {};
  for (const block of text.split(/^### /m).slice(1)) {
    const title = block.split('\n')[0].trim();
    const request = block.match(/^(GET|POST) (.+)$/m);
    const expand = (value) => value.replace(/\{\{([^}]+)\}\}/g, (_, key) => {
      if (key === 'token') return responses.login.data.token;
      if (key === 'kmeansList.response.body.data.data[0].runId') return responses.kmeansList.data.data[0].runId;
      return vars[key];
    });
    const headers = {};
    if (/^Authorization:/m.test(block)) headers.Authorization = `Bearer ${responses.login.data.token}`;
    const options = { method: request[1], headers };
    if (request[1] === 'POST') {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify({ username: process.env.RIWAYAT_OWNER_USERNAME || credentials.username,
        password: process.env.RIWAYAT_OWNER_PASSWORD || credentials.password });
    }
    const res = await fetch(expand(request[2].trim()), options);
    const body = await res.json();
    const expected = Number(title.match(/Wajib (\d+)/)[1]);
    assert.equal(res.status, expected, title);
    console.log(`REST ${title.split(' (')[0]} -> ${res.status} PASS`);
    const name = block.match(/# @name (\w+)/)?.[1];
    if (name) responses[name] = body;
    if (title.startsWith('1.')) {
      assert.equal(body.data.data.length, 1);
      assert.equal(body.data.data[0].dbiScore, decimalTo4((await prisma.kmeans_run.findUnique({ where: { id: BigInt(body.data.data[0].runId) } })).dbi_score));
      assert.match(body.data.data[0].dbiScore, /^\d+\.\d{4}$/);
    }
    if (title.startsWith('2.')) {
      assert.equal(body.data.iterations.length, 9);
      assert.deepEqual(body.data.iterations.map((i) => i.moves), [105,15,5,4,2,2,1,1,0]);
      assert.equal(body.data.iterations[1].movers.length, 15);
      assert.equal(body.data.iterations[0].movers.length, 105);
      assert.ok(body.data.iterations[0].movers.every((m) => m.fromCluster === null));
      assert.ok(!JSON.stringify(body).includes('duration'));
      const where = { kmeans_run_id: BigInt(body.data.run.runId) };
      const [iterations, averages] = await Promise.all([
        prisma.kmeans_iteration.findMany({ where, select: { id: true, iteration_number: true } }),
        prisma.cluster_assignment.groupBy({ by: ['kmeans_iteration_id'], where: { kmeans_iteration: where }, _avg: { nearest_distance: true } }),
      ]);
      const averageById = new Map(averages.map((a) => [a.kmeans_iteration_id, a._avg.nearest_distance]));
      const expectedByNumber = new Map(iterations.map((i) => [i.iteration_number, decimalTo4(averageById.get(i.id))]));
      for (const i of body.data.iterations) {
        assert.equal(i.avgDistance, expectedByNumber.get(i.number));
        assert.match(i.avgDistance, /^\d+\.\d{4}$/);
      }
      console.log('ORACLE KMEANS: 9 iterations; moves [105,15,5,4,2,2,1,1,0]; 15 full movers PASS');
    }
    if (title.startsWith('3.')) assert.equal(body.data.summary.totalRun, await prisma.preprocessing_run.count({ where: { periode_id: 1n, status: 'COMPLETED' } }));
    if (title.startsWith('4.')) {
      const expectedSummary = (await require('./profiling/profiling.service').getLatestProfilingRun(1)).summary;
      assert.equal(body.data.data[0].fallbackCount, expectedSummary.fallbackCount);
      assert.equal(body.data.summary.totalRun, 1);
      console.log(`ORACLE PROFILING: fallbackCount=${expectedSummary.fallbackCount}; matches existing service${expectedSummary.fallbackCount === 1 ? '' : '; ticket fixture expects 1 (DATA MISMATCH)'}`);
    }
  }
  for (const suffix of ['page=0','pageSize=51','page=1.5','periodeId=nope','pageSize=','pageSize=1e1']) {
    const res = await fetch(`${base}/riwayat/kmeans?${suffix}`, { headers: { Authorization: `Bearer ${responses.login.data.token}` } });
    assert.equal(res.status, 400, suffix);
  }
  for (const endpoint of ['kmeans','preprocessing','profiling']) {
    const res = await fetch(`${base}/riwayat/${endpoint}?periodeId=all&page=999`, { headers: { Authorization: `Bearer ${responses.login.data.token}` } });
    assert.equal(res.status, 200); assert.deepEqual((await res.json()).data.data, []);
    assert.equal((await fetch(`${base}/riwayat/${endpoint}`)).status, 401);
  }
  console.log('VALIDATION/PAGINATION/JWT: PASS');
});
