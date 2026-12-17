import { ChevronDown } from 'lucide-react';
import { FEATURE_OPTIONS } from '../../../constants/kmeans';
import { formatAngka } from '../../../lib/format';
import MoversTable from './MoversTable';
import RiwayatStatusBadge from './RiwayatStatusBadge';

export default function IterationAccordion({ iteration, defaultOpen }) {
  const { number, moves, converged, avgDistance, centroidCount, movers } = iteration;
  const moved = formatAngka(moves, '--');
  const steps = [
    ['Jarak siswa → centroid', `Euclidean, ${FEATURE_OPTIONS.length} fitur ternormalisasi`, avgDistance == null ? '--' : `${avgDistance} jarak`],
    ['Penempatan cluster', 'Setiap siswa ke centroid terdekat', `perpindahan: ${moved} siswa`],
    ['Update centroid', 'Rata-rata anggota per cluster', `${formatAngka(centroidCount, '--')} centroid baru`],
    ['Cek konvergensi', 'Perpindahan = 0?', converged ? 'Ya (0 = 0)' : `Tidak (${moved} > 0)`],
  ];

  return (
    <details open={defaultOpen} className="group rounded-lg border border-line bg-card">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-2 rounded-lg px-4 py-3 text-sm hover:bg-page focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
        <ChevronDown size={16} className="-rotate-90 text-muted group-open:rotate-0" aria-hidden="true" />
        <span className="font-semibold">Iterasi {number}</span>
        <span className="mr-auto text-muted">perpindahan: <span className="font-mono text-ink">{moved}</span> siswa</span>
        <RiwayatStatusBadge label={converged ? 'Konvergen' : 'Proses'} />
      </summary>
      <div className="space-y-4 border-t border-line px-4 py-4">
        <div className="overflow-x-auto rounded-md border border-line">
          <table className="w-full min-w-96 text-left text-sm" aria-label={`Langkah iterasi ${number}`}>
            <thead className="bg-page text-xs text-muted">
              <tr>{['LANGKAH', 'PERHITUNGAN', 'HASIL'].map((label) => <th key={label} scope="col" className="px-3 py-2">{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {steps.map(([step, calculation, result]) => (
                <tr key={step}>
                  <th scope="row" className="px-3 py-2 font-medium">{step}</th>
                  <td className="px-3 py-2 text-muted">{calculation}</td>
                  <td className="px-3 py-2 font-mono">{result}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <MoversTable moves={moves} movers={movers} />
      </div>
    </details>
  );
}
