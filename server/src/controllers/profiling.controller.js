// Controller Profiling — TIKET BE-PROF-2. Skinny: TANPA business logic (semua di service).
'use strict';

const profilingService = require('../services/profiling/profiling.service');
const { profilingRunQuerySchema, profilingLatestQuerySchema } = require('../validations/profiling.validation');

// POST /api/profiling/runs?periodeId= — jalankan profiling; run kedua -> 409 (R-PROF-13).
async function runProfiling(req, res, next) {
  try {
    const query = profilingRunQuerySchema.parse(req.query);
    const data = await profilingService.executeProfilingRun(query.periodeId);
    return res.status(201).json({ success: true, message: 'Profiling berhasil dijalankan', data });
  } catch (err) {
    return next(err);
  }
}

// GET /api/profiling/runs/latest?periodeId=&siswaId= — summary + 10 profil + audit + rekomendasi.
async function getLatestRun(req, res, next) {
  try {
    const query = profilingLatestQuerySchema.parse(req.query);
    const data = await profilingService.getLatestProfilingRun(query.periodeId, query.siswaId);
    return res.json({ success: true, message: 'Berhasil mengambil run profiling terbaru', data });
  } catch (err) {
    return next(err);
  }
}

module.exports = { runProfiling, getLatestRun };
