'use strict';
const { z } = require('zod');
const positiveInt = z.coerce.number().int().min(1);
const riwayatQuery = z.object({ periodeId: z.union([positiveInt, z.literal('all')]).optional(), page: positiveInt.default(1), pageSize: positiveInt.max(50).default(10) });
const runParams = z.object({ runId: positiveInt });
module.exports = { riwayatQuery, runParams };
