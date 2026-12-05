// Routes Profiling — TIKET BE-PROF-2. Semua endpoint wajib token admin (req.admin).
'use strict';

const { Router } = require('express');
const profilingController = require('../controllers/profiling.controller');
const { protect } = require('../middleware/auth.middleware');

const router = Router();

router.use(protect);

// POST /api/profiling/runs?periodeId= — eksekusi profiling; run kedua -> 409 (R-PROF-13 derived lock).
router.post('/runs', profilingController.runProfiling);

// GET /api/profiling/runs/latest?periodeId=&siswaId= — summary + 10 profil audit + rekomendasi.
router.get('/runs/latest', profilingController.getLatestRun);

module.exports = router;
