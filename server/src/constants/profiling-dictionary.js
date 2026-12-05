// ===== KAMUS PROFILING TERKUNCI (Tiket BE-PROF-1) — murni, TANPA Prisma/HTTP.
// Sumber: docs/RULES_REKOMENDASI.md v3 (A2 matriks relevansi 25x11, A3 kamus jurusan 24 baris
// URUTAN BARIS = tie-break terakhir, A4 bidang->mapel selaras, A6 kode bidang 0-11) dan
// ORACLE_PROF server/Rekomendasi/Rekomendasi.json sheet KAMUS (nilai identik kedua sumber).
// R-PROF-1: key di luar kamus -> THROW (STOP & LAPOR), dilarang menebak 0.
// R-PROF-5: nama mapel WAJIB ejaan header RATA2_MAPEL: B.Indo / B.Ing / S.Rupa (bukan
// B.Indonesia / B.Inggris / Seni Rupa). Nama panjang MASTER_SISWA dipetakan via MAPEL_ALIAS.

'use strict';

// ---- A6: kode bidang studi 0..11 (indeks array = kode).
const NAMA_BIDANG = Object.freeze([
  'Tidak Ada', // 0
  'Teknik', // 1
  'Komputer', // 2
  'Ekonomi', // 3
  'Sosial', // 4
  'Bahasa', // 5
  'Seni', // 6
  'Kesehatan', // 7
  'Olahraga', // 8
  'Sains Terapan', // 9
  'Arsitektur', // 10
  'PGSD', // 11
]);

// ---- A4: bidang -> mapel SELARAS (untuk Kondisi 1). Indeks array = kode bidang 1..11.
// Selaras dokumen rules v3 (baris 29-30): 1=Fisika, 2=Informatika, 3=Ekonomi, 4=Sosial,
// 5=B.Indo, 6=S.Rupa, 7=Biologi, 8=PJOK, 9=Kimia, 10=Fisika, 11=Sosial.
// Catatan oracle: kolom "Mapel Selaras" Rekomendasi.json adalah artefak geser-baris ekspor
// (tidak pernah dirujuk rumus RUMUS_REKOMENDASI.md G3/H3 yang memakai KAMUS!$T$2:$T$12
// sebaris dengan blok S2:T12 = daftar dokumen); hasil C4/C7/C9/C10 T1 dan C1/C9 T2 hanya
// konsisten dengan daftar dokumen di atas -> dokumen MENANG untuk selisih kode 3/5/10.
const BIDANG_MAPEL_SELARAS = Object.freeze({
  1: 'Fisika',
  2: 'Informatika',
  3: 'Ekonomi',
  4: 'Sosial',
  5: 'B.Indo',
  6: 'S.Rupa',
  7: 'Biologi',
  8: 'PJOK',
  9: 'Kimia',
  10: 'Fisika',
  11: 'Sosial',
});

// ---- A2: MATRIKS RELEVANSI 25x11. Baris = label fitur non-akademik (urutan persis KAMUS
// blok 1: EKS 1-4, PRESTASI 1-5, KEMAMPUAN 1-8, ORG 1-4, KURSUS 1-4). Kolom = kode bidang 1-11.
// Offset lookup dari awal blok: EKS+0, PRESTASI+4, KEMAMPUAN+9, ORG+17, KURSUS+21.
// Nilai 0..100 kelipatan 10; kode fitur 0 (Tidak Ada) tidak punya baris -> skor 0 (B6/C5).
const RELEVANSI_ROWS = Object.freeze([
  Object.freeze(['EKS 1: Olahraga', [0, 0, 0, 0, 0, 0, 30, 100, 0, 0, 0]]),
  Object.freeze(['EKS 2: Seni', [0, 0, 0, 0, 0, 100, 0, 0, 0, 50, 0]]),
  Object.freeze(['EKS 3: Sains (KIR)', [80, 50, 0, 0, 0, 0, 80, 0, 100, 50, 0]]),
  Object.freeze(['EKS 4: Literasi (Mading)', [0, 0, 0, 80, 100, 0, 0, 0, 0, 0, 80]]),
  Object.freeze(['PRESTASI 1: Olahraga', [0, 0, 0, 0, 0, 0, 30, 100, 0, 0, 0]]),
  Object.freeze(['PRESTASI 2: Seni', [0, 0, 0, 0, 0, 100, 0, 0, 0, 50, 0]]),
  Object.freeze(['PRESTASI 3: E-Sport', [0, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0]]),
  Object.freeze(['PRESTASI 4: Sosial', [0, 0, 30, 100, 0, 0, 0, 0, 0, 0, 50]]),
  Object.freeze(['PRESTASI 5: Sains', [80, 50, 0, 0, 0, 0, 80, 0, 100, 50, 0]]),
  Object.freeze(['KEMAMPUAN 1: Olahraga', [0, 0, 0, 0, 0, 0, 30, 100, 0, 0, 0]]),
  Object.freeze(['KEMAMPUAN 2: Musik', [0, 0, 0, 0, 0, 80, 0, 0, 0, 0, 0]]),
  Object.freeze(['KEMAMPUAN 3: Seni', [0, 0, 0, 0, 0, 100, 0, 0, 0, 50, 0]]),
  Object.freeze(['KEMAMPUAN 4: Digital', [30, 100, 0, 0, 0, 80, 0, 0, 0, 30, 0]]),
  Object.freeze(['KEMAMPUAN 5: Bisnis', [0, 0, 100, 0, 0, 0, 0, 0, 0, 0, 0]]),
  Object.freeze(['KEMAMPUAN 6: Sains & Teknik', [100, 80, 0, 0, 0, 0, 50, 0, 80, 100, 0]]),
  Object.freeze(['KEMAMPUAN 7: Tata Boga', [0, 0, 0, 0, 0, 0, 30, 0, 100, 0, 0]]),
  Object.freeze(['KEMAMPUAN 8: Komunikasi', [0, 0, 50, 80, 80, 0, 0, 0, 0, 0, 50]]),
  Object.freeze(['ORG 1: Olahraga', [0, 0, 0, 0, 0, 0, 30, 100, 0, 0, 0]]),
  Object.freeze(['ORG 2: Sosial', [0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 80]]),
  Object.freeze(['ORG 3: Kepemimpinan (OSIS)', [0, 0, 80, 80, 0, 0, 0, 0, 0, 0, 50]]),
  Object.freeze(['ORG 4: Kesehatan (PMR)', [0, 0, 0, 0, 0, 0, 100, 0, 0, 0, 0]]),
  Object.freeze(['KURSUS 1: Akademik (Bimbel)', [50, 50, 30, 30, 30, 0, 50, 0, 50, 50, 30]]),
  Object.freeze(['KURSUS 2: Bahasa (TOEFL)', [30, 30, 30, 80, 100, 0, 0, 0, 0, 0, 50]]),
  Object.freeze(['KURSUS 3: Hukum', [0, 0, 0, 100, 0, 0, 0, 0, 0, 0, 0]]),
  Object.freeze(['KURSUS 4: Seni', [0, 0, 0, 0, 0, 100, 0, 0, 0, 50, 0]]),
]);

// Lookup: label -> skor per bidang (kode 1..11 pada indeks 0..10). Key tak dikenal -> throw (R-PROF-1).
const RELEVANSI_BY_LABEL = Object.freeze(
  RELEVANSI_ROWS.reduce((acc, [label, row]) => {
    acc[label] = Object.freeze(row.slice());
    return acc;
  }, Object.create(null))
);

// Offset baris lookup per blok fitur (A2): posisi blok dalam RELEVANSI_ROWS.
const FITUR_BLOCKS = Object.freeze({
  ekstrakurikuler: Object.freeze({ offset: 0, maxCode: 4, labels: ['EKS 1: Olahraga', 'EKS 2: Seni', 'EKS 3: Sains (KIR)', 'EKS 4: Literasi (Mading)'] }),
  prestasi: Object.freeze({ offset: 4, maxCode: 5, labels: ['PRESTASI 1: Olahraga', 'PRESTASI 2: Seni', 'PRESTASI 3: E-Sport', 'PRESTASI 4: Sosial', 'PRESTASI 5: Sains'] }),
  kemampuan: Object.freeze({ offset: 9, maxCode: 8, labels: ['KEMAMPUAN 1: Olahraga', 'KEMAMPUAN 2: Musik', 'KEMAMPUAN 3: Seni', 'KEMAMPUAN 4: Digital', 'KEMAMPUAN 5: Bisnis', 'KEMAMPUAN 6: Sains & Teknik', 'KEMAMPUAN 7: Tata Boga', 'KEMAMPUAN 8: Komunikasi'] }),
  organisasi: Object.freeze({ offset: 17, maxCode: 4, labels: ['ORG 1: Olahraga', 'ORG 2: Sosial', 'ORG 3: Kepemimpinan (OSIS)', 'ORG 4: Kesehatan (PMR)'] }),
  kursus: Object.freeze({ offset: 21, maxCode: 4, labels: ['KURSUS 1: Akademik (Bimbel)', 'KURSUS 2: Bahasa (TOEFL)', 'KURSUS 3: Hukum', 'KURSUS 4: Seni'] }),
});

// Label resmi untuk (fitur, kode>0); kode 0 -> 'Tidak Ada'. Key/cakepan tak dikenal -> throw.
function labelFitur(field, code) {
  const block = FITUR_BLOCKS[field];
  if (!block) throw new RangeError(`KAMUS: fitur tak dikenal "${field}" (R-PROF-1 STOP & LAPOR)`);
  if (!Number.isInteger(code) || code < 0 || code > block.maxCode) {
    throw new RangeError(`KAMUS: kode ${field}=${code} di luar 0..${block.maxCode} (R-PROF-1 STOP & LAPOR)`);
  }
  return code === 0 ? 'Tidak Ada' : block.labels[code - 1];
}

// ---- A3: KAMUS JURUSAN — 24 entri DENGAN URUTAN BARIS PERSIS dokumen (list order =
// tie-break terakhir Kondisi 2/3; BUKAN abjad murni). mapelA/mapelB pakai ejaan R-PROF-5.
const JURUSAN_LIST = Object.freeze([
  Object.freeze({ name: 'Akuntansi', bidang: 3, mapelA: 'Ekonomi', mapelB: null }),
  Object.freeze({ name: 'Arsitektur', bidang: 10, mapelA: 'Fisika', mapelB: null }),
  Object.freeze({ name: 'DKV', bidang: 6, mapelA: 'S.Rupa', mapelB: null }),
  Object.freeze({ name: 'Ekonomi', bidang: 3, mapelA: 'Ekonomi', mapelB: null }),
  Object.freeze({ name: 'Farmasi', bidang: 7, mapelA: 'Biologi', mapelB: 'Kimia' }),
  Object.freeze({ name: 'Hukum', bidang: 4, mapelA: 'PKN', mapelB: null }),
  Object.freeze({ name: 'Ilmu Keolahragaan', bidang: 8, mapelA: 'PJOK', mapelB: null }),
  Object.freeze({ name: 'Ilmu Keperawatan', bidang: 7, mapelA: 'Biologi', mapelB: 'Kimia' }),
  Object.freeze({ name: 'Ilmu Komunikasi', bidang: 4, mapelA: 'Sosial', mapelB: null }),
  Object.freeze({ name: 'Ilmu Komputer', bidang: 2, mapelA: 'Informatika', mapelB: null }),
  Object.freeze({ name: 'Kedokteran', bidang: 7, mapelA: 'Biologi', mapelB: 'Kimia' }),
  Object.freeze({ name: 'Manajemen', bidang: 3, mapelA: 'Ekonomi', mapelB: null }),
  Object.freeze({ name: 'PGSD', bidang: 11, mapelA: 'Sosial', mapelB: 'B.Indo' }),
  Object.freeze({ name: 'Pendidikan Jasmani', bidang: 8, mapelA: 'PJOK', mapelB: null }),
  Object.freeze({ name: 'Psikologi', bidang: 4, mapelA: 'Sosial', mapelB: null }),
  Object.freeze({ name: 'Sastra Indonesia', bidang: 5, mapelA: 'B.Indo', mapelB: null }),
  Object.freeze({ name: 'Sastra Inggris', bidang: 5, mapelA: 'B.Ing', mapelB: null }),
  Object.freeze({ name: 'Seni Rupa', bidang: 6, mapelA: 'S.Rupa', mapelB: null }),
  Object.freeze({ name: 'Sistem Informasi', bidang: 2, mapelA: 'Informatika', mapelB: null }),
  Object.freeze({ name: 'Teknik Elektro', bidang: 1, mapelA: 'Fisika', mapelB: null }),
  Object.freeze({ name: 'Teknik Industri', bidang: 1, mapelA: 'Fisika', mapelB: null }),
  Object.freeze({ name: 'Teknik Informatika', bidang: 2, mapelA: 'Informatika', mapelB: null }),
  Object.freeze({ name: 'Teknik Mesin', bidang: 1, mapelA: 'Fisika', mapelB: null }),
  Object.freeze({ name: 'Teknologi Pangan', bidang: 9, mapelA: 'Kimia', mapelB: 'Biologi' }),
]);

// Index lookup nama -> entri + posisi baris kamus (0-based; posisi lebih kecil menang tie-break).
const JURUSAN_BY_NAME = Object.freeze(
  JURUSAN_LIST.reduce((acc, entry, position) => {
    acc[entry.name] = Object.freeze({ ...entry, position });
    return acc;
  }, Object.create(null))
);

// Akses ketat: nama tak dikenal -> throw (R-PROF-1).
function getJurusan(name) {
  const entry = JURUSAN_BY_NAME[name];
  if (!entry) throw new RangeError(`KAMUS: jurusan "${name}" tak dikenal (R-PROF-1 STOP & LAPOR)`);
  return entry;
}

// ---- 18 mapel kanonik (ejaan header RATA2_MAPEL / KAMUS blok 2-3 pasca R-PROF-5).
const MAPEL_ORDER = Object.freeze([
  'Agama', 'PKN', 'B.Indo', 'B.Ing', 'Mtk Wajib', 'Sejarah', 'PJOK', 'S.Rupa', 'B.Jepang',
  'Biologi', 'Fisika', 'Kimia', 'Informatika', 'Mtk Lanjut', 'Geografi', 'Sosial', 'Pkwu', 'Ekonomi',
]);

// Alias nama mapel panjang (header MASTER_SISWA / kolom cleaned_data) -> ejaan kanonik RATA2.
const MAPEL_ALIAS = Object.freeze({
  'Bahasa Indonesia': 'B.Indo',
  'Bahasa Inggris': 'B.Ing',
  'MTK Wajib': 'Mtk Wajib',
  'Seni Rupa': 'S.Rupa',
  'Bahasa Jepang': 'B.Jepang',
  'MTK Lanjut': 'Mtk Lanjut',
  PKWU: 'Pkwu',
});

// Normalisasi nama mapel apa pun ke ejaan kanonik; tak dikenal -> throw (R-PROF-1/#N/A senyap dilarang).
function normalizeMapel(name) {
  if (MAPEL_ORDER.includes(name)) return name;
  const alias = MAPEL_ALIAS[name];
  if (alias) return alias;
  throw new RangeError(`KAMUS: mapel "${name}" tak dikenal (R-PROF-1/R-PROF-5 STOP & LAPOR)`);
}

module.exports = {
  NAMA_BIDANG,
  BIDANG_MAPEL_SELARAS,
  RELEVANSI_ROWS,
  RELEVANSI_BY_LABEL,
  FITUR_BLOCKS,
  labelFitur,
  JURUSAN_LIST,
  JURUSAN_BY_NAME,
  getJurusan,
  MAPEL_ORDER,
  MAPEL_ALIAS,
  normalizeMapel,
};
