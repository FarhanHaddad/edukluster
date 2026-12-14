import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import widuri from '../../assets/widuri.png';
import { useAuth } from '../../context/AuthContext';
import useDashboardSummary from '../../hooks/useDashboardSummary';
import { useLaporan } from '../../hooks/useLaporan';
import { REPORT_FILENAME, REPORT_META } from '../../constants/report';
import { buildMergedReportGroups, buildReportDoc, formatReportTimestamp } from '../../lib/reportDoc';
import { logoToBase64, getBlob, download, cetak } from '../../lib/reportPdf';
import PageHeader from '../../components/domain/PageHeader';
import PeriodChip from '../../components/domain/PeriodChip';
import Badge from '../../components/ui/Badge';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import InfoBanner from '../../components/domain/InfoBanner';
import Toast from '../../components/domain/siswa/Toast';
import LaporanEmptyState from './components/LaporanEmptyState';
import ReportPreviewPanel from './components/ReportPreviewPanel';
import ReportSidebarPanel from './components/ReportSidebarPanel';

export default function LaporanPage() {
  const navigate = useNavigate();
  const iframeRef = useRef(null);
  const { admin } = useAuth();
  const { data: summary } = useDashboardSummary();

  const activePeriode = summary?.periodeAktif ?? null;
  const periodeId = activePeriode?.id;
  const periodeNama = activePeriode?.namaPeriode ?? '—';

  const {
    statusState,
    kmeansData,
    profilingData,
    isLoading,
    isError,
    errorMessage,
    isRunning,
    actionError,
    konselingManual,
    executeProfiling,
    refetchAll,
  } = useLaporan(periodeId);

  const [logoBase64, setLogoBase64] = useState(null);
  const [logoError, setLogoError] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [pdfRuntimeError, setPdfRuntimeError] = useState('');
  const [previewNonce, setPreviewNonce] = useState(0);
  const [toast, setToast] = useState({
    open: false,
    title: '',
    description: '',
    tone: 'success',
  });

  useEffect(() => {
    let active = true;
    logoToBase64(widuri)
      .then((dataUrl) => {
        if (!active) return;
        setLogoBase64(dataUrl);
        setLogoError('');
      })
      .catch((err) => {
        if (!active) return;
        setLogoError(err?.message || 'Gagal memuat logo sekolah ke base64.');
      });
    return () => {
      active = false;
    };
  }, []);

  const isReady = statusState === 'ready';

  const kmeansCompletedAt = useMemo(() => {
    const runs = summary?.recentRuns ?? [];
    if (kmeansData?.runId) {
      const matched = runs.find((r) => Number(r.id) === Number(kmeansData.runId));
      if (matched?.completedAt) return matched.completedAt;
    }
    return runs[0]?.completedAt ?? profilingData?.completedAt ?? null;
  }, [summary, kmeansData, profilingData]);

  const filename = useMemo(() => REPORT_FILENAME(periodeNama), [periodeNama]);

  const docBundle = useMemo(() => {
    if (!isReady || !kmeansData || !profilingData) {
      return { groups: [], docDefinition: null, buildError: '' };
    }
    try {
      const groups = buildMergedReportGroups({
        kmeans: kmeansData,
        profiling: profilingData,
      });
      const docDefinition = buildReportDoc({
        kmeans: kmeansData,
        profiling: profilingData,
        admin,
        periodeLabel: periodeNama,
        logoBase64,
        completedAt: kmeansCompletedAt,
      });
      return { groups, docDefinition, buildError: '' };
    } catch (err) {
      return {
        groups: [],
        docDefinition: null,
        buildError: err?.message || 'Gagal menyusun dokumen laporan PDF.',
      };
    }
  }, [isReady, kmeansData, profilingData, admin, periodeNama, logoBase64, kmeansCompletedAt]);

  useEffect(() => {
    if (!isReady || !docBundle.docDefinition || logoError || docBundle.buildError) {
      setPreviewUrl('');
      return undefined;
    }
    if (!logoBase64) {
      return undefined;
    }

    let cancelled = false;
    let generatedUrl = '';
    setIsGeneratingPdf(true);
    setPdfRuntimeError('');

    getBlob(docBundle.docDefinition)
      .then((blob) => {
        if (cancelled) return;
        generatedUrl = URL.createObjectURL(blob);
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return generatedUrl;
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setPdfRuntimeError(err?.message || 'Gagal merender PDF via pdfmake.');
      })
      .finally(() => {
        if (!cancelled) setIsGeneratingPdf(false);
      });

    return () => {
      cancelled = true;
      if (generatedUrl) {
        URL.revokeObjectURL(generatedUrl);
      }
    };
  }, [isReady, docBundle.docDefinition, docBundle.buildError, logoBase64, logoError, previewNonce]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleRunProfiling = () => {
    executeProfiling({
      onSuccess: () => {
        setToast({
          open: true,
          title: 'Profiling berhasil dijalankan.',
          description: 'Data laporan siap dipratinjau dan diunduh.',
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

  const handlePrint = useCallback(async () => {
    if (!docBundle.docDefinition) return;
    try {
      await cetak(docBundle.docDefinition, iframeRef);
    } catch (err) {
      setToast({
        open: true,
        title: 'Gagal membuka dialog cetak',
        description: err?.message || 'Pastikan pop-up browser tidak diblokir.',
        tone: 'danger',
      });
    }
  }, [docBundle.docDefinition]);

  const handleDownload = useCallback(async () => {
    if (!docBundle.docDefinition || isDownloading) return;
    setIsDownloading(true);
    try {
      await download(docBundle.docDefinition, filename);
      setToast({
        open: true,
        title: 'Laporan berhasil diunduh',
        description: filename,
        tone: 'success',
      });
    } catch (err) {
      setToast({
        open: true,
        title: 'Gagal mengunduh laporan PDF',
        description: err?.message || 'Terjadi kesalahan saat membuat berkas PDF.',
        tone: 'danger',
      });
    } finally {
      setIsDownloading(false);
    }
  }, [docBundle.docDefinition, filename, isDownloading]);

  const totalStudents =
    docBundle.groups.reduce((sum, g) => sum + g.rows.length, 0) ||
    profilingData?.summary?.totalStudents ||
    kmeansData?.summary?.totalStudents ||
    0;
  const totalClusters = profilingData?.summary?.totalClusters ?? kmeansData?.summary?.k ?? 10;
  const dbiScore = kmeansData?.dbiScore ?? '—';
  const adminUsername = admin?.username ?? '—';

  const combinedPdfError = logoError || docBundle.buildError || pdfRuntimeError;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="space-y-2">
        <PageHeader
          title="Laporan"
          description={REPORT_META.description}
          periodChip={
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={isReady ? 'success' : 'neutral'}>
                {isReady ? 'Laporan siap' : 'Belum ada laporan'}
              </Badge>
              {activePeriode ? <PeriodChip namaPeriode={periodeNama} /> : null}
            </div>
          }
        />

        <div className="text-xs text-muted">
          {isReady ? (
            <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <span>
                <span className="font-mono text-ink">{totalStudents}</span> siswa
              </span>
              <span>•</span>
              <span>
                <span className="font-mono text-ink">{totalClusters}</span> cluster
              </span>
              <span>•</span>
              <span>
                Run{' '}
                <span className="font-mono text-ink">
                  {formatReportTimestamp(kmeansCompletedAt)}
                </span>
              </span>
              <span>•</span>
              <span>oleh {adminUsername}</span>
              <span>•</span>
              <span>
                DBI <span className="font-mono text-ink">{dbiScore}</span>
              </span>
            </p>
          ) : (
            <p className="font-mono">
              Run: {kmeansData?.status === 'COMPLETED' ? formatReportTimestamp(kmeansCompletedAt) : '—'}{' '}
              • oleh {kmeansData?.status === 'COMPLETED' ? adminUsername : '—'} • DBI {dbiScore}
            </p>
          )}
        </div>
      </div>

      {isLoading ? (
        <Card className="flex h-64 items-center justify-center p-6">
          <div className="flex items-center gap-2 text-sm text-muted">
            <Loader2 size={16} className="animate-spin text-brand" aria-hidden="true" />
            <span>Memuat data laporan...</span>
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
      ) : !isReady ? (
        <LaporanEmptyState
          statusState={statusState}
          onNavigateKMeans={() => navigate('/kmeans')}
          onRunProfiling={handleRunProfiling}
          isRunning={isRunning}
          actionError={actionError}
          konselingManual={konselingManual}
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_360px]">
          <ReportPreviewPanel
            iframeRef={iframeRef}
            previewUrl={previewUrl}
            isGenerating={isGeneratingPdf || !logoBase64}
            pdfError={combinedPdfError}
            onRetry={() => setPreviewNonce((n) => n + 1)}
            pageCount={docBundle.groups.length}
            totalRows={totalStudents}
          />
          <ReportSidebarPanel
            groups={docBundle.groups}
            filename={filename}
            onPrint={handlePrint}
            onDownload={handleDownload}
            isBusy={isDownloading}
            disabled={Boolean(combinedPdfError) || !docBundle.docDefinition}
          />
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
