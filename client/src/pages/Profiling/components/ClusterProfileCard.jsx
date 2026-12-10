import {
  formatNonAkademikLabel,
  getClusterColor,
  resolveBidangNama,
} from '../profilingUtils';

const NON_AKAD_FIELDS = [
  { key: 'ekstrakurikuler', label: 'Ekskul' },
  { key: 'prestasi', label: 'Prestasi' },
  { key: 'kemampuan', label: 'Kemampuan' },
  { key: 'organisasi', label: 'Organisasi' },
  { key: 'kursus', label: 'Kursus' },
];

export default function ClusterProfileCard({ profile, studentCount = 0 }) {
  if (!profile) return null;

  const color = getClusterColor(profile.cluster);
  const rekPrioritas = profile.rekomendasiPrioritas;
  const rekAlternatif = profile.rekomendasiAlternatif;
  const modus = profile.modusNonAkademik ?? {};

  const bidang1Nama = resolveBidangNama(rekPrioritas?.bidangKode, profile.bidangPrioritas);
  const bidang2Nama = resolveBidangNama(rekAlternatif?.bidangKode, profile.bidangAlternatif);

  return (
    <div className="rounded-lg border border-line bg-page p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className="inline-block size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: color }}
          aria-hidden="true"
        />
        <h2 className="text-base font-semibold leading-6 text-ink">
          Profil Cluster {profile.cluster}
        </h2>
        <span className="text-sm text-muted">
          • <span className="font-mono">{studentCount}</span> siswa
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Panel 1: AKADEMIK DOMINAN */}
        <div className="rounded-lg border border-line bg-card p-4 shadow-sm">
          <span className="mb-3 block text-xs font-semibold uppercase tracking-[0.04em] text-muted">
            AKADEMIK DOMINAN
          </span>
          <div className="space-y-2 text-sm text-ink">
            <div className="flex items-baseline justify-between gap-2">
              <span>
                Mapel 1: <span className="font-medium">{rekPrioritas?.mapel?.nama ?? '—'}</span>
              </span>
              <span className="font-mono font-semibold text-ink">
                {rekPrioritas?.mapel?.value ?? '—'}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span>
                Mapel 2: <span className="font-medium">{rekAlternatif?.mapel?.nama ?? '—'}</span>
              </span>
              <span className="font-mono font-semibold text-ink">
                {rekAlternatif?.mapel?.value ?? '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Panel 2: NON-AKADEMIK */}
        <div className="rounded-lg border border-line bg-card p-4 shadow-sm">
          <span className="mb-3 block text-xs font-semibold uppercase tracking-[0.04em] text-muted">
            NON-AKADEMIK
          </span>
          <div className="space-y-1.5 text-sm text-ink">
            {NON_AKAD_FIELDS.map(({ key, label }) => (
              <div key={key}>
                <span className="text-muted">{label}: </span>
                <span className="font-medium text-ink">
                  {formatNonAkademikLabel(modus[key]?.label)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Panel 3: MINAT */}
        <div className="rounded-lg border border-line bg-card p-4 shadow-sm">
          <span className="mb-3 block text-xs font-semibold uppercase tracking-[0.04em] text-muted">
            MINAT
          </span>
          <div className="space-y-1.5 text-sm text-ink">
            <div>
              <span className="text-muted">Jurusan 1: </span>
              <span className="font-medium text-ink">{rekPrioritas?.jurusan ?? '—'}</span>
            </div>
            <div>
              <span className="text-muted">Bidang: </span>
              <span className="font-medium text-ink">{bidang1Nama}</span>
            </div>
            <div>
              <span className="text-muted">Jurusan 2: </span>
              <span className="font-medium text-ink">{rekAlternatif?.jurusan ?? '—'}</span>
            </div>
            <div>
              <span className="text-muted">Bidang: </span>
              <span className="font-medium text-ink">{bidang2Nama}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
