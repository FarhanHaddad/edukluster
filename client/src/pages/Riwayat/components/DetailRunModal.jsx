import { X } from 'lucide-react';
import Button from '../../../components/ui/Button';
import Dialog from '../../../components/ui/Dialog';
import { useRiwayatDetail } from '../../../hooks/useRiwayat';
import { displayTime, formatAngka } from '../../../lib/format';
import IterationAccordion from './IterationAccordion';

const timeOf = (run) => displayTime(run?.completedAt, run?.startedAt, run?.createdAt);
const count = (value) => formatAngka(value, '--');

export default function DetailRunModal({ selection, onClose }) {
  const detail = useRiwayatDetail(selection.runId, selection.periodeId);
  const { run, iterations } = detail.data ?? {};
  const source = run?.sourcePreprocessing;
  const audit = Array.isArray(iterations) ? iterations : [];
  const initial = audit.find((iteration) => iteration.number === 0);
  const invalidIteration = audit.find(({ number, moves, movers }) => (
    !Array.isArray(movers) || movers.length !== moves ||
    (number === 0 && run?.totalStudents > 0 && movers.length === 0)
  ));

  return (
    <Dialog open onClose={onClose} labelledBy="riwayat-detail-title" className="flex max-h-[90dvh] max-w-4xl flex-col overflow-hidden p-0">
      <header className="border-b border-line px-4 py-4 sm:px-6">
        <div className="flex items-start justify-between gap-3">
          <h2 id="riwayat-detail-title" className="text-lg font-semibold text-ink">Detail Run {run?.label ?? selection.label}</h2>
          <Button variant="outline" size="icon" className="size-8 shrink-0" onClick={onClose} aria-label="Tutup detail run">
            <X size={16} aria-hidden="true" />
          </Button>
        </div>
        {run && (
          <div className="mt-1 space-y-2 text-sm text-muted">
            <p><span className="font-mono">{timeOf(run)}</span> • oleh {run.adminUsername ?? '--'}</p>
            <ul className="flex flex-wrap gap-x-2 gap-y-1">
              {[
                `Periode ${run.periodeLabel ?? '--'}`,
                `K ${count(initial?.centroidCount ?? audit[0]?.centroidCount)}`,
                `Iterasi ${count(run.totalIterations)}`,
                `DBI ${run.dbiScore ?? '--'}`,
                `Siswa ${count(run.totalStudents)}`,
                `Sumber: Preprocessing run ${source?.label ?? '--'} (${timeOf(source)})`,
              ].map((value, index) => <li key={value}>{index > 0 && <span aria-hidden="true" className="mr-2">•</span>}{value}</li>)}
            </ul>
          </div>
        )}
      </header>
      <div className="min-h-0 space-y-3 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6" aria-busy={detail.isLoading}>
        {detail.isLoading ? (
          <p role="status" className="text-sm text-muted">Memuat detail run...</p>
        ) : detail.error || !run || !Array.isArray(iterations) || invalidIteration ? (
          <div role="alert" className="space-y-3">
            <p className="text-sm text-danger-text">
              {invalidIteration
                ? `Audit iterasi ${invalidIteration.number} tidak lengkap: data siswa yang berpindah tidak sesuai. Laporkan ke admin.`
                : detail.error?.response?.data?.message ?? 'Detail run tidak dapat dimuat.'}
            </p>
            <Button variant="outline" onClick={() => detail.refetch()}>Coba Lagi</Button>
          </div>
        ) : (
          <>
            <h3 className="text-sm font-semibold text-ink">Riwayat Iterasi (penuh)</h3>
            {iterations.length === 0 && <p className="text-sm text-muted">Tidak ada iterasi tersimpan.</p>}
            {iterations.map((iteration, index) => (
              <IterationAccordion key={iteration.number} iteration={iteration} defaultOpen={index === 0} />
            ))}
          </>
        )}
      </div>
      <footer className="flex justify-end border-t border-line px-4 py-3 sm:px-6">
        <Button variant="outline" onClick={onClose}>Tutup</Button>
      </footer>
    </Dialog>
  );
}
