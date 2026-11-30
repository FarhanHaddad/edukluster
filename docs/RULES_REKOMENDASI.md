===============================================================
**RULES** **FINAL** v2 — **PENETAPAN** **REKOMENDASI** **JURUSAN** & **PROFILING**
EduCluster **SMA** Widuri — Sprint 6 (menggantikan v1 / Rules_Rekomendasi.txt)
Tanggal kunci: **2026**-11-25 | Status: **ORACLE** = workbook *Rekomendasi Jurusan.xlsx*
Perubahan v2: +R-**PROF**-5, +R-**PROF**-8, +R-**PROF**-9, arsitektur workbook,
# checkpoint lengkap, log insiden, appendix oracle K-Means.
- **INPUT** **DATA** (**SUMBER** **KEBENARAN** **TUNGGAL**)
A1. Sheet MASTER_SISWA (baris 2-**106**, **105** siswa). Peta kolom:
    A=No, B=Nama, C=**NIS**, D=Cluster final (C1-**C10**),
    E..V = 18 mapel mentah 0-**100** pasca-cleaning (E=Agama, F=**PKN**,
    G=B.Indo, H=B.Ing, I=Mtk Wajib, J=Sejarah, K=**PJOK**, L=S.Rupa,
    M=B.Jepang, N=Biologi, O=Fisika, P=Kimia, Q=Informatika,
    R=Mtk Lanjut, S=Geografi, T=Sosial, U=Pkwu, V=Ekonomi),
    W/X = Ekstrakurikuler teks/kode, Y/Z = Prestasi teks/kode,
    AA/AB = Kemampuan teks/kode, AC/AD = Organisasi teks/kode,
    AE/AF = Kursus teks/kode, AG/AH = Jurusan 1 teks/kode bidang,
    AI/AJ = Jurusan 2 teks/kode bidang.
A2. Sheet **KAMUS** blok 1 = **MATRIKS** **RELEVANSI**: label A2:**A26** (25 baris:
    **EKS** 1-4, **PRESTASI** 1-5, **KEMAMPUAN** 1-8, **ORG** 1-4, **KURSUS** 1-4),
    nilai B2:**L26** (kolom = kode bidang 1-11), skor 0-**100** kelipatan 10.
    Offset baris lookup: **EKS**=kode, **PRESTASI**=kode+4, **KEMAMPUAN**=kode+9,
    **ORG**=kode+17, **KURSUS**=kode+21.
A3. Sheet **KAMUS** blok 2 = **KAMUS** **JURUSAN** N2:**Q25** (24 baris **URUT** **ABJAD**):
    N=Nama, O=Kode bidang, P=Mapel A, Q=Mapel B (kosong bila tunggal).
    Ber-mapel ganda: Farmasi, Ilmu Keperawatan, Kedokteran = Biologi/Kimia;
    **PGSD** = Sosial/B.Indonesia; Teknologi Pangan = Kimia/Biologi.
    **URUTAN** **BARIS** **INI** = tie-break terakhir (bukan abjad murni, tapi posisi).
A4. Sheet **KAMUS** blok 3 = **BIDANG**->**MAPEL** **SELARAS** S2:**T12** (untuk Kondisi 1):
    1=Fisika, 2=Informatika, 3=Ekonomi, 4=Sosial, 5=B.Indo, 6=S.Rupa,
    7=Biologi, 8=**PJOK**, 9=Kimia, 10=Fisika, 11=Sosial.
A5. Sheet RATA2_MAPEL: A2:**A11** cluster, header B1:S1, isi B2:**S11** =
    **ROUND**(**AVERAGEIFS**(MASTER_SISWA!E$2:E$**106**;MASTER_SISWA!$D$2:$D$**106**;$A2);4)
    -> mean 4 desimal per mapel per cluster.
A6. Kode bidang: 0=Tidak Ada/Tidak Memilih, 1=Teknik, 2=Komputer,
    3=Ekonomi, 4=Sosial, 5=Bahasa, 6=Seni, 7=Kesehatan, 8=Olahraga,
    9=Sains Terapan, 10=Arsitektur, 11=**PGSD**.
A7. R-**PROF**-5 (**HARMONISASI** **EJAAN**): nama mapel di **KAMUS** kolom P, Q, T
    **WAJIB** identik header RATA2_MAPEL: pakai *B.Indo*, *B.Ing*, *S.Rupa*
    (**BUKAN** *B.Indonesia*/*B.Inggris*/*Seni Rupa*). Sel terkoreksi:
    P4, **P19**, **P17**, **P18**, **Q14**, T6, T7. Pelanggaran = **MATCH** #N/A diam-diam.

- **URUTAN** **PROSES** (R-**PROF**-6) — **WAJIB**, **TIDAK** **BOLEH** **DITUKAR**
B1. RATA2_MAPEL (independen).
B2. Modus **BIDANG** **STUDI** Jurusan 1 & Jurusan 2 per cluster; seri -> Kondisi 1.
B3. Modus **NAMA** **JURUSAN** 1 dalam bidang terpilih 1 (seri -> Kondisi 2) =
    **PRIORITAS**; modus **NAMA** **JURUSAN** 2 dalam bidang terpilih 2
    (seri -> Kondisi 2, lalu Kondisi 3) = **ALTERNATIF**.
B4. Mapel 1/2 via kamus jurusan (A3); ganda -> mean tertinggi (R-**PROF**-3);
    nilai = mean 4 desimal dari RATA2_MAPEL.
B5. Modus 5 fitur non-akademik per cluster (kode+label).
B6. Skor relevansi = matriks (A2): baris = kode modus fitur (offset A2),
    kolom = kode bidang terpilih; kode 0 -> skor 0.
B7. Bobot prioritas & alternatif (bagian F).
B8. Output final per cluster (bagian H).

- **ATURAN** **MODUS** & **TIE**-**BREAK** (**DETERMINISTIK** — Excel = aplikasi)
C1. Modus = frekuensi terbanyak dalam cluster.
C2. **KONDISI** 1 (modus **BIDANG** seri >=2): bandingkan mean mapel selaras (A4)
    tiap kandidat di RATA2_MAPEL; tertinggi menang. Mean seri -> frekuensi
    gabungan bidang di Jurusan1+Jurusan2 tertinggi -> kode terkecil.
    Kandidat >2: bandingkan mean semua kandidat, tertinggi menang.
C3. **KONDISI** 2 (modus **NAMA** **JURUSAN** seri dalam bidang terpilih): gabungan
    hitungan nama itu di Jurusan1+Jurusan2 dalam cluster; tertinggi menang;
    seri -> urutan baris kamus jurusan (A3) yang pertama menang.
C4. **KONDISI** 3: lihat R-**PROF**-8 (rantai lengkap).
C5. Tie-break modus **FITUR** non-akademik: frekuensi tertinggi -> kode terkecil
    (R-**PROF**-4). Contoh: C4 ekskul seri 3 arah (2,3,4 @1) -> modus 2 (Seni).
C6. Kode 0 kandidat **SAH** untuk modus fitur (prestasi semua Tidak Ada ->
    modus Tidak Ada). Untuk **BIDANG**: modus bidang = 0 -> **KONSELING** **MANUAL**,
    bobot tidak dihitung.
C7. Kolom audit kandidat seri diisi **OTOMATIS** (R-**PROF**-7): bidang terurut
    mean desc -> kode asc; jurusan terurut gabungan desc -> posisi kamus asc.

- R-**PROF**-8 — **RANTAI** **FALLBACK** **KONDISI** 3 (lengkap, 3 langkah)
    Trigger: jurusan 2 terpilih (K Tabel 4) == jurusan prioritas (K Tabel 3).
    D1. Ambil modus **KEDUA** **POSITIF** Jurusan 2 dalam bidang terpilih 2
    (frekuensi tertinggi kedua dengan frek>0, mengecualikan nama yang
    sudah terpilih; tie-break seperti C3). Implementasi = kolom L
    dengan mask R-**PROF**-9.
    D2. Bila **TIDAK** **ADA** modus kedua positif (bidang hanya berisi 1 jurusan):
    ambil modus Jurusan 2 pada bidang dengan **FREKUENSI** **BIDANG** **KEDUA**
    **TERTINGGI** (selain bidang terpilih). Seri antar bidang -> tie-break:
    mean mapel selaras desc -> frekuensi gabungan (AH+AJ) desc ->
    kode bidang terkecil. (Otomatisasi Excel = rumus **M39**.)
    D3. Bila tetap nihil -> flag ***KONSELING** **MANUAL*** (**STOP** & **LAPOR**).
    **DISIPLIN** **KOLOM** M: hanya boleh berisi keluaran D2 atau teks
    ***KONSELING** **MANUAL***. **DILARANG** teks bebas (insiden *Desain grafis*).

- R-**PROF**-9 — **PENCARIAN** **MODUS** **KEDUA** (kolom L Tabel 4)
    Mask kandidat: (kode bidang == bidang terpilih) * (nama <> K terpilih)
    * (frekuensi > 0). Urutan: frekuensi desc -> gabungan (J1+J2) desc ->
    posisi baris kamus asc. Menutup celah rumus lama *frek<top* yang
    melewatkan kandidat berfrekuensi sama dengan modus pertama.

- **PEMBOBOTAN** (**PER** **CLUSTER**, **DUA** **SKEMA**)
F1. **PRIORITAS** fokus bidang terpilih 1; **ALTERNATIF** fokus bidang terpilih 2.
F2. **AKADEMIK** = nilai mapel (B4), mean 4 desimal (R-**PROF**-2; modus **TIDAK**
    dipakai untuk akademik).
F3. **NON**-**AKADEMIK** = (Eks+Prestasi+Kemampuan+Organisasi+Kursus)/5 dari B6;
    selalu integer kelipatan 2 (matriks kelipatan 10).
F4. **MINAT** = **100** konstan (jurusan rekomendasi = modus cluster sendiri).
F5. **BOBOT** = **ROUND**(0.6*Akademik + 0.2*NonAkademik + 0.2*Minat; 0) HALF_UP.
F6. Offset matriks lihat A2; kolom = kode bidang terpilih.

- **KASUS** **TEPI** & **PAGAR**
G1. Cluster singleton (C2): semua modus = nilai siswa itu; freq 1 runner 0.
G2. Jurusan ber-mapel ganda: pilihan bisa beda antar cluster (mean
    tertinggi cluster tsb); audit menampilkan kedua kandidat.
G3. Kategori/jurusan **BARU** di luar **KAMUS**: Excel #N/A; aplikasi **STOP** & **LAPOR**;
    dilarang menebak 0 (R-**PROF**-1). Perluasan **KAMUS** = tiket terpisah.
G4. Modus bidang = 0 -> **KONSELING** **MANUAL** (C6).
G5. Rantai Kondisi 3 habis -> **KONSELING** **MANUAL** (D3).
G6. Presisi: mean mapel 4 desimal HALF_UP; bobot 0 desimal HALF_UP;
    **TIDAK** **ADA** pembulatan di tengah akumulasi.
G7. Locale Excel: konstanta array pakai **TITIK**-**KOMA** {0;1;2;...;11} karena
    list separator = ; (koma = desimal). Salah separator = error parse.
G8. Segitiga kuning *Formula Refers to Empty Cells* pada kolom audit saat
    tidak seri = **KOSMETIK** (branch tidak dieksekusi); nilai "" = benar.
    Nonaktifkan via Options>Formulas atau Ignore Error per range.

- **GRANULARITAS** & **OUTPUT**
H1. Rekomendasi dihitung **PER** **CLUSTER** (10 baris).
H2. Siswa **MEWARISI** jurusan+bobot cluster-nya (tabel recommendation **105**
    baris bernilai cluster) sesuai FR-**F02**.
H3. OUTPUT_FINAL: Cluster | Rek Prioritas | Bobot Prioritas |
    Rek Alternatif | Bobot Alternatif (format Tabel 3.36 skripsi).
H4. ORACLE_PROF = workbook terisi; engine **WAJIB** reproduksi sel-per-sel
    termasuk urutan tie-break dan urutan daftar kamus.

## REGISTER RULING TERKUNCI

R-**PROF**-1  Scope **KAMUS** v1 = data saat ini; unknown = **STOP** & **LAPOR**/#N/A. R-**PROF**-2  Akademik = mean 4 desimal; modus hanya bidang/jurusan/non-akad. R-**PROF**-3  Jurusan ber-mapel ganda -> mean tertinggi per cluster. R-**PROF**-4  Tie modus fitur -> kode terkecil. R-**PROF**-5  Harmonisasi ejaan mapel **KAMUS** vs header RATA2_MAPEL (A7). R-**PROF**-6  Urutan proses B1-B8. R-**PROF**-7  Kandidat seri otomatis (mean/gabungan desc, kode/posisi asc). R-**PROF**-8  Rantai fallback Kondisi 3 D1-D3 + disiplin kolom M. R-**PROF**-9  Mask & urutan modus kedua (kolom L). Bobot 0.6/0.2/0.2 (**PRD** FR-**F03**), minat **100**, HALF_UP.

- **ARSITEKTUR** **WORKBOOK** (anchor baris & referensi silang)
J1. MODUS_CLUSTER: Tabel 1 (bidang J1) judul 1/header 2/data 3-12;
    Tabel 2 (bidang J2) 13/14/15-24; Tabel 3 (nama J1) 25/26/27-36;
    Tabel 4 (nama J2) 37/38/39-48 (+kolom L Kondisi 3, M fallback);
    Tabel 5 (non-akademik) 49/50/51-60.
J2. Kolom Tabel 1&2: A Cluster | B kode | C nama | D freq | E runner |
    F tie | G kand1 | H kand2 | I mean1 | J mean2 | K terpilih.
    Kolom Tabel 3: A | B kode bidang terpilih | C nama modus | D freq |
    E runner | F tie | G kand1 | H kand2 | I gab1 | J gab2 | K terpilih.
    Kolom Tabel 4: sama + L setelah Kondisi 3 + M hasil fallback.
    Kolom Tabel 5: A | B/C eks | D/E prestasi | F/G kemampuan |
    H/I organisasi | J/K kursus (kode+nama).
J3. Referensi silang: T3.B=**INDEX**(T1.K$3:K$12;**MATCH**(A;T1.A$3:A$12;0));
    T4.B=**INDEX**(T2.K$15:K$24;**MATCH**(A;T2.A$15:A$24;0));
    T4.L membandingkan K4x dengan **INDEX**(T3.K$27:K$36;...);
    HITUNG_BOBOT prioritas (baris 2-11): jurusan=T3.K$27:K$36,
    bidang=T1.K$3:K$12, kode fitur=T5 B/D/F/H/J$51:60;
    alternatif (baris 14-23): jurusan=T4.L$39:L$48, bidang=T2.K$15:K$24;
    OUTPUT_FINAL baris 2-11 = HITUNG_BOBOT B/N (2-11) & B/N (14-23).
J4. HITUNG_BOBOT kolom: A Cluster | B Jurusan | C Bidang | D Mapel_name |
    E Mapel_kandidat2 | F Mapel_value | G..K skor 5 fitur | L NonAkademik |
    M Minat(**100**) | N Bobot.

- **CHECKPOINT** **TERVERIFIKASI** (audit independen Mentor dari Dataset_Siswa)
K1. Tabel 1 (kode,freq,runner,tie,terpilih): C1 1,4,2,F,1 | C2 7,1,0,F,7 |
    C3 2,5,4,F,2 | C4 seri 3 arah(2,4,6@1) kand(4,2) mean 76.**3333**/75.**4444**
    -> 4 | C5 8,8,2,F,8 | C6 4,12,7,F,4 | C7 seri(6,8@2) mean 71.**6667**/
    70.**3333** -> 6 | C8 6,5,3,F,6 | C9 seri(3,6@3) mean 81.**4521**/74.**2222** -> 3 |
    **C10** 3,3,2,F,3.
K2. Tabel 2: C1 seri(3,4@3) mean 82.**2252**/75.**9145** -> 3 | C2 2,1,0,F,2 |
    C3 2,4,3,F,2 | C4 seri 3 arah -> 4 | C5 8,5,2,F,8 | C6 4,8,7,F,4 |
    C7 4,2,1,F,4 | C8 6,4,2,F,6 | C9 seri(2,3@3) mean 81.**4521**/79.**8518** -> 3 |
    **C10** 1,4,2,F,1.
K3. Tabel 3 (jurusan terpilih): C1 Teknik Industri(4) | C2 Kedokteran(1) |
    C3 Teknik Informatika(5) | C4 Hukum(1) | C5 Ilmu Keolahragaan(5,run3) |
    C6 Ilmu Komunikasi(7,run3) | C7 **DKV**(2) | C8 **DKV**(4,run1) |
    C9 Akuntansi(2,run1) | **C10** Manajemen(3).
K4. Tabel 4: C1 Manajemen(2)->L Manajemen | C2 Teknik Informatika->L sama |
    C3 Sistem Informasi(3)->L sama | C4 Psikologi->L sama |
    C5 Pendidikan Jasmani(3,run2)->L sama | C6 Ilmu Komunikasi(5,run2)->
    L **PSIKOLOGI** (Kondisi 3 D1: modus kedua positif) | C7 seri(Hukum,Psikologi
    @1; gab 1-1) -> K Hukum (posisi kamus) -> L Hukum | C8 **DKV**(4)->K **DKV** ==
    prioritas -> L **FARMASI** via M (D2: bidang kedua seri 10 vs 7 @2 -> Kondisi 1
    Biologi 85.**3149** > Fisika 70.**6728** -> bidang 7 -> modus Farmasi 2) |
    C9 Manajemen(2)->L Manajemen | **C10** Teknik Industri(3)->L Teknik Industri.
K5. Tabel 5: C1 1 Olahraga/0 Tidak Ada/6 Sains & Teknik/2 Sosial/0 Tidak Ada |
    C2 3 **KIR**/0/6 Analisis/3 **OSIS**/1 Bimbel | C3 1(12,run2)/0(14)/4 Digital
    (7,run3)/0(7,run4)/0(14) | C4 2 Seni(seri 3 arah)/0/3 Seni(seri 3 arah)/
    0/0 | C8 4 Literasi(7,run5)/0(13)/3 Seni(4,run3)/0(12,run1)/1 Bimbel(10).
K6. HITUNG_BOBOT: C1 prioritas Fisika 66.**4747** skor 0/0/**100**/0/0 NonAkad 20
    **BOBOT** 64; alternatif Ekonomi 82.**2252** skor 0/0/0/0/0 NonAkad 0 **BOBOT** 69.
    C2 prioritas Biologi 84.**0000** (vs Kimia 48.**0000**) skor 80/0/50/0/50
    NonAkad 36 **BOBOT** 78; alternatif Informatika 87.**0000** skor 50/0/80/0/50
    NonAkad 36 **BOBOT** 79. C8 prioritas S.Rupa 78.**7436** skor 0/0/**100**/0/0
    NonAkad 20 **BOBOT** 71; alternatif Farmasi->Biologi 85.**3149** skor
    0/0/0/0/50 NonAkad 10 **BOBOT** 73.
K7. OUTPUT_FINAL terverifikasi sebagian: C1 64/69 | C2 78/79 | C8 71/73.
    Sisanya menunggu audit penuh setelah Tabel 5 + HITUNG_BOBOT terisi.

- **LOG** **INSIDEN** & **PELAJARAN**
L1. *Desain grafis* di **M46** (teks bebas luar **KAMUS**) -> ditolak; benar =
    Farmasi via R-**PROF**-8 D2. Pelajaran: kolom M disiplin ketat (D).
L2. #N/A senyap akibat ejaan mapel beda sheet -> R-**PROF**-5.
L3. Error parse {0,1,2,...} -> separator locale harus {0;1;2;...} (G7).
L4. Segitiga kuning *refers to empty cells* = kosmetik (G8).
L5. Typo *==IF(* di chat vs sheet: pastikan satu *=* saat entry.

- **APPENDIX** K-**MEANS** (input profiling; jangan diubah tanpa tiket)
M1. Cluster final = kolom D MASTER_SISWA (hasil run synced **2025**/**2026**
    Ganjil): distribusi [10,1,14,3,14,28,5,13,9,8]; moves
    [**105**,15,5,4,2,2,1,1,0]; convergedAt 8; totalIterations 9.
M2. Engine terkunci **MODE** D (R-KM-36 v3): jarak dibulatkan HALF_UP 4 desimal
    **SEGERA** setelah sqrt (dipakai banding/tie-break/simpan); centroid =
    rata-rata -> HALF_UP 4 desimal di batas; seed dinamis baris
    [8,17,21,28,36,48,58,69,88,99] reduced_data **ORDER** BY id **ASC**.
M3. ORACLE_MANUAL = angka M1; Fixture G test assert **COCOK**; bridge
    kmeans.regime.bridge.js = instrumen divergensi **WAJIB** tiap periode baru.

- **LANGKAH** **BERIKUTNYA** (status saat dokumen ini dibuat)
N1. Tabel 1-4 **SELESAI** & teraudit 10/10 (termasuk C6 Psikologi, C7 Hukum,
    C8 Farmasi). Tabel 5 (**MODUS** **NON** **AKADEMIK**) sedang diisi (checkpoint K5).
N2. Setelah Tabel 5: isi HITUNG_BOBOT (2 tabel) + OUTPUT_FINAL via peta J3/J4.
N3. Paste hasil penuh -> audit independen Mentor -> ORACLE_PROF **TERKUNCI**.
N4. Emit tiket BE-**PROF**-1 (engine profiling murni: kamus + modus + Kondisi
    1/2/3 + bobot; fixture = Dataset_Siswa) & BE-**PROF**-2 (service + persist
    cluster_profile/recommendation + endpoint), AC = reproduksi ORACLE_PROF
#     sel-per-sel; lalu FE-PROF (Screen 9).