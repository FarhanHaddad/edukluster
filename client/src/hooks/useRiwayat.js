import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  getKMeansHistory,
  getKMeansHistoryDetail,
  getPreprocessingHistory,
  getProfilingHistory,
} from '../api/riwayat';

const PAGE_SIZE = 10;
const fetchHistory = {
  kmeans: getKMeansHistory,
  preprocessing: getPreprocessingHistory,
  profiling: getProfilingHistory,
};

export function useRiwayat(activePeriodeId) {
  const [tab, setTab] = useState('kmeans');
  const [filters, setFilters] = useState({});
  const periodeId = filters[tab]?.periodeId ?? activePeriodeId ?? 'all';
  const page = filters[tab]?.periodeId === periodeId ? filters[tab].page : 1;
  const query = useQuery({
    queryKey: ['riwayat', tab, periodeId, page],
    queryFn: ({ signal }) => fetchHistory[tab]({ periodeId, page, pageSize: PAGE_SIZE }, signal),
    staleTime: 10_000,
  });

  return {
    tab,
    setTab,
    periodeId,
    setPeriodeId: (next) => setFilters((prev) => ({ ...prev, [tab]: { periodeId: next, page: 1 } })),
    setPage: (next) => setFilters((prev) => ({ ...prev, [tab]: { periodeId, page: next } })),
    rows: query.data?.data,
    summary: query.data?.summary,
    pagination: query.data?.pagination,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

export function useRiwayatDetail(runId, periodeId) {
  return useQuery({
    queryKey: ['riwayat', 'detail', runId, periodeId],
    queryFn: ({ signal }) => getKMeansHistoryDetail(runId, periodeId, signal),
    staleTime: 10_000,
  });
}
