import { Activity, Clock, History, User } from 'lucide-react';
import Card from '../../../components/ui/Card';
import { displayTime, formatAngka } from '../../../lib/format';
import RiwayatStatusBadge from './RiwayatStatusBadge';

export default function RiwayatStatCards({ summary }) {
  const hasRuns = summary?.totalRun > 0;
  const cards = [
    { label: 'TOTAL RUN', icon: History, value: hasRuns ? formatAngka(summary.totalRun) : '--', mono: true },
    { label: 'RUN TERAKHIR', icon: Clock, value: hasRuns ? displayTime(summary.lastRunAt) : '--', mono: true },
    { label: 'EKSEKUTOR', icon: User, value: hasRuns ? summary.lastExecutor ?? '--' : '--' },
    { label: 'STATUS', icon: Activity, value: <RiwayatStatusBadge label={hasRuns ? summary.statusLabel : summary ? 'Belum ada run' : '--'} /> },
  ];

  return (
    <dl aria-label="Ringkasan riwayat" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
      {cards.map(({ label, icon: Icon, value, mono }) => (
        <Card key={label} padded={false} className="min-w-0 space-y-3 p-3 sm:p-4">
          <dt className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-brand-tint text-brand">
              <Icon size={16} aria-hidden="true" />
            </span>
            {label}
          </dt>
          <dd className={mono ? 'break-words font-mono text-sm font-semibold text-ink' : 'break-words text-sm font-semibold text-ink'}>{value}</dd>
        </Card>
      ))}
    </dl>
  );
}
