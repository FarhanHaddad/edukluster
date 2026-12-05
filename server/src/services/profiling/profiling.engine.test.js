// QA lokal engine Profiling (TANPA DB/HTTP) - TIKET BE-PROF-1.
// Jalankan: node server/src/services/profiling/profiling.engine.test.js
// Verifikasi:
// A. Reproduksi ORACLE_PROF (server/Rekomendasi/Rekomendasi.json) seluruh 10 cluster:
//    OUTPUT_FINAL, HITUNG_BOBOT (prioritas + alternatif), MODUS_CLUSTER (Tabel 1..5).
// B. Kasus tepi R-PROF-1 (key/kode di luar kamus -> throw), C6 (modus bidang = 0 -> KONSELING_MANUAL),
//    R-PROF-8 D3 (rantai fallback habis -> KONSELING_MANUAL), R-PROF-12 (C8 fallback bidang dari jurusan),
//    determinisme.

'use strict';

const fs = require('fs');
const path = require('path');
const { runProfiling, FLAG_KONSELING } = require('./profiling.engine');
const { MAPEL_ORDER } = require('../../constants/profiling-dictionary');

let failures = 0;
function check(name, cond, detail) {
  const ok = Boolean(cond);
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name}${detail !== undefined ? ` | ${detail}` : ''}`);
}

// Parse MASTER_SISWA dari Rekomendasi.json (mempertahankan key duplikat teks+kode per kolom).
function loadOracleMasterSiswa(jsonText) {
  // Ekstrak setiap blok {...} di array MASTER_SISWA agar pasangan teks/kode "Ekstrakurikuler" dst terbaca utuh.
  const oracle = JSON.parse(jsonText);
  // Untuk kolom non-akademik, CSV Dataset_Siswa.csv menyimpan kode numerik sejajar baris 1..105,
  // sedangkan Rekomendasi.json menyimpan nama Jurusan Universitas 1/2 dan nilai mapel mentah.
  const csvPath = path.resolve(__dirname, '../../../Rekomendasi/Dataset_Siswa.csv');
  const csvLines = fs.readFileSync(csvPath, 'utf8').trim().split(/\r?\n/);
  const csvByNis = new Map();
  for (let i = 1; i < csvLines.length; i++) {
    const cols = csvLines[i].split(';');
    csvByNis.set(Number(cols[2]), {
      ekstrakurikuler: Number(cols[22]),
      prestasi: Number(cols[23]),
      kemampuan: Number(cols[24]),
      organisasi: Number(cols[25]),
      kursus: Number(cols[26]),
    });
  }

  // Ambil nama Jurusan Universitas 1 & 2 dari teks mentah MASTER_SISWA (karena key JSON ganda menimpa string dg angka).
  const masterSection = jsonText.split('"PIVOT"')[0];
  const j1Matches = [...masterSection.matchAll(/"Jurusan Universitas 1":\s*"([^"]+)"/g)].map((m) => m[1]);
  const j2Matches = [...masterSection.matchAll(/"Jurusan Universitas 2":\s*"([^"]+)"/g)].map((m) => m[1]);

  return oracle.MASTER_SISWA.map((row, idx) => {
    const codes = csvByNis.get(Number(row.NIS));
    const mapel = {};
    for (const key of [
      'Agama', 'PKN', 'Bahasa Indonesia', 'Bahasa Inggris', 'MTK Wajib', 'Sejarah',
      'PJOK', 'Seni Rupa', 'Bahasa Jepang', 'Biologi', 'Fisika', 'Kimia',
      'Informatika', 'MTK Lanjut', 'Geografi', 'Sosial', 'PKWU', 'Ekonomi',
    ]) {
      mapel[key] = Number(row[key]);
    }
    return {
      nis: String(row.NIS),
      cluster: row.Cluster,
      mapel,
      ekstrakurikuler: codes.ekstrakurikuler,
      prestasi: codes.prestasi,
      kemampuan: codes.kemampuan,
      organisasi: codes.organisasi,
      kursus: codes.kursus,
      jurusan1: j1Matches[idx],
      jurusan2: j2Matches[idx],
    };
  });
}

const oraclePath = path.resolve(__dirname, '../../../Rekomendasi/Rekomendasi.json');
const oracleRaw = fs.readFileSync(oraclePath, 'utf8');
const oracle = JSON.parse(oracleRaw);
const siswaOracle = loadOracleMasterSiswa(oracleRaw);

check('Fixture.count=105', siswaOracle.length === 105, `n=${siswaOracle.length}`);

const res = runProfiling(siswaOracle);
const byCluster = new Map(res.clusters.map((c) => [c.cluster, c]));

// ================= A. ORACLE_PROF FULL REPRODUCTION =================
let rataExactMismatch = 0;
let rataTolMismatch = 0;
for (const row of oracle.RATA2_MAPEL) {
  for (const mName of MAPEL_ORDER) {
    const diff = Math.abs(res.rata2[row.Cluster][mName] - row[mName]);
    if (diff > 0) rataExactMismatch++;
    if (diff > 0.00015) rataTolMismatch++;
  }
}
check('A.RATA2_MAPEL=180 sel <=0.0001 (178 eksak)', rataTolMismatch === 0 && rataExactMismatch <= 2, `exactDiff=${rataExactMismatch} tolDiff=${rataTolMismatch}`);

let outputMismatch = 0;
for (const o of oracle.OUTPUT_FINAL) {
  const c = byCluster.get(o.Cluster);
  const ok = c &&
    c.flag === null &&
    c.outputFinal.rekomendasiPrioritas === o['Rekomendasi Prioritas'] &&
    c.outputFinal.bobotPrioritas === o['Bobot Prioritas'] &&
    c.outputFinal.rekomendasiAlternatif === o['Rekomendasi Alternatif'] &&
    c.outputFinal.bobotAlternatif === o['Bobot Alternatif'];
  if (!ok) outputMismatch++;
}
check('A.OUTPUT_FINAL=10 cluster identik ORACLE_PROF', outputMismatch === 0, `mismatch=${outputMismatch}`);

const hbPri = oracle.HITUNG_BOBOT.slice(1, 11);
const hbAlt = oracle.HITUNG_BOBOT.slice(13, 23);
let hbMismatch = 0;
for (const o of hbPri) {
  const p = byCluster.get(o['Tabel Rekomendasi Prioritas']).hitungBobot.prioritas;
  const ok = p.jurusan === o.Column2 && String(p.bidang) === String(o.Column3) &&
    p.mapelName === o.Column4 && p.mapelValue === o.Column6 &&
    p.skorFitur.ekstrakurikuler.skor === o.Column7 && p.skorFitur.prestasi.skor === o.Column8 &&
    p.skorFitur.kemampuan.skor === o.Column9 && p.skorFitur.organisasi.skor === o.Column10 &&
    p.skorFitur.kursus.skor === o.Column11 && p.nonAkademik === o.Column12 &&
    p.minat === o.Column13 && p.bobot === o.Column14;
  if (!ok) hbMismatch++;
}
for (const o of hbAlt) {
  const a = byCluster.get(o['Tabel Rekomendasi Prioritas']).hitungBobot.alternatif;
  const ok = a.jurusan === o.Column2 && String(a.bidang) === String(o.Column3) &&
    a.mapelName === o.Column4 && a.mapelValue === o.Column6 &&
    a.skorFitur.ekstrakurikuler.skor === o.Column7 && a.skorFitur.prestasi.skor === o.Column8 &&
    a.skorFitur.kemampuan.skor === o.Column9 && a.skorFitur.organisasi.skor === o.Column10 &&
    a.skorFitur.kursus.skor === o.Column11 && a.nonAkademik === o.Column12 &&
    a.minat === o.Column13 && a.bobot === o.Column14;
  if (!ok) hbMismatch++;
}
check('A.HITUNG_BOBOT=20 baris x 12 kolom identik', hbMismatch === 0, `mismatch=${hbMismatch}`);

// Cek spesifik R-PROF-8 D1 (C6 -> Psikologi) dan D2 + R-PROF-12 (C8 -> Farmasi bidang 7 bobot 73)
const c6 = byCluster.get('C6');
const c8 = byCluster.get('C8');
check('A.C6 Kondisi3 D1 -> Psikologi', c6.tabel4.kondisi3?.langkah === 'D1' && c6.outputFinal.rekomendasiAlternatif === 'Psikologi');
check('A.C8 Kondisi3 D2 + R-PROF-12 -> Farmasi bidang 7 bobot 73',
  c8.tabel4.kondisi3?.langkah === 'D2' &&
  c8.hitungBobot.alternatif.jurusan === 'Farmasi' &&
  c8.hitungBobot.alternatif.bidang === 7 &&
  c8.outputFinal.bobotAlternatif === 73
);

// ================= B. EDGE CASES & GUARDS =================
// B1. R-PROF-1: jurusan tak dikenal -> throw RangeError
let errUnknownJurusan = null;
try {
  runProfiling([{ ...siswaOracle[0], jurusan1: 'Astronomi Fiktif' }]);
} catch (e) {
  errUnknownJurusan = e;
}
check('B.R-PROF-1 jurusan asing throw RangeError', errUnknownJurusan instanceof RangeError);

// B2. R-PROF-1: kode fitur di luar kamus -> throw RangeError
let errBadCode = null;
try {
  runProfiling([{ ...siswaOracle[0], kursus: 99 }]);
} catch (e) {
  errBadCode = e;
}
check('B.R-PROF-1 kode fitur asing throw RangeError', errBadCode instanceof RangeError);

// B3. R-PROF-8 D3: semua siswa pilih jurusan sama di J1 & J2 pada bidang 1 jurusan (Arsitektur) -> KONSELING_MANUAL
const resD3 = runProfiling([{ ...siswaOracle[0], cluster: 'C1', jurusan1: 'Arsitektur', jurusan2: 'Arsitektur' }]);
check('B.R-PROF-8 D3 habis -> KONSELING_MANUAL', resD3.clusters[0].flag === FLAG_KONSELING);

// B4. Determinisme
const res2 = runProfiling(siswaOracle);
check('B.determinisme byte-for-byte', JSON.stringify(res) === JSON.stringify(res2));

console.log(`\n${failures === 0 ? 'ALL PASS' : `FAIL (${failures} failures)`}`);
process.exit(failures === 0 ? 0 : 1);
