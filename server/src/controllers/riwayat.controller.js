'use strict';
const service = require('../services/riwayat.service');
const { riwayatQuery, runParams } = require('../validations/riwayat.validation');
const wrap = (fn) => async (req, res, next) => { try { res.json({ success: true, data: await fn(req) }); } catch (err) { next(err); } };
const list = (fn) => wrap((req) => fn(riwayatQuery.parse(req.query)));
module.exports = {
  listKmeans: list(service.listKmeans),
  listPreprocessing: list(service.listPreprocessing),
  listProfiling: list(service.listProfiling),
  detailKmeans: wrap((req) => service.detailKmeans(runParams.parse(req.params).runId, riwayatQuery.parse(req.query))),
};
