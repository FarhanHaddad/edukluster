import { KELAS_OPTIONS } from '../lib/constants.js';

export const SCHOOL_IDENTITY = {
  yayasan: 'YAYASAN PENDIDIKAN KELUARGA WIDURI',
  sekolah: 'SEKOLAH MENENGAH ATAS (SMA) KELUARGA WIDURI JAKARTA',
  akreditasi: 'TERAKREDITASI: A',
  alamat: 'JL. GUNUNG BALONG I/2 LEBAK BULUS III CILANDAK JAKARTA SELATAN 12440',
  telepon: 'Telp: 7699146, Fax: 7699146-7503647',
  email: '',
};

export const REPORT_TITLE =
  'LAPORAN HASIL CLUSTERING & REKOMENDASI JURUSAN PERGURUAN TINGGI';

export function REPORT_FILENAME(periodeLabel) {
  const safeLabel = String(periodeLabel || 'Aktif')
    .trim()
    .replace(/[/\\]+/g, '-')
    .replace(/\s+/g, '_')
    .replace(/[^A-Za-z0-9_-]/g, '');
  return `Laporan_Rekomendasi_K-Means_${safeLabel || 'Aktif'}.pdf`;
}

export const REPORT_META = {
  k: 10,
  expectedClassCount: KELAS_OPTIONS.length,
  classOrder: KELAS_OPTIONS,
  classRowTints: {
    'XII-1': { fill: '#EEF2FF', border: '#C7D2FE' },
    'XII-2': { fill: '#ECFDF5', border: '#A7F3D0' },
    'XII-3': { fill: '#FFFBEB', border: '#FDE68A' },
    'XII-4': { fill: '#FDF2F8', border: '#FBCFE8' },
  },
  description:
    'Generate PDF laporan hasil clustering dan rekomendasi jurusan periode aktif (FR-G01).',
  orderNote: 'Per kelas XII-1 → XII-4, nama A-Z di dalam kelas.',
  pdfNote:
    'PDF via pdfmake: tabel gabungan 8 kolom per kelas (4 halaman) + kop resmi, tanpa grafik & tanda tangan (FR-G01).',
};
