# QA reset pipeline (seluruh periode)

Skrip ini mengosongkan hasil preprocessing, K-Means, profiling, dan semua konfigurasi kategori untuk SELURUH periode. Tidak mendukung filter periode; `--all` wajib untuk menegaskan cakupan.

## Penggunaan

Dari root proyek:

```sh
cd server
npm run qa:preprocessing:reset -- --all
# Periksa jumlah target pada preview sebelum melanjutkan.
npm run qa:preprocessing:reset -- --all --execute
```

Sebelum execute: pastikan backup dapat dipulihkan, periksa tujuan DATABASE_URL secara lokal tanpa membagikan kredensial, hentikan backend/worker dan semua proses yang menulis pipeline. Jalankan kembali backend setelah reset selesai. Preview hanya menghitung data; tidak menghapus. Preview dan execute merupakan transaksi terpisah sehingga jumlah dapat berubah jika ada proses penulis lain.

## Data yang dihapus

- Profiling: profiling_recommendation, profiling_cluster_profile, profiling_run.
- K-Means: recommendation, cluster_profile, cluster_result, cluster_assignment, centroid, kmeans_iteration, kmeans_run.
- Preprocessing: reduced_data, transformed_data, cleaned_data, integrated_data, category_mapping, preprocessing_run.
- Konfigurasi kategori: category_assignment, category_option (semua field dan periode).

Data Admin, Periode, siswa, siswa_periode, nilai_akademik, dan non_akademik dipertahankan. Tidak ada TRUNCATE, perubahan schema, penonaktifan FK, atau reset auto-increment.

Penghapusan menggunakan allowlist dan urutan child-first dalam satu transaksi Serializable, timeout 120 detik. Kesalahan membatalkan transaksi; tidak ada retry otomatis. Output sukses menampilkan before, deleted, dan remaining. Pengulangan pada tabel kosong menghasilkan hitungan nol.

Setelah reset, uji ulang Integrasi → Cleaning → konfigurasi kategori/assignment → Transformasi → Reduksi → K-Means → Profiling. Konfigurasi kategori custom harus dibuat kembali; data sumber kategori pada non_akademik tetap tersedia.

## Validasi offline

```sh
node --test qa/preprocessing/reset_pipeline.test.js
```

Tes memakai mock database dan membaca relasi schema untuk memeriksa urutan. Ini tidak membuktikan kesesuaian schema dengan database aktual atau rollback MySQL secara langsung. Skrip reset profiling lama tidak diubah.
