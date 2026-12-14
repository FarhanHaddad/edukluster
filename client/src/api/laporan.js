import api from '../lib/api';

export const getKMeansLatest = async (periodeId) => {
  const params = {};
  if (periodeId !== undefined && periodeId !== null) params.periodeId = periodeId;

  const response = await api.get('/kmeans/runs/latest', { params });
  return response.data?.data ?? null;
};

export const getProfilingLatest = async (periodeId) => {
  const params = {};
  if (periodeId !== undefined && periodeId !== null) params.periodeId = periodeId;

  const response = await api.get('/profiling/runs/latest', { params });
  return response.data?.data ?? null;
};
