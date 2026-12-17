import {
  LayoutGrid,
  CalendarDays,
  Users,
  SlidersHorizontal,
  CircleDot,
  TrendingUp,
  FileText,
  History,
} from 'lucide-react';
import * as Lucide from 'lucide-react';

export const MENU_GROUPS = [
  {
    label: 'General',
    items: [
      {
        id: 'dashboard', to: '/', label: 'Dashboard', icon: LayoutGrid, end: true,
        keywords: ['beranda', 'home', 'ringkasan', 'statistik', 'overview', 'summary'],
        description: 'Lihat ringkasan statistik sistem',
      },
      {
        id: 'periode', to: '/periode', label: 'Periode', icon: CalendarDays,
        keywords: ['tahun ajaran', 'semester', 'semester ganjil', 'semester genap', 'periode aktif'],
        description: 'Kelola periode tahun ajaran dan semester',
      },
      {
        id: 'siswa', to: '/siswa', label: 'Data Siswa', icon: Users,
        keywords: ['murid', 'peserta didik', 'import', 'impor', 'upload Excel', 'unggah Excel', 'Excel', 'daftar siswa', 'NIS', 'nama siswa', 'kelas'],
        description: 'Kelola data siswa dan impor dari Excel',
      },
    ],
  },
  {
    label: 'Processing',
    items: [
      {
        id: 'preprocessing', to: '/preprocessing', label: 'Preprocessing', icon: SlidersHorizontal,
        keywords: ['pra-pemrosesan', 'prapemrosesan', 'integrasi', 'integration', 'cleaning', 'pembersihan', 'imputasi', 'mean', 'median', 'modus', 'transformasi', 'normalisasi', 'min-max', 'reduksi', 'reduction', 'mapping kategori'],
        description: 'Integrasikan, bersihkan, transformasikan, dan reduksi data',
      },
      {
        id: 'kmeans', to: '/kmeans', label: 'K-Means & Visualisasi', icon: Lucide.ChartScatter ?? CircleDot,
        keywords: ['kmeans', 'clustering', 'klaster', 'cluster', 'pengelompokan', 'DBI', 'Davies-Bouldin', 'centroid', 'iterasi', 'konvergensi', 'chart', 'grafik', 'scatter', 'bubble', 'parallel', 'hasil clustering'],
        description: 'Jalankan K-Means dan lihat visualisasi klaster',
      },
    ],
  },
  {
    label: 'Output',
    items: [
      {
        id: 'profiling', to: '/profiling', label: 'Profiling & Rekomendasi', icon: TrendingUp,
        keywords: ['profil', 'jurusan', 'jurusan prioritas', 'jurusan alternatif', 'rekomendasi jurusan', 'bidang studi', 'minat', 'non-akademik', 'akademik', 'bobot', 'mapel', 'mata pelajaran', 'kondisi 1', 'kondisi 2', 'kondisi 3', 'fallback'],
        description: 'Lihat profil klaster dan rekomendasi jurusan',
      },
      {
        id: 'laporan', to: '/laporan', label: 'Laporan', icon: FileText,
        keywords: ['report', 'PDF', 'cetak', 'unduh', 'download', 'print', 'dokumen', 'surat', 'kop surat', 'yayasan', 'Widuri', 'lampiran', 'export PDF', 'ekspor PDF'],
        description: 'Unduh atau cetak laporan hasil klaster dan rekomendasi',
      },
      {
        id: 'riwayat', to: '/riwayat', label: 'Riwayat', icon: History,
        keywords: ['history', 'audit', 'log', 'jejak', 'run', 'eksekusi', 'preprocessing run', 'kmeans run', 'profiling run', 'iterasi', 'movers', 'status', 'konvergen'],
        description: 'Lihat riwayat eksekusi preprocessing, K-Means, dan profiling',
      },
    ],
  },
  {
    label: 'Other',
    items: [
      {
        id: 'admin', to: '/admin', label: 'Manajemen Admin', icon: Lucide.UserCog,
        keywords: ['administrator', 'akun', 'user', 'pengguna', 'kelola admin'],
        description: 'Kelola akun administrator sistem',
      },
    ],
  },
];

const normalize = (text) => text.toLowerCase().replace(/[-–—]+/g, ' ').replace(/\s+/g, ' ').trim();

const searchIndex = MENU_GROUPS.flatMap(({ items }) => items).map((item) => ({
  item,
  label: normalize(item.label),
  keywords: item.keywords.map(normalize),
}));

export function searchMenu(query) {
  const term = normalize(query);
  if (!term) return [];

  return searchIndex
    .map(({ item, label, keywords }) => {
      if (label === term) return { item, rank: 0 };
      if (label.startsWith(term)) return { item, rank: 1 };
      if (label.includes(term)) return { item, rank: 2 };
      if (keywords.includes(term)) return { item, rank: 3 };
      if (keywords.some((keyword) => keyword.includes(term))) return { item, rank: 4 };
      return null;
    })
    .filter(Boolean)
    .sort((a, b) => a.rank - b.rank)
    .map(({ item }) => item);
}
