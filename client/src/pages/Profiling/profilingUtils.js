import { KMEANS_PALETTE } from '../../constants/kmeans';

// Kamus kode bidang studi (A6 docs/RULES_REKOMENDASI.md) — dipakai saat fallback R-PROF-8 D2
// mengganti bidang rekomendasi alternatif berbeda dari bidangAlternatif.kode (mis. C8 Farmasi -> 7).
const BIDANG_NAMA_BY_KODE = {
  0: 'Tidak Ada',
  1: 'Teknik',
  2: 'Komputer',
  3: 'Ekonomi',
  4: 'Sosial',
  5: 'Bahasa',
  6: 'Seni',
  7: 'Kesehatan',
  8: 'Olahraga',
  9: 'Sains Terapan',
  10: 'Arsitektur',
  11: 'PGSD',
};

export function getClusterNumber(clusterCode) {
  const num = Number(String(clusterCode ?? '').replace(/[^0-9]/g, ''));
  return Number.isFinite(num) && num >= 1 ? num : 1;
}

export function getClusterColor(clusterCode) {
  const idx = getClusterNumber(clusterCode) - 1;
  return KMEANS_PALETTE[idx % KMEANS_PALETTE.length];
}

export function formatNonAkademikLabel(label) {
  if (!label) return '—';
  return String(label).replace(/^[A-Z]+\s+\d+:\s*/, '');
}

export function resolveBidangNama(bidangKode, directBidang) {
  if (directBidang && directBidang.kode === bidangKode && directBidang.nama) {
    return directBidang.nama;
  }
  return BIDANG_NAMA_BY_KODE[bidangKode] ?? (directBidang?.nama || '—');
}

export function buildClusterCountMap(recommendations = []) {
  const counts = {};
  for (const row of recommendations) {
    if (!row?.cluster) continue;
    counts[row.cluster] = (counts[row.cluster] ?? 0) + 1;
  }
  return counts;
}
