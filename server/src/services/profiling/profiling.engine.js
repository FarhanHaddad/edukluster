// ===== ENGINE PROFILING MURNI (Tiket BE-PROF-1) — TANPA Prisma / TANPA HTTP.
// Implementasi deterministik ORACLE_PROF (docs/RULES_REKOMENDASI.md v3 + docs/RUMUS_REKOMENDASI.md):
// urutan proses R-PROF-6 (B1..B8), Kondisi 1/2/3 (C1..C4, R-PROF-8/9), modus non-akademik C5 v2
// (relevansi gabungan bidang1+bidang2), bobot F5 = ROUND(0.6*Akad + 0.2*NonAkad + 0.2*100; 0) HALF_UP.
// Semua nilai antara (freq, runner, tie, kandidat, mean, gabungan, skor per fitur) DIKEMBALIKAN
// sebagai audit trail (R-PROF-7). Key di luar kamus -> THROW (R-PROF-1); tidak ada default senyap.
//
// Kontrak input: array siswa dengan field
//   cluster            : 'C1'..'C10'
//   mapel              : { <nama mapel>: angka 0..100 } — 18 mapel; nama boleh ejaan panjang
//                        (di-normalisasi via MAPEL_ALIAS kamus, R-PROF-5)
//   ekstrakurikuler    : int 0..4   (kode hasil mapping category_option/category_assignment)
//   prestasi          : int 0..5
//   kemampuan        : int 0..8
//   organisasi       : int 0..4
//   kursus           : int 0..4
//   jurusan1         : string NAMA jurusan pilihan 1 (harus ada di KAMUS JURUSAN 24 entri)
//   jurusan2         : string NAMA jurusan pilihan 2
//   (NIS/nama opsional untuk penanda pesan error)

'use strict';

const DICT = require('../../constants/profiling-dictionary');
const { roundHalfUp } = require('./profiling.util');

const FLAG_KONSELING = 'KONSELING_MANUAL';

// ---- B1: RATA2_MAPEL — mean per mapel per cluster, HALF_UP 4 desimal (R-PROF-2, G6).
// Akumulasi penuh (tanpa pembulatan di tengah), pembulatan HANYA di hasil akhir.
function rata2Mapel(siswaList) {
  const byCluster = new Map();
  for (const s of siswaList) {
    if (!byCluster.has(s.cluster)) byCluster.set(s.cluster, []);
    byCluster.get(s.cluster).push(s);
  }
  const result = {};
  for (const [cluster, members] of [...byCluster.entries()].sort((a, b) => a[0].localeCompare(b[0], 'en'))) {
    const means = {};
    for (const mapelName of DICT.MAPEL_ORDER) {
      let sum = 0;
      for (const m of members) {
        const raw = m.mapel[mapelName];
        if (typeof raw !== 'number' || !Number.isFinite(raw)) {
          throw new RangeError(`rata2Mapel: ${cluster} siswa NIS=${m.nis ?? '?'} mapel ${mapelName} bukan angka`);
        }
        sum += raw;
      }
      means[mapelName] = roundHalfUp(sum / members.length, 4);
    }
    result[cluster] = means;
  }
  return result;
}

// Hitung frekuensi per kode/kunci dari daftar nilai (cluster terurut kunci asc — deterministik).
function freqsFrom(values) {
  const freq = new Map();
  for (const v of values) freq.set(v, (freq.get(v) ?? 0) + 1);
  return freq;
}

// ---- B2: Modus BIDANG STUDI (Jurusan 1 atau 2) per cluster + Kondisi 1 bila seri.
// Kandidat & urutan audit mengikuti rumus Excel kolom G/H (RUMUS baris 4-8):
// kode kandidat 1..11 saja (kode 0 tak punya mapel selaras), urut mean selaras desc -> kode asc.
// Terpilih: non-seri -> modus; seri -> mean tertinggi (>= menang utk kandidat pertama).
function modusBidang(clusterStudents, fieldKey, rata2) {
  const kodeOf = (s) => DICT.getJurusan(s[fieldKey]).bidang;
  const freq = freqsFrom(clusterStudents.map(kodeOf));
  let maxFreq = 0;
  for (const f of freq.values()) if (f > maxFreq) maxFreq = f;
  const winners = [...freq.entries()].filter(([, f]) => f === maxFreq).map(([k]) => k).sort((a, b) => a - b);
  const isTie = winners.length >= 2;
  // runner = frekuensi maksimum di luar pemenang (E3: *(kode<>B3)).
  let runner = 0;
  for (const [k, f] of freq.entries()) if (!winners.includes(k) && f > runner) runner = f;

  let candidates = [];
  if (isTie) {
    candidates = winners
      .filter((kode) => kode >= 1 && kode <= 11)
      .map((kode) => ({
        kode,
        mapel: DICT.BIDANG_MAPEL_SELARAS[kode],
        mean: rata2[DICT.BIDANG_MAPEL_SELARAS[kode]],
      }))
      .sort((a, b) => (b.mean - a.mean) || (a.kode - b.kode));
  }
  const terpilih = isTie ? (candidates.length ? candidates[0].kode : Math.min(...winners)) : winners[0];
  return {
    kode: terpilih,
    nama: DICT.NAMA_BIDANG[terpilih],
    freq: maxFreq,
    runner,
    tie: isTie,
    kandidat: candidates.map((c) => c.kode),
    mean: candidates.map((c) => c.mean),
    modeCodes: winners,
  };
}

// ---- B3: Modus NAMA JURUSAN dalam bidang terpilih + Kondisi 2 (seri nama).
// Gabungan = hitung nama di Jurusan1 + Jurusan2 dalam cluster (C3). Urutan audit (kolom G/H):
// nama ber-bidang==bidangTerpilih dengan frek sumber == modus, urut gabungan desc -> posisi kamus asc.
function modusJurusan(clusterStudents, fieldKey, bidangTerpilih) {
  const namesInBidang = DICT.JURUSAN_LIST.filter((j) => j.bidang === bidangTerpilih).map((j) => j.name);
  const sourceField = fieldKey === 'jurusan1' ? 'jurusan1' : 'jurusan2';
  const otherField = fieldKey === 'jurusan1' ? 'jurusan2' : 'jurusan1';
  const freqSumber = freqsFrom(clusterStudents.map((s) => s[sourceField]));
  const freqGab = freqsFrom(clusterStudents.flatMap((s) => [s[sourceField], s[otherField]]));
  const inBidang = namesInBidang.filter((n) => (freqSumber.get(n) ?? 0) > 0);
  const maxFreq = inBidang.length ? Math.max(...inBidang.map((n) => freqSumber.get(n))) : 0;
  const winners = inBidang.filter((n) => freqSumber.get(n) === maxFreq);
  const isTie = winners.length >= 2;
  let runner = 0;
  for (const n of inBidang) if (!winners.includes(n) && freqSumber.get(n) > runner) runner = freqSumber.get(n);

  const ordered = winners
    .slice()
    .sort((a, b) => ((freqGab.get(b) ?? 0) - (freqGab.get(a) ?? 0)) || (DICT.getJurusan(a).position - DICT.getJurusan(b).position));
  const terpilih = isTie ? (ordered[0] ?? '') : (winners[0] ?? '');
  return {
    nama: terpilih,
    freq: maxFreq,
    runner,
    tie: isTie,
    kandidat: ordered.slice(),
    gabungan: ordered.map((n) => freqGab.get(n) ?? 0),
  };
}

// ---- R-PROF-8 D1 / R-PROF-9: modus KEDUA positif pada bidang terpilih 2.
// Mask: (kode bidang == bidang2) * (nama <> terpilih) * (frek J2 > 0).
// Urut: frek desc -> gabungan (J1+J2) desc -> posisi kamus asc.
function modusKeduaPositif(clusterStudents, bidang2, namaTerpilih) {
  const freqJ2 = freqsFrom(clusterStudents.map((s) => s.jurusan2));
  const freqGab = freqsFrom(clusterStudents.flatMap((s) => [s.jurusan1, s.jurusan2]));
  const maskNames = DICT.JURUSAN_LIST.filter(
    (j) => j.bidang === bidang2 && j.name !== namaTerpilih && (freqJ2.get(j.name) ?? 0) > 0
  );
  const ordered = maskNames
    .slice()
    .sort(
      (a, b) =>
        (freqJ2.get(b.name) - freqJ2.get(a.name)) ||
        ((freqGab.get(b.name) ?? 0) - (freqGab.get(a.name) ?? 0)) ||
        (a.position - b.position)
    );
  return ordered.length ? { nama: ordered[0].name, via: 'D1', audit: ordered.map((j) => j.name) } : null;
}

// ---- R-PROF-8 D2: fallback bidang kedua tertinggi (selain bidang2 terpilih, frek>0).
// Seri antar bidang -> mean mapel selaras desc -> frek gabungan (AH+AJ) desc -> kode terkecil.
// Lalu modus nama Jurusan2 pada bidang fallback (tie: gabungan desc -> posisi kamus asc).
function fallbackBidangKedua(clusterStudents, bidang2, rata2Cluster) {
  const freqBidangJ2 = freqsFrom(clusterStudents.map((s) => DICT.getJurusan(s.jurusan2).bidang));
  const freqBidangGab = freqsFrom(
    clusterStudents.flatMap((s) => [DICT.getJurusan(s.jurusan1).bidang, DICT.getJurusan(s.jurusan2).bidang])
  );
  let maxFreq = 0;
  for (const [kode, f] of freqBidangJ2.entries()) {
    if (kode !== bidang2 && f > maxFreq) maxFreq = f;
  }
  if (maxFreq === 0) return null;
  const kandidatBidang = [...freqBidangJ2.entries()]
    .filter(([kode, f]) => kode !== bidang2 && f === maxFreq && kode >= 1)
    .map(([kode]) => kode);
  const urut = kandidatBidang
    .slice()
    .sort(
      (a, b) =>
        (rata2Cluster[DICT.BIDANG_MAPEL_SELARAS[b]] - rata2Cluster[DICT.BIDANG_MAPEL_SELARAS[a]]) ||
        ((freqBidangGab.get(b) ?? 0) - (freqBidangGab.get(a) ?? 0)) ||
        (a - b)
    );
  const bidangFallback = urut[0];
  const names = DICT.JURUSAN_LIST.filter((j) => j.bidang === bidangFallback);
  const freqJ2 = freqsFrom(clusterStudents.map((s) => s.jurusan2));
  const freqGab = freqsFrom(clusterStudents.flatMap((s) => [s.jurusan1, s.jurusan2]));
  const inFallback = names.filter((j) => (freqJ2.get(j.name) ?? 0) > 0);
  if (!inFallback.length) return null;
  const top = Math.max(...inFallback.map((j) => freqJ2.get(j.name)));
  const winners = inFallback
    .filter((j) => freqJ2.get(j.name) === top)
    .sort((a, b) => ((freqGab.get(b.name) ?? 0) - (freqGab.get(a.name) ?? 0)) || (a.position - b.position));
  return { bidang: bidangFallback, nama: winners[0].name, via: 'D2', kandidatBidang: urut };
}

// ---- B5 + C5 v2: modus FITUR non-akademik per cluster.
// Tie-break: frekuensi desc -> relevansi gabungan (bidang1 + bidang2) desc -> kode terkecil.
// Kode 0 kandidat SAH (C6); relevansi kode 0 = 0. Bidang 0 -> kontribusi relevansi 0.
function modusNonAkademik(clusterStudents, field, bidang1, bidang2) {
  const block = DICT.FITUR_BLOCKS[field];
  if (!block) throw new RangeError(`modusNonAkademik: fitur "${field}" tak dikenal (R-PROF-1)`);
  const freq = freqsFrom(clusterStudents.map((s) => s[field]));
  for (const code of freq.keys()) {
    if (!Number.isInteger(code) || code < 0 || code > block.maxCode) {
      throw new RangeError(`modusNonAkademik: kode ${field}=${code} di luar 0..${block.maxCode} (R-PROF-1 STOP & LAPOR)`);
    }
  }
  const maxFreq = Math.max(...freq.values());
  const candidates = [...freq.entries()].filter(([, f]) => f === maxFreq).map(([c]) => c).sort((a, b) => a - b);
  const scored = candidates
    .map((code) => ({
      code,
      skor: skorRelevansi(field, code, bidang1) + skorRelevansi(field, code, bidang2),
    }))
    .sort((a, b) => (b.skor - a.skor) || (a.code - b.code));
  const winner = scored[0];
  return {
    kode: winner.code,
    nama: DICT.labelFitur(field, winner.code),
    freq: maxFreq,
    kandidat: scored.map((c) => c.code),
    skor: scored.map((c) => c.skor),
  };
}

// ---- B6/F6: skor relevansi satu fitur (kode>0) terhadap satu kode bidang. Kode 0 / bidang 0 -> 0.
function skorRelevansi(field, code, bidangKode) {
  if (code === 0 || !bidangKode || bidangKode === 0) return 0;
  const label = DICT.labelFitur(field, code); // throw utk key/cakepan asing (R-PROF-1)
  const row = DICT.RELEVANSI_BY_LABEL[label];
  return row[bidangKode - 1];
}

// ---- B4 + R-PROF-3: mapel rekomendasi — ganda -> mean tertinggi per cluster; audit kedua kandidat.
function pilihMapel(namaJurusan, rata2Cluster) {
  const jur = DICT.getJurusan(namaJurusan);
  const valA = rata2Cluster[jur.mapelA];
  if (!jur.mapelB) {
    return { mapelName: jur.mapelA, mapelValue: valA, kandidat: [{ name: jur.mapelA, value: valA }] };
  }
  const valB = rata2Cluster[jur.mapelB];
  const winA = valA >= valB;
  return {
    mapelName: winA ? jur.mapelA : jur.mapelB,
    mapelValue: winA ? valA : valB,
    kandidat: [
      { name: jur.mapelA, value: valA },
      { name: jur.mapelB, value: valB },
    ],
  };
}

// ---- F2..F5: bobot satu rekomendasi (prioritas/alternatif) untuk satu cluster.
// Akademik = mean mapel (4dp); NonAkademik = (5 skor)/5; Minat = 100 konstan;
// BOBOT = roundHalfUp(0.6*Akad + 0.2*NonAkad + 0.2*100, 0).
function hitungRekomendasi(namaJurusan, bidangKode, fiturModus, rata2Cluster) {
  const mapel = pilihMapel(namaJurusan, rata2Cluster);
  const skor = {};
  let total = 0;
  for (const field of ['ekstrakurikuler', 'prestasi', 'kemampuan', 'organisasi', 'kursus']) {
    const code = fiturModus[field].kode;
    const s = skorRelevansi(field, code, bidangKode);
    skor[field] = { kode: code, label: DICT.labelFitur(field, code), skor: s };
    total += s;
  }
  const nonAkademik = total / 5;
  const minat = 100;
  const bobot = roundHalfUp(0.6 * mapel.mapelValue + 0.2 * nonAkademik + 0.2 * minat, 0);
  return {
    jurusan: namaJurusan,
    bidang: bidangKode,
    bidangNama: DICT.NAMA_BIDANG[bidangKode],
    ...mapel,
    skorFitur: skor,
    akademik: mapel.mapelValue,
    nonAkademik,
    minat,
    bobot,
  };
}

// ---- Orkestrasi utama R-PROF-6 (B1..B8) — hasil PER CLUSTER, deterministik.
function runProfiling(siswaList) {
  if (!Array.isArray(siswaList) || siswaList.length === 0) {
    throw new TypeError('runProfiling: input harus array siswa non-kosong');
  }
  // Normalisasi nama mapel tiap siswa ke ejaan kanonik (throw utk mapel asing — R-PROF-1/5).
  const normalized = siswaList.map((s) => {
    const mapel = {};
    for (const [name, value] of Object.entries(s.mapel ?? {})) {
      mapel[DICT.normalizeMapel(name)] = value;
    }
    DICT.getJurusan(s.jurusan1);
    DICT.getJurusan(s.jurusan2);
    return { ...s, mapel };
  });

  const rata2 = rata2Mapel(normalized);

  const clusters = [...new Set(normalized.map((s) => s.cluster))].sort((a, b) => a.localeCompare(b, 'en'));
  const output = [];
  for (const cluster of clusters) {
    const members = normalized.filter((s) => s.cluster === cluster);

    const t1 = modusBidang(members, 'jurusan1', rata2[cluster]);
    const t2 = modusBidang(members, 'jurusan2', rata2[cluster]);

    // C6/G4: modus bidang = 0 -> KONSELING MANUAL, bobot tidak dihitung.
    if (t1.kode === 0 || t2.kode === 0) {
      output.push({ cluster, tabel1: t1, tabel2: t2, flag: FLAG_KONSELING, alasan: 'modus bidang = 0 (C6)' });
      continue;
    }

    const t3 = modusJurusan(members, 'jurusan1', t1.kode);
    const t4 = modusJurusan(members, 'jurusan2', t2.kode);

    // Tabel 4 kolom L (setelah Kondisi 3) + M (fallback) — R-PROF-8/9.
    let kondisi3 = null;
    let finalAlternatif = t4.nama;
    if (t4.nama === t3.nama) {
      const d1 = modusKeduaPositif(members, t2.kode, t4.nama);
      if (d1) {
        finalAlternatif = d1.nama;
        kondisi3 = { trigger: true, langkah: 'D1', audit: d1.audit };
      } else {
        const d2 = fallbackBidangKedua(members, t2.kode, rata2[cluster]);
        if (d2) {
          finalAlternatif = d2.nama;
          kondisi3 = { trigger: true, langkah: 'D2', bidangFallback: d2.bidang, kandidatBidang: d2.kandidatBidang };
        } else {
          output.push({
            cluster,
            tabel1: t1,
            tabel2: t2,
            tabel3: t3,
            tabel4: { ...t4, setelahKondisi3: null },
            flag: FLAG_KONSELING,
            alasan: 'rantai Kondisi 3 habis (D3)',
          });
          continue;
        }
      }
    }

    const t5 = {};
    for (const field of ['ekstrakurikuler', 'prestasi', 'kemampuan', 'organisasi', 'kursus']) {
      t5[field] = modusNonAkademik(members, field, t1.kode, t2.kode);
    }

    const prioritas = hitungRekomendasi(t3.nama, t1.kode, t5, rata2[cluster]);
    // R-PROF-12: bidang rekomendasi diturunkan dari nama jurusan final via kamus (menyelamatkan fallback D2, mis. C8 Farmasi -> 7).
    const altBidangKode = DICT.getJurusan(finalAlternatif).bidang;
    const alternatif = hitungRekomendasi(finalAlternatif, altBidangKode, t5, rata2[cluster]);

    output.push({
      cluster,
      rata2: rata2[cluster],
      tabel1: t1,
      tabel2: t2,
      tabel3: t3,
      tabel4: { ...t4, setelahKondisi3: finalAlternatif, kondisi3 },
      tabel5: t5,
      hitungBobot: { prioritas, alternatif },
      outputFinal: {
        cluster,
        rekomendasiPrioritas: prioritas.jurusan,
        bobotPrioritas: prioritas.bobot,
        rekomendasiAlternatif: alternatif.jurusan,
        bobotAlternatif: alternatif.bobot,
      },
      flag: null,
    });
  }
  return { rata2, clusters: output };
}

module.exports = {
  FLAG_KONSELING,
  rata2Mapel,
  modusBidang,
  modusJurusan,
  modusKeduaPositif,
  fallbackBidangKedua,
  modusNonAkademik,
  skorRelevansi,
  pilihMapel,
  hitungRekomendasi,
  runProfiling,
};
