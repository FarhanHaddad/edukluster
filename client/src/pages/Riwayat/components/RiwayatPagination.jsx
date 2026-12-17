import { ChevronLeft, ChevronRight } from 'lucide-react';
import Button from '../../../components/ui/Button';
import { formatAngka } from '../../../lib/format';

export default function RiwayatPagination({ pagination, onPageChange }) {
  const { page, pageSize, totalRows, totalPages } = pagination;
  const end = Math.min(page * pageSize, totalRows);
  const start = page > totalPages ? 0 : (page - 1) * pageSize + 1;
  return (
    <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
      <p className="text-sm text-muted">
        Menampilkan <span className="font-mono text-ink">{formatAngka(start)}–{formatAngka(start ? end : 0)}</span> dari{' '}
        <span className="font-mono text-ink">{formatAngka(totalRows)}</span> run
      </p>
      <nav aria-label="Halaman riwayat" className="flex items-center gap-2">
        <Button variant="outline" size="icon" disabled={page <= 1} onClick={() => onPageChange(Math.min(page - 1, Math.max(totalPages, 1)))} aria-label="Halaman sebelumnya">
          <ChevronLeft size={16} aria-hidden="true" />
        </Button>
        <span className="px-1 font-mono text-sm text-ink" aria-current="page">{page} / {Math.max(totalPages, 1)}</span>
        <Button variant="outline" size="icon" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} aria-label="Halaman selanjutnya">
          <ChevronRight size={16} aria-hidden="true" />
        </Button>
      </nav>
    </footer>
  );
}
