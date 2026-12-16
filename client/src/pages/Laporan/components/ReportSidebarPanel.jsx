import { CheckCircle2, FileText, Printer, Download, Loader2 } from 'lucide-react';
import Card from '../../../components/ui/Card';
import Button from '../../../components/ui/Button';
import { REPORT_META } from '../../../constants/report';

export default function ReportSidebarPanel({
  groups = [],
  filename,
  onPrint,
  onDownload,
  isBusy,
  disabled,
}) {
  return (
    <section className="flex flex-col">
      <Card className="space-y-6 p-6">
        <div className="space-y-3">
          <span className="block text-xs font-semibold uppercase tracking-[0.04em] text-muted">
            ISI LAPORAN (PDF)
          </span>
          <div className="space-y-3">
            {groups.map((group, idx) => (
              <div key={group.kelas} className="flex items-start gap-2.5">
                <CheckCircle2
                  size={16}
                  className="mt-0.5 shrink-0 text-success"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium leading-5 text-ink">
                    Halaman {idx + 1} — Kelas {group.kelas}
                  </p>
                  <p className="mt-0.5 text-xs leading-4 text-muted">
                    <span className="font-mono">{group.rows.length}</span> siswa • NIS, Nama,
                    Cluster, Distance, Prioritas &amp; Alternatif
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-line" />

        <div className="space-y-2.5">
          <span className="block text-xs font-semibold uppercase tracking-[0.04em] text-muted">
            URUTAN &amp; WARNA BARIS
          </span>
          <p className="text-xs leading-4 text-muted">{REPORT_META.orderNote}</p>
          <div className="flex flex-wrap gap-2 pt-1">
            {groups.map((group) => {
              const tint = REPORT_META.classRowTints[group.kelas] ?? {
                fill: '#F4F4F5',
                border: '#D4D4D8',
              };
              return (
                <div
                  key={group.kelas}
                  className="flex items-center gap-1.5 rounded-md border border-line bg-page px-2.5 py-1 text-xs font-medium text-ink"
                >
                  <span
                    className="size-3 shrink-0 rounded-sm"
                    style={{
                      backgroundColor: tint.fill,
                      border: `1px solid ${tint.border}`,
                    }}
                    aria-hidden="true"
                  />
                  <span>{group.kelas}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="border-t border-line" />

        <div className="space-y-2">
          <span className="block text-xs font-semibold uppercase tracking-[0.04em] text-muted">
            NAMA FILE
          </span>
          <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-input px-3 py-2 font-mono text-xs text-ink">
            <span className="min-w-0 break-all">{filename}</span>
            <FileText size={15} className="shrink-0 text-faint" aria-hidden="true" />
          </div>
        </div>

        <div className="flex items-center gap-3 pt-1">
          <Button
            variant="outline"
            className="flex-1"
            onClick={onPrint}
            disabled={disabled || isBusy}
          >
            <Printer size={16} aria-hidden="true" />
            <span>Cetak PDF</span>
          </Button>
          <Button
            variant="solid"
            className="flex-1"
            onClick={onDownload}
            disabled={disabled || isBusy}
          >
            {isBusy ? (
              <>
                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                <span>Mengunduh...</span>
              </>
            ) : (
              <>
                <Download size={16} aria-hidden="true" />
                <span>Unduh PDF</span>
              </>
            )}
          </Button>
        </div>

        <p className="text-xs leading-5 text-muted">{REPORT_META.pdfNote}</p>
      </Card>
    </section>
  );
}
