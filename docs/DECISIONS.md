# DECISIONS LOG (ADR) — EduCluster

- ADR-001: Monorepo (client/ server/ shared/ docs/ + npm workspaces). Alasan: developer solo, Zod single-source FE+BE, satu repo untuk penguji & publik.
- ADR-002: Backend-first, vertical slice per sprint. Alasan: risiko tertinggi = reproduksi angka K-Means skripsi; kontrak angka desain = acceptance test siap pakai.
- ADR-003: Server pakai CommonJS. Alasan: Jest + Supertest zero-config di Sprint 7.
- ADR-004: Database run-based (preprocessing_run / kmeans_run = snapshot eksekusi); ON DELETE RESTRICT untuk hasil historis, CASCADE untuk data olahan. Alasan: audit trail (NFR), invalidasi hilir (FR-D05), blokir hapus siswa ter-cluster (FR-C03).
- ADR-005: Dark mode dikerjakan terakhir (Sprint 7) via class toggle + token DESIGN.md. Alasan: fokus implementasi ke logika & validasi algoritma dulu.
- ADR-006: Pembagian role — Qwen Coder = eksekutor kode via repo GitHub; Mentor chat = arsitek & reviewer; Owner (Farhan) = merge, tag, keputusan final.
## D-0XX — R-FE-1: Batas Verifikasi Agent FE & Protokol Tes UI Manual Owner

- Status: Accepted | Tanggal: 2026-12-11
- Terkait: ORACLE_PROF (Rules v3 bagian I), tiket FE-PROF, R-PROF-13/14
- Menggantikan: - (ruling baru)

### Konteks
1. Insiden 2026-12-11: agent FE (Antigravity) menjalankan subagent browser-verifier
   atas inisiatif sendiri, menguji seluruh fitur halaman Profiling, dan mengambil
   screenshot per tes padahal tidak diperintahkan tiket. Dampak: kuota baseline
   model habis (refresh 13 Des 2026 23:04), sesi berhenti sebelum commit+push;
   kerja hanya selamat di working tree lokal.
2. Verifikasi visual UI membutuhkan penilaian manusia terhadap desain dan konteks
   skripsi; screenshot otomatis tidak menggantikan verifikasi oracle oleh Owner.
3. Setiap tiket FE sudah memiliki verifikasi murah dan deterministik:
   `npm run build` (client) + test unit/engine terkait.

### Keputusan (R-FE-1)
1. Batas verifikasi agent FE HANYA: (a) `npm run build` client hijau;
   (b) test unit/engine yang relevan dengan perubahan; (c) typecheck/lint statis
   bila ada. DILARANG menjalankan browser-verifier, dev-server untuk click-through,
   atau mengambil screenshot, KECUALI tiket memuat seksi eksplisit `[UI-VERIFY]`.
2. Verifikasi visual & fungsional UI adalah hak prerogatif Owner (tes manual di
   lokal) memakai checklist ORACLE_PROF pada lampiran entri ini.
3. Setiap tiket FE WAJIB memuat klausul:
   "Verifikasi: hanya `npm run build`. DILARANG browser-verifier, DILARANG
   screenshot, DILARANG click-through dev-server. Owner yang tes manual."
4. Bila agent menemukan hal yang butuh verifikasi runtime, catat di laporan akhir
   sebagai "kandidat tes manual Owner" — JANGAN dieksekusi sendiri.
5. Proteksi kerja: agent FE WAJIB commit+push WIP segera setelah satu set
   komponen selesai, sebelum verifikasi tambahan apa pun; commit final saat AC
   hijau. Kuota dapat habis kapan saja; kerja uncommitted = risiko kehilangan.
6. Budget token: agent WAJIB berhenti dan melapor bila langkah diperkirakan
   keluar dari scope tiket; menambah langkah verifikasi di luar scope =
   pelanggaran protokol.

### Konsekuensi
- Positif: kuota aman; tanggung jawab verifikasi jelas; oracle
  (Excel = API = UI) tetap dikendalikan Owner.
- Risiko: regresi visual baru ketahuan saat tes Owner; dimitigasi oleh token
  desain (DESIGN.md) dan frame Stitch sebagai referensi layout semata.

### Lampiran — Protokol Tes UI Manual Owner (Screen 9 Profiling)
Jalankan setelah branch FE siap: server + client hidup, login, buka `/profiling`.
1. StatCards: 10 | 105 | 0.6/0.2/0.2 | chip "Profil siap".
2. Count picker: C1 10, C2 1, C3 14, C4 3, C5 14, C6 28, C7 5, C8 13, C9 9, C10 8.
3. Kartu C1: Teknik Industri 64 | Manajemen 69. Kartu C3: Teknik Informatika 75 |
   Sistem Informasi 75 (mapel Informatika 85.5805, non-akad Olahraga/Tidak Ada/
   Digital/Tidak Ada/Tidak Ada). Kartu C8: DKV 71 | Farmasi 73 (Biologi 85.3149).
4. Tabel siswa: NIS 4250 → C9 Akuntansi 69 / Manajemen 69; NIS 4321 → C2
   Kedokteran 78 / Teknik Informatika 79.
5. Filter C5 → 14 baris Ilmu Keolahragaan 74 / Pendidikan Jasmani 74;
   search "Nandyra" → 1 baris; pagination "Menampilkan 1–10 dari 105 siswa",
   11 halaman.
6. String HARAM muncul di DOM (dummy Stitch): "Sosiologi", "Agribisnis",
   "Desain Komunikasi Visual", "22 siswa", pasangan bobot C3 "71/74".
7. Tema dark & light via token (DESIGN.md); nol hex hardcoded; nol prefix `dark:`.
8. State kosong: (i) K-Means belum COMPLETED → CTA "Buka K-Means & Visualisasi";
   (ii) K-Means COMPLETED tetapi profiling 404 → tombol "Jalankan Profiling"
   (POST → 201); POST kedua → toast 409 (lock R-PROF-13).
9. Bukti (screenshot/video) disimpan Owner untuk Bab 4 — bukan oleh agent.

## D-0XX — Register R-RIW (Menu Riwayat / Audit Trail)
- R-RIW-1: Riwayat = audit trail READ-ONLY tiga tab: K-Means, Preprocessing,
  Profiling; v1 hanya run COMPLETED (run gagal tidak meninggalkan baris).
- R-RIW-2: Movers (siswa berpindah) ditampilkan PENUH di modal detail
  (scrollable); DILARANG penggalan "...N siswa lain".
- R-RIW-3: Baris Durasi per iterasi TIDAK ditampilkan (tidak tersimpan di
  schema; tidak dapat direkonstruksi pasca-fakta).
- R-RIW-4: Filter periode per tab: default periode aktif + opsi "Semua
  Periode"; page size 10 konsisten seluruh tabel.
- R-RIW-5: Mapping badge: K-Means COMPLETED+converged="Konvergen" (hijau),
  COMPLETED tanpa konvergen="Tidak Konvergen" (amber); Preprocessing
  COMPLETED="Selesai"; Profiling COMPLETED="Profil siap".
- R-RIW-6: DBI TAMPIL di Riwayat (konteks sejarah); larangan DBI (R-LAP-5)
  hanya berlaku menu Laporan.
- R-RIW-7: Nol mutasi dari UI Riwayat; reset hanya jalur QA script.
- R-RIW-8: Data boundary: frame Stitch = layout saja; seluruh nilai dari API.