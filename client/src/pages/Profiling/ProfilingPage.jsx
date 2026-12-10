import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import useDashboardSummary from '../../hooks/useDashboardSummary';
import { useProfiling } from '../../hooks/useProfiling';
import PageHeader from '../../components/domain/PageHeader';
import PeriodChip from '../../components/domain/PeriodChip';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import InfoBanner from '../../components/domain/InfoBanner';
import Toast from '../../components/domain/siswa/Toast';
import StatCards from './components/StatCards';
import ProfilingTabs from './components/ProfilingTabs';
import ProfilingEmptyState from './components/ProfilingEmptyState';
import ClusterPicker from './components/ClusterPicker';
import ClusterProfileCard from './components/ClusterProfileCard';
import BobotBreakdown from './components/BobotBreakdown';
import RecommendationTable from './components/RecommendationTable';
import { buildClusterCountMap } from './profilingUtils';

export default function ProfilingPage() {
  const navigate = useNavigate();
  const { data: summary } = useDashboardSummary();
  const activePeriode = summary?.periodeAktif ?? null;
  const periodeId = activePeriode?.id;
  const periodeNama = activePeriode?.namaPeriode ?? '—';

  const {
    statusState,
    profilingData,
    isLoading,
    isError,
    errorMessage,
    isRunning,
    actionError,
    konselingManual,
    executeProfiling,
    refetchAll,
  } = useProfiling(periodeId);

  const [activeTab, setActiveTab] = useState('profil');
  const [selectedCluster, setSelectedCluster] = useState(null);
  const [toast, setToast] = useState({
    open: false,
    title: '',
    description: '',
    tone: 'success',
  });

  const isReady = statusState === 'ready';
  const profiles = profilingData?.profiles ?? [];
  const recommendations = profilingData?.recommendations ?? [];

  const clusterCounts = useMemo(
    () => buildClusterCountMap(recommendations),
    [recommendations]
  );

  const activeClusterCode = useMemo(() => {
    if (selectedCluster && profiles.some((p) => p.cluster === selectedCluster)) {
      return selectedCluster;
    }
    return profiles[0]?.cluster ?? null;
  }, [selectedCluster, profiles]);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.cluster === activeClusterCode) ?? null,
    [profiles, activeClusterCode]
  );

  const handleRunProfiling = () => {
    executeProfiling({
      onSuccess: () => {
        setToast({
          open: true,
          title: 'Profiling berhasil dijalankan.',
          description: 'Profil cluster dan rekomendasi jurusan siswa telah tersedia.',
          tone: 'success',
        });
      },
      onAlreadyExecuted: (serverMsg) => {
        setToast({
          open: true,
          title: 'Profiling sudah dijalankan (reset QA untuk ulang).',
          description: serverMsg,
          tone: 'warning',
        });
      },
    });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        title="Profiling & Rekomendasi"
        description="Profil karakteristik per cluster dan rekomendasi jurusan per siswa berdasarkan bobot 0.6 / 0.2 / 0.2."
        periodChip={activePeriode ? <PeriodChip namaPeriode={periodeNama} /> : null}
      />

      {isLoading ? (
        <Card className="flex h-64 items-center justify-center p-6">
          <div className="flex items-center gap-2 text-sm text-muted">
            <Loader2 size={16} className="animate-spin text-brand" aria-hidden="true" />
            <span>Memuat data profiling...</span>
          </div>
        </Card>
      ) : isError ? (
        <Card className="space-y-4 p-6">
          <InfoBanner>{errorMessage}</InfoBanner>
          <div className="flex justify-start">
            <Button variant="outline" onClick={refetchAll}>
              Coba Lagi
            </Button>
          </div>
        </Card>
      ) : (
        <div className="space-y-6">
          <StatCards profilingData={profilingData} isReady={isReady} />

          <Card className="space-y-6 p-6">
            <ProfilingTabs activeTab={activeTab} onSelectTab={setActiveTab} />

            {!isReady ? (
              <ProfilingEmptyState
                statusState={statusState}
                onNavigateKMeans={() => navigate('/kmeans')}
                onRunProfiling={handleRunProfiling}
                isRunning={isRunning}
                actionError={actionError}
                konselingManual={konselingManual}
              />
            ) : activeTab === 'profil' ? (
              <div className="space-y-6">
                <ClusterPicker
                  profiles={profiles}
                  clusterCounts={clusterCounts}
                  selectedCluster={activeClusterCode}
                  onSelectCluster={setSelectedCluster}
                />
                <ClusterProfileCard
                  profile={activeProfile}
                  studentCount={clusterCounts[activeClusterCode] ?? 0}
                />
                <BobotBreakdown profile={activeProfile} />
              </div>
            ) : (
              <RecommendationTable recommendations={recommendations} />
            )}
          </Card>
        </div>
      )}

      <Toast
        open={toast.open}
        title={toast.title}
        description={toast.description}
        tone={toast.tone}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
