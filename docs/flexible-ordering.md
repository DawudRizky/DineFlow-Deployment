# Pemesanan sederhana: takeaway dan meja opsional

## Pelanggan

- Link toko `/m/{slug}` membuka satu menu dengan pilihan **Bawa pulang** atau nomor meja yang aktif. Default bawa pulang; akun dan QR meja tidak diperlukan.
- Pilihan meja tercermin di URL `/m/{slug}?table={label}`, misalnya `/m/rumah-rasa?table=01`. Link itu bisa diketik, dibagikan atau dimuat ulang dengan meja tetap terpilih. Bawa pulang memakai link dasar tanpa query.
- Link meja `/m/{slug}/t/{token}` tetap tersedia jika toko mempunyai tempat duduk.
- Secara default pelanggan langsung memilih produk dan mengirim pesanan. Akses/sesi dibuat saat pengiriman melalui POST, bukan saat membuka menu melalui GET.
- Pelanggan tetap meninjau keranjang sebelum konfirmasi. Harga dan pilihan diperiksa lagi oleh server.
- Owner dapat mengaktifkan **Minta kode untuk pemesanan di meja (opsional)**. Pembatasan berlaku pada pemilihan meja melalui link toko maupun QR pintasan, sehingga pilihan meja tidak menjadi jalan pintas melewati pembatasan. Bawa pulang tetap tanpa kode.

## Kasir

- **Penjualan baru** langsung membuka transaksi bawa pulang dan menu. Tidak perlu membuat meja fiktif.
- Pesanan pelanggan muncul di antrean yang sama dengan pesanan kasir.
- Untuk produk siap diserahkan: terima pesanan, terbitkan tagihan, catat pembayaran, lalu **Serahkan pesanan**.
- Setelah seluruh pesanan takeaway yang ditagih diserahkan, transaksi tertutup otomatis. Kasir dapat membuka penjualan berikutnya.
- Jika produk perlu disiapkan, alur dapur tetap tersedia. Kasir boleh langsung menyerahkan takeaway yang sudah diterima dan dibayar; dapur tidak mendapat izin melewati alur persiapan melalui shortcut kasir.
- Untuk makan di tempat, alur penyajian dan penutupan meja tetap dipertahankan.

## QR dan pengaturan

Owner membuka **QR & meja** untuk menampilkan, mengunduh atau mencetak QR toko. Meja ditambahkan hanya bila diperlukan. QR meja yang sudah dibuat tetap berlaku.

Satu link toko sudah cukup untuk semua pilihan. Daftar publik hanya berisi ID dan label meja aktif dari outlet tersebut, tanpa token QR, sesi pelanggan lain, atau data pembayaran. Meja diarsipkan hilang dari pilihan dan ditolak server. Rotasi token hanya mengganti QR pintasan lama; untuk membatasi pemesanan meja gunakan pengaturan kode atau arsipkan meja.

## Sumber bersama dan integritas

- Storefront toko/meja memakai `CustomerMenu` dan `CatalogOrder` yang sama.
- `customer-access.ts` membentuk endpoint baca/join untuk toko, pilihan meja dan QR lama; backend pemilihan meja mendelegasikan aturan join ke implementasi yang sama.
- Draft bawa pulang dan tiap meja dipisahkan. Mengganti pilihan tidak memindahkan isi keranjang ke tujuan lain; tujuan ditampilkan lagi saat konfirmasi. Key draft QR lama dipertahankan untuk kompatibilitas.
- Harga, keranjang, modifier, tagihan, pembayaran, audit dan idempotency tetap memakai modul yang sama.
- `locationLabel` menangani label meja/takeaway; `canHandOverTakeaway` menjadi aturan bersama UI/server untuk shortcut setelah pembayaran.
- Transaksi takeaway mempunyai `tableId = null`; pelanggan yang berbeda tidak digabung ke satu meja/sesi bersama.
- Token guest tetap menjadi sumber otorisasi. Session ID pada payload hanya assertion agar pergantian konteks browser tidak menempatkan pesanan ke transaksi lain.
- Retry menyimpan key dan session ID transaksi sebelum request pesanan. Respons terputus tidak membuka penjualan baru saat dicoba ulang, termasuk bila kasir sudah menyelesaikan transaksi semula.
- Snapshot baru menyimpan lokasi `null` untuk takeaway; snapshot lama tetap utuh. KOT tetap tanpa harga.
- Guard penutupan transaksi dipakai bersama oleh penutupan manual dan penyelesaian takeaway, dalam transaksi database yang sama.

## Migrasi

`20261203093000_flexible_ordering` mengizinkan relasi meja kosong, mengubah default ke pemesanan tanpa kode, dan mengaktifkan default sederhana pada outlet yang sudah ada. Owner dapat mengaktifkan kembali pembatasan kode melalui pengaturan. Tidak ada penghapusan meja, pesanan, pembayaran atau histori.

Saat upgrade lokal, jalankan `pnpm db:generate` dan `pnpm db:migrate`. Pada Windows, hentikan server dev sebelum generate bila DLL Prisma sedang dipakai. Database dan gambar tidak perlu direset.

## Cakupan pengujian

- Toko yang benar-benar mempunyai nol meja: browsing tidak membuat transaksi; guest berbeda terisolasi; tidak ada meja fiktif yang dibuat.
- Retry order, assertion konteks sesi, scope outlet, penolakan serah sebelum bayar, dan pembatasan shortcut kasir/dapur.
- Pelunasan dan handover menutup takeaway secara atomik; retry handover tidak menutup dua kali.
- Browser mobile: link toko tanpa kode, respons order terputus, penyelesaian oleh kasir, retry ke order yang sama, dan struk berlabel bawa pulang.
- Browser kasir: Penjualan baru tanpa memilih meja; mode kode meja opsional; alur dine-in lama dan upload gambar tetap diuji.

Hasil pemeriksaan terbaru termasuk pemilih satu link: lint, typecheck dan production build lulus; **17 tes unit, 22 tes integrasi PostgreSQL dan 6 tes Chrome E2E lulus**. Tampilan mobile 360px diperiksa; pilihan meja bertahan saat reload, draft tiap tujuan dipisahkan dan nampan otomatis tertutup setelah pengiriman sukses. Aplikasi berjalan kembali pada link toko, login staf dan API readiness. Detail hasil/limit benchmark ada di [testing.md](testing.md).
