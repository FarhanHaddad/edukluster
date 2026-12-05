-- ============================================================================
-- QA RESET PROFILING (R-PROF-13 / BE-PROF-2)
-- ============================================================================
-- HANYA menyentuh 3 tabel isolasi profiling:
--   1. profiling_recommendation
--   2. profiling_cluster_profile
--   3. profiling_run
--
-- DILARANG KERAS menyentuh tabel kmeans atau preprocessing:
--   (kmeans_run, kmeans_iteration, centroid, cluster_assignment, cluster_result,
--    preprocessing_run, integrated_data, cleaned_data, transformed_data, reduced_data,
--    cluster_profile legacy, recommendation legacy, siswa, siswa_periode).
--
-- Tujuan: melepaskan derived lock profiling (R-PROF-13) dan memungkinkan
-- re-trigger POST /api/profiling/runs pasca perbaikan engine/konfigurasi
-- TANPA mengulang eksekusi K-Means.
-- ============================================================================

-- Opsional: isi angka periodeId (mis. SET @periode_id = 1;) untuk filter per periode,
-- atau biarkan NULL untuk mereset seluruh periode.
SET @periode_id = NULL;

DELETE pr FROM profiling_recommendation pr
INNER JOIN profiling_run prun ON pr.profiling_run_id = prun.id
INNER JOIN kmeans_run kr ON prun.kmeans_run_id = kr.id
INNER JOIN preprocessing_run pre ON kr.preprocessing_run_id = pre.id
WHERE @periode_id IS NULL OR pre.periode_id = @periode_id;

DELETE pcp FROM profiling_cluster_profile pcp
INNER JOIN profiling_run prun ON pcp.profiling_run_id = prun.id
INNER JOIN kmeans_run kr ON prun.kmeans_run_id = kr.id
INNER JOIN preprocessing_run pre ON kr.preprocessing_run_id = pre.id
WHERE @periode_id IS NULL OR pre.periode_id = @periode_id;

DELETE prun FROM profiling_run prun
INNER JOIN kmeans_run kr ON prun.kmeans_run_id = kr.id
INNER JOIN preprocessing_run pre ON kr.preprocessing_run_id = pre.id
WHERE @periode_id IS NULL OR pre.periode_id = @periode_id;

-- Post-check: pastikan ketiga tabel profiling kembali 0 (atau 0 untuk periode terkait)
SELECT
  (SELECT COUNT(*) FROM profiling_run)             AS total_profiling_run,
  (SELECT COUNT(*) FROM profiling_cluster_profile) AS total_profiling_cluster_profile,
  (SELECT COUNT(*) FROM profiling_recommendation)  AS total_profiling_recommendation;
