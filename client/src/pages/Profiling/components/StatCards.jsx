import Card from '../../../components/ui/Card';
import Badge from '../../../components/ui/Badge';

/**
 * 4 KPI stat cards untuk Screen 9 Profiling & Rekomendasi:
 * CLUSTER | SISWA TERPROFIL | BOBOT | STATUS chip.
 */
export default function StatCards({ profilingData, isReady }) {
  const clusterCount = isReady ? (profilingData?.summary?.totalClusters ?? 10) : 10;
  const studentCount = isReady ? (profilingData?.summary?.totalStudents ?? '—') : '—';

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card className="flex flex-col justify-between gap-2 p-5">
        <span className="text-xs font-semibold uppercase tracking-[0.04em] text-muted">
          CLUSTER
        </span>
        <span className="font-mono text-[28px] font-semibold leading-8 tracking-[-0.02em] text-ink">
          {clusterCount}
        </span>
      </Card>

      <Card className="flex flex-col justify-between gap-2 p-5">
        <span className="text-xs font-semibold uppercase tracking-[0.04em] text-muted">
          SISWA TERPROFIL
        </span>
        <span className="font-mono text-[28px] font-semibold leading-8 tracking-[-0.02em] text-ink">
          {studentCount}
        </span>
      </Card>

      <Card className="flex flex-col justify-between gap-2 p-5">
        <span className="text-xs font-semibold uppercase tracking-[0.04em] text-muted">
          BOBOT
        </span>
        <span className="font-mono text-lg font-semibold leading-7 text-ink">
          0.6 / 0.2 / 0.2
        </span>
      </Card>

      <Card className="flex flex-col justify-between gap-2 p-5">
        <span className="text-xs font-semibold uppercase tracking-[0.04em] text-muted">
          STATUS
        </span>
        <div className="flex items-center">
          <Badge tone={isReady ? 'success' : 'neutral'}>
            {isReady ? 'Profil siap' : 'Belum ada profil'}
          </Badge>
        </div>
      </Card>
    </div>
  );
}
