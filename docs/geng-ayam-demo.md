# Dummy Geng Ayam dan penyimpanan aset

Seed ini terpisah dari `rumah-rasa`, `uji-roti`, dan bisnis lain. Identitas mengacu pada screenshot yang diberikan pengguna: Geng Ayam, slogan **Satu Nusa Satu Rasa**, kontak 0812-8889-6868, dan alamat Hampton Promenade. Informasi tersebut disalin sebagai referensi, bukan diverifikasi ulang. Cabang kedua, menu, harga, saldo dan seluruh transaksi adalah simulasi bertanda DATA UJI. Gambar adalah kartu ilustrasi orisinal dengan label DATA UJI, bukan logo resmi atau foto produk asli.

## Menjalankan seed

Seed merupakan fixture development/test, terpisah dari pembuatan akun produksi.
Akun dummy baru langsung aktif dan tidak mengantrekan email aktivasi; rerun tidak
mengaktifkan ulang akun yang dinonaktifkan atau mengganti kata sandi. Superadmin
dibuat melalui `platform-bootstrap.ts` yang memerlukan MFA, bukan oleh seed dummy.
Bootstrap owner lama sudah dinonaktifkan sesuai kebijakan superadmin.

Sesudah database development aktif dan migrasi diterapkan, jalankan dari root proyek:

```powershell
$env:DEMO_PASSWORD = 'GengAyam-demo-2026!'
pnpm db:demo:geng-ayam
Remove-Item Env:DEMO_PASSWORD
```

Jika pnpm belum terpasang global, gunakan `npm exec --yes --package=pnpm@10.32.1 -- pnpm db:demo:geng-ayam` dengan environment password yang sama. Password diberikan lewat DEMO_PASSWORD, tidak ditanam di implementasi seed. Akun yang sudah ada tidak direset saat seed diulang dengan password lain. Seed menolak NODE_ENV=production, benturan email/slug tanpa marker dummy, dan tidak menghapus data. Jalankan satu proses seed untuk dataset ini pada satu waktu. Jika proses terhenti, perintah yang sama dapat dilanjutkan; kunci idempotensi mempertahankan transaksi yang telah berhasil. Edit yang bertabrakan saat seed belum lengkap dapat membuat proses menolak melanjutkan daripada menimpa perubahan.

Login: http://localhost:3000/staff/login.

### Generate QR meja melalui aplikasi

Buka **QR & Meja** (`/admin/tables`) setelah memilih outlet. Tombol
**Generate QR semua meja** menyiapkan QR untuk seluruh meja aktif outlet tersebut.
Setiap kartu menyediakan unduh PNG dan tautan menu meja; **Cetak semua QR**
mencetak kartu dalam dua kolom tanpa navigasi aplikasi. **Lihat QR** tetap tersedia
untuk satu meja dan **Lihat QR toko** untuk menu umum. Generator dimuat hanya saat
dibutuhkan dan tidak mengirim request API tambahan. Hasil lama disembunyikan jika
outlet, label atau token meja berubah. Gunakan domain atau alamat LAN saat membuka
aplikasi sebelum generate agar QR bisa dipindai dari HP; localhost ditandai sebagai
tautan pengujian lokal.

| Email dummy | Peran / akses awal |
|---|---|
| owner@gengayam.test | Owner, kedua outlet, seluruh pengaturan |
| manager@gengayam.test | Manager, keuangan kedua outlet |
| finance@gengayam.test | Finance, keuangan kedua outlet |
| viewer@gengayam.test | Viewer: hanya kas Hampton dan bank cabang simulasi |
| cashier@gengayam.test | Kasir Hampton, POS outlet Hampton |
| kitchen@gengayam.test | Dapur Hampton |
| cashier.cabang@gengayam.test | Kasir cabang simulasi, tanpa akses Hampton |

Menu pelanggan: `/m/geng-ayam-hampton-demo` dan `/m/geng-ayam-cabang-demo`. Pilih workspace setelah login untuk berpindah outlet sesuai membership. Owner mengatur akses melalui **Identitas & modul → Izin anggota dan akun keuangan**. Manager/Finance mengikuti hak keuangan yang tersedia; peran ini tidak otomatis menjadi kasir POS.

## Isi dataset

- Satu bisnis, dua outlet: Hampton (DATA UJI) dan Cabang Simulasi (DATA UJI). Cabang simulasi bukan klaim lokasi bisnis nyata.
- Tujuh pengguna, sebelas membership, tiga meja di Hampton dan takeaway tanpa meja di cabang simulasi.
- Enam contoh menu per outlet: paket ayam original/pedas, ayam goreng, nasi putih, es teh dan es jeruk. Harga contoh tidak berasal dari menu resmi.
- Lima akun keuangan yang terlihat: kas/bank/QRIS tertunda Hampton serta kas/bank cabang simulasi; counterpart jurnal internal dibuat oleh layanan ledger.
- Tiga belas jurnal: empat saldo awal, dua pemasukan lain, dua pengeluaran, transfer kas-bank, dua pembayaran POS, satu refund sebagian dan satu settlement QRIS dengan biaya.
- Dua transaksi POS telah dibayar/diserahkan; CASH Rp56.000 dengan refund Rp10.000, serta QRIS Rp60.000 dengan biaya settlement Rp600.
- Satu bukti pengeluaran PNG privat bertanda DATA UJI, disimpan di database.

Saldo akhir awal Hampton Rp15.005.400 dan cabang simulasi Rp5.080.000, total Rp20.085.400. Viewer hanya melihat Rp6.946.000 dari akun yang ditugaskan. Nominal ini bukan uang nyata. Gunakan periode hari seed atau periode yang mencakupnya untuk melihat arus kas; saldo awal periode akan berubah sesuai filter tanggal.

Setelah seed selesai, pengulangan tidak membuat saldo, pembayaran, refund, file atau pengguna baru dan tidak mengembalikan branding/izin/password yang telah diedit. Pengujian memakai database `_test` terpisah, memeriksa nominal/restriksi dan pengulangan serta penolakan production.

## Cara menyimpan aset tiap akun

Kepemilikan aset mengikuti **bisnis dan outlet**, bukan folder password/email setiap staf. Seorang owner dapat memiliki beberapa bisnis; masing-masing mempunyai identitas sendiri. Staf dalam bisnis yang sama menggunakan aset toko yang sama sesuai izin. Pilih workspace yang benar sebelum mengunggah.

| Jenis aset | Penyimpanan saat ini | Referensi / akses |
|---|---|---|
| Logo dan gambar sampul | File WebP di `UPLOAD_DIR`, default `./uploads` | `Organization.logoKey/coverKey`; unggah melalui **Identitas & modul**, berlaku ke cabang bisnis yang sama; gambar publik |
| Foto menu | File WebP di direktori yang sama | `MenuItem.imageKey` pada outlet aktif; unggah dari **Menu & kategori**; gambar publik pada katalog |
| Bukti transaksi/refund | Binary PNG dalam `JournalAttachment.content` di PostgreSQL | **Bukti transaksi** pada jurnal/refund; download membutuhkan sesi dan izin akun/jurnal terkait; tidak mempunyai URL publik |
| Saldo kas/bank/dompet | Tabel akun dan ledger di PostgreSQL | Bukan file gambar; dikelola dari **Akun keuangan** dan **Transaksi keuangan** pada outlet yang diizinkan |

Upload biasa menggunakan nama file acak; jangan memakai email/password sebagai nama folder atau nama file. Database menyimpan key gambar dan relasi bisnis/outlet; audit mencatat asal unggahan. Seed Geng Ayam menggunakan key yang mencakup ID bisnis/outlet dan hash isi agar file contoh tidak menimpa aset bisnis lain. Struktur fisik saat ini tetap satu direktori, bukan folder terpisah per pengguna. Semua logo/foto katalog memang publik; jangan mengunggah rekening, KTP, invoice atau bukti pembayaran ke kolom gambar branding/menu.

Untuk logo asli dari screenshot, gunakan file PNG/JPEG/WebP aslinya lalu unggah lewat **Identitas & modul** pada workspace Geng Ayam. Ini mengganti referensi gambar bisnis, tanpa perlu menaruh file secara manual di folder proyek. Logo Geng Ayam dan logo bisnis lain tidak perlu menimpa satu nama file yang sama.

Dalam Docker, `UPLOAD_DIR=/data/uploads` memakai named volume `images`; file bertahan saat container dibuat ulang. Database berada pada volume PostgreSQL. Backup harus mencakup **database dan volume gambar**, karena menyimpan database saja tidak membawa logo/menu. Bukti privat ikut dump database. Gunakan [backup terenkripsi dan restore drill](flowbase-production-readiness.md); jangan menghapus volume saat redeploy.

Pada development, gunakan **path absolut yang sama** untuk UPLOAD_DIR pada server API dan perintah seed. Path relatif mengikuti folder proses; menjalankan seed dari `apps/api` dan server dari root dapat menghasilkan dua direktori berbeda. Konfigurasi `.env` lokal pada sesi ini sudah dinormalisasi ke direktori `uploads` absolut milik workspace tanpa mengubah kredensial atau pengaturan lain.

Private object storage seperti S3 dapat ditambahkan saat kebutuhan berkembang, dengan prefix bisnis/outlet, private bucket untuk bukti, dan download berizin. Itu adalah opsi pengembangan berikutnya; aplikasi saat ini memakai volume lokal plus database, bukan integrasi S3 yang sudah aktif.

Verifikasi sesi ini: seed dijalankan pada database development, login owner/Viewer serta total laporan dan pengiriman file logo diperiksa melalui browser/API. Pengujian integrasi pada database kosong `dineflow_geng_ayam_test` memverifikasi 13 jurnal, saldo, refund, bukti PNG, pembatasan Viewer/kasir, kredensial yang tidak direset dan penolakan mode production. Typecheck dan lint dijalankan; tampilan storefront dan laporan gabungan diperiksa dari screenshot `test-results/geng-ayam-store.png` dan `test-results/geng-ayam-consolidated.png`.

### Optional self-hosted asset storage

Public images support PGSTY Silo via the standard S3 API. Follow [the storage guide](silo-storage.md) for setup, compression, migration and backups. Private financial evidence stays in PostgreSQL.
