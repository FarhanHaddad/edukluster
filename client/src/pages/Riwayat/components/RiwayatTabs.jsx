import { cn } from '../../../lib/utils';

export const RIWAYAT_TABS = [
  { id: 'kmeans', label: 'Riwayat K-Means', name: 'K-Means' },
  { id: 'preprocessing', label: 'Riwayat Preprocessing', name: 'Preprocessing' },
  { id: 'profiling', label: 'Riwayat Profiling', name: 'Profiling' },
];

export default function RiwayatTabs({ activeTab, onChange }) {
  function onKeyDown(event, index) {
    const last = RIWAYAT_TABS.length - 1;
    const nextIndex = {
      ArrowLeft: index === 0 ? last : index - 1,
      ArrowRight: index === last ? 0 : index + 1,
      Home: 0,
      End: last,
    }[event.key];
    if (nextIndex === undefined) return;
    event.preventDefault();
    const next = RIWAYAT_TABS[nextIndex].id;
    onChange(next);
    document.getElementById(`riwayat-tab-${next}`)?.focus();
  }

  return (
    <div role="tablist" aria-label="Jenis riwayat" className="flex gap-5 overflow-x-auto border-b border-line sm:gap-8">
      {RIWAYAT_TABS.map(({ id, label }, index) => (
        <button
          key={id}
          id={`riwayat-tab-${id}`}
          type="button"
          role="tab"
          aria-selected={id === activeTab}
          aria-controls="riwayat-panel"
          tabIndex={id === activeTab ? 0 : -1}
          onClick={() => onChange(id)}
          onKeyDown={(event) => onKeyDown(event, index)}
          className={cn(
            'whitespace-nowrap border-b-2 px-1 py-3 text-sm font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand',
            id === activeTab ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-ink',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
