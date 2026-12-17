import api from '../lib/api';

async function getHistory(path, params, signal) {
  const response = await api.get(path, { params, signal });
  return response.data.data;
}

export const getKMeansHistory = (params, signal) =>
  getHistory('/riwayat/kmeans', params, signal);

export const getKMeansHistoryDetail = (runId, periodeId, signal) =>
  getHistory(`/riwayat/kmeans/${runId}`, { periodeId }, signal);

export const getPreprocessingHistory = (params, signal) =>
  getHistory('/riwayat/preprocessing', params, signal);

export const getProfilingHistory = (params, signal) =>
  getHistory('/riwayat/profiling', params, signal);
