const { RUN_STATUS, STAGE_STATE } = require('./constants');
const { resolvePeriode, resolveCurrentRun } = require('./run.service');
const { buildStages, getPipelineStatus } = require('./pipeline.service');
const { getSourcePreview, runIntegration } = require('./integration.service');
const { computeImputedValue, getCleaningConfig, runCleaning } = require('./cleaning.service');
const { ensureKamusSeeded, getTransformConfig, createTransformOption, deleteTransformOption, saveTransformAssignments, minMaxNormalizeColumn, runTransform } = require('./transform.service');
const { runReduction, getReductionSummary } = require('./reduction.service');

module.exports = {
  getPipelineStatus,
  getSourcePreview,
  runIntegration,
  getCleaningConfig,
  runCleaning,
  getTransformConfig,
  createTransformOption,
  deleteTransformOption,
  saveTransformAssignments,
  runTransform,
  runReduction,
  getReductionSummary,
  _internals: { resolveCurrentRun, STAGE_STATE, RUN_STATUS, buildStages, resolvePeriode, computeImputedValue, ensureKamusSeeded, minMaxNormalizeColumn },
};
