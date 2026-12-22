'use strict';
const prisma = require('../lib/prisma');
const ApiError = require('../utils/ApiError');
const { decimalTo4 } = require('./kmeans/kmeans.service');
const { resolvePeriode } = require('./preprocessing.service')._internals;
const asc = [{ completed_at: 'asc' }, { id: 'asc' }];
const desc = [{ completed_at: 'desc' }, { id: 'desc' }];
const preprocessingWhere = { status: 'COMPLETED', reduced_at: { not: null }, reduced_invalidated_at: null, transformed_invalidated_at: null };
const preprocessingAsc = [{ reduced_at: 'asc' }, { id: 'asc' }];
const preprocessingDesc = [{ reduced_at: 'desc' }, { id: 'desc' }];
const sourceSelect = { id: true, periode_id: true, reduced_at: true,
  periode: { select: { namaPeriode: true } } };
const metaSelect = { id: true, completed_at: true, total_iteration: true,
  dbi_score: true, converged: true, admins: { select: { username: true } },
  preprocessing_run: { select: sourceSelect }, _count: { select: { cluster_result: true } } };
const badge = (r) => r.converged ? 'Konvergen' : 'Tidak Konvergen';
async function periodFilter(query) {
  return query.periodeId === 'all' ? {} : { periode_id: (await resolvePeriode(query.periodeId)).id };
}
function pageInfo(query, totalRows) {
  return { page: query.page, pageSize: query.pageSize, totalRows,
    totalPages: Math.ceil(totalRows / query.pageSize) };
}
// One batched numbering query, never one query per row. Labels survive pagination.
async function labels(model, where, periodOf, select, orderBy = model === 'preprocessing_run' ? preprocessingAsc : asc) {
  const rows = await prisma[model].findMany({ where, orderBy, select });
  const counts = new Map();
  return new Map(rows.map((r) => {
    const period = String(periodOf(r));
    const n = (counts.get(period) || 0) + 1;
    counts.set(period, n);
    return [String(r.id), `#${n}`];
  }));
}
function kmeansMeta(r, label) {
  return { runId: Number(r.id), label, periodeId: Number(r.preprocessing_run.periode_id),
    periodeLabel: r.preprocessing_run.periode.namaPeriode, completedAt: r.completed_at,
    adminUsername: r.admins.username, totalIterations: r.total_iteration,
    dbiScore: decimalTo4(r.dbi_score), totalStudents: r._count.cluster_result,
    converged: r.converged, statusLabel: badge(r) };
}
function summary(totalRun, latest, statusLabel) {
  return { totalRun, lastRunAt: latest?.completed_at ?? null,
    lastExecutor: latest?.admins.username ?? null, statusLabel };
}
async function listKmeans(query) {
  const filter = await periodFilter(query);
  const where = { status: 'COMPLETED', preprocessing_run: filter };
  const [total, latest, rows, names] = await Promise.all([
    prisma.kmeans_run.count({ where }),
    prisma.kmeans_run.findFirst({ where, orderBy: desc, select: metaSelect }),
    prisma.kmeans_run.findMany({ where, orderBy: desc, skip: (query.page - 1) * query.pageSize,
      take: query.pageSize, select: metaSelect }),
    labels('kmeans_run', where, (r) => r.preprocessing_run.periode_id,
      { id: true, preprocessing_run: { select: { periode_id: true } } }),
  ]);
  return { summary: summary(total, latest, latest ? badge(latest) : null),
    data: rows.map((r) => kmeansMeta(r, names.get(String(r.id)))), pagination: pageInfo(query, total) };
}
async function detailKmeans(runId, query) {
  const filter = await periodFilter(query);
  const run = await prisma.kmeans_run.findFirst({
    where: { id: BigInt(runId), status: 'COMPLETED', preprocessing_run: filter }, select: metaSelect });
  if (!run) throw new ApiError(404, 'Run K-Means tidak ditemukan.');
  const period = { periode_id: run.preprocessing_run.periode_id };
  const [names, sources, iterations, averages, assignments] = await Promise.all([
    labels('kmeans_run', { status: 'COMPLETED', preprocessing_run: period },
      (r) => r.preprocessing_run.periode_id, { id: true, preprocessing_run: { select: { periode_id: true } } }),
    labels('preprocessing_run', { ...preprocessingWhere, ...period }, (r) => r.periode_id,
      { id: true, periode_id: true }),
    prisma.kmeans_iteration.findMany({ where: { kmeans_run_id: run.id },
      orderBy: [{ iteration_number: 'asc' }, { id: 'asc' }],
      select: { id: true, iteration_number: true, is_converged: true, _count: { select: { centroid: true } } } }),
    // SQL AVG on stored Decimal values, no conversion to JS Number / intermediate 4dp rounding.
    prisma.cluster_assignment.groupBy({ by: ['kmeans_iteration_id'],
      where: { kmeans_iteration: { kmeans_run_id: run.id } }, _avg: { nearest_distance: true } }),
    prisma.cluster_assignment.findMany({ where: { kmeans_iteration: { kmeans_run_id: run.id } },
      orderBy: { siswa_periode_id: 'asc' }, select: { kmeans_iteration_id: true, siswa_periode_id: true,
        cluster_code: true, siswa_periode: { select: { siswa: { select: { nis: true, nama: true } } } } } }),
  ]);
  const avgById = new Map(averages.map((a) => [String(a.kmeans_iteration_id), a._avg.nearest_distance]));
  const byIteration = new Map();
  for (const a of assignments) {
    const key = String(a.kmeans_iteration_id);
    if (!byIteration.has(key)) byIteration.set(key, []);
    byIteration.get(key).push(a);
  }
  let previous = null;
  const result = iterations.map((i) => {
    const current = new Map();
    const movers = [];
    for (const a of byIteration.get(String(i.id)) || []) {
      const sid = String(a.siswa_periode_id);
      const cluster = a.cluster_code === null ? null : Number(a.cluster_code);
      current.set(sid, cluster);
      if (previous === null || previous.get(sid) !== cluster) movers.push({
        nis: a.siswa_periode.siswa.nis, nama: a.siswa_periode.siswa.nama,
        fromCluster: previous?.get(sid) ?? null, toCluster: cluster });
    }
    previous = current;
    return { number: i.iteration_number, moves: movers.length, converged: i.is_converged,
      avgDistance: decimalTo4(avgById.get(String(i.id))), centroidCount: i._count.centroid, movers };
  });
  return { run: { ...kmeansMeta(run, names.get(String(run.id))), sourcePreprocessing: {
    runId: Number(run.preprocessing_run.id), label: sources.get(String(run.preprocessing_run.id)),
    completedAt: run.preprocessing_run.reduced_at } }, iterations: result };
}

async function listPreprocessing(query) {
  const filter = await periodFilter(query);
  const where = { ...preprocessingWhere, ...filter };
  const select = { id: true, periode_id: true, reduced_at: true, imputation_method: true,
    periode: { select: { namaPeriode: true } }, admins: { select: { username: true } } };
  const [total, latest, rows, names] = await Promise.all([
    prisma.preprocessing_run.count({ where }),
    prisma.preprocessing_run.findFirst({ where, orderBy: preprocessingDesc, select }),
    prisma.preprocessing_run.findMany({ where, orderBy: preprocessingDesc, skip: (query.page - 1) * query.pageSize, take: query.pageSize, select }),
    labels('preprocessing_run', where, (r) => r.periode_id, { id: true, periode_id: true }),
  ]);
  return { summary: summary(total, latest ? { ...latest, completed_at: latest.reduced_at } : null, latest ? '4 tahap selesai' : null),
    data: rows.map((r) => ({ runId: Number(r.id), label: names.get(String(r.id)),
      periodeLabel: r.periode.namaPeriode, completedAt: r.reduced_at, adminUsername: r.admins.username,
      imputationMethod: r.imputation_method, stages: '4/4', statusLabel: 'Selesai' })), pagination: pageInfo(query, total) };
}
async function listProfiling(query) {
  const filter = await periodFilter(query);
  const where = { status: 'COMPLETED', kmeans_run: { preprocessing_run: filter } };
  const select = { id: true, completed_at: true, kmeans_run: { select: { admins: { select: { username: true } }, preprocessing_run: { select: { periode_id: true, periode: { select: { namaPeriode: true } } } } } },
    _count: { select: { profiling_cluster_profile: true, profiling_recommendation: true } },
    profiling_cluster_profile: { select: { audit: true } } };
  const [total, latest, rows, names] = await Promise.all([
    prisma.profiling_run.count({ where }),
    prisma.profiling_run.findFirst({ where, orderBy: desc, select: {
      completed_at: true, kmeans_run: { select: { admins: { select: { username: true } } } },
    } }),
    prisma.profiling_run.findMany({ where, orderBy: desc, skip: (query.page - 1) * query.pageSize, take: query.pageSize, select }),
    labels('profiling_run', where, (r) => r.kmeans_run.preprocessing_run.periode_id,
      { id: true, kmeans_run: { select: { preprocessing_run: { select: { periode_id: true } } } } }),
  ]);
  const map = (r) => { const p = r.kmeans_run.preprocessing_run; return { runId: Number(r.id), label: names.get(String(r.id)), periodeLabel: p.periode.namaPeriode, completedAt: r.completed_at,
    adminUsername: r.kmeans_run.admins.username, totalClusters: r._count.profiling_cluster_profile, totalStudents: r._count.profiling_recommendation,
    fallbackCount: r.profiling_cluster_profile.filter((x) => Boolean(x.audit?.fallback_flag)).length, statusLabel: 'Profil siap' }; };
  return { summary: summary(total, latest ? { completed_at: latest.completed_at, admins: { username: latest.kmeans_run.admins.username } } : null, latest ? 'Profil siap' : null), data: rows.map(map), pagination: pageInfo(query, total) };
}
module.exports = { listKmeans, detailKmeans, listPreprocessing, listProfiling };
