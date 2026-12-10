import { cn } from '../../../lib/utils';

const TABS = [
  { id: 'profil', label: 'Profil Cluster' },
  { id: 'rekomendasi', label: 'Rekomendasi Siswa' },
];

export default function ProfilingTabs({ activeTab, onSelectTab }) {
  return (
    <div className="border-b border-line">
      <nav className="-mb-px flex gap-6 overflow-x-auto" aria-label="Tab Profiling">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={cn(
                'whitespace-nowrap border-b-2 pb-3 text-sm transition-colors cursor-pointer focus-visible:outline-none',
                isActive
                  ? 'border-brand font-semibold text-brand'
                  : 'border-transparent font-medium text-muted hover:border-line-strong hover:text-ink'
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
