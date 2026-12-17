import { useId } from 'react';
import { formatAngka } from '../../../lib/format';

const clusterLabel = (code) => code == null ? '--' : `C${code + 1}`;

export default function MoversTable({ moves, movers }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="space-y-2">
      <h4 id={headingId} className="text-xs font-semibold tracking-wide text-muted">
        SISWA YANG BERPINDAH ({formatAngka(moves)})
      </h4>
      {movers.length === 0 ? (
        <p className="text-sm text-muted">Tidak ada siswa yang berpindah.</p>
      ) : (
        <div tabIndex={0} role="region" aria-labelledby={headingId} className="max-h-56 overflow-auto rounded-md border border-line">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-page text-xs text-muted">
              <tr>
                <th scope="col" className="px-3 py-2">NIS</th>
                <th scope="col" className="px-3 py-2">NAMA SISWA</th>
                <th scope="col" className="px-3 py-2">PERPINDAHAN</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line bg-card">
              {movers.map(({ nis, nama, fromCluster, toCluster }) => (
                <tr key={nis}>
                  <td className="px-3 py-2 font-mono">{nis}</td>
                  <td className="px-3 py-2">{nama}</td>
                  <td className="whitespace-nowrap px-3 py-2 font-mono">
                    {fromCluster === null ? 'AWAL' : clusterLabel(fromCluster)} → {clusterLabel(toCluster)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
