import { useState, useMemo, useEffect } from 'react';
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { KELAS_OPTIONS } from '../../../lib/constants';
import { getClusterColor, getClusterNumber } from '../profilingUtils';

const PAGE_SIZE = 10;

export default function RecommendationTable({ recommendations = [] }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCluster, setFilterCluster] = useState('all');
  const [filterKelas, setFilterKelas] = useState('all');
  const [sortBy, setSortBy] = useState('nis');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterCluster, filterKelas, sortBy]);

  const clusterOptions = useMemo(() => {
    const unique = [...new Set(recommendations.map((r) => r.cluster).filter(Boolean))];
    return unique.sort((a, b) => getClusterNumber(a) - getClusterNumber(b));
  }, [recommendations]);

  const kelasOptions = useMemo(() => {
    const set = new Set(KELAS_OPTIONS);
    for (const r of recommendations) {
      if (r.kelas) set.add(r.kelas);
    }
    return [...set];
  }, [recommendations]);

  const filteredData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return recommendations.filter((row) => {
      if (filterCluster !== 'all' && row.cluster !== filterCluster) {
        return false;
      }
      if (filterKelas !== 'all' && row.kelas !== filterKelas) {
        return false;
      }
      if (q) {
        const namaMatch = String(row.nama ?? '').toLowerCase().includes(q);
        const nisMatch = String(row.nis ?? '').toLowerCase().startsWith(q);
        if (!namaMatch && !nisMatch) return false;
      }
      return true;
    });
  }, [recommendations, searchQuery, filterCluster, filterKelas]);

  const sortedData = useMemo(() => {
    const list = [...filteredData];
    list.sort((a, b) => {
      if (sortBy === 'nama') {
        return String(a.nama ?? '').localeCompare(String(b.nama ?? ''), 'id');
      }
      if (sortBy === 'cluster') {
        const diff = getClusterNumber(a.cluster) - getClusterNumber(b.cluster);
        if (diff !== 0) return diff;
        return String(a.nis ?? '').localeCompare(String(b.nis ?? ''), undefined, { numeric: true });
      }
      if (sortBy === 'bobotPrioritas') {
        const diff = Number(b.bobotPrioritas ?? 0) - Number(a.bobotPrioritas ?? 0);
        if (diff !== 0) return diff;
        return String(a.nis ?? '').localeCompare(String(b.nis ?? ''), undefined, { numeric: true });
      }
      if (sortBy === 'bobotAlternatif') {
        const diff = Number(b.bobotAlternatif ?? 0) - Number(a.bobotAlternatif ?? 0);
        if (diff !== 0) return diff;
        return String(a.nis ?? '').localeCompare(String(b.nis ?? ''), undefined, { numeric: true });
      }
      // default: nis
      return String(a.nis ?? '').localeCompare(String(b.nis ?? ''), undefined, { numeric: true });
    });
    return list;
  }, [filteredData, sortBy]);

  const totalFiltered = sortedData.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const startIndex = (safePage - 1) * PAGE_SIZE;
  const pageData = sortedData.slice(startIndex, startIndex + PAGE_SIZE);

  const startDisplay = totalFiltered === 0 ? 0 : startIndex + 1;
  const endDisplay = Math.min(startIndex + PAGE_SIZE, totalFiltered);

  const getPageNumbers = () => {
    const pages = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (safePage > 3) pages.push('...');
      const start = Math.max(2, safePage - 1);
      const end = Math.min(totalPages - 1, safePage + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (safePage < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }
    return pages;
  };

  return (
    <div className="space-y-4">
      {/* Toolbar 2 baris sesuai frame 9C/9D */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-ink">Rekomendasi Jurusan per Siswa</h2>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama atau NIS siswa..."
              aria-label="Cari nama atau NIS siswa"
              className="h-10 w-full rounded-lg border border-line bg-input pl-9 pr-3 text-sm text-ink placeholder:text-faint shadow-sm focus:border-brand focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="profiling-filter-cluster"
              className="text-xs font-semibold uppercase tracking-[0.04em] text-muted"
            >
              FILTER CLUSTER
            </label>
            <select
              id="profiling-filter-cluster"
              value={filterCluster}
              onChange={(e) => setFilterCluster(e.target.value)}
              className="h-10 rounded-lg border border-line bg-input px-3 text-xs font-medium text-ink shadow-sm focus:border-brand focus:outline-none cursor-pointer"
            >
              <option value="all">Semua Cluster</option>
              {clusterOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="profiling-filter-kelas"
              className="text-xs font-semibold uppercase tracking-[0.04em] text-muted"
            >
              FILTER KELAS
            </label>
            <select
              id="profiling-filter-kelas"
              value={filterKelas}
              onChange={(e) => setFilterKelas(e.target.value)}
              className="h-10 rounded-lg border border-line bg-input px-3 text-xs font-medium text-ink shadow-sm focus:border-brand focus:outline-none cursor-pointer"
            >
              <option value="all">Semua Kelas</option>
              {kelasOptions.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="profiling-sort-by"
              className="text-xs font-semibold uppercase tracking-[0.04em] text-muted"
            >
              URUTKAN
            </label>
            <select
              id="profiling-sort-by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="h-10 rounded-lg border border-line bg-input px-3 text-xs font-medium text-ink shadow-sm focus:border-brand focus:outline-none cursor-pointer"
            >
              <option value="nis">NIS (default)</option>
              <option value="nama">Nama Siswa</option>
              <option value="cluster">Cluster</option>
              <option value="bobotPrioritas">Bobot Prioritas</option>
              <option value="bobotAlternatif">Bobot Alternatif</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tabel 8 kolom */}
      <div className="overflow-hidden rounded-lg border border-line">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-elevated">
                <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-[0.04em] text-muted">
                  NIS
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-[0.04em] text-muted">
                  NAMA SISWA
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-[0.04em] text-muted">
                  KELAS
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-[0.04em] text-muted">
                  CLUSTER
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-[0.04em] text-muted">
                  REK. PRIORITAS
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-[0.04em] text-muted">
                  BOBOT
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-[0.04em] text-muted">
                  REK. ALTERNATIF
                </th>
                <th className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-[0.04em] text-muted">
                  BOBOT
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line bg-card text-ink">
              {pageData.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-muted">
                    Tidak ada data siswa yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                pageData.map((row) => {
                  const paletteColor = getClusterColor(row.cluster);
                  return (
                    <tr
                      key={row.siswaPeriodeId ?? row.nis}
                      className="transition-colors hover:bg-page"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-ink">
                        {row.nis}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-ink">
                        {row.nama}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-ink">
                        {row.kelas}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className="inline-flex items-center justify-center rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold"
                          style={{
                            backgroundColor: `${paletteColor}15`,
                            color: paletteColor,
                            border: `1px solid ${paletteColor}40`,
                          }}
                        >
                          {row.cluster}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-ink">
                        {row.jurusanPrioritas}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-ink">
                        {row.bobotPrioritas}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-ink">
                        {row.jurusanAlternatif}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-ink">
                        {row.bobotAlternatif}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination */}
        <div className="flex flex-col items-center justify-between gap-3 border-t border-line bg-card px-4 py-3 text-xs text-muted sm:flex-row">
          <div>
            Menampilkan{' '}
            <span className="font-mono font-semibold text-ink">
              {startDisplay}-{endDisplay}
            </span>{' '}
            dari <span className="font-mono font-semibold text-ink">{totalFiltered}</span> siswa
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-card px-2.5 font-medium text-ink transition-colors hover:bg-page disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft size={14} aria-hidden="true" />
              <span className="hidden sm:inline">Sebelumnya</span>
            </button>

            {getPageNumbers().map((p, idx) => {
              if (p === '...') {
                return (
                  <span key={`ellipsis-${idx}`} className="select-none px-1.5 text-muted">
                    ...
                  </span>
                );
              }
              const isActive = p === safePage;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setCurrentPage(p)}
                  className={
                    isActive
                      ? 'flex h-8 min-w-8 items-center justify-center rounded-lg bg-brand px-2 font-mono text-xs font-semibold text-on-brand transition-colors cursor-pointer'
                      : 'flex h-8 min-w-8 items-center justify-center rounded-lg border border-line bg-card px-2 font-mono text-xs font-medium text-ink transition-colors hover:bg-page cursor-pointer'
                  }
                >
                  {p}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages || totalFiltered === 0}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-card px-2.5 font-medium text-ink transition-colors hover:bg-page disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
            >
              <span className="hidden sm:inline">Selanjutnya</span>
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
