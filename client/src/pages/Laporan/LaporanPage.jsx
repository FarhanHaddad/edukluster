import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import widuri from '../../assets/widuri.png';
import yayasan from '../../assets/yayasan.png';
import { useAuth } from '../../context/AuthContext';
import useDashboardSummary from '../../hooks/useDashboardSummary';
import { useLaporan } from '../../hooks/useLaporan';
import { REPORT_FILENAME, REPORT_META } from '../../constants/report';
import {
  buildMergedReportGroups,
  buildReportDoc,
  cloneReportDocForRender,
  formatReportMeta,
} from '../../lib/reportDoc';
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

  const [logos, setLogos] = useState(null);
  const [logoError, setLogoError] = useState('');
  const [preview, setPreview] = useState(null);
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
    Promise.all([logoToBase64(widuri), logoToBase64(yayasan)])
      .then(([widuriBase64, yayasanBase64]) => {
        if (!active) return;
        setLogos({ widuri: widuriBase64, yayasan: yayasanBase64 });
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
    const runId = kmeansData?.runId;
    if (runId == null) return null;
    const matched = summary?.recentRuns?.find((run) => Number(run.id) === Number(runId));
    return matched?.completedAt ?? null;
  }, [summary, kmeansData]);

  const filename = useMemo(() => REPORT_FILENAME(periodeNama), [periodeNama]);

  const { groups, docDefinition, buildError } = useMemo(() => {
    if (!isReady || !kmeansData || !profilingData || !logos) {
      return { groups: [], docDefinition: null, buildError: '' };
    }
    try {
      const groups = buildMergedReportGroups({
        kmeans: kmeansData,
        profiling: profilingData,
      });
      const docDefinition = buildReportDoc({
        groups,
        kmeans: kmeansData,
        admin,
        periodeLabel: periodeNama,
        logos,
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
  }, [isReady, kmeansData, profilingData, admin, periodeNama, logos, kmeansCompletedAt]);

  useEffect(() => {
    if (!docDefinition) return undefined;

    let cancelled = false;
    let generatedUrl = '';
    setPdfRuntimeError('');

    getBlob(cloneReportDocForRender(docDefinition))
      .then((blob) => {
        if (cancelled) return;
        generatedUrl = URL.createObjectURL(blob);
        setPreview({ docDefinition, nonce: previewNonce, url: generatedUrl });
      })
      .catch((err) => {
        if (cancelled) return;
        setPdfRuntimeError(err?.message || 'Gagal merender PDF via pdfmake.');
      });

    return () => {
      cancelled = true;
      if (generatedUrl) URL.revokeObjectURL(generatedUrl);
    };
  }, [docDefinition, previewNonce]);

  const previewUrl = preview?.docDefinition === docDefinition && preview?.nonce === previewNonce
    ? preview.url
    : '';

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
    if (!docDefinition || !previewUrl) return;
    try {
      await cetak(cloneReportDocForRender(docDefinition), iframeRef);
    } catch (err) {
      setToast({
        open: true,
        title: 'Gagal membuka dialog cetak',
        description: err?.message || 'Pastikan pop-up browser tidak diblokir.',
        tone: 'danger',
      });
    }
  }, [docDefinition, previewUrl]);

  const handleDownload = useCallback(async () => {
    if (!docDefinition || !previewUrl || isDownloading) return;
    setIsDownloading(true);
    try {
      await download(cloneReportDocForRender(docDefinition), filename);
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
  }, [docDefinition, previewUrl, filename, isDownloading]);

  const totalStudents =
    groups.reduce((sum, g) => sum + g.rows.length, 0) ||
    profilingData?.summary?.totalStudents ||
    kmeansData?.summary?.totalStudents ||
    0;
  const metaLine = formatReportMeta({ kmeans: kmeansData, admin, completedAt: kmeansCompletedAt });

  const combinedPdfError = logoError || buildError || pdfRuntimeError;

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
          <p className="font-mono">{metaLine}</p>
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
            isGenerating={!previewUrl}
            pdfError={combinedPdfError}
            onRetry={() => setPreviewNonce((n) => n + 1)}
            pageCount={groups.length}
            totalRows={totalStudents}
          />
          <ReportSidebarPanel
            groups={groups}
            filename={filename}
            onPrint={handlePrint}
            onDownload={handleDownload}
            isBusy={isDownloading}
            disabled={Boolean(combinedPdfError) || !previewUrl}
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
