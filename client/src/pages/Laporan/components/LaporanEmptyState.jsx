import { FileText, Play, Loader2, ArrowRight, AlertTriangle } from 'lucide-react';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import InfoBanner from '../../../components/domain/InfoBanner';

/**
 * Empty state Screen 10 (frame 10A):
 * - 'empty-kmeans'    : K-Means belum COMPLETED -> CTA "Buka K-Means & Visualisasi"
 * - 'empty-profiling' : K-Means COMPLETED, profiling 404 -> CTA "Jalankan Profiling"
 * - R-PROF-14 (422 konselingManual): banner daftar cluster tanpa render parsial.
 */
export default function LaporanEmptyState({
  statusState,
  onNavigateKMeans,
  onRunProfiling,
  isRunning,
  actionError,
  konselingManual,
}) {
  const isKmeansPending = statusState === 'empty-kmeans';

  return (
    <Card className="space-y-4 p-6">
      {Array.isArray(konselingManual) && konselingManual.length > 0 ? (
        <div
          role="alert"
          className="rounded-lg border border-warning/40 bg-warning-tint p-4 text-sm text-ink"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
            <div className="space-y-2">
              <p className="font-semibold text-ink">
                {actionError || 'Profiling membutuhkan konseling manual (R-PROF-14).'}
              </p>
              <ul className="list-disc space-y-1 pl-5 text-xs text-muted">
                {konselingManual.map((item) => (
                  <li key={item.cluster}>
                    <span className="font-mono font-semibold text-ink">{item.cluster}</span>
                    {': '}
                    <span>{item.alasan}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : actionError ? (
        <InfoBanner>{actionError}</InfoBanner>
      ) : null}

      <div className="flex flex-col items-center justify-center px-4 py-16 text-center">
        <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-chip-bg text-muted">
          <FileText size={28} aria-hidden="true" />
        </div>
        <h2 className="text-base font-semibold leading-6 text-ink">
          Belum ada hasil untuk dilaporkan
        </h2>
        <p className="mt-2 max-w-md text-sm leading-5 text-muted">
          {isKmeansPending
            ? 'Jalankan K-Means terlebih dahulu untuk menghasilkan tabel laporan.'
            : 'Hasil K-Means sudah tersedia. Jalankan profiling untuk membentuk profil cluster dan rekomendasi jurusan siswa pada laporan.'}
        </p>
        <div className="mt-6">
          {isKmeansPending ? (
            <Button variant="solid" onClick={onNavigateKMeans}>
              <span>Buka K-Means &amp; Visualisasi</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Button>
          ) : (
            <Button variant="solid" onClick={onRunProfiling} disabled={isRunning}>
              {isRunning ? (
                <>
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                  <span>Memproses...</span>
                </>
              ) : (
                <>
                  <Play size={16} aria-hidden="true" />
                  <span>Jalankan Profiling</span>
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
