import { getClusterColor } from '../profilingUtils';
import { cn } from '../../../lib/utils';

export default function ClusterPicker({
  profiles = [],
  clusterCounts = {},
  selectedCluster,
  onSelectCluster,
}) {
  return (
    <div>
      <span className="mb-3 block text-xs font-semibold uppercase tracking-[0.04em] text-muted">
        PILIH CLUSTER
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {profiles.map((profile) => {
          const code = profile.cluster;
          const count = clusterCounts[code] ?? 0;
          const color = getClusterColor(code);
          const isSelected = selectedCluster === code;

          return (
            <button
              key={code}
              type="button"
              onClick={() => onSelectCluster(code)}
              aria-pressed={isSelected}
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40',
                isSelected ? 'shadow-sm' : 'border-line bg-card hover:bg-page'
              )}
              style={
                isSelected
                  ? {
                      backgroundColor: color,
                      borderColor: color,
                      color: '#FFFFFF',
                    }
                  : {
                      color,
                    }
              }
            >
              <span>{code}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
