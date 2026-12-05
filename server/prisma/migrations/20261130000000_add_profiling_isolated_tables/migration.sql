-- Migration BE-PROF-2: 3 tabel isolasi profiling & rekomendasi.
-- NOL modifikasi terhadap tabel existing (termasuk stub legacy cluster_profile & recommendation).

-- CreateTable
CREATE TABLE `profiling_run` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `kmeans_run_id` BIGINT NOT NULL,
    `status` VARCHAR(20) NOT NULL,
    `started_at` DATETIME(0) NULL,
    `completed_at` DATETIME(0) NULL,
    `created_at` TIMESTAMP(0) NULL,
    `updated_at` TIMESTAMP(0) NULL,

    UNIQUE INDEX `profiling_run_kmeans_run_id_key`(`kmeans_run_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `profiling_cluster_profile` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `profiling_run_id` BIGINT NOT NULL,
    `cluster_code` VARCHAR(5) NOT NULL,
    `bidang_1_kode` INTEGER NOT NULL,
    `bidang_1_nama` VARCHAR(50) NOT NULL,
    `bidang_2_kode` INTEGER NOT NULL,
    `bidang_2_nama` VARCHAR(50) NOT NULL,
    `jurusan_prioritas` VARCHAR(150) NOT NULL,
    `jurusan_alternatif` VARCHAR(150) NOT NULL,
    `bidang_prioritas_kode` INTEGER NOT NULL,
    `bidang_alternatif_kode` INTEGER NOT NULL,
    `mapel_prioritas_nama` VARCHAR(50) NOT NULL,
    `mapel_prioritas_value` DECIMAL(8, 4) NOT NULL,
    `mapel_alternatif_nama` VARCHAR(50) NOT NULL,
    `mapel_alternatif_value` DECIMAL(8, 4) NOT NULL,
    `modus_ekstrakurikuler_kode` INTEGER NOT NULL,
    `modus_ekstrakurikuler_label` VARCHAR(100) NOT NULL,
    `modus_prestasi_kode` INTEGER NOT NULL,
    `modus_prestasi_label` VARCHAR(100) NOT NULL,
    `modus_kemampuan_kode` INTEGER NOT NULL,
    `modus_kemampuan_label` VARCHAR(100) NOT NULL,
    `modus_organisasi_kode` INTEGER NOT NULL,
    `modus_organisasi_label` VARCHAR(100) NOT NULL,
    `modus_kursus_kode` INTEGER NOT NULL,
    `modus_kursus_label` VARCHAR(100) NOT NULL,
    `skor_relevansi` JSON NOT NULL,
    `non_akademik_prioritas` INTEGER NOT NULL,
    `non_akademik_alternatif` INTEGER NOT NULL,
    `bobot_prioritas` INTEGER NOT NULL,
    `bobot_alternatif` INTEGER NOT NULL,
    `audit` JSON NOT NULL,
    `created_at` TIMESTAMP(0) NULL,
    `updated_at` TIMESTAMP(0) NULL,

    INDEX `profiling_cluster_profile_run_id_idx`(`profiling_run_id`),
    UNIQUE INDEX `profiling_cluster_profile_run_cluster_key`(`profiling_run_id`, `cluster_code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `profiling_recommendation` (
    `id` BIGINT NOT NULL AUTO_INCREMENT,
    `profiling_run_id` BIGINT NOT NULL,
    `siswa_periode_id` BIGINT NOT NULL,
    `cluster_code` VARCHAR(5) NOT NULL,
    `jurusan_prioritas` VARCHAR(150) NOT NULL,
    `bobot_prioritas` INTEGER NOT NULL,
    `jurusan_alternatif` VARCHAR(150) NOT NULL,
    `bobot_alternatif` INTEGER NOT NULL,
    `created_at` TIMESTAMP(0) NULL,

    INDEX `profiling_recommendation_run_id_idx`(`profiling_run_id`),
    INDEX `profiling_recommendation_siswa_periode_id_idx`(`siswa_periode_id`),
    UNIQUE INDEX `profiling_recommendation_run_siswa_key`(`profiling_run_id`, `siswa_periode_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `profiling_run` ADD CONSTRAINT `profiling_run_ibfk_1` FOREIGN KEY (`kmeans_run_id`) REFERENCES `kmeans_run`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `profiling_cluster_profile` ADD CONSTRAINT `profiling_cluster_profile_ibfk_1` FOREIGN KEY (`profiling_run_id`) REFERENCES `profiling_run`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `profiling_recommendation` ADD CONSTRAINT `profiling_recommendation_ibfk_1` FOREIGN KEY (`profiling_run_id`) REFERENCES `profiling_run`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `profiling_recommendation` ADD CONSTRAINT `profiling_recommendation_ibfk_2` FOREIGN KEY (`siswa_periode_id`) REFERENCES `siswa_periode`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;
