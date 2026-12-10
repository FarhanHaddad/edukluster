import api from '../lib/api';

export const getLatestProfiling = async (periodeId, siswaId) => {
  const params = {};
  if (periodeId !== undefined && periodeId !== null) params.periodeId = periodeId;
  if (siswaId !== undefined && siswaId !== null) params.siswaId = siswaId;

  const response = await api.get('/profiling/runs/latest', { params });
  return response.data?.data ?? null;
};

export const runProfiling = async (periodeId) => {
  const params = {};
  if (periodeId !== undefined && periodeId !== null) params.periodeId = periodeId;

  const response = await api.post('/profiling/runs', null, { params });
  return response.data?.data ?? null;
};
