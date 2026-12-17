import { History } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonVariants } from '../../../components/ui/Button';

const copy = {
  kmeans: ['Belum ada riwayat clustering', 'Buka K-Means & Visualisasi', '/kmeans'],
  preprocessing: ['Belum ada riwayat preprocessing', 'Buka Preprocessing', '/preprocessing'],
  profiling: ['Belum ada riwayat profiling', 'Buka Profiling & Rekomendasi', '/profiling'],
};

export default function RiwayatEmptyState({ tab, allPeriods }) {
  const [title, cta, to] = copy[tab];
  return (
    <div className="flex flex-col items-center border-t border-line px-4 py-14 text-center">
      <span className="mb-4 flex size-12 items-center justify-center rounded-full bg-brand-tint text-brand">
        <History size={24} aria-hidden="true" />
      </span>
      <h3 className="font-semibold text-ink">{title}{allPeriods ? '' : ' pada periode ini'}</h3>
      <p className="mt-1 text-sm text-muted">Run yang selesai akan muncul di sini.</p>
      <Link to={to} className={buttonVariants({ className: 'mt-5 text-center' })}>{cta}</Link>
    </div>
  );
}
