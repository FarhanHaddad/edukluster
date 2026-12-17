import Button from '../../../components/ui/Button';
import { displayTime, formatAngka } from '../../../lib/format';
import RiwayatStatusBadge from './RiwayatStatusBadge';

const count = (value) => formatAngka(value, '--');
const base = [
  ['RUN', 'label', null, 'font-mono font-semibold'],
  ['PERIODE', 'periodeLabel'],
  ['WAKTU EKSEKUSI', 'completedAt', (r) => displayTime(r.completedAt, r.startedAt, r.createdAt), 'font-mono'],
  ['ADMIN', 'adminUsername'],
];
const status = ['STATUS', 'statusLabel', (r) => <RiwayatStatusBadge label={r.statusLabel} />];
const columns = {
  kmeans: [
    ...base,
    ['ITERASI', 'totalIterations', (r) => count(r.totalIterations), 'font-mono'],
    ['DBI', 'dbiScore', null, 'font-mono'],
    ['SISWA', 'totalStudents', (r) => count(r.totalStudents), 'font-mono'],
    status,
    ['AKSI', 'action', (r, onDetail) => (
      <Button variant="outline" className="h-8 px-2.5 text-xs" onClick={(event) => onDetail(r, event.currentTarget)}>
        Lihat Detail<span className="sr-only"> run {r.label} periode {r.periodeLabel}</span>
      </Button>
    )],
  ],
  preprocessing: [...base, ['METODE IMPUTASI', 'imputationMethod'], ['TAHAPAN', 'stages', null, 'font-mono'], status],
  profiling: [
    ...base,
    ['TOTAL CLUSTER', 'totalClusters', (r) => count(r.totalClusters), 'font-mono'],
    ['SISWA TERPROFIL', 'totalStudents', (r) => count(r.totalStudents), 'font-mono'],
    ['FALLBACK', 'fallbackCount', (r) => count(r.fallbackCount), 'font-mono'],
    status,
  ],
};

export default function RiwayatTable({ tab, rows, onDetail }) {
  const selected = columns[tab];
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby="riwayat-table-heading">
      <table className="w-full whitespace-nowrap text-left text-sm text-ink">
        <thead className="border-y border-line bg-page text-xs font-semibold tracking-wide text-muted">
          <tr>{selected.map(([title, id]) => <th key={id} scope="col" className="px-4 py-3">{title}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => (
            <tr key={row.runId} className="hover:bg-page">
              {selected.map(([, id, render, className]) => (
                <td key={id} className={`px-4 py-3 ${className ?? ''}`}>
                  {render ? render(row, onDetail) : row[id] ?? '--'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
