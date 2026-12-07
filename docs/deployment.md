# Deployment, backup and recovery

Panduan operasional terkini: **[Deployment Flowbase](deploy-flowbase.md)**.

Panduan itu mencakup environment/secret, HTTPS langsung, migrasi, pendaftaran owner, staging Geng Ayam, penyimpanan aset, backup terenkripsi, update dan rollback. Gunakan panduan tersebut sebagai acuan, menggantikan perintah DineFlow lama pada halaman ini.

## Backup and restore

Lihat [backup dan restore pada panduan deployment](deploy-flowbase.md#7-backup-and-restore) dan [hasil uji/runbook pemulihan](flowbase-production-readiness.md#encrypted-backup-and-restore-drill). Database dan gambar wajib dicadangkan bersama; bukti privat berada di database. Jangan memakai `down -v` untuk update.

## Verification

Lihat [laporan kesiapan produksi](flowbase-production-readiness.md) untuk bukti pengujian lokal dan batas operasional. Deployment pada server/domain nyata, SMTP eksternal dan backup off-site belum diaktifkan dalam sesi ini.
