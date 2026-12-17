import { useRef, useState } from 'react';
import PageHeader from '../../components/domain/PageHeader';
import PeriodChip from '../../components/domain/PeriodChip';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import usePeriodes from '../../hooks/usePeriodes';
import { useRiwayat } from '../../hooks/useRiwayat';
import DetailRunModal from './components/DetailRunModal';
import RiwayatEmptyState from './components/RiwayatEmptyState';
import RiwayatPagination from './components/RiwayatPagination';
import RiwayatStatCards from './components/RiwayatStatCards';
import RiwayatTable from './components/RiwayatTable';
import RiwayatTabs, { RIWAYAT_TABS } from './components/RiwayatTabs';

function LoadError({ message, onRetry }) {
  return (
    <div role="alert" className="space-y-3 p-4">
      <p className="text-sm text-danger-text">{message}</p>
      <Button variant="outline" onClick={onRetry}>Coba Lagi</Button>
    </div>
  );
}

function HistoryContent({ periods, activePeriodeId }) {
  const history = useRiwayat(activePeriodeId);
  const [selection, setSelection] = useState(null);
  const trigger = useRef(null);
  const { tab, periodeId, rows, summary, pagination, isLoading, error } = history;
  const tabName = RIWAYAT_TABS.find(({ id }) => id === tab).name;

  function showDetail(row, button) {
    trigger.current = button;
    setSelection({ runId: row.runId, label: row.label, periodeId: row.periodeId });
  }

  function closeDetail() {
    setSelection(null);
    trigger.current?.focus();
  }

  return (
    <>
      <RiwayatStatCards summary={summary} />
      <RiwayatTabs activeTab={tab} onChange={history.setTab} />
      <Card as="section" id="riwayat-panel" role="tabpanel" aria-labelledby={`riwayat-tab-${tab}`} aria-busy={isLoading} padded={false}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
          <h2 id="riwayat-table-heading" className="text-sm font-semibold text-ink">Riwayat Eksekusi {tabName}</h2>
          <label className="flex flex-wrap items-center gap-2 text-sm text-muted">
            Periode
            <select
              className="h-10 max-w-full rounded-lg border border-line-strong bg-input px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-brand"
              value={periodeId}
              onChange={(event) => history.setPeriodeId(event.target.value === 'all' ? 'all' : Number(event.target.value))}
            >
              {periods.map(({ id, namaPeriode }) => <option value={id} key={id}>{namaPeriode}</option>)}
              <option value="all">Semua Periode</option>
            </select>
          </label>
        </div>
        {isLoading ? (
          <p role="status" className="border-t border-line p-4 text-sm text-muted">Memuat riwayat...</p>
        ) : error || !Array.isArray(rows) || !pagination || !summary ? (
          <LoadError message={error?.response?.data?.message ?? 'Riwayat tidak dapat dimuat.'} onRetry={history.refetch} />
        ) : (
          <>
            {rows.length > 0 ? (
              <RiwayatTable tab={tab} rows={rows} onDetail={showDetail} />
            ) : pagination.totalRows > 0 ? (
              <p className="border-t border-line p-4 text-sm text-muted">Tidak ada run pada halaman ini.</p>
            ) : (
              <RiwayatEmptyState tab={tab} allPeriods={periodeId === 'all'} />
            )}
            {pagination.totalRows > 0 && <RiwayatPagination pagination={pagination} onPageChange={history.setPage} />}
          </>
        )}
      </Card>
      {selection && <DetailRunModal key={selection.runId} selection={selection} onClose={closeDetail} />}
    </>
  );
}

export default function RiwayatPage() {
  const periods = usePeriodes();
  const items = periods.data?.items ?? [];
  const active = items.find(({ status }) => status === 'AKTIF');

  return (
    <div className="space-y-5">
      <PageHeader title="Riwayat" description="Jejak eksekusi K-Means, preprocessing, dan profiling." periodChip={<PeriodChip namaPeriode={active?.namaPeriode} />} />
      {periods.isPending ? (
        <Card role="status" className="text-sm text-muted">Memuat periode...</Card>
      ) : periods.isError && !periods.data ? (
        <Card padded={false}><LoadError message="Periode tidak dapat dimuat." onRetry={periods.refetch} /></Card>
      ) : (
        <HistoryContent periods={items} activePeriodeId={active?.id} />
      )}
    </div>
  );
}
