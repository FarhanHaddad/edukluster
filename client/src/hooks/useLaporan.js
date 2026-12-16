import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getKMeansLatest, getProfilingLatest } from '../api/laporan';
import { runProfiling } from '../api/profiling';

/**
 * State machine untuk Screen 10 Laporan:
 * - 'empty-kmeans'    : kmeans belum COMPLETED (atau backend balas 422 kmeans-belum)
 * - 'empty-profiling' : kmeans COMPLETED tetapi GET profiling 404 (belum dijalankan)
 * - 'ready'           : kmeans COMPLETED (200) && profiling COMPLETED (200)
 */
export function useLaporan(periodeId) {
  const queryClient = useQueryClient();
  const [forcedEmptyKmeans, setForcedEmptyKmeans] = useState(false);
  const [konselingManual, setKonselingManual] = useState(null);
  const [actionError, setActionError] = useState('');

  const {
    data: kmeansData,
    isLoading: isKmeansLoading,
    isError: isKmeansError,
    error: kmeansError,
    refetch: refetchKmeans,
  } = useQuery({
    queryKey: ['kmeans-latest', periodeId ?? 'active'],
    queryFn: async () => {
      try {
        const data = await getKMeansLatest(periodeId);
        return data ?? null;
      } catch (err) {
        if (err.response?.status === 404) {
          return null;
        }
        throw err;
      }
    },
    enabled: Boolean(periodeId),
    staleTime: 10_000,
  });

  const isKmeansCompleted =
    !forcedEmptyKmeans && Boolean(kmeansData && kmeansData.status === 'COMPLETED');

  const {
    data: profilingData,
    isLoading: isProfilingLoading,
    isError: isProfilingError,
    error: profilingError,
    refetch: refetchProfiling,
  } = useQuery({
    queryKey: ['profiling-latest', periodeId ?? 'active'],
    queryFn: async () => {
      try {
        const data = await getProfilingLatest(periodeId);
        return data ?? null;
      } catch (err) {
        if (err.response?.status === 404) {
          return null;
        }
        throw err;
      }
    },
    enabled: Boolean(periodeId) && isKmeansCompleted,
    staleTime: 10_000,
  });

  const runMutation = useMutation({
    mutationFn: (targetPeriodeId) => runProfiling(targetPeriodeId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profiling-latest'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
  });

  let statusState = 'empty-kmeans';
  if (isKmeansCompleted) {
    statusState = profilingData?.status === 'COMPLETED' ? 'ready' : 'empty-profiling';
  }

  const executeProfiling = useCallback(
    async ({ onSuccess, onAlreadyExecuted } = {}) => {
      if (!periodeId || runMutation.isPending) return;
      setActionError('');
      setKonselingManual(null);
      setForcedEmptyKmeans(false);

      try {
        const result = await runMutation.mutateAsync(periodeId);
        await refetchProfiling();
        onSuccess?.(result);
      } catch (err) {
        const httpStatus = err.response?.status;
        const msg = err.response?.data?.message || 'Gagal menjalankan profiling.';
        const manualList = err.response?.data?.data?.konselingManual;

        if (httpStatus === 409) {
          onAlreadyExecuted?.(msg);
          await refetchProfiling();
          return;
        }

        if (httpStatus === 422) {
          if (Array.isArray(manualList) && manualList.length > 0) {
            setKonselingManual(manualList);
            setActionError(msg);
            return;
          }
          setForcedEmptyKmeans(true);
          queryClient.invalidateQueries({ queryKey: ['kmeans-latest'] });
          setActionError(msg);
          return;
        }

        setActionError(msg);
      }
    },
    [periodeId, runMutation, refetchProfiling, queryClient]
  );

  const refetchAll = useCallback(() => {
    setForcedEmptyKmeans(false);
    setKonselingManual(null);
    setActionError('');
    refetchKmeans();
    if (isKmeansCompleted) {
      refetchProfiling();
    }
  }, [refetchKmeans, refetchProfiling, isKmeansCompleted]);

  const isLoading =
    Boolean(periodeId) && (isKmeansLoading || (isKmeansCompleted && isProfilingLoading));
  const isError = isKmeansError || (isKmeansCompleted && isProfilingError);
  const errorMessage =
    profilingError?.response?.data?.message ||
    kmeansError?.response?.data?.message ||
    'Gagal mengambil data laporan dari server.';

  return {
    statusState,
    kmeansData,
    profilingData,
    isLoading,
    isError,
    errorMessage,
    isRunning: runMutation.isPending,
    actionError,
    konselingManual,
    executeProfiling,
    refetchAll,
  };
}
