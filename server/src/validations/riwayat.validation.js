'use strict';
const { z } = require('zod');
const positiveInt = z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(Number.MAX_SAFE_INTEGER));
const riwayatQuery = z.object({
  periodeId: z.union([positiveInt, z.literal('all')]).optional(),
  page: positiveInt.default(1),
  pageSize: positiveInt.pipe(z.number().max(50)).default(10),
});
const runParams = z.object({ runId: positiveInt });
module.exports = { riwayatQuery, runParams };
