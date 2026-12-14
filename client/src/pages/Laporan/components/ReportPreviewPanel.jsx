import { Loader2, RefreshCw } from 'lucide-react';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import InfoBanner from '../../../components/domain/InfoBanner';

export default function ReportPreviewPanel({
  iframeRef,
  previewUrl,
  isGenerating,
  pdfError,
  onRetry,
  pageCount,
  totalRows,
}) {
  return (
    <section className="flex flex-col">
      <span className="mb-3 text-xs font-semibold uppercase tracking-[0.04em] text-muted">
        PRATINJAU DOKUMEN
      </span>

      <Card className="p-4 sm:p-5">
        {pdfError ? (
          <div className="space-y-4 py-10 text-center">
            <InfoBanner>{pdfError}</InfoBanner>
            <div className="flex justify-center">
              <Button variant="outline" onClick={onRetry}>
                <RefreshCw size={16} aria-hidden="true" />
                <span>Muat Ulang Pratinjau</span>
              </Button>
            </div>
          </div>
        ) : isGenerating || !previewUrl ? (
          <div className="flex h-[680px] flex-col items-center justify-center gap-2 rounded-lg border border-line bg-page text-sm text-muted">
            <Loader2 size={20} className="animate-spin text-brand" aria-hidden="true" />
            <span>Menyiapkan pratinjau PDF...</span>
          </div>
        ) : (
          <iframe
            ref={iframeRef}
            src={previewUrl}
            title="Pratinjau Laporan PDF"
            className="h-[680px] w-full rounded-lg border border-line bg-page"
          />
        )}
      </Card>

      <div className="mt-3 inline-flex items-center gap-2 self-start rounded-full border border-line bg-card px-3.5 py-1.5 font-mono text-xs text-muted shadow-sm">
        <span className="size-1.5 rounded-full bg-brand" aria-hidden="true" />
        <span>
          {pageCount} halaman • {totalRows} baris • A4
        </span>
      </div>
    </section>
  );
}
