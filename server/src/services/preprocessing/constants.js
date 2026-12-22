const { MATA_PELAJARAN_COLUMNS, HEADER_NAMA, HEADER_KELAS, HEADER_JENIS_KELAMIN } = require('../../utils/excelConstants');


// ===== Vokabulari app-level (tanpa enum DB).
// Status preprocessing_run: terkunci ACTIVE | COMPLETED | SUPERSEDED (lihat komentar schema BE-PRE-0).
const RUN_STATUS = { ACTIVE: 'ACTIVE', COMPLETED: 'COMPLETED', SUPERSEDED: 'SUPERSEDED' };
// State badge pipeline (kontrak FE FR-D01).
const STAGE_STATE = { MENUNGGU: 'MENUNGGU', SELESAI: 'SELESAI', RESET: 'RESET', TERKUNCI: 'TERKUNCI' };

// 18 mapel numerik (urutan kanonik excelConstants) + kolom non-akademik string.
const NUMERIC_FIELDS = MATA_PELAJARAN_COLUMNS.map((c) => c.dbKey);
const NON_AKADEMIK_FIELDS = ['ekstrakurikuler', 'prestasi', 'kemampuan', 'organisasi', 'kursus', 'jurusan_1', 'jurusan_2'];

// ===== BE-PRE-4 Reduksi (FR-D04): kontrak ringkasan "kolom yang dibuang".
// Sumber kebenaran label identitas = header kanonik excelConstants (HEADER_NAMA/HEADER_KELAS/
// HEADER_JENIS_KELAMIN). NIS TIDAK dibuang — dipertahankan sebagai META via join
// siswa_periode -> siswa (tabel reduced_data memang tidak punya kolom identitas apa pun).
const REDUCTION_DROPPED_LABELS = [HEADER_NAMA, HEADER_KELAS, HEADER_JENIS_KELAMIN];
// 25 fitur hasil transformasi yang diproyeksikan apa adanya ke reduced_data.
const REDUCTION_FEATURE_FIELDS = [...NUMERIC_FIELDS, ...NON_AKADEMIK_FIELDS];
// Ringkasan fitur final utk response summary (kontrak tiket).
const REDUCTION_FITUR_FINAL = `${REDUCTION_FEATURE_FIELDS.length} numerik + NIS (meta)`;

module.exports = { RUN_STATUS, STAGE_STATE, NUMERIC_FIELDS, NON_AKADEMIK_FIELDS, REDUCTION_DROPPED_LABELS, REDUCTION_FEATURE_FIELDS, REDUCTION_FITUR_FINAL };
