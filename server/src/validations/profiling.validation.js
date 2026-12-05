// Validasi input profiling — TIKET BE-PROF-2
// Schema Zod untuk query params endpoint profiling.
'use strict';

const { z } = require('zod');

// POST /profiling/runs?periodeId=
const profilingRunQuerySchema = z.object({
  periodeId: z.coerce.number().int().positive('periodeId harus integer positif').optional(),
});

// GET /profiling/runs/latest?periodeId=&siswaId=
const profilingLatestQuerySchema = z.object({
  periodeId: z.coerce.number().int().positive('periodeId harus integer positif').optional(),
  siswaId: z.coerce.number().int().positive('siswaId harus integer positif').optional(),
});

module.exports = { profilingRunQuerySchema, profilingLatestQuerySchema };
