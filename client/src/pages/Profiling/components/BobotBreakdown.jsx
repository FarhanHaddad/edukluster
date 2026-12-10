import { useState } from 'react';
import { Info, ChevronDown, ChevronUp } from 'lucide-react';
import Badge from '../../../components/ui/Badge';
import { resolveBidangNama } from '../profilingUtils';

function BreakdownCard({ label, tone, recommendation, bidangNama }) {
  if (!recommendation) return null;

  const mapelName = recommendation.mapel?.nama ?? '—';
  const mapelValueStr = recommendation.mapel?.value ?? '0';
  const mapelNum = Number(mapelValueStr);
  const akademikContrib = Number.isFinite(mapelNum) ? (0.6 * mapelNum).toFixed(1) : '—';

  const nonAkadVal = Number(recommendation.nonAkademik ?? 0);
  const nonAkadContrib = Number.isFinite(nonAkadVal) ? (0.2 * nonAkadVal).toFixed(1) : '—';

  const minatVal = Number(recommendation.minat ?? 100);
  const minatContrib = Number.isFinite(minatVal) ? (0.2 * minatVal).toFixed(1) : '20.0';

  return (
    <div className="flex flex-col justify-between rounded-lg border border-line bg-card p-5 shadow-sm">
      <div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Badge tone={tone}>{label}</Badge>
          <span className="text-base font-semibold text-ink">
            {recommendation.jurusan ?? '—'}
          </span>
        </div>

        <div className="space-y-2.5 text-sm text-ink">
          <div className="flex items-center justify-between gap-3">
            <span>
              Akademik 60%{' '}
              <span className="text-xs text-muted">
                {mapelName}{' '}
                <span className="font-mono">{mapelValueStr}</span>
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1.5">
              <span className="text-muted">→</span>
              <span className="font-mono text-base font-semibold text-ink">
                {akademikContrib}
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span>
              Non-Akademik 20%{' '}
              <span className="text-xs text-muted">
                rata-rata <span className="font-mono">{nonAkadVal}</span>
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1.5">
              <span className="text-muted">→</span>
              <span className="font-mono text-base font-semibold text-ink">
                {nonAkadContrib}
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span>
              Minat 20%{' '}
              <span className="text-xs text-muted">
                Bidang {bidangNama} <span className="font-mono">{minatVal}</span>
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1.5">
              <span className="text-muted">→</span>
              <span className="font-mono text-base font-semibold text-ink">
                {minatContrib}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* BOBOT TOTAL = integer DARI API (DILARANG recompute dari baris pembulatan) */}
      <div className="mt-5 flex items-center justify-between rounded-lg border border-line bg-page p-3">
        <span className="text-xs font-semibold uppercase tracking-[0.04em] text-muted">
          BOBOT TOTAL
        </span>
        <span className="font-mono text-2xl font-bold text-ink">
          {recommendation.bobot ?? '—'}
        </span>
      </div>
    </div>
  );
}

const TIE_LABELS = [
  { key: 'bidang1', label: 'Tie Bidang 1 (Kondisi 1)' },
  { key: 'bidang2', label: 'Tie Bidang 2 (Kondisi 1)' },
  { key: 'jurusan1', label: 'Tie Jurusan 1 (Kondisi 2)' },
  { key: 'jurusan2', label: 'Tie Jurusan 2 (Kondisi 2)' },
];

function AuditPanel({ audit }) {
  const [expanded, setExpanded] = useState(false);

  if (!audit) return null;

  const tieFlags = audit.tieFlags ?? {};
  const hasAnyTie = Object.values(tieFlags).some(Boolean);
  const hasFallback = Boolean(audit.fallback_flag);

  return (
    <div className="rounded-lg border border-line bg-page">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium text-ink transition-colors hover:bg-card cursor-pointer rounded-lg"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span>Audit Tie-Break &amp; Fallback</span>
          {hasAnyTie ? <Badge tone="warning">Tie-Break Aktif</Badge> : null}
          {hasFallback ? (
            <Badge tone="info">Fallback {audit.fallbackLangkah ?? ''}</Badge>
          ) : null}
          {!hasAnyTie && !hasFallback ? (
            <Badge tone="neutral">Tanpa Tie / Fallback</Badge>
          ) : null}
        </div>
        {expanded ? (
          <ChevronUp size={16} className="shrink-0 text-muted" aria-hidden="true" />
        ) : (
          <ChevronDown size={16} className="shrink-0 text-muted" aria-hidden="true" />
        )}
      </button>

      {expanded ? (
        <div className="space-y-4 border-t border-line px-4 py-4 text-xs text-ink">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {TIE_LABELS.map(({ key, label }) => {
              const active = Boolean(tieFlags[key]);
              return (
                <div
                  key={key}
                  className="flex items-center justify-between gap-2 rounded-lg border border-line bg-card px-3 py-2"
                >
                  <span className="text-muted">{label}</span>
                  <Badge tone={active ? 'warning' : 'neutral'}>
                    {active ? 'Ya' : 'Tidak'}
                  </Badge>
                </div>
              );
            })}
            <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-card px-3 py-2">
              <span className="text-muted">Fallback (Kondisi 3)</span>
              <Badge tone={hasFallback ? 'info' : 'neutral'}>
                {hasFallback ? audit.fallbackLangkah || 'Ya' : 'Tidak'}
              </Badge>
            </div>
          </div>

          {hasFallback && audit.tabel4?.kondisi3 ? (
            <div className="rounded-lg border border-line bg-card p-3">
              <p className="font-semibold text-ink">
                Detail Fallback Langkah {audit.tabel4.kondisi3.langkah}
              </p>
              <p className="mt-1 text-muted">
                Jurusan 2 awal:{' '}
                <span className="font-medium text-ink">{audit.tabel4.nama}</span> → Hasil
                setelah Kondisi 3:{' '}
                <span className="font-medium text-ink">
                  {audit.tabel4.setelahKondisi3}
                </span>
              </p>
              {Array.isArray(audit.tabel4.kondisi3.audit) ? (
                <p className="mt-1 text-muted">
                  Kandidat D1: {audit.tabel4.kondisi3.audit.join(', ')}
                </p>
              ) : null}
              {Array.isArray(audit.tabel4.kondisi3.kandidatBidang) ? (
                <p className="mt-1 text-muted">
                  Kandidat Bidang D2:{' '}
                  <span className="font-mono">
                    {audit.tabel4.kondisi3.kandidatBidang.join(', ')}
                  </span>{' '}
                  (terpilih kode{' '}
                  <span className="font-mono font-semibold text-ink">
                    {audit.tabel4.kondisi3.bidangFallback}
                  </span>
                  )
                </p>
              ) : null}
            </div>
          ) : null}

          {audit.hitungBobot ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {['prioritas', 'alternatif'].map((side) => {
                const list = audit.hitungBobot[side]?.mapelKandidat ?? [];
                if (list.length === 0) return null;
                return (
                  <div key={side} className="rounded-lg border border-line bg-card p-3">
                    <p className="font-semibold uppercase tracking-wide text-muted">
                      Kandidat Mapel ({side})
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {list.map((k) => (
                        <span
                          key={k.name}
                          className="inline-flex items-center gap-1 rounded border border-line bg-page px-2 py-0.5 text-ink"
                        >
                          <span>{k.name}</span>
                          <span className="font-mono font-semibold">{k.value}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default function BobotBreakdown({ profile }) {
  if (!profile) return null;

  const rekPrioritas = profile.rekomendasiPrioritas;
  const rekAlternatif = profile.rekomendasiAlternatif;

  const bidang1Nama = resolveBidangNama(rekPrioritas?.bidangKode, profile.bidangPrioritas);
  const bidang2Nama = resolveBidangNama(rekAlternatif?.bidangKode, profile.bidangAlternatif);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold leading-5 text-ink">
          Perhitungan Bobot Rekomendasi
        </h3>
        <p className="mt-0.5 text-xs text-muted">
          Akademik 60% + Non-Akademik 20% + Minat 20%
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <BreakdownCard
          label="REKOMENDASI PRIORITAS"
          tone="success"
          recommendation={rekPrioritas}
          bidangNama={bidang1Nama}
        />
        <BreakdownCard
          label="ALTERNATIF"
          tone="info"
          recommendation={rekAlternatif}
          bidangNama={bidang2Nama}
        />
      </div>

      <div
        role="note"
        className="flex items-start gap-3 rounded-lg border border-info/30 bg-info-tint p-4"
      >
        <Info size={18} className="mt-0.5 shrink-0 text-info" aria-hidden="true" />
        <p className="text-sm leading-5 text-ink">
          Prioritas mengikuti modus Jurusan 1 cluster; Alternatif mengikuti modus Jurusan 2. Bobot
          dihitung terpisah per jurusan, sehingga bobot Alternatif dapat lebih tinggi dari Prioritas.
        </p>
      </div>

      <AuditPanel audit={profile.audit} />
    </div>
  );
}
