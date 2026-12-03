# Penjelasan File, Kode, dan Pemakaian Ulang DineFlow

Snapshot audit: **Thursday, 3 December 2026 at 17:20:39 GMT+7**.

Laporan ini dibuat oleh [scripts/generate-reuse-report.mjs](<../scripts/generate-reuse-report.mjs>). Jalankan ulang dari root proyek:

```powershell
node scripts/generate-reuse-report.mjs
```

Fingerprint sumber TypeScript/TSX: `fb318a57c72f7ff34b4f69d459d54ed0107215e604ecab01fbd2b41abdbe2a5f`.

## 1. Cara membaca jumlah reuse

Angka di bawah adalah **lokasi referensi statis dalam kode saat snapshot dibuat**, bukan berapa kali pengguna menekan tombol atau fungsi berjalan di server.

- **File pemakai produksi**: jumlah file berbeda di luar file definisi yang benar-benar mengacu pada simbol tersebut.
- **File pemakai tes**: hitungan yang sama khusus folder `tests/`; tidak dicampur dengan produksi.
- **call**: pemanggilan fungsi/metode; **new**: konstruksi eksplisit; **JSX**: tag pembuka/self-closing komponen, dihitung sekali tanpa tag penutup.
- **tipe**: referensi compile-time, misalnya `OrderInput` atau tipe dependency constructor. Itu bukan eksekusi runtime.
- **nilai**: callback, konstanta, metadata/decorator DI, dan akses nilai lain yang bukan call/new/JSX langsung. Konstanta yang dibaca berulang tetap satu definisi.
- Impor, ekspor ulang, nama pada deklarasi, parameter dan tag penutup JSX tidak dihitung sebagai pemakaian simbol. Impor/re-export langsung dicatat terpisah untuk hubungan modul.
- Alias impor dan barrel `@dineflow/contracts` dilacak ke deklarasi aslinya dengan TypeScript TypeChecker, bukan pencarian kata. Satu referensi hanya masuk ke satu definisi.
- Reuse eksternal tidak dikurangi satu. Contoh: satu komponen dipasang pada dua file = 2 file pemakai, bukan 1.
- Pemakaian lokal dicatat terpisah. Helper privat yang dipanggil dua kali dalam file sendiri tidak dilaporkan sebagai dua file pemakai eksternal.
- Router Next.js, decorator NestJS, lifecycle, guard dan test runner memanggil kode secara dinamis. Halaman/endpoint dapat memiliki 0 call eksplisit tetapi tetap aktif; wiring-nya dijelaskan pada file terkait.
- Jumlah per-file adalah gabungan lokasi simbol miliknya; jangan dijumlahkan lagi dengan tabel per-simbol karena itu akan menghitung data yang sama dua kali.
- Artefak konfigurasi, SQL, CSS, gambar dan dokumentasi tidak diperlakukan sebagai fungsi TS. Referensi langsung yang bisa dibuktikan serta mekanisme pemuatannya dicatat terpisah; frekuensi runtime tidak ditebak.

Yang tidak diaudit: dependensi pihak ketiga, `node_modules`, output build, cache, hasil tes, file gambar upload runtime, dan isi `.env` pribadi. File `.env.example` termasuk inventaris, tanpa menyalin rahasia lokal. `next-env.d.ts` dan `AGENTS.md` diberi label sebagai file dari tooling. Ini inventaris sumber saat ini, bukan klaim riwayat Git/siapa penulis setiap baris.

## 2. Ringkasan cakupan

- File sumber TS/TSX yang dianalisis: **119** (13 file tes, 106 file aplikasi/konfigurasi TypeScript).
- Definisi ekspor/metode publik yang tercatat: **349**.
- Total definisi bernama yang tercatat termasuk helper/tipe privat: **457**.
- Impor/re-export langsung ke file lokal: **346 lokasi**.
- Artefak non-TS lainnya: **51 file**.

Halaman, class/module DI dan file tes tidak harus memiliki banyak pemakai. DRY terutama memastikan pengetahuan/algoritme yang harus berubah bersama dimiliki satu sumber.

## 3. Ringkasan file sumber

`Operasi` = call + new + JSX eksternal produksi. `Tipe` dan `nilai` dipisahkan agar angka algoritme tidak dibesarkan oleh impor atau deklarasi tipe.

| File | Fungsi utama | File produksi | File tes | Operasi produksi | Ref. tipe produksi | Ref. nilai produksi |
|---|---|---:|---:|---:|---:|---:|
| [apps/api/prisma/bootstrap.ts](<../apps/api/prisma/bootstrap.ts>) | Perintah satu kali untuk owner awal di instalasi kosong, menggunakan environment yang diberikan operator. | 0 | 0 | 0 | 0 | 0 |
| [apps/api/prisma/demo-assets.ts](<../apps/api/prisma/demo-assets.ts>) | Membuat ilustrasi demo asli menjadi WebP hanya melalui seed eksplisit. | 1 | 0 | 1 | 0 | 0 |
| [apps/api/prisma/demo-config.ts](<../apps/api/prisma/demo-config.ts>) | Konfigurasi outlet dan akun demo dasar/lengkap tanpa pengulangan seed. | 4 | 0 | 0 | 1 | 17 |
| [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) | Orkestrasi skenario dummy melalui service transaksi aplikasi yang sama. | 1 | 1 | 1 | 0 | 0 |
| [apps/api/prisma/demo-menu.ts](<../apps/api/prisma/demo-menu.ts>) | Metadata menu demo dengan key stabil, dibagi oleh seed dan generator ilustrasi. | 4 | 0 | 0 | 6 | 3 |
| [apps/api/prisma/demo-policy.ts](<../apps/api/prisma/demo-policy.ts>) | Validasi password dan larangan seed production untuk kedua CLI demo. | 4 | 0 | 4 | 0 | 0 |
| [apps/api/prisma/demo-scenarios.ts](<../apps/api/prisma/demo-scenarios.ts>) | Daftar skenario dummy dengan key stabil untuk replay idempotent. | 1 | 0 | 0 | 0 | 1 |
| [apps/api/prisma/demo-shop.ts](<../apps/api/prisma/demo-shop.ts>) | Pembentukan katalog, staf dan meja bersama untuk kedua jenis demo. | 2 | 0 | 2 | 0 | 0 |
| [apps/api/prisma/demo.ts](<../apps/api/prisma/demo.ts>) | CLI data dummy lengkap dan ringkasan akun/outlet. | 0 | 0 | 0 | 0 | 0 |
| [apps/api/prisma/seed.ts](<../apps/api/prisma/seed.ts>) | Perintah eksplisit untuk fixture outlet/menu/staf/meja demo; bukan data produksi otomatis. | 0 | 0 | 0 | 0 | 0 |
| [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) | Adaptor endpoint admin: memeriksa akses/input lalu memanggil service; daftar endpoint ditampilkan di bawah. | 1 | 0 | 0 | 0 | 1 |
| [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) | CRUD admin, settings, agregasi penjualan lunas dan audit; transaksi finansial tetap di service khusus. | 2 | 0 | 16 | 1 | 1 |
| [apps/api/src/admin/staff-policy.ts](<../apps/api/src/admin/staff-policy.ts>) | Menjaga agar penghapusan/demosi serentak tidak menghilangkan owner aktif terakhir dalam satu transaksi. | 1 | 1 | 2 | 0 | 0 |
| [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) | Merakit provider/controller dan modul DI; juga mendefinisikan endpoint liveness/readiness. | 1 | 0 | 0 | 0 | 1 |
| [apps/api/src/auth/auth.controller.ts](<../apps/api/src/auth/auth.controller.ts>) | Endpoint login, logout dan identitas; mendelegasikan perilaku ke AuthService. | 1 | 0 | 0 | 0 | 1 |
| [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>) | Identitas staf, cookie, login/logout, dekorator akses dan guard role/outlet. | 14 | 0 | 47 | 62 | 10 |
| [apps/api/src/auth/guest-identity.ts](<../apps/api/src/auth/guest-identity.ts>) | Satu resolver guest untuk join, HTTP dan socket, dengan expiry eksklusif serta dukungan transaksi. | 2 | 1 | 4 | 0 | 0 |
| [apps/api/src/auth/identity-policy.ts](<../apps/api/src/auth/identity-policy.ts>) | Normalisasi email dan nama cookie autentikasi bersama. | 7 | 0 | 4 | 0 | 17 |
| [apps/api/src/auth/passwords.ts](<../apps/api/src/auth/passwords.ts>) | Satu implementasi Argon2id untuk hashing dan verifikasi, termasuk seed/bootstrap/staf. | 4 | 0 | 5 | 0 | 0 |
| [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>) | Menerbitkan snapshot tagihan, void/reopen, pelunasan manual atomik, dan histori terpaginasikan. | 3 | 0 | 8 | 1 | 1 |
| [apps/api/src/catalog/catalog.queries.ts](<../apps/api/src/catalog/catalog.queries.ts>) | Bentuk include menu+kelompok+opsi Prisma bersama agar pembacaan katalog dan validasi order konsisten. | 3 | 0 | 0 | 0 | 3 |
| [apps/api/src/catalog/catalog.service.ts](<../apps/api/src/catalog/catalog.service.ts>) | Membaca katalog internal/publik dan mencocokkan slug/QR dengan meja yang benar. | 3 | 0 | 3 | 2 | 2 |
| [apps/api/src/core/commands.ts](<../apps/api/src/core/commands.ts>) | Token/hash/nomor dokumen, guard bisnis, audit/outbox serta idempotency yang disimpan atomik bersama mutasi. | 13 | 1 | 108 | 3 | 2 |
| [apps/api/src/core/credentials.ts](<../apps/api/src/core/credentials.ts>) | Membuat masa kedaluwarsa dan kode join dari kebijakan sesi bersama. | 2 | 0 | 7 | 0 | 0 |
| [apps/api/src/core/database.ts](<../apps/api/src/core/database.ts>) | Prisma client bersama, shutdown koneksi, transaksi SERIALIZABLE dan retry konflik dengan backoff. | 14 | 3 | 14 | 15 | 2 |
| [apps/api/src/core/http.ts](<../apps/api/src/core/http.ts>) | Parser schema dan filter error HTTP yang menghindari kebocoran detail internal. | 7 | 0 | 45 | 0 | 0 |
| [apps/api/src/core/origins.ts](<../apps/api/src/core/origins.ts>) | Allowlist origin yang dipakai bersama oleh mutasi HTTP dan koneksi Socket.IO. | 2 | 1 | 2 | 0 | 0 |
| [apps/api/src/core/snapshot.ts](<../apps/api/src/core/snapshot.ts>) | Serialisasi snapshot JSON bersama untuk hasil idempotency dan tagihan. | 2 | 0 | 2 | 0 | 0 |
| [apps/api/src/core/storage.ts](<../apps/api/src/core/storage.ts>) | Satu resolver direktori upload untuk server, uploader dan generator aset demo. | 3 | 0 | 3 | 0 | 0 |
| [apps/api/src/kitchen/kitchen.controller.ts](<../apps/api/src/kitchen/kitchen.controller.ts>) | Adaptor endpoint kitchen: memeriksa akses/input lalu memanggil service; daftar endpoint ditampilkan di bawah. | 1 | 0 | 0 | 0 | 1 |
| [apps/api/src/main.ts](<../apps/api/src/main.ts>) | Entry point NestJS: validasi environment, middleware keamanan, prefix API, rate limit, aset, OpenAPI development dan listen server. | 0 | 0 | 0 | 0 | 0 |
| [apps/api/src/orders/order.presenters.ts](<../apps/api/src/orders/order.presenters.ts>) | Memproyeksikan order menjadi data dapur tanpa harga; dipakai antrean dan snapshot KOT. | 1 | 0 | 1 | 0 | 1 |
| [apps/api/src/orders/order.queries.ts](<../apps/api/src/orders/order.queries.ts>) | Bentuk pembacaan order/lines/ticket/correction yang dipakai lintas operasi. | 2 | 0 | 0 | 0 | 3 |
| [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) | Satu jalur validasi/penyimpanan order guest maupun kasir, antrean, status privat, transisi dan tiket. | 5 | 0 | 13 | 3 | 2 |
| [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) | Adaptor endpoint pos: memeriksa akses/input lalu memanggil service; daftar endpoint ditampilkan di bawah. | 1 | 0 | 0 | 0 | 1 |
| [apps/api/src/printing/print-status.ts](<../apps/api/src/printing/print-status.ts>) | Menambahkan status percobaan cetak terakhir ke order untuk daftar/detail staf. | 2 | 0 | 2 | 0 | 0 |
| [apps/api/src/printing/printing.controller.ts](<../apps/api/src/printing/printing.controller.ts>) | Adaptor endpoint printing: memeriksa akses/input lalu memanggil service; daftar endpoint ditampilkan di bawah. | 1 | 0 | 0 | 0 | 1 |
| [apps/api/src/printing/printing.service.ts](<../apps/api/src/printing/printing.service.ts>) | Mengambil dokumen berizin dari snapshot dan mencatat permintaan/hasil cetak. | 3 | 0 | 6 | 1 | 1 |
| [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) | Adaptor endpoint public: memeriksa akses/input lalu memanggil service; daftar endpoint ditampilkan di bawah. | 1 | 0 | 0 | 0 | 1 |
| [apps/api/src/realtime/realtime.ts](<../apps/api/src/realtime/realtime.ts>) | Autentikasi room Socket.IO dan worker persistent outbox setelah commit. | 1 | 0 | 0 | 0 | 2 |
| [apps/api/src/realtime/rooms.ts](<../apps/api/src/realtime/rooms.ts>) | Pembentuk nama room yang sama untuk subscriber dan publisher realtime. | 1 | 0 | 4 | 0 | 0 |
| [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) | Daftar meja, buka/join/rotasi kode, pemeriksaan guest, detail sesi dan penutupan yang memenuhi syarat. | 5 | 0 | 19 | 3 | 2 |
| [apps/api/src/uploads/uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>) | Upload owner-only: batas ukuran, validasi isi, re-encode WebP, nama acak dan audit. | 1 | 0 | 0 | 0 | 1 |
| [apps/web/app/admin/layout.tsx](<../apps/web/app/admin/layout.tsx>) | Layout Next.js untuk /admin; membungkus halaman turunannya dengan StaffShell bersama. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/app/admin/menu/page.tsx](<../apps/web/app/admin/menu/page.tsx>) | Merakit CategoryManager dan MenuEditor serta daftar/arsip katalog. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/app/admin/page.tsx](<../apps/web/app/admin/page.tsx>) | Laporan penjualan sukses, metode, menu terlaris dan audit. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) | Branding, biaya, metode pembayaran, printer, logo dan convenience mode. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/app/admin/staff/page.tsx](<../apps/web/app/admin/staff/page.tsx>) | Kelola staf, reset credential dan nonaktifkan sesuai guard server. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/app/admin/tables/page.tsx](<../apps/web/app/admin/tables/page.tsx>) | Kelola meja, token dan QR unduh/cetak. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/app/kitchen/layout.tsx](<../apps/web/app/kitchen/layout.tsx>) | Layout Next.js untuk /kitchen; membungkus halaman turunannya dengan StaffShell bersama. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/app/kitchen/page.tsx](<../apps/web/app/kitchen/page.tsx>) | Antrean dapur tanpa harga dan update persiapan/penyajian. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/app/layout.tsx](<../apps/web/app/layout.tsx>) | Layout Next.js untuk /; membungkus halaman turunannya dengan HTML, metadata dan CSS global. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/app/m/[slug]/orders/[token]/page.tsx](<../apps/web/app/m/[slug]/orders/[token]/page.tsx>) | Halaman satu status pesanan customer yang tetap diperiksa kepemilikannya. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/app/m/[slug]/orders/page.tsx](<../apps/web/app/m/[slug]/orders/page.tsx>) | Halaman seluruh pesanan milik credential customer saat ini. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/app/m/[slug]/page.tsx](<../apps/web/app/m/[slug]/page.tsx>) | Pintu menu toko untuk takeaway tanpa meja; memakai CustomerMenu bersama QR meja. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/app/m/[slug]/t/[token]/page.tsx](<../apps/web/app/m/[slug]/t/[token]/page.tsx>) | Storefront customer: konteks QR/meja, join dan CatalogOrder. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/app/page.tsx](<../apps/web/app/page.tsx>) | Halaman pembuka DineFlow dan tautan staf. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/app/pos/layout.tsx](<../apps/web/app/pos/layout.tsx>) | Layout Next.js untuk /pos; membungkus halaman turunannya dengan StaffShell bersama. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>) | Dashboard antrean kasir, filter serta ringkasan operasi. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) | Detail sesi: pesanan manual, fulfillment, tagihan, pembayaran, kode join dan penutupan. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/app/pos/tables/page.tsx](<../apps/web/app/pos/tables/page.tsx>) | Daftar status meja dan pembukaan sesi/kode join. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/app/pos/transactions/page.tsx](<../apps/web/app/pos/transactions/page.tsx>) | Pencarian dan paginasi histori tagihan/pembayaran serta dokumen. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) | Template autentik KOT/bill/receipt, print/reprint dan konfirmasi hasil oleh staf. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/app/staff/login/page.tsx](<../apps/web/app/staff/login/page.tsx>) | Form login staf, menampilkan error dan mengarahkan sesuai peran. | 0 | 0 | 0 | 0 | 0 |
| [apps/web/components/amount-summary.tsx](<../apps/web/components/amount-summary.tsx>) | Satu definisi baris subtotal/layanan/pajak/total untuk keranjang, tagihan dan thermal; tidak menghitung ulang uang. | 3 | 0 | 3 | 0 | 0 |
| [apps/web/components/basis-points-field.tsx](<../apps/web/components/basis-points-field.tsx>) | Field persentase bersama untuk service/pajak, dengan satu konversi basis point dan policy rate. | 1 | 0 | 2 | 0 | 0 |
| [apps/web/components/dialog.tsx](<../apps/web/components/dialog.tsx>) | Dialog dengan focus trap, Escape dan pengembalian fokus untuk editor/pilihan menu. | 2 | 0 | 2 | 0 | 0 |
| [apps/web/components/image-upload-field.tsx](<../apps/web/components/image-upload-field.tsx>) | Input gambar bersama dengan accept policy, action pending, reset input dan callback hasil upload. | 2 | 0 | 2 | 0 | 0 |
| [apps/web/components/line-items.tsx](<../apps/web/components/line-items.tsx>) | Satu renderer rincian pesanan di layar; cabang dapur tidak menghitung/menampilkan harga. | 3 | 0 | 4 | 0 | 0 |
| [apps/web/components/order-documents.tsx](<../apps/web/components/order-documents.tsx>) | Link KOT/koreksi dan peringatan cetak yang sama pada antrean/detail meja. | 2 | 0 | 2 | 0 | 0 |
| [apps/web/components/staff-shell.tsx](<../apps/web/components/staff-shell.tsx>) | Shell staf: pemeriksaan identitas, navigasi berbasis kemampuan, profil dan logout. | 3 | 0 | 3 | 0 | 0 |
| [apps/web/components/ui.tsx](<../apps/web/components/ui.tsx>) | Primitif tampilan error, loading, badge, empty state dan label field. | 24 | 0 | 86 | 0 | 0 |
| [apps/web/features/catalog/category-manager.tsx](<../apps/web/features/catalog/category-manager.tsx>) | State/form kategori serta create/edit dan refresh; tidak disalin ke editor menu. | 1 | 0 | 1 | 0 | 0 |
| [apps/web/features/catalog/editor-model.ts](<../apps/web/features/catalog/editor-model.ts>) | Factory draft kosong menu/kelompok/opsi, menggunakan default schema yang sama. | 2 | 1 | 3 | 4 | 0 |
| [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) | Editor satu menu, proyeksi read model, foto, label dan submit schema; memakai editor modifier bersama. | 1 | 0 | 1 | 0 | 0 |
| [apps/web/features/catalog/modifier-groups-editor.tsx](<../apps/web/features/catalog/modifier-groups-editor.tsx>) | Pengelolaan kelompok/opsi modifier; update group/option dan factory tidak diulang di halaman admin. | 1 | 0 | 1 | 0 | 0 |
| [apps/web/features/ordering/cart-tray.tsx](<../apps/web/features/ordering/cart-tray.tsx>) | Presentasi nampan, daftar item, ringkasan biaya, review dan tombol kirim dari controller bersama. | 1 | 0 | 1 | 0 | 0 |
| [apps/web/features/ordering/cart.ts](<../apps/web/features/ordering/cart.ts>) | Operasi cart murni: merge, jumlah, repricing, schema draft dan proyeksi request tanpa metadata tampilan. | 3 | 1 | 7 | 8 | 2 |
| [apps/web/features/ordering/catalog-order.tsx](<../apps/web/features/ordering/catalog-order.tsx>) | Composer katalog/keranjang reusable untuk pemesanan pelanggan dan input manual staf. | 2 | 0 | 2 | 0 | 0 |
| [apps/web/features/ordering/customer-access.ts](<../apps/web/features/ordering/customer-access.ts>) | Pembentuk endpoint katalog/join untuk satu link toko, pilihan meja dan QR lama; tidak menduplikasi aturan akses server. | 1 | 0 | 3 | 1 | 0 |
| [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>) | Satu storefront untuk pilihan takeaway/meja di link toko berpola dan QR pintasan lama; URL mempertahankan pilihan, sedangkan akses dibuat melalui POST saat mengirim. | 2 | 0 | 2 | 0 | 0 |
| [apps/web/features/ordering/order-status.tsx](<../apps/web/features/ordering/order-status.tsx>) | Daftar/timeline order sendiri dengan status dan rincian item bersama. | 2 | 0 | 2 | 0 | 0 |
| [apps/web/features/ordering/use-cart-draft.ts](<../apps/web/features/ordering/use-cart-draft.ts>) | Pemulihan draft menurut scope dan penyimpanan sinkron kunci retry sebelum request; mencegah penulisan ke meja lain. | 1 | 0 | 7 | 1 | 0 |
| [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) | Orkestrasi cart/estimasi/review/submit dan aksi UI; digunakan oleh composer customer maupun kasir. | 2 | 0 | 2 | 2 | 0 |
| [apps/web/features/ordering/variant-dialog.tsx](<../apps/web/features/ordering/variant-dialog.tsx>) | Pilihan varian/jumlah/catatan dengan quoteSelection dan batas yang sama seperti API. | 1 | 0 | 1 | 0 | 0 |
| [apps/web/features/pos/new-sale-button.tsx](<../apps/web/features/pos/new-sale-button.tsx>) | Membuka transaksi takeaway kasir tanpa memilih meja, dengan retry key tetap selama komponen aktif. | 1 | 0 | 1 | 0 | 0 |
| [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) | Kartu operasional bersama untuk kasir/dapur dengan tipe payload dan tampilan harga yang terpisah. | 2 | 0 | 2 | 0 | 0 |
| [apps/web/features/pos/order-commands.ts](<../apps/web/features/pos/order-commands.ts>) | Mutation status bertipe dengan schema POS/kitchen sesuai konteks tanpa mengirim reason ke schema kitchen. | 2 | 0 | 2 | 0 | 0 |
| [apps/web/lib/api.ts](<../apps/web/lib/api.ts>) | Transport HTTP terpusat, cookie/error/idempotency header, mutasi dan multipart upload. | 17 | 0 | 28 | 0 | 0 |
| [apps/web/lib/assets.ts](<../apps/web/lib/assets.ts>) | URL gambar menu dengan fallback ilustrasi yang konsisten. | 2 | 0 | 2 | 0 | 0 |
| [apps/web/lib/hooks.ts](<../apps/web/lib/hooks.ts>) | Satu pola resource loading/reload/socket/polling dan action busy/error untuk halaman web. | 20 | 0 | 59 | 0 | 2 |
| [apps/web/lib/routes.ts](<../apps/web/lib/routes.ts>) | Pembentuk URL dokumen cetak bersama untuk antrean, sesi dan histori. | 3 | 0 | 5 | 0 | 0 |
| [apps/web/next.config.ts](<../apps/web/next.config.ts>) | Konfigurasi Next.js: transpile contracts dan proxy API, Socket.IO serta gambar upload ke backend. | 0 | 0 | 0 | 0 | 0 |
| [packages/contracts/src/catalog.ts](<../packages/contracts/src/catalog.ts>) | Validasi/perhitungan varian dan proyeksi katalog menjadi draft editor tanpa ID metadata server. | 5 | 3 | 6 | 1 | 0 |
| [packages/contracts/src/documents.ts](<../packages/contracts/src/documents.ts>) | DTO cetak bertipe union: KOT tanpa harga dan bill/receipt dengan Amounts serta payment snapshot. | 2 | 0 | 0 | 2 | 0 |
| [packages/contracts/src/formatting.ts](<../packages/contracts/src/formatting.ts>) | Satu sumber format Rupiah, tanggal/jam Indonesia, timezone Jakarta, dan batas hari laporan. | 13 | 2 | 27 | 0 | 2 |
| [packages/contracts/src/fulfillment.ts](<../packages/contracts/src/fulfillment.ts>) | Label lokasi meja/takeaway dan aturan serah langsung setelah pembayaran yang dipakai UI serta server. | 7 | 1 | 11 | 0 | 0 |
| [packages/contracts/src/index.ts](<../packages/contracts/src/index.ts>) | Pintu impor publik (barrel). Mengekspor ulang modul kontrak; pemakai @dineflow/contracts diarahkan ke deklarasi asli untuk penghitungan simbol. | 0 | 0 | 0 | 0 | 0 |
| [packages/contracts/src/models.ts](<../packages/contracts/src/models.ts>) | Tipe publik yang diturunkan dari schema, termasuk pemisahan QueueOrder dan KitchenOrder yang tidak membawa harga. | 27 | 1 | 0 | 50 | 0 |
| [packages/contracts/src/money.ts](<../packages/contracts/src/money.ts>) | Menghitung subtotal, service, pajak, total integer dan batas aman nominal; UI hanya memakai hasilnya untuk estimasi. | 5 | 2 | 2 | 4 | 0 |
| [packages/contracts/src/payments.ts](<../packages/contracts/src/payments.ts>) | Daftar metode pembayaran dan label manusia yang sama untuk kasir, admin, laporan dan cetakan. | 6 | 0 | 5 | 1 | 2 |
| [packages/contracts/src/policies.ts](<../packages/contracts/src/policies.ts>) | Konfigurasi batas pesanan/alasan/varian/upload/paginasi dan TTL sesi; bukan penyimpanan kredensial. | 32 | 2 | 13 | 0 | 113 |
| [packages/contracts/src/protocol.ts](<../packages/contracts/src/protocol.ts>) | Prefix API dan nama header bersama; URL diturunkan dari defaults.json. | 3 | 0 | 3 | 0 | 3 |
| [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>) | Validasi Zod untuk input API/form dan bentuk modifier; mutasi tetap strict. | 20 | 4 | 0 | 13 | 63 |
| [packages/contracts/src/workflow.ts](<../packages/contracts/src/workflow.ts>) | Mendefinisikan peran, akses area, status, transisi, label serta antrean dapur bersama. | 21 | 1 | 2 | 20 | 23 |
| [playwright.config.ts](<../playwright.config.ts>) | Konfigurasi tes browser: direktori tes, Chrome, timeout, artefak kegagalan dan startup/reuse server lokal. | 0 | 0 | 0 | 0 | 0 |
| [tests/cart.test.ts](<../tests/cart.test.ts>) | Regresi merge/quantity/reprice, payload, storage scope, proyeksi editor dan alasan. | 0 | 0 | 0 | 0 | 0 |
| [tests/domain.test.ts](<../tests/domain.test.ts>) | Regresi aturan uang, schema input, batas modifier dan transisi. | 0 | 0 | 0 | 0 | 0 |
| [tests/e2e/workflow.spec.ts](<../tests/e2e/workflow.spec.ts>) | Chrome E2E alur customer-kasir, retry respons terputus, draft antar meja, upload dan concurrent form edits. | 0 | 0 | 0 | 0 | 0 |
| [tests/formatting.test.ts](<../tests/formatting.test.ts>) | Memastikan batas hari dan jam menggunakan Asia/Jakarta, bukan timezone host. | 0 | 0 | 0 | 0 | 0 |
| [tests/integration/demo-fixture.test.ts](<../tests/integration/demo-fixture.test.ts>) | Memverifikasi isi fixture, status transaksi dan rerun tanpa reset kredensial. | 0 | 0 | 0 | 0 | 0 |
| [tests/integration/guest-identity.test.ts](<../tests/integration/guest-identity.test.ts>) | Tes PostgreSQL nyata untuk expiry eksklusif dan lookup guest dalam transaksi. | 0 | 0 | 0 | 0 | 0 |
| [tests/integration/staff-policy.test.ts](<../tests/integration/staff-policy.test.ts>) | Race owner removal/demotion memakai PostgreSQL nyata dan transaksi serializable. | 0 | 0 | 0 | 0 | 0 |
| [tests/integration/workflow.test.ts](<../tests/integration/workflow.test.ts>) | Alur HTTP+PostgreSQL, isolasi guest/outlet, race order/bill/payment, printing, socket dan benchmark lokal. | 0 | 0 | 0 | 0 | 0 |
| [tests/origins.test.ts](<../tests/origins.test.ts>) | Memastikan allowlist localhost/LAN tidak menerima origin sembarang. | 0 | 0 | 0 | 0 | 0 |
| [tests/policies.test.ts](<../tests/policies.test.ts>) | Tes batas input, alasan, pilihan cetak dan keselarasan validator rate. | 0 | 0 | 0 | 0 | 0 |
| [tests/selection.test.ts](<../tests/selection.test.ts>) | Memastikan quote varian bersama menolak pilihan tidak valid dan menghitung tambahan. | 0 | 0 | 0 | 0 | 0 |
| [tests/support/database.ts](<../tests/support/database.ts>) | Resolver database tes dengan guard wajib nama berakhiran _test sebelum koneksi. | 0 | 4 | 0 | 0 | 0 |
| [tests/support/socket.ts](<../tests/support/socket.ts>) | Helper koneksi socket dengan timeout/cleanup serta penantian event bounded untuk harness tes. | 0 | 1 | 0 | 0 | 0 |

## 4. Penjelasan satu per satu: kode, lokasi reuse dan jumlahnya

### apps/api/prisma/bootstrap.ts

Perintah satu kali untuk owner awal di instalasi kosong, menggunakan environment yang diberikan operator.

Sumber: [apps/api/prisma/bootstrap.ts](<../apps/api/prisma/bootstrap.ts>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

#### `db` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L4; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `main` â€” fungsi

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L5; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/api/prisma/demo-assets.ts

Membuat ilustrasi demo asli menjadi WebP hanya melalui seed eksplisit.

Sumber: [apps/api/prisma/demo-assets.ts](<../apps/api/prisma/demo-assets.ts>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/prisma/demo-shop.ts](<../apps/api/prisma/demo-shop.ts>) L7: import.

#### `frame` â€” fungsi/arrow

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L7; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `cup` â€” fungsi/arrow

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L9; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `seedAssets` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L13; ekspor `seedAssets`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-shop.ts](<../apps/api/prisma/demo-shop.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L10.

### apps/api/prisma/demo-config.ts

Konfigurasi outlet dan akun demo dasar/lengkap tanpa pengulangan seed.

Sumber: [apps/api/prisma/demo-config.ts](<../apps/api/prisma/demo-config.ts>). Pemakai simbol eksternal: **4 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 1 tipe, 17 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) L10: import.
- [apps/api/prisma/demo-shop.ts](<../apps/api/prisma/demo-shop.ts>) L3: import.
- [apps/api/prisma/demo.ts](<../apps/api/prisma/demo.ts>) L2: import.
- [apps/api/prisma/seed.ts](<../apps/api/prisma/seed.ts>) L3: import.

#### `DemoShopConfig` â€” interface

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L3; ekspor `DemoShopConfig`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-shop.ts](<../apps/api/prisma/demo-shop.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L8.

#### `basicDemo` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L11; ekspor `basicDemo`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/seed.ts](<../apps/api/prisma/seed.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L7, L9.

#### `testingDemo` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L19; ekspor `testingDemo`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 7 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 5 nilai; L22, L28, L30, L35, L92.
- [apps/api/prisma/demo.ts](<../apps/api/prisma/demo.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L11, L12.

#### `demoMarkers` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L27; ekspor `demoMarkers`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 8 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 6 nilai; L30, L32, L92.
- [apps/api/prisma/demo-shop.ts](<../apps/api/prisma/demo-shop.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L111.

### apps/api/prisma/demo-data.ts

Orkestrasi skenario dummy melalui service transaksi aplikasi yang sama.

Sumber: [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>). Pemakai simbol eksternal: **1 file produksi**, **1 file tes**.

Operasi/referensi eksternal produksi: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/prisma/demo.ts](<../apps/api/prisma/demo.ts>) L3: import.
- [tests/integration/demo-fixture.test.ts](<../tests/integration/demo-fixture.test.ts>) L4: import.

#### `demoSummary` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L16; ekspor `demoSummary`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `seedDemoData` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L26; ekspor `seedDemoData`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **1 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo.ts](<../apps/api/prisma/demo.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L8.
- [tests/integration/demo-fixture.test.ts](<../tests/integration/demo-fixture.test.ts>) â€” tes; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L10, L13.

#### `seedDemoData.identity` â€” fungsi/arrow

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L36; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `seedDemoData.examplePrint` â€” fungsi/arrow

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L47; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `seedDemoData.key` â€” fungsi/arrow

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L53; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 11 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `seedDemoData.advance` â€” fungsi/arrow

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L62; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/api/prisma/demo-menu.ts

Metadata menu demo dengan key stabil, dibagi oleh seed dan generator ilustrasi.

Sumber: [apps/api/prisma/demo-menu.ts](<../apps/api/prisma/demo-menu.ts>). Pemakai simbol eksternal: **4 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 6 tipe, 3 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/prisma/demo-assets.ts](<../apps/api/prisma/demo-assets.ts>) L1: import.
- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) L11: import.
- [apps/api/prisma/demo-scenarios.ts](<../apps/api/prisma/demo-scenarios.ts>) L2: import.
- [apps/api/prisma/demo-shop.ts](<../apps/api/prisma/demo-shop.ts>) L1: import.

#### `demoMenu` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L1; ekspor `demoMenu`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L56.
- [apps/api/prisma/demo-shop.ts](<../apps/api/prisma/demo-shop.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L19, L54.

#### `DemoMenuKey` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L39; ekspor `DemoMenuKey`.

- Produksi eksternal: **3 file**; 0 call, 0 new, 0 JSX, 6 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-assets.ts](<../apps/api/prisma/demo-assets.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai; L18, L35, L46.
- [apps/api/prisma/demo-scenarios.ts](<../apps/api/prisma/demo-scenarios.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L7.
- [apps/api/prisma/demo-shop.ts](<../apps/api/prisma/demo-shop.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai; L19, L64.

### apps/api/prisma/demo-policy.ts

Validasi password dan larangan seed production untuk kedua CLI demo.

Sumber: [apps/api/prisma/demo-policy.ts](<../apps/api/prisma/demo-policy.ts>). Pemakai simbol eksternal: **4 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) L12: import.
- [apps/api/prisma/demo-shop.ts](<../apps/api/prisma/demo-shop.ts>) L2: import.
- [apps/api/prisma/demo.ts](<../apps/api/prisma/demo.ts>) L4: import.
- [apps/api/prisma/seed.ts](<../apps/api/prisma/seed.ts>) L4: import.

#### `requireDemoPassword` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L3; ekspor `requireDemoPassword`.

- Produksi eksternal: **4 file**; 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L27.
- [apps/api/prisma/demo-shop.ts](<../apps/api/prisma/demo-shop.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L9.
- [apps/api/prisma/demo.ts](<../apps/api/prisma/demo.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L8.
- [apps/api/prisma/seed.ts](<../apps/api/prisma/seed.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L7.

### apps/api/prisma/demo-scenarios.ts

Daftar skenario dummy dengan key stabil untuk replay idempotent.

Sumber: [apps/api/prisma/demo-scenarios.ts](<../apps/api/prisma/demo-scenarios.ts>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) L13: import.

#### `DemoScenario` â€” interface

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L4; ekspor `DemoScenario`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `demoScenarios` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L14; ekspor `demoScenarios`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L52.

### apps/api/prisma/demo-shop.ts

Pembentukan katalog, staf dan meja bersama untuk kedua jenis demo.

Sumber: [apps/api/prisma/demo-shop.ts](<../apps/api/prisma/demo-shop.ts>). Pemakai simbol eksternal: **2 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) L14: import.
- [apps/api/prisma/seed.ts](<../apps/api/prisma/seed.ts>) L2: import.

#### `seedDemoShop` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L8; ekspor `seedDemoShop`.

- Produksi eksternal: **2 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L35.
- [apps/api/prisma/seed.ts](<../apps/api/prisma/seed.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L7.

### apps/api/prisma/demo.ts

CLI data dummy lengkap dan ringkasan akun/outlet.

Sumber: [apps/api/prisma/demo.ts](<../apps/api/prisma/demo.ts>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

#### `db` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L6; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `main` â€” fungsi

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L7; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/api/prisma/seed.ts

Perintah eksplisit untuk fixture outlet/menu/staf/meja demo; bukan data produksi otomatis.

Sumber: [apps/api/prisma/seed.ts](<../apps/api/prisma/seed.ts>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

#### `db` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L5; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `main` â€” fungsi

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L6; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/api/src/admin/admin.controller.ts

Adaptor endpoint admin: memeriksa akses/input lalu memanggil service; daftar endpoint ditampilkan di bawah.

Sumber: [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) L2: import.

Endpoint yang didaftarkan melalui decorator (frekuensi request runtime tidak dihitung):

- `POST /api/v1/admin/categories` â†’ `AdminController.category`, L30.
- `PATCH /api/v1/admin/categories/:id` â†’ `AdminController.editCategory`, L33.
- `POST /api/v1/admin/menu` â†’ `AdminController.menu`, L40.
- `PATCH /api/v1/admin/menu/:id` â†’ `AdminController.editMenu`, L43.
- `DELETE /api/v1/admin/menu/:id` â†’ `AdminController.archive`, L50.
- `POST /api/v1/admin/tables` â†’ `AdminController.table`, L53.
- `PATCH /api/v1/admin/tables/:id` â†’ `AdminController.editTable`, L56.
- `POST /api/v1/admin/tables/:id/rotate` â†’ `AdminController.rotate`, L63.
- `DELETE /api/v1/admin/tables/:id` â†’ `AdminController.remove`, L69.
- `GET /api/v1/admin/staff` â†’ `AdminController.staff`, L72.
- `POST /api/v1/admin/staff` â†’ `AdminController.createStaff`, L75.
- `PATCH /api/v1/admin/staff/:id` â†’ `AdminController.editStaff`, L78.
- `DELETE /api/v1/admin/staff/:id` â†’ `AdminController.disableStaff`, L85.
- `PATCH /api/v1/admin/settings` â†’ `AdminController.settings`, L91.
- `GET /api/v1/admin/reports/sales` â†’ `AdminController.report`, L94.
- `GET /api/v1/admin/audit` â†’ `AdminController.audit`, L104.

#### `AdminController` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L25; ekspor `AdminController`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L56.

#### `AdminController.category` â€” metode

Operasi category milik AdminController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L30; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `AdminController.editCategory` â€” metode

Operasi editCategory milik AdminController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L33; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `AdminController.menu` â€” metode

Operasi menu milik AdminController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L40; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `AdminController.editMenu` â€” metode

Operasi editMenu milik AdminController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L43; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `AdminController.archive` â€” metode

Operasi archive milik AdminController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L50; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `AdminController.table` â€” metode

Operasi table milik AdminController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L53; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `AdminController.editTable` â€” metode

Operasi editTable milik AdminController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L56; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `AdminController.rotate` â€” metode

Operasi rotate milik AdminController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L63; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `AdminController.remove` â€” metode

Operasi remove milik AdminController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L69; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `AdminController.staff` â€” metode

Operasi staff milik AdminController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L72; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `AdminController.createStaff` â€” metode

Operasi createStaff milik AdminController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L75; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `AdminController.editStaff` â€” metode

Operasi editStaff milik AdminController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L78; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `AdminController.disableStaff` â€” metode

Operasi disableStaff milik AdminController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L85; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `AdminController.settings` â€” metode

Operasi settings milik AdminController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L91; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `AdminController.report` â€” metode

Operasi report milik AdminController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L94; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `AdminController.audit` â€” metode

Operasi audit milik AdminController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L104; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/api/src/admin/admin.service.ts

CRUD admin, settings, agregasi penjualan lunas dan audit; transaksi finansial tetap di service khusus.

Sumber: [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>). Pemakai simbol eksternal: **2 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 16 call, 0 new, 0 JSX, 1 tipe, 1 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) L22: import.
- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) L3: import.

#### `AdminService` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L20; ekspor `AdminService`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 1 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L29.
- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L62.

#### `AdminService.category` â€” metode

Menyimpan kategori katalog dalam lingkup outlet. Definisi L23; anggota class publik.

- Produksi eksternal: **1 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L31, L38.

#### `AdminService.menu` â€” metode

Menyimpan menu beserta konfigurasi kelompok dan opsi modifier. Definisi L46; anggota class publik.

- Produksi eksternal: **1 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L41, L48.

#### `AdminService.archive` â€” metode

Mengarsipkan menu agar tidak tersedia untuk pesanan baru. Definisi L91; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L51.

#### `AdminService.table` â€” metode

Menyimpan meja outlet beserta identitas akses publiknya. Definisi L106; anggota class publik.

- Produksi eksternal: **1 file**; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L54, L61, L67.

#### `AdminService.removeTable` â€” metode

Menonaktifkan meja setelah pemeriksaan kondisi sesi terkait. Definisi L133; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L70.

#### `AdminService.staff` â€” metode

Mengambil daftar staf outlet untuk pengelolaan owner. Definisi L152; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L73.

#### `AdminService.saveStaff` â€” metode

Menyimpan staf/role/password dengan kebijakan hashing dan perlindungan owner terakhir. Definisi L159; anggota class publik.

- Produksi eksternal: **1 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L76, L83.

#### `AdminService.disableStaff` â€” metode

Menonaktifkan staf dengan pemeriksaan owner terakhir dalam transaksi. Definisi L192; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L89.

#### `AdminService.settings` â€” metode

Menyimpan pengaturan outlet, branding, biaya, pembayaran dan printer. Definisi L205; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L92.

#### `AdminService.report` â€” metode

Mengagregasi penjualan yang lunas menurut rentang hari bisnis. Definisi L216; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L102.

#### `AdminService.audit` â€” metode

Mengambil jejak tindakan outlet dengan batas pagination bersama. Definisi L278; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L105.

### apps/api/src/admin/staff-policy.ts

Menjaga agar penghapusan/demosi serentak tidak menghilangkan owner aktif terakhir dalam satu transaksi.

Sumber: [apps/api/src/admin/staff-policy.ts](<../apps/api/src/admin/staff-policy.ts>). Pemakai simbol eksternal: **1 file produksi**, **1 file tes**.

Operasi/referensi eksternal produksi: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) L19: import.
- [tests/integration/staff-policy.test.ts](<../tests/integration/staff-policy.test.ts>) L6: import.

#### `ensureOwnerRemains` â€” fungsi

Menghitung owner aktif lain dalam transaksi sebelum demosi/nonaktif. Definisi L5; ekspor `ensureOwnerRemains`.

- Produksi eksternal: **1 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **1 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L171, L198.
- [tests/integration/staff-policy.test.ts](<../tests/integration/staff-policy.test.ts>) â€” tes; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L41, L64.

### apps/api/src/app.module.ts

Merakit provider/controller dan modul DI; juga mendefinisikan endpoint liveness/readiness.

Sumber: [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/main.ts](<../apps/api/src/main.ts>) L13: import.

Endpoint yang didaftarkan melalui decorator (frekuensi request runtime tidak dihitung):

- `GET /api/v1/health/live` â†’ `HealthController.live`, L39.
- `GET /api/v1/health/ready` â†’ `HealthController.ready`, L42.

#### `CoreModule` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L19; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `CatalogTablesModule` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L25; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `OrdersModule` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L30; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `HealthController` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L36; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `HealthController.live` â€” metode

Operasi live milik HealthController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L39; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `HealthController.ready` â€” metode

Operasi ready milik HealthController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L42; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `AppModule` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L47; ekspor `AppModule`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/main.ts](<../apps/api/src/main.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L30.

### apps/api/src/auth/auth.controller.ts

Endpoint login, logout dan identitas; mendelegasikan perilaku ke AuthService.

Sumber: [apps/api/src/auth/auth.controller.ts](<../apps/api/src/auth/auth.controller.ts>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) L5: import.

Endpoint yang didaftarkan melalui decorator (frekuensi request runtime tidak dihitung):

- `POST /api/v1/auth/login` â†’ `AuthController.login`, L17.
- `POST /api/v1/auth/logout` â†’ `AuthController.logout`, L24.
- `GET /api/v1/auth/me` â†’ `AuthController.me`, L30.

#### `AuthController` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L14; ekspor `AuthController`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L51.

#### `AuthController.login` â€” metode

Operasi login milik AuthController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L17; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `AuthController.logout` â€” metode

Operasi logout milik AuthController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L24; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `AuthController.me` â€” metode

Operasi me milik AuthController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L30; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/api/src/auth/auth.ts

Identitas staf, cookie, login/logout, dekorator akses dan guard role/outlet.

Sumber: [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>). Pemakai simbol eksternal: **14 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 47 call, 0 new, 0 JSX, 62 tipe, 10 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) L2: import.
- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) L23: import.
- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) L15: import.
- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) L4: import.
- [apps/api/src/auth/auth.controller.ts](<../apps/api/src/auth/auth.controller.ts>) L13: import.
- [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>) L12: import.
- [apps/api/src/kitchen/kitchen.controller.ts](<../apps/api/src/kitchen/kitchen.controller.ts>) L15: import.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) L21: import.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) L22: import.
- [apps/api/src/printing/printing.controller.ts](<../apps/api/src/printing/printing.controller.ts>) L11: import.
- [apps/api/src/printing/printing.service.ts](<../apps/api/src/printing/printing.service.ts>) L3: import.
- [apps/api/src/realtime/realtime.ts](<../apps/api/src/realtime/realtime.ts>) L10: import.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) L18: import.
- [apps/api/src/uploads/uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>) L22: import.

#### `Identity` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L21; ekspor `Identity`.

- Produksi eksternal: **12 file**; 0 call, 0 new, 0 JSX, 60 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L36.
- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 16 tipe, 0 nilai; L30, L34, L40, L44, L50, L53, L57, L64, L69, L72, L75, L79, L86, L91, L94, L104.
- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 8 tipe, 0 nilai; L24, L46, L91, L106, L133, L160, L192, L205.
- [apps/api/src/auth/auth.controller.ts](<../apps/api/src/auth/auth.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L30.
- [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai; L21, L79, L108.
- [apps/api/src/kitchen/kitchen.controller.ts](<../apps/api/src/kitchen/kitchen.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai; L23, L27.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai; L46, L172.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 15 tipe, 0 nilai; L38, L42, L47, L50, L54, L60, L64, L71, L82, L86, L93, L102, L109, L122, L129.
- [apps/api/src/printing/printing.controller.ts](<../apps/api/src/printing/printing.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai; L20, L27, L34.
- [apps/api/src/printing/printing.service.ts](<../apps/api/src/printing/printing.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai; L9, L46, L61.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 5 tipe, 0 nilai; L45, L204, L232, L285, L292.
- [apps/api/src/uploads/uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L37.

#### `AuthRequest` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L22; ekspor `AuthRequest`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `Staff` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L23; ekspor `Staff`.

- Produksi eksternal: **6 file**; 38 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 16 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L30, L34, L40, L44, L50, L53, L57, L64, L69, L72, L75, L79, L86, L91, L94, L104.
- [apps/api/src/auth/auth.controller.ts](<../apps/api/src/auth/auth.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L30.
- [apps/api/src/kitchen/kitchen.controller.ts](<../apps/api/src/kitchen/kitchen.controller.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L23, L27.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 15 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L38, L42, L47, L50, L54, L60, L64, L71, L82, L86, L93, L102, L109, L122, L129.
- [apps/api/src/printing/printing.controller.ts](<../apps/api/src/printing/printing.controller.ts>) â€” produksi; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L20, L27, L34.
- [apps/api/src/uploads/uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L37.

#### `Roles` â€” fungsi/arrow

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L27; ekspor `Roles`.

- Produksi eksternal: **5 file**; 5 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L27.
- [apps/api/src/kitchen/kitchen.controller.ts](<../apps/api/src/kitchen/kitchen.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L20.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L30.
- [apps/api/src/printing/printing.controller.ts](<../apps/api/src/printing/printing.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L16.
- [apps/api/src/uploads/uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L26.

#### `cookieOptions` â€” fungsi/arrow

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L28; ekspor `cookieOptions`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L172.

#### `AuthService` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L34; ekspor `AuthService`.

- Produksi eksternal: **3 file**; 0 call, 0 new, 0 JSX, 2 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L21, L22.
- [apps/api/src/auth/auth.controller.ts](<../apps/api/src/auth/auth.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L16.
- [apps/api/src/realtime/realtime.ts](<../apps/api/src/realtime/realtime.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L18.

#### `AuthService.identity` â€” metode

Membaca dan memvalidasi sesi staf dari request untuk menentukan identitas yang berwenang. Definisi L37; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/realtime/realtime.ts](<../apps/api/src/realtime/realtime.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L32.

#### `AuthService.publicUser` â€” metode

Membentuk identitas staf publik tanpa hash password atau token sesi. Definisi L46; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `AuthService.login` â€” metode

Memverifikasi credential, membuat sesi staf dan memasang cookie autentikasi. Definisi L54; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/auth/auth.controller.ts](<../apps/api/src/auth/auth.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L22.

#### `AuthService.logout` â€” metode

Mencabut sesi staf dan menghapus cookie autentikasi. Definisi L78; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/auth/auth.controller.ts](<../apps/api/src/auth/auth.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L28.

#### `StaffGuard` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L87; ekspor `StaffGuard`.

- Produksi eksternal: **7 file**; 0 call, 0 new, 0 JSX, 0 tipe, 8 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L26.
- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L21, L22.
- [apps/api/src/auth/auth.controller.ts](<../apps/api/src/auth/auth.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L30.
- [apps/api/src/kitchen/kitchen.controller.ts](<../apps/api/src/kitchen/kitchen.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L19.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L29.
- [apps/api/src/printing/printing.controller.ts](<../apps/api/src/printing/printing.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L15.
- [apps/api/src/uploads/uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L25.

#### `StaffGuard.canActivate` â€” metode

Operasi canActivate milik StaffGuard; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L93; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

Metode ini juga merupakan hook framework. Pemanggilan oleh NestJS/Socket.IO berada di luar hitungan call langsung proyek.

### apps/api/src/auth/guest-identity.ts

Satu resolver guest untuk join, HTTP dan socket, dengan expiry eksklusif serta dukungan transaksi.

Sumber: [apps/api/src/auth/guest-identity.ts](<../apps/api/src/auth/guest-identity.ts>). Pemakai simbol eksternal: **2 file produksi**, **1 file tes**.

Operasi/referensi eksternal produksi: 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 5 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/realtime/realtime.ts](<../apps/api/src/realtime/realtime.ts>) L11: import.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) L3: import.
- [tests/integration/guest-identity.test.ts](<../tests/integration/guest-identity.test.ts>) L6: import.

#### `resolveGuest` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L5; ekspor `resolveGuest`.

- Produksi eksternal: **2 file**; 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **1 file**; 5 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/realtime/realtime.ts](<../apps/api/src/realtime/realtime.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L37.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L155, L181, L257.
- [tests/integration/guest-identity.test.ts](<../tests/integration/guest-identity.test.ts>) â€” tes; 5 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L40, L43, L45, L48, L49.

### apps/api/src/auth/identity-policy.ts

Normalisasi email dan nama cookie autentikasi bersama.

Sumber: [apps/api/src/auth/identity-policy.ts](<../apps/api/src/auth/identity-policy.ts>). Pemakai simbol eksternal: **7 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 4 call, 0 new, 0 JSX, 0 tipe, 17 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/prisma/bootstrap.ts](<../apps/api/prisma/bootstrap.ts>) L1: import.
- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) L1: import.
- [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>) L1: import.
- [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>) L2: import.
- [apps/api/src/main.ts](<../apps/api/src/main.ts>) L1: import.
- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) L1: import.
- [apps/api/src/realtime/realtime.ts](<../apps/api/src/realtime/realtime.ts>) L2: import.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) L2: import.

#### `normalizeEmail` â€” fungsi/arrow

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L1; ekspor `normalizeEmail`.

- Produksi eksternal: **3 file**; 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/bootstrap.ts](<../apps/api/prisma/bootstrap.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L27.
- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L178, L183.
- [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L56.

#### `authCookies` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L2; ekspor `authCookies`.

- Produksi eksternal: **5 file**; 0 call, 0 new, 0 JSX, 0 tipe, 17 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 5 nilai; L72, L79, L81, L83, L95.
- [apps/api/src/main.ts](<../apps/api/src/main.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L73.
- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 4 nilai; L41, L125, L130, L136.
- [apps/api/src/realtime/realtime.ts](<../apps/api/src/realtime/realtime.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L32, L37.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 5 nilai; L145, L171, L181, L190, L199.

### apps/api/src/auth/passwords.ts

Satu implementasi Argon2id untuk hashing dan verifikasi, termasuk seed/bootstrap/staf.

Sumber: [apps/api/src/auth/passwords.ts](<../apps/api/src/auth/passwords.ts>). Pemakai simbol eksternal: **4 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 5 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/prisma/bootstrap.ts](<../apps/api/prisma/bootstrap.ts>) L2: import.
- [apps/api/prisma/demo-shop.ts](<../apps/api/prisma/demo-shop.ts>) L6: import.
- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) L16: import.
- [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>) L20: import.

#### `hashPassword` â€” fungsi/arrow

Satu kebijakan hash Argon2id. Definisi L2; ekspor `hashPassword`.

- Produksi eksternal: **4 file**; 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/bootstrap.ts](<../apps/api/prisma/bootstrap.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L30.
- [apps/api/prisma/demo-shop.ts](<../apps/api/prisma/demo-shop.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L29.
- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L164.
- [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L61.

#### `verifyPassword` â€” fungsi/arrow

Verifikasi hash Argon2. Definisi L4; ekspor `verifyPassword`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L60.

### apps/api/src/billing/billing.service.ts

Menerbitkan snapshot tagihan, void/reopen, pelunasan manual atomik, dan histori terpaginasikan.

Sumber: [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>). Pemakai simbol eksternal: **3 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 7 call, 1 new, 0 JSX, 1 tipe, 1 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) L3: import.
- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) L6: import.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) L23: import.

#### `BillingService` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L15; ekspor `BillingService`.

- Produksi eksternal: **3 file**; 0 call, 1 new, 0 JSX, 1 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 0 call, 1 new, 0 JSX, 0 tipe, 0 nilai; L44.
- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L60.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L36.

#### `BillingService.issue` â€” metode

Menerbitkan snapshot tagihan dari pesanan yang memenuhi syarat. Definisi L21; anggota class publik.

- Produksi eksternal: **2 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L78.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L106.

#### `BillingService.void` â€” metode

Membatalkan tagihan dengan alasan dan pemeriksaan status dalam transaksi. Definisi L79; anggota class publik.

- Produksi eksternal: **2 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L79.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L114.

#### `BillingService.pay` â€” metode

Mencatat pelunasan manual secara atomik dan idempoten. Definisi L107; anggota class publik.

- Produksi eksternal: **2 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L81.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L127.

#### `BillingService.history` â€” metode

Membaca histori tagihan outlet dengan pagination bersama. Definisi L156; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L130.

### apps/api/src/catalog/catalog.queries.ts

Bentuk include menu+kelompok+opsi Prisma bersama agar pembacaan katalog dan validasi order konsisten.

Sumber: [apps/api/src/catalog/catalog.queries.ts](<../apps/api/src/catalog/catalog.queries.ts>). Pemakai simbol eksternal: **3 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) L4: import.
- [apps/api/src/catalog/catalog.service.ts](<../apps/api/src/catalog/catalog.service.ts>) L3: import.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) L22: import.

#### `menuDetails` â€” konstanta

Include Prisma menu dengan kelompok dan opsi. Definisi L2; ekspor `menuDetails`.

- Produksi eksternal: **3 file**; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L56.
- [apps/api/src/catalog/catalog.service.ts](<../apps/api/src/catalog/catalog.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L17.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L82.

### apps/api/src/catalog/catalog.service.ts

Membaca katalog internal/publik dan mencocokkan slug/QR dengan meja yang benar.

Sumber: [apps/api/src/catalog/catalog.service.ts](<../apps/api/src/catalog/catalog.service.ts>). Pemakai simbol eksternal: **3 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 3 call, 0 new, 0 JSX, 2 tipe, 2 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) L7: import.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) L24: import.
- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) L23: import.

#### `CatalogService` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L4; ekspor `CatalogService`.

- Produksi eksternal: **3 file**; 0 call, 0 new, 0 JSX, 2 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L26, L27.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L33.
- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L30.

#### `CatalogService.get` â€” metode

Operasi get milik CatalogService; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L7; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L48.

#### `CatalogService.publicCatalog` â€” metode

Operasi publicCatalog milik CatalogService; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L23; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L56.

#### `CatalogService.publicMenu` â€” metode

Operasi publicMenu milik CatalogService; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L45; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L99.

### apps/api/src/core/commands.ts

Token/hash/nomor dokumen, guard bisnis, audit/outbox serta idempotency yang disimpan atomik bersama mutasi.

Sumber: [apps/api/src/core/commands.ts](<../apps/api/src/core/commands.ts>). Pemakai simbol eksternal: **13 file produksi**, **1 file tes**.

Operasi/referensi eksternal produksi: 107 call, 1 new, 0 JSX, 3 tipe, 2 nilai. Tes: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) L5: import.
- [apps/api/prisma/demo-shop.ts](<../apps/api/prisma/demo-shop.ts>) L5: import.
- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) L17: import.
- [apps/api/src/admin/staff-policy.ts](<../apps/api/src/admin/staff-policy.ts>) L2: import.
- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) L8: import.
- [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>) L17: import.
- [apps/api/src/auth/guest-identity.ts](<../apps/api/src/auth/guest-identity.ts>) L2: import.
- [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>) L13: import.
- [apps/api/src/core/credentials.ts](<../apps/api/src/core/credentials.ts>) L3: import.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) L23: import.
- [apps/api/src/printing/printing.service.ts](<../apps/api/src/printing/printing.service.ts>) L4: import.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) L19: import.
- [apps/api/src/uploads/uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>) L1: import.
- [tests/integration/guest-identity.test.ts](<../tests/integration/guest-identity.test.ts>) L5: import.

#### `token` â€” fungsi/arrow

Menghasilkan token acak opaque. Definisi L10; ekspor `token`.

- Produksi eksternal: **5 file**; 7 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-shop.ts](<../apps/api/prisma/demo-shop.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L100.
- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L118, L121.
- [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L64.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L121.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L125, L157.

#### `hash` â€” fungsi/arrow

SHA-256 untuk token/kode atau request hash, bukan hash password. Definisi L11; ekspor `hash`.

- Produksi eksternal: **4 file**; 8 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>) â€” produksi; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L40, L67, L81.
- [apps/api/src/auth/guest-identity.ts](<../apps/api/src/auth/guest-identity.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L12.
- [apps/api/src/core/credentials.ts](<../apps/api/src/core/credentials.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L13.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L108, L125, L161.
- [tests/integration/guest-identity.test.ts](<../tests/integration/guest-identity.test.ts>) â€” tes; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L37.

#### `number` â€” fungsi/arrow

Nomor dokumen dengan tanggal dan bagian acak. Definisi L13; ekspor `number`.

- Produksi eksternal: **2 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L54.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L122.

#### `ensure` â€” fungsi

Guard bisnis yang menolak kondisi tidak sah. Definisi L15; ekspor `ensure`.

- Produksi eksternal: **6 file**; 47 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) â€” produksi; 10 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L30, L48, L55, L93, L109, L135, L141, L170, L197, L222.
- [apps/api/src/admin/staff-policy.ts](<../apps/api/src/admin/staff-policy.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L24.
- [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>) â€” produksi; 9 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L36, L37, L41, L43, L89, L118, L125, L130, L135.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 12 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L54, L56, L68, L84, L86, L112, L192, L193, L205, L209, L214, L217.
- [apps/api/src/printing/printing.service.ts](<../apps/api/src/printing/printing.service.ts>) â€” produksi; 6 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L10, L26, L41, L43, L66, L67.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 9 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L54, L55, L115, L241, L260, L300, L304, L305, L313.

#### `audit` â€” fungsi

Menyimpan audit di transaksi yang diberikan. Definisi L18; ekspor `audit`.

- Produksi eksternal: **6 file**; 21 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) â€” produksi; 8 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L41, L86, L101, L123, L148, L188, L201, L211.
- [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>) â€” produksi; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L73, L101, L151.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L129, L262.
- [apps/api/src/printing/printing.service.ts](<../apps/api/src/printing/printing.service.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L57, L68.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 5 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L70, L129, L210, L249, L321.
- [apps/api/src/uploads/uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L66.

#### `event` â€” fungsi

Menyimpan outbox di transaksi yang diberikan. Definisi L30; ekspor `event`.

- Produksi eksternal: **4 file**; 13 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) â€” produksi; 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L42, L87, L102, L212.
- [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>) â€” produksi; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L74, L102, L152.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L128, L263.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L71, L136, L211, L322.

#### `Commands` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L39; ekspor `Commands`.

- Produksi eksternal: **5 file**; 0 call, 1 new, 0 JSX, 3 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 0 call, 1 new, 0 JSX, 0 tipe, 0 nilai; L41.
- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L21, L22.
- [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L19.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L40.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L28.

#### `Commands.run` â€” metode

Mengklaim idempotency key, memeriksa hash dan menyimpan hasil bersama efek transaksi. Definisi L42; anggota class publik.

- Produksi eksternal: **3 file**; 9 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>) â€” produksi; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L22, L80, L113.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L57, L178.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L46, L205, L233, L286.

### apps/api/src/core/credentials.ts

Membuat masa kedaluwarsa dan kode join dari kebijakan sesi bersama.

Sumber: [apps/api/src/core/credentials.ts](<../apps/api/src/core/credentials.ts>). Pemakai simbol eksternal: **2 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 7 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>) L18: import.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) L20: import.

#### `expiresAfter` â€” fungsi/arrow

Menghitung expiry relatif dari satu durasi kebijakan. Definisi L5; ekspor `expiresAfter`.

- Produksi eksternal: **2 file**; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L69.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L126, L162.

#### `createJoinCredentials` â€” fungsi

Menghasilkan kode meja, hash dan expiry tanpa menyalin algoritmenya pada open/rotate. Definisi L7; ekspor `createJoinCredentials`.

- Produksi eksternal: **1 file**; 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L61, L192, L206, L242.

### apps/api/src/core/database.ts

Prisma client bersama, shutdown koneksi, transaksi SERIALIZABLE dan retry konflik dengan backoff.

Sumber: [apps/api/src/core/database.ts](<../apps/api/src/core/database.ts>). Pemakai simbol eksternal: **14 file produksi**, **3 file tes**.

Operasi/referensi eksternal produksi: 13 call, 1 new, 0 JSX, 15 tipe, 2 nilai. Tes: 3 call, 3 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) L6: import.
- [apps/api/prisma/demo.ts](<../apps/api/prisma/demo.ts>) L1: import.
- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) L18: import.
- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) L9: import.
- [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>) L19: import.
- [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>) L14: import.
- [apps/api/src/catalog/catalog.service.ts](<../apps/api/src/catalog/catalog.service.ts>) L2: import.
- [apps/api/src/core/commands.ts](<../apps/api/src/core/commands.ts>) L9: import.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) L31: import.
- [apps/api/src/printing/print-status.ts](<../apps/api/src/printing/print-status.ts>) L1: import.
- [apps/api/src/printing/printing.service.ts](<../apps/api/src/printing/printing.service.ts>) L5: import.
- [apps/api/src/realtime/realtime.ts](<../apps/api/src/realtime/realtime.ts>) L12: import.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) L21: import.
- [apps/api/src/uploads/uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>) L23: import.
- [tests/integration/demo-fixture.test.ts](<../tests/integration/demo-fixture.test.ts>) L3: import.
- [tests/integration/guest-identity.test.ts](<../tests/integration/guest-identity.test.ts>) L4: import.
- [tests/integration/staff-policy.test.ts](<../tests/integration/staff-policy.test.ts>) L5: import.

#### `Database` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L4; ekspor `Database`.

- Produksi eksternal: **14 file**; 0 call, 1 new, 0 JSX, 15 tipe, 2 nilai.
- Tes eksternal: **3 file**; 0 call, 3 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai; L16, L26.
- [apps/api/prisma/demo.ts](<../apps/api/prisma/demo.ts>) â€” produksi; 0 call, 1 new, 0 JSX, 0 tipe, 0 nilai; L6.
- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L22.
- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 2 nilai; L21, L22, L38.
- [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L36.
- [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L18.
- [apps/api/src/catalog/catalog.service.ts](<../apps/api/src/catalog/catalog.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L6.
- [apps/api/src/core/commands.ts](<../apps/api/src/core/commands.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L41.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L39.
- [apps/api/src/printing/print-status.ts](<../apps/api/src/printing/print-status.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L7.
- [apps/api/src/printing/printing.service.ts](<../apps/api/src/printing/printing.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L8.
- [apps/api/src/realtime/realtime.ts](<../apps/api/src/realtime/realtime.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai; L19, L50.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L27.
- [apps/api/src/uploads/uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L28.
- [tests/integration/demo-fixture.test.ts](<../tests/integration/demo-fixture.test.ts>) â€” tes; 0 call, 1 new, 0 JSX, 0 tipe, 0 nilai; L8.
- [tests/integration/guest-identity.test.ts](<../tests/integration/guest-identity.test.ts>) â€” tes; 0 call, 1 new, 0 JSX, 0 tipe, 0 nilai; L10.
- [tests/integration/staff-policy.test.ts](<../tests/integration/staff-policy.test.ts>) â€” tes; 0 call, 1 new, 0 JSX, 0 tipe, 0 nilai; L10.

#### `Database.onModuleDestroy` â€” metode

Operasi onModuleDestroy milik Database; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L6; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

Metode ini juga merupakan hook framework. Pemanggilan oleh NestJS/Socket.IO berada di luar hitungan call langsung proyek.

#### `Database.serial` â€” metode

Menjalankan transaksi SERIALIZABLE dengan retry konflik/backoff. Definisi L9; anggota class publik.

- Produksi eksternal: **4 file**; 13 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **2 file**; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) â€” produksi; 8 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L28, L47, L92, L107, L134, L165, L193, L206.
- [apps/api/src/core/commands.ts](<../apps/api/src/core/commands.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L51.
- [apps/api/src/printing/printing.service.ts](<../apps/api/src/printing/printing.service.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L48, L62.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L96, L178.
- [tests/integration/guest-identity.test.ts](<../tests/integration/guest-identity.test.ts>) â€” tes; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L12.
- [tests/integration/staff-policy.test.ts](<../tests/integration/staff-policy.test.ts>) â€” tes; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L37, L63.

### apps/api/src/core/http.ts

Parser schema dan filter error HTTP yang menghindari kebocoran detail internal.

Sumber: [apps/api/src/core/http.ts](<../apps/api/src/core/http.ts>). Pemakai simbol eksternal: **7 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 44 call, 1 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) L24: import.
- [apps/api/src/auth/auth.controller.ts](<../apps/api/src/auth/auth.controller.ts>) L12: import.
- [apps/api/src/kitchen/kitchen.controller.ts](<../apps/api/src/kitchen/kitchen.controller.ts>) L16: import.
- [apps/api/src/main.ts](<../apps/api/src/main.ts>) L14: import.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) L25: import.
- [apps/api/src/printing/printing.controller.ts](<../apps/api/src/printing/printing.controller.ts>) L12: import.
- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) L24: import.

#### `parse` â€” fungsi

Menjalankan schema dan membentuk error validasi HTTP. Definisi L13; ekspor `parse`.

- Produksi eksternal: **6 file**; 44 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 18 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L31, L38, L41, L48, L51, L54, L61, L67, L70, L76, L83, L89, L92, L95.
- [apps/api/src/auth/auth.controller.ts](<../apps/api/src/auth/auth.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L21.
- [apps/api/src/kitchen/kitchen.controller.ts](<../apps/api/src/kitchen/kitchen.controller.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L32, L33.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 14 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L58, L61, L68, L76, L80, L90, L98, L99, L106, L116, L117, L127, L132.
- [apps/api/src/printing/printing.controller.ts](<../apps/api/src/printing/printing.controller.ts>) â€” produksi; 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L24, L31, L40, L41.
- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) â€” produksi; 5 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L60, L84, L85, L113, L121.

#### `Errors` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L25; ekspor `Errors`.

- Produksi eksternal: **1 file**; 0 call, 1 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/main.ts](<../apps/api/src/main.ts>) â€” produksi; 0 call, 1 new, 0 JSX, 0 tipe, 0 nilai; L63.

#### `Errors.catch` â€” metode

Operasi catch milik Errors; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L27; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

Metode ini juga merupakan hook framework. Pemanggilan oleh NestJS/Socket.IO berada di luar hitungan call langsung proyek.

### apps/api/src/core/origins.ts

Allowlist origin yang dipakai bersama oleh mutasi HTTP dan koneksi Socket.IO.

Sumber: [apps/api/src/core/origins.ts](<../apps/api/src/core/origins.ts>). Pemakai simbol eksternal: **2 file produksi**, **1 file tes**.

Operasi/referensi eksternal produksi: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/main.ts](<../apps/api/src/main.ts>) L15: import.
- [apps/api/src/realtime/realtime.ts](<../apps/api/src/realtime/realtime.ts>) L13: import.
- [tests/origins.test.ts](<../tests/origins.test.ts>) L3: import.

#### `isTrustedOrigin` â€” fungsi

Memeriksa allowlist origin HTTP dan socket yang sama. Definisi L4; ekspor `isTrustedOrigin`.

- Produksi eksternal: **2 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **1 file**; 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/main.ts](<../apps/api/src/main.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L45.
- [apps/api/src/realtime/realtime.ts](<../apps/api/src/realtime/realtime.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L23.
- [tests/origins.test.ts](<../tests/origins.test.ts>) â€” tes; 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L15, L16, L17, L18.

### apps/api/src/core/snapshot.ts

Serialisasi snapshot JSON bersama untuk hasil idempotency dan tagihan.

Sumber: [apps/api/src/core/snapshot.ts](<../apps/api/src/core/snapshot.ts>). Pemakai simbol eksternal: **2 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>) L1: import.
- [apps/api/src/core/commands.ts](<../apps/api/src/core/commands.ts>) L1: import.

#### `jsonSnapshot` â€” fungsi/arrow

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L4; ekspor `jsonSnapshot`.

- Produksi eksternal: **2 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L57.
- [apps/api/src/core/commands.ts](<../apps/api/src/core/commands.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L69.

### apps/api/src/core/storage.ts

Satu resolver direktori upload untuk server, uploader dan generator aset demo.

Sumber: [apps/api/src/core/storage.ts](<../apps/api/src/core/storage.ts>). Pemakai simbol eksternal: **3 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/prisma/demo-assets.ts](<../apps/api/prisma/demo-assets.ts>) L2: import.
- [apps/api/src/main.ts](<../apps/api/src/main.ts>) L3: import.
- [apps/api/src/uploads/uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>) L2: import.

#### `uploadDirectory` â€” fungsi/arrow

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L3; ekspor `uploadDirectory`.

- Produksi eksternal: **3 file**; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-assets.ts](<../apps/api/prisma/demo-assets.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L33.
- [apps/api/src/main.ts](<../apps/api/src/main.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L58.
- [apps/api/src/uploads/uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L63.

### apps/api/src/kitchen/kitchen.controller.ts

Adaptor endpoint kitchen: memeriksa akses/input lalu memanggil service; daftar endpoint ditampilkan di bawah.

Sumber: [apps/api/src/kitchen/kitchen.controller.ts](<../apps/api/src/kitchen/kitchen.controller.ts>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) L10: import.

Endpoint yang didaftarkan melalui decorator (frekuensi request runtime tidak dihitung):

- `GET /api/v1/kitchen` â†’ `KitchenController.list`, L23.
- `POST /api/v1/kitchen/:id/status` â†’ `KitchenController.status`, L26.

#### `KitchenController` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L18; ekspor `KitchenController`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L54.

#### `KitchenController.list` â€” metode

Operasi list milik KitchenController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L23; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `KitchenController.status` â€” metode

Operasi status milik KitchenController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L26; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/api/src/main.ts

Entry point NestJS: validasi environment, middleware keamanan, prefix API, rate limit, aset, OpenAPI development dan listen server.

Sumber: [apps/api/src/main.ts](<../apps/api/src/main.ts>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Entry proses:** dijalankan oleh script dev/start atau CMD image API. Pendaftaran framework dan callback tidak seluruhnya muncul sebagai call TypeScript biasa.

#### `main` â€” fungsi

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L16; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/api/src/orders/order.presenters.ts

Memproyeksikan order menjadi data dapur tanpa harga; dipakai antrean dan snapshot KOT.

Sumber: [apps/api/src/orders/order.presenters.ts](<../apps/api/src/orders/order.presenters.ts>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 1 call, 0 new, 0 JSX, 0 tipe, 1 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) L34: import.

#### `kitchenLines` â€” fungsi

Mengambil ID/nama/jumlah/catatan/label opsi tanpa harga. Definisi L7; ekspor `kitchenLines`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L236.

#### `kitchenOrder` â€” fungsi

Memproyeksikan antrean dapur, termasuk waktu ISO, tanpa data finansial. Definisi L18; ekspor `kitchenOrder`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L156.

### apps/api/src/orders/order.queries.ts

Bentuk pembacaan order/lines/ticket/correction yang dipakai lintas operasi.

Sumber: [apps/api/src/orders/order.queries.ts](<../apps/api/src/orders/order.queries.ts>). Pemakai simbol eksternal: **2 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) L35: import.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) L22: import.

#### `orderDetails` â€” konstanta

Include Prisma lines, KOT dan tiket koreksi. Definisi L2; ekspor `orderDetails`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L148, L259.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L272.

### apps/api/src/orders/orders.service.ts

Satu jalur validasi/penyimpanan order guest maupun kasir, antrean, status privat, transisi dan tiket.

Sumber: [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>). Pemakai simbol eksternal: **5 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 12 call, 1 new, 0 JSX, 3 tipe, 2 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) L7: import.
- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) L11: import.
- [apps/api/src/kitchen/kitchen.controller.ts](<../apps/api/src/kitchen/kitchen.controller.ts>) L17: import.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) L26: import.
- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) L25: import.

#### `OrdersService` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L36; ekspor `OrdersService`.

- Produksi eksternal: **5 file**; 0 call, 1 new, 0 JSX, 3 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 0 call, 1 new, 0 JSX, 0 tipe, 0 nilai; L43.
- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L32, L33.
- [apps/api/src/kitchen/kitchen.controller.ts](<../apps/api/src/kitchen/kitchen.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L22.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L35.
- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L32.

#### `OrdersService.submit` â€” metode

Memvalidasi menu, pilihan, harga dan sesi lalu menyimpan order guest/kasir melalui satu jalur idempoten. Definisi L43; anggota class publik.

- Produksi eksternal: **3 file**; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L60.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L90.
- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L124.

#### `OrdersService.list` â€” metode

Mengambil antrean sesuai konteks kasir atau dapur dengan proyeksi data yang sesuai. Definisi L140; anggota class publik.

- Produksi eksternal: **2 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/kitchen/kitchen.controller.ts](<../apps/api/src/kitchen/kitchen.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L24.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L83.

#### `OrdersService.own` â€” metode

Mengambil status pesanan milik guest yang telah diverifikasi. Definisi L160; anggota class publik.

- Produksi eksternal: **1 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L130, L136.

#### `OrdersService.transition` â€” metode

Memvalidasi transisi status, membuat tiket terkait serta mencatat audit/event dalam transaksi. Definisi L171; anggota class publik.

- Produksi eksternal: **3 file**; 5 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L66, L72, L82.
- [apps/api/src/kitchen/kitchen.controller.ts](<../apps/api/src/kitchen/kitchen.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L33.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L99.

### apps/api/src/pos/pos.controller.ts

Adaptor endpoint pos: memeriksa akses/input lalu memanggil service; daftar endpoint ditampilkan di bawah.

Sumber: [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) L12: import.

Endpoint yang didaftarkan melalui decorator (frekuensi request runtime tidak dihitung):

- `GET /api/v1/pos/sessions/takeaway` â†’ `PosController.takeawayList`, L38.
- `POST /api/v1/pos/sessions/takeaway` â†’ `PosController.takeaway`, L41.
- `GET /api/v1/pos/catalog` â†’ `PosController.menu`, L47.
- `GET /api/v1/pos/tables` â†’ `PosController.list`, L50.
- `POST /api/v1/pos/tables/:id/sessions` â†’ `PosController.open`, L53.
- `GET /api/v1/pos/sessions/:id` â†’ `PosController.session`, L60.
- `POST /api/v1/pos/sessions/:id/join-code` â†’ `PosController.rotateCode`, L63.
- `POST /api/v1/pos/sessions/:id/close` â†’ `PosController.close`, L70.
- `GET /api/v1/pos/orders` â†’ `PosController.ordersList`, L82.
- `POST /api/v1/pos/orders` â†’ `PosController.manual`, L85.
- `POST /api/v1/pos/orders/:id/status` â†’ `PosController.status`, L92.
- `POST /api/v1/pos/sessions/:id/bills` â†’ `PosController.bill`, L101.
- `POST /api/v1/pos/bills/:id/void` â†’ `PosController.void`, L108.
- `POST /api/v1/pos/bills/:id/payments` â†’ `PosController.pay`, L121.
- `GET /api/v1/pos/transactions` â†’ `PosController.history`, L129.

#### `PosController` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L28; ekspor `PosController`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L53.

#### `PosController.takeawayList` â€” metode

Operasi takeawayList milik PosController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L38; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PosController.takeaway` â€” metode

Operasi takeaway milik PosController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L41; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PosController.menu` â€” metode

Operasi menu milik PosController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L47; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PosController.list` â€” metode

Operasi list milik PosController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L50; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PosController.open` â€” metode

Operasi open milik PosController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L53; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PosController.session` â€” metode

Operasi session milik PosController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L60; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PosController.rotateCode` â€” metode

Operasi rotateCode milik PosController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L63; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PosController.close` â€” metode

Operasi close milik PosController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L70; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PosController.ordersList` â€” metode

Operasi ordersList milik PosController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L82; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PosController.manual` â€” metode

Operasi manual milik PosController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L85; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PosController.status` â€” metode

Operasi status milik PosController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L92; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PosController.bill` â€” metode

Operasi bill milik PosController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L101; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PosController.void` â€” metode

Operasi void milik PosController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L108; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PosController.pay` â€” metode

Operasi pay milik PosController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L121; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PosController.history` â€” metode

Operasi history milik PosController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L129; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/api/src/printing/print-status.ts

Menambahkan status percobaan cetak terakhir ke order untuk daftar/detail staf.

Sumber: [apps/api/src/printing/print-status.ts](<../apps/api/src/printing/print-status.ts>). Pemakai simbol eksternal: **2 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) L32: import.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) L23: import.

#### `attachPrintStatus` â€” fungsi

Menggabungkan percobaan cetak terbaru ke order staf. Definisi L2; ekspor `attachPrintStatus`.

- Produksi eksternal: **2 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L157.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L282.

### apps/api/src/printing/printing.controller.ts

Adaptor endpoint printing: memeriksa akses/input lalu memanggil service; daftar endpoint ditampilkan di bawah.

Sumber: [apps/api/src/printing/printing.controller.ts](<../apps/api/src/printing/printing.controller.ts>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) L13: import.

Endpoint yang didaftarkan melalui decorator (frekuensi request runtime tidak dihitung):

- `GET /api/v1/printing/:type/:id` â†’ `PrintingController.get`, L19.
- `POST /api/v1/printing/:type/:id/attempts` â†’ `PrintingController.attempt`, L26.
- `PATCH /api/v1/printing/attempts/:id` â†’ `PrintingController.outcome`, L33.

#### `PrintingController` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L14; ekspor `PrintingController`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L55.

#### `PrintingController.get` â€” metode

Operasi get milik PrintingController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L19; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PrintingController.attempt` â€” metode

Operasi attempt milik PrintingController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L26; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PrintingController.outcome` â€” metode

Operasi outcome milik PrintingController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L33; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/api/src/printing/printing.service.ts

Mengambil dokumen berizin dari snapshot dan mencatat permintaan/hasil cetak.

Sumber: [apps/api/src/printing/printing.service.ts](<../apps/api/src/printing/printing.service.ts>). Pemakai simbol eksternal: **3 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 5 call, 1 new, 0 JSX, 1 tipe, 1 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) L8: import.
- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) L14: import.
- [apps/api/src/printing/printing.controller.ts](<../apps/api/src/printing/printing.controller.ts>) L13: import.

#### `PrintingService` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L6; ekspor `PrintingService`.

- Produksi eksternal: **3 file**; 0 call, 1 new, 0 JSX, 1 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 0 call, 1 new, 0 JSX, 0 tipe, 0 nilai; L45.
- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L61.
- [apps/api/src/printing/printing.controller.ts](<../apps/api/src/printing/printing.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L18.

#### `PrintingService.document` â€” metode

Mengambil snapshot KOT, bill atau receipt sesuai izin dan status pembayaran. Definisi L9; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/printing/printing.controller.ts](<../apps/api/src/printing/printing.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L24.

#### `PrintingService.attempt` â€” metode

Memvalidasi dokumen lalu menyimpan percobaan cetak dan audit. Definisi L46; anggota class publik.

- Produksi eksternal: **2 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L49.
- [apps/api/src/printing/printing.controller.ts](<../apps/api/src/printing/printing.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L31.

#### `PrintingService.outcome` â€” metode

Memvalidasi dan menyimpan hasil percobaan cetak beserta audit. Definisi L61; anggota class publik.

- Produksi eksternal: **2 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L50.
- [apps/api/src/printing/printing.controller.ts](<../apps/api/src/printing/printing.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L38.

### apps/api/src/public/public.controller.ts

Adaptor endpoint public: memeriksa akses/input lalu memanggil service; daftar endpoint ditampilkan di bawah.

Sumber: [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) L15: import.

Endpoint yang didaftarkan melalui decorator (frekuensi request runtime tidak dihitung):

- `GET /api/v1/public/outlets/:slug/menu` â†’ `PublicController.takeawayMenu`, L51.
- `POST /api/v1/public/outlets/:slug/tables/:id/join` â†’ `PublicController.selectTable`, L77.
- `POST /api/v1/public/outlets/:slug/visit` â†’ `PublicController.takeaway`, L87.
- `GET /api/v1/public/outlets/:slug/tables/:token/menu` â†’ `PublicController.menu`, L94.
- `POST /api/v1/public/sessions/join` â†’ `PublicController.join`, L108.
- `POST /api/v1/public/orders` â†’ `PublicController.submit`, L116.
- `GET /api/v1/public/orders` â†’ `PublicController.own`, L129.
- `GET /api/v1/public/orders/:token` â†’ `PublicController.status`, L132.

#### `PublicController` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L27; ekspor `PublicController`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L52.

#### `PublicController.guestContext` â€” metode

Mencocokkan identitas guest dengan konteks katalog toko/meja tanpa membuat sesi saat browsing. Definisi L34; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PublicController.takeawayMenu` â€” metode

Operasi takeawayMenu milik PublicController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L51; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PublicController.selectTable` â€” metode

Operasi selectTable milik PublicController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L77; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PublicController.takeaway` â€” metode

Operasi takeaway milik PublicController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L87; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PublicController.menu` â€” metode

Operasi menu milik PublicController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L94; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PublicController.join` â€” metode

Operasi join milik PublicController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L108; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PublicController.submit` â€” metode

Operasi submit milik PublicController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L116; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PublicController.own` â€” metode

Operasi own milik PublicController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L129; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PublicController.status` â€” metode

Operasi status milik PublicController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L132; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/api/src/realtime/realtime.ts

Autentikasi room Socket.IO dan worker persistent outbox setelah commit.

Sumber: [apps/api/src/realtime/realtime.ts](<../apps/api/src/realtime/realtime.ts>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) L16: import.

#### `Realtime` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L14; ekspor `Realtime`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L63.

#### `Realtime.handleConnection` â€” metode

Operasi handleConnection milik Realtime; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L21; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

Metode ini juga merupakan hook framework. Pemanggilan oleh NestJS/Socket.IO berada di luar hitungan call langsung proyek.

#### `OutboxWorker` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L45; ekspor `OutboxWorker`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L64.

#### `OutboxWorker.onModuleInit` â€” metode

Operasi onModuleInit milik OutboxWorker; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L53; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

Metode ini juga merupakan hook framework. Pemanggilan oleh NestJS/Socket.IO berada di luar hitungan call langsung proyek.

#### `OutboxWorker.onModuleDestroy` â€” metode

Operasi onModuleDestroy milik OutboxWorker; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L56; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

Metode ini juga merupakan hook framework. Pemanggilan oleh NestJS/Socket.IO berada di luar hitungan call langsung proyek.

#### `OutboxWorker.flush` â€” metode

Operasi flush milik OutboxWorker; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L59; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/api/src/realtime/rooms.ts

Pembentuk nama room yang sama untuk subscriber dan publisher realtime.

Sumber: [apps/api/src/realtime/rooms.ts](<../apps/api/src/realtime/rooms.ts>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/realtime/realtime.ts](<../apps/api/src/realtime/realtime.ts>) L1: import.

#### `outletRoom` â€” fungsi/arrow

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L1; ekspor `outletRoom`.

- Produksi eksternal: **1 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/realtime/realtime.ts](<../apps/api/src/realtime/realtime.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L34, L74.

#### `guestRoom` â€” fungsi/arrow

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L2; ekspor `guestRoom`.

- Produksi eksternal: **1 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/realtime/realtime.ts](<../apps/api/src/realtime/realtime.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L38, L76.

### apps/api/src/tables/tables.service.ts

Daftar meja, buka/join/rotasi kode, pemeriksaan guest, detail sesi dan penutupan yang memenuhi syarat.

Sumber: [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>). Pemakai simbol eksternal: **5 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 18 call, 1 new, 0 JSX, 3 tipe, 2 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) L9: import.
- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) L17: import.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) L33: import.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) L27: import.
- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) L26: import.

#### `TablesService` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L24; ekspor `TablesService`.

- Produksi eksternal: **5 file**; 0 call, 1 new, 0 JSX, 3 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 0 call, 1 new, 0 JSX, 0 tipe, 0 nilai; L42.
- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L26, L27.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L41.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L34.
- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L31.

#### `TablesService.list` â€” metode

Mengambil meja aktif beserta sesi, status order dan tagihan outlet. Definisi L30; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L51.

#### `TablesService.open` â€” metode

Membuka sesi makan beserta credential join melalui perintah idempoten. Definisi L45; anggota class publik.

- Produksi eksternal: **2 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L55.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L58.

#### `TablesService.joinById` â€” metode

Operasi joinById milik TablesService; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L76; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L85.

#### `TablesService.join` â€” metode

Memvalidasi akses meja dan membuat sesi guest untuk customer. Definisi L90; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L114.

#### `TablesService.issueGuestAccess` â€” metode

Menerbitkan atau memakai ulang identitas guest untuk sesi yang sudah ditentukan server. Definisi L150; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `TablesService.replyAccess` â€” metode

Memasang cookie guest dengan satu kebijakan keamanan dan lifetime. Definisi L167; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `TablesService.joinTakeaway` â€” metode

Membuat sesi tanpa meja atau memakai ulang sesi aktif milik guest untuk outlet yang sama. Definisi L177; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L92.

#### `TablesService.openTakeaway` â€” metode

Membuka penjualan manual tanpa meja melalui perintah idempoten kasir. Definisi L204; anggota class publik.

- Produksi eksternal: **2 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L55.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L45.

#### `TablesService.listTakeaway` â€” metode

Mengambil penjualan takeaway aktif yang sudah berisi pesanan atau dibuka staf. Definisi L215; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L39.

#### `TablesService.rotateCode` â€” metode

Mengganti credential join meja dengan generator bersama. Definisi L232; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L68.

#### `TablesService.guest` â€” metode

Memvalidasi cookie guest dan keterikatannya pada sesi meja. Definisi L254; anggota class publik.

- Produksi eksternal: **2 file**; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L50, L161.
- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L41.

#### `TablesService.detail` â€” metode

Mengambil detail sesi berizin beserta order dan status cetaknya. Definisi L266; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L61.

#### `TablesService.close` â€” metode

Menutup sesi setelah pemeriksaan syarat penyelesaian pesanan dan tagihan. Definisi L285; anggota class publik.

- Produksi eksternal: **2 file**; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L73, L83.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L80.

#### `TablesService.closeWithinTransaction` â€” metode

Guard penutupan bersama di dalam transaksi untuk penutupan manual dan handover takeaway terakhir. Definisi L290; anggota class publik.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L276.

### apps/api/src/uploads/uploads.controller.ts

Upload owner-only: batas ukuran, validasi isi, re-encode WebP, nama acak dan audit.

Sumber: [apps/api/src/uploads/uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) L18: import.

Endpoint yang didaftarkan melalui decorator (frekuensi request runtime tidak dihitung):

- `POST /api/v1/admin/uploads` â†’ `UploadsController.upload`, L29.

#### `UploadsController` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L24; ekspor `UploadsController`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L57.

#### `UploadsController.upload` â€” metode

Operasi upload milik UploadsController; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L29; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/admin/layout.tsx

Layout Next.js untuk /admin; membungkus halaman turunannya dengan StaffShell bersama.

Sumber: [apps/web/app/admin/layout.tsx](<../apps/web/app/admin/layout.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js menerapkan layout ini pada **5 entry halaman** di bawah `/admin`. Banyaknya render/request tidak diukur.

#### `Layout` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L2; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/admin/menu/page.tsx

Merakit CategoryManager dan MenuEditor serta daftar/arsip katalog.

Sumber: [apps/web/app/admin/menu/page.tsx](<../apps/web/app/admin/menu/page.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js memuat file ini untuk route `/admin/menu`. Itu 1 entry route, bukan pemanggilan JSX dari file lain.

#### `MenuAdmin` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L10; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/admin/page.tsx

Laporan penjualan sukses, metode, menu terlaris dan audit.

Sumber: [apps/web/app/admin/page.tsx](<../apps/web/app/admin/page.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js memuat file ini untuk route `/admin`. Itu 1 entry route, bukan pemanggilan JSX dari file lain.

#### `Audit` â€” interface

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L13; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `Admin` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L20; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/admin/settings/page.tsx

Branding, biaya, metode pembayaran, printer, logo dan convenience mode.

Sumber: [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js memuat file ini untuk route `/admin/settings`. Itu 1 entry route, bukan pemanggilan JSX dari file lain.

#### `Settings` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L20; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `SettingsPage` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L21; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/admin/staff/page.tsx

Kelola staf, reset credential dan nonaktifkan sesuai guard server.

Sumber: [apps/web/app/admin/staff/page.tsx](<../apps/web/app/admin/staff/page.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js memuat file ini untuk route `/admin/staff`. Itu 1 entry route, bukan pemanggilan JSX dari file lain.

#### `Member` â€” interface

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L7; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `newStaffDraft` â€” fungsi/arrow

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L14; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `StaffAdmin` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L20; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/admin/tables/page.tsx

Kelola meja, token dan QR unduh/cetak.

Sumber: [apps/web/app/admin/tables/page.tsx](<../apps/web/app/admin/tables/page.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js memuat file ini untuk route `/admin/tables`. Itu 1 entry route, bukan pemanggilan JSX dari file lain.

#### `TablesAdmin` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L8; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `TablesAdmin.show` â€” fungsi

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L20; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/kitchen/layout.tsx

Layout Next.js untuk /kitchen; membungkus halaman turunannya dengan StaffShell bersama.

Sumber: [apps/web/app/kitchen/layout.tsx](<../apps/web/app/kitchen/layout.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js menerapkan layout ini pada **1 entry halaman** di bawah `/kitchen`. Banyaknya render/request tidak diukur.

#### `Layout` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L2; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/kitchen/page.tsx

Antrean dapur tanpa harga dan update persiapan/penyajian.

Sumber: [apps/web/app/kitchen/page.tsx](<../apps/web/app/kitchen/page.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js memuat file ini untuk route `/kitchen`. Itu 1 entry route, bukan pemanggilan JSX dari file lain.

#### `Kitchen` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L6; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/layout.tsx

Layout Next.js untuk /; membungkus halaman turunannya dengan HTML, metadata dan CSS global.

Sumber: [apps/web/app/layout.tsx](<../apps/web/app/layout.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js menerapkan layout ini pada **17 entry halaman** di bawah `/`. Banyaknya render/request tidak diukur.

#### `metadata` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L3; ekspor `metadata`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `Layout` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L7; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/m/[slug]/orders/[token]/page.tsx

Halaman satu status pesanan customer yang tetap diperiksa kepemilikannya.

Sumber: [apps/web/app/m/[slug]/orders/[token]/page.tsx](<../apps/web/app/m/[slug]/orders/[token]/page.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js memuat file ini untuk route `/m/[slug]/orders/[token]`. Itu 1 entry route, bukan pemanggilan JSX dari file lain.

#### `Status` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L2; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/m/[slug]/orders/page.tsx

Halaman seluruh pesanan milik credential customer saat ini.

Sumber: [apps/web/app/m/[slug]/orders/page.tsx](<../apps/web/app/m/[slug]/orders/page.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js memuat file ini untuk route `/m/[slug]/orders`. Itu 1 entry route, bukan pemanggilan JSX dari file lain.

#### `Orders` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L2; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/m/[slug]/page.tsx

Pintu menu toko untuk takeaway tanpa meja; memakai CustomerMenu bersama QR meja.

Sumber: [apps/web/app/m/[slug]/page.tsx](<../apps/web/app/m/[slug]/page.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js memuat file ini untuk route `/m/[slug]`. Itu 1 entry route, bukan pemanggilan JSX dari file lain.

#### `StoreMenu` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L2; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/m/[slug]/t/[token]/page.tsx

Storefront customer: konteks QR/meja, join dan CatalogOrder.

Sumber: [apps/web/app/m/[slug]/t/[token]/page.tsx](<../apps/web/app/m/[slug]/t/[token]/page.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js memuat file ini untuk route `/m/[slug]/t/[token]`. Itu 1 entry route, bukan pemanggilan JSX dari file lain.

#### `Menu` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L4; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/page.tsx

Halaman pembuka DineFlow dan tautan staf.

Sumber: [apps/web/app/page.tsx](<../apps/web/app/page.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js memuat file ini untuk route `/`. Itu 1 entry route, bukan pemanggilan JSX dari file lain.

#### `Home` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L3; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/pos/layout.tsx

Layout Next.js untuk /pos; membungkus halaman turunannya dengan StaffShell bersama.

Sumber: [apps/web/app/pos/layout.tsx](<../apps/web/app/pos/layout.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js menerapkan layout ini pada **4 entry halaman** di bawah `/pos`. Banyaknya render/request tidak diukur.

#### `Layout` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L2; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/pos/page.tsx

Dashboard antrean kasir, filter serta ringkasan operasi.

Sumber: [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js memuat file ini untuk route `/pos`. Itu 1 entry route, bukan pemanggilan JSX dari file lain.

#### `POS` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L17; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/pos/tables/[id]/page.tsx

Detail sesi: pesanan manual, fulfillment, tagihan, pembayaran, kode join dan penutupan.

Sumber: [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js memuat file ini untuk route `/pos/tables/[id]`. Itu 1 entry route, bukan pemanggilan JSX dari file lain.

#### `TableSession` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L31; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `TableSession.status` â€” fungsi/arrow

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L53; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 5 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/pos/tables/page.tsx

Daftar status meja dan pembukaan sesi/kode join.

Sumber: [apps/web/app/pos/tables/page.tsx](<../apps/web/app/pos/tables/page.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js memuat file ini untuk route `/pos/tables`. Itu 1 entry route, bukan pemanggilan JSX dari file lain.

#### `Tables` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L9; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/pos/transactions/page.tsx

Pencarian dan paginasi histori tagihan/pembayaran serta dokumen.

Sumber: [apps/web/app/pos/transactions/page.tsx](<../apps/web/app/pos/transactions/page.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js memuat file ini untuk route `/pos/transactions`. Itu 1 entry route, bukan pemanggilan JSX dari file lain.

#### `Transaction` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L15; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `Transactions` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L19; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/print/[type]/[id]/page.tsx

Template autentik KOT/bill/receipt, print/reprint dan konfirmasi hasil oleh staf.

Sumber: [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js memuat file ini untuk route `/print/[type]/[id]`. Itu 1 entry route, bukan pemanggilan JSX dari file lain.

#### `Print` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L16; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `Print.print` â€” fungsi

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L29; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/app/staff/login/page.tsx

Form login staf, menampilkan error dan mengarahkan sesuai peran.

Sumber: [apps/web/app/staff/login/page.tsx](<../apps/web/app/staff/login/page.tsx>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring otomatis:** Next.js memuat file ini untuk route `/staff/login`. Itu 1 entry route, bukan pemanggilan JSX dari file lain.

#### `Login` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L8; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/components/amount-summary.tsx

Satu definisi baris subtotal/layanan/pajak/total untuk keranjang, tagihan dan thermal; tidak menghitung ulang uang.

Sumber: [apps/web/components/amount-summary.tsx](<../apps/web/components/amount-summary.tsx>). Pemakai simbol eksternal: **3 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 3 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) L23: import.
- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) L12: import.
- [apps/web/features/ordering/cart-tray.tsx](<../apps/web/features/ordering/cart-tray.tsx>) L4: import.

#### `amountFields` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L2; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `AmountSummary` â€” fungsi

Baris biaya bersama untuk estimasi, bill dan thermal; nilai diterima dari caller. Definisi L10; ekspor `AmountSummary`.

- Produksi eksternal: **3 file**; 0 call, 0 new, 3 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L207.
- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L144.
- [apps/web/features/ordering/cart-tray.tsx](<../apps/web/features/ordering/cart-tray.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L110.

### apps/web/components/basis-points-field.tsx

Field persentase bersama untuk service/pajak, dengan satu konversi basis point dan policy rate.

Sumber: [apps/web/components/basis-points-field.tsx](<../apps/web/components/basis-points-field.tsx>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) L15: import.

#### `BasisPointsField` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L5; ekspor `BasisPointsField`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) â€” produksi; 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai; L82, L87.

### apps/web/components/dialog.tsx

Dialog dengan focus trap, Escape dan pengembalian fokus untuk editor/pilihan menu.

Sumber: [apps/web/components/dialog.tsx](<../apps/web/components/dialog.tsx>). Pemakai simbol eksternal: **2 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) L13: import.
- [apps/web/features/ordering/variant-dialog.tsx](<../apps/web/features/ordering/variant-dialog.tsx>) L11: import.

#### `Dialog` â€” fungsi

Focus trap, Escape dan restore focus bersama. Definisi L3; ekspor `Dialog`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L38.
- [apps/web/features/ordering/variant-dialog.tsx](<../apps/web/features/ordering/variant-dialog.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L28.

#### `Dialog.handler` â€” fungsi/arrow

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L23; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/components/image-upload-field.tsx

Input gambar bersama dengan accept policy, action pending, reset input dan callback hasil upload.

Sumber: [apps/web/components/image-upload-field.tsx](<../apps/web/components/image-upload-field.tsx>). Pemakai simbol eksternal: **2 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) L16: import.
- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) L14: import.

#### `ImageUploadField` â€” fungsi

Mengambil file, menjalankan transport bersama dan mengirim key ke editor. Definisi L5; ekspor `ImageUploadField`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L151.
- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L102.

### apps/web/components/line-items.tsx

Satu renderer rincian pesanan di layar; cabang dapur tidak menghitung/menampilkan harga.

Sumber: [apps/web/components/line-items.tsx](<../apps/web/components/line-items.tsx>). Pemakai simbol eksternal: **3 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 4 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) L24: import.
- [apps/web/features/ordering/order-status.tsx](<../apps/web/features/ordering/order-status.tsx>) L8: import.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) L15: import.

#### `KitchenLine` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L6; ekspor `KitchenLine`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `Props` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L7; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `LineItems` â€” fungsi

Renderer item layar bersama; harga hanya pada cabang bertipe priced. Definisi L10; ekspor `LineItems`.

- Produksi eksternal: **3 file**; 0 call, 0 new, 4 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L132.
- [apps/web/features/ordering/order-status.tsx](<../apps/web/features/ordering/order-status.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L48.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) â€” produksi; 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai; L47, L49.

### apps/web/components/order-documents.tsx

Link KOT/koreksi dan peringatan cetak yang sama pada antrean/detail meja.

Sumber: [apps/web/components/order-documents.tsx](<../apps/web/components/order-documents.tsx>). Pemakai simbol eksternal: **2 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) L25: import.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) L16: import.

#### `OrderDocuments` â€” fungsi

Link dokumen dan peringatan cetak bersama. Definisi L5; ekspor `OrderDocuments`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L180.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L98.

### apps/web/components/staff-shell.tsx

Shell staf: pemeriksaan identitas, navigasi berbasis kemampuan, profil dan logout.

Sumber: [apps/web/components/staff-shell.tsx](<../apps/web/components/staff-shell.tsx>). Pemakai simbol eksternal: **3 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 3 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/app/admin/layout.tsx](<../apps/web/app/admin/layout.tsx>) L1: import.
- [apps/web/app/kitchen/layout.tsx](<../apps/web/app/kitchen/layout.tsx>) L1: import.
- [apps/web/app/pos/layout.tsx](<../apps/web/app/pos/layout.tsx>) L1: import.

#### `nav` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L25; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `StaffShell` â€” fungsi

Identitas, navigasi capability dan logout untuk layout staf. Definisi L76; ekspor `StaffShell`.

- Produksi eksternal: **3 file**; 0 call, 0 new, 3 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/layout.tsx](<../apps/web/app/admin/layout.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L3.
- [apps/web/app/kitchen/layout.tsx](<../apps/web/app/kitchen/layout.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L3.
- [apps/web/app/pos/layout.tsx](<../apps/web/app/pos/layout.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L3.

### apps/web/components/ui.tsx

Primitif tampilan error, loading, badge, empty state dan label field.

Sumber: [apps/web/components/ui.tsx](<../apps/web/components/ui.tsx>). Pemakai simbol eksternal: **24 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 86 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/app/admin/menu/page.tsx](<../apps/web/app/admin/menu/page.tsx>) L5: import.
- [apps/web/app/admin/page.tsx](<../apps/web/app/admin/page.tsx>) L11: import.
- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) L17: import.
- [apps/web/app/admin/staff/page.tsx](<../apps/web/app/admin/staff/page.tsx>) L4: import.
- [apps/web/app/admin/tables/page.tsx](<../apps/web/app/admin/tables/page.tsx>) L5: import.
- [apps/web/app/kitchen/page.tsx](<../apps/web/app/kitchen/page.tsx>) L3: import.
- [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>) L12: import.
- [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>) L15: import.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) L26: import.
- [apps/web/app/pos/tables/page.tsx](<../apps/web/app/pos/tables/page.tsx>) L6: import.
- [apps/web/app/pos/transactions/page.tsx](<../apps/web/app/pos/transactions/page.tsx>) L13: import.
- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) L13: import.
- [apps/web/app/staff/login/page.tsx](<../apps/web/app/staff/login/page.tsx>) L5: import.
- [apps/web/components/basis-points-field.tsx](<../apps/web/components/basis-points-field.tsx>) L3: import.
- [apps/web/components/image-upload-field.tsx](<../apps/web/components/image-upload-field.tsx>) L4: import.
- [apps/web/components/staff-shell.tsx](<../apps/web/components/staff-shell.tsx>) L23: import.
- [apps/web/features/catalog/category-manager.tsx](<../apps/web/features/catalog/category-manager.tsx>) L5: import.
- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) L15: import.
- [apps/web/features/catalog/modifier-groups-editor.tsx](<../apps/web/features/catalog/modifier-groups-editor.tsx>) L4: import.
- [apps/web/features/ordering/cart-tray.tsx](<../apps/web/features/ordering/cart-tray.tsx>) L5: import.
- [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>) L6: import.
- [apps/web/features/ordering/order-status.tsx](<../apps/web/features/ordering/order-status.tsx>) L9: import.
- [apps/web/features/ordering/variant-dialog.tsx](<../apps/web/features/ordering/variant-dialog.tsx>) L12: import.
- [apps/web/features/pos/new-sale-button.tsx](<../apps/web/features/pos/new-sale-button.tsx>) L7: import.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) L17: import.

#### `ErrorMessage` â€” fungsi

Pemberitahuan error konsisten dengan role alert. Definisi L4; ekspor `ErrorMessage`.

- Produksi eksternal: **20 file**; 0 call, 0 new, 26 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/menu/page.tsx](<../apps/web/app/admin/menu/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L29.
- [apps/web/app/admin/page.tsx](<../apps/web/app/admin/page.tsx>) â€” produksi; 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai; L53, L134.
- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L42.
- [apps/web/app/admin/staff/page.tsx](<../apps/web/app/admin/staff/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L37.
- [apps/web/app/admin/tables/page.tsx](<../apps/web/app/admin/tables/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L41.
- [apps/web/app/kitchen/page.tsx](<../apps/web/app/kitchen/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L20.
- [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>) â€” produksi; 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai; L80, L95.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai; L49, L77.
- [apps/web/app/pos/tables/page.tsx](<../apps/web/app/pos/tables/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L29.
- [apps/web/app/pos/transactions/page.tsx](<../apps/web/app/pos/transactions/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L44.
- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai; L26, L83.
- [apps/web/app/staff/login/page.tsx](<../apps/web/app/staff/login/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L68.
- [apps/web/components/staff-shell.tsx](<../apps/web/components/staff-shell.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L136.
- [apps/web/features/catalog/category-manager.tsx](<../apps/web/features/catalog/category-manager.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L95.
- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L154.
- [apps/web/features/ordering/cart-tray.tsx](<../apps/web/features/ordering/cart-tray.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L111.
- [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>) â€” produksi; 0 call, 0 new, 3 JSX, 0 tipe, 0 nilai; L36, L185, L196.
- [apps/web/features/ordering/order-status.tsx](<../apps/web/features/ordering/order-status.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L19.
- [apps/web/features/pos/new-sale-button.tsx](<../apps/web/features/pos/new-sale-button.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L31.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L57.

#### `Loading` â€” fungsi

Tampilan loading bersama. Definisi L12; ekspor `Loading`.

- Produksi eksternal: **13 file**; 0 call, 0 new, 13 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/menu/page.tsx](<../apps/web/app/admin/menu/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L31.
- [apps/web/app/admin/page.tsx](<../apps/web/app/admin/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L55.
- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L32.
- [apps/web/app/admin/tables/page.tsx](<../apps/web/app/admin/tables/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L109.
- [apps/web/app/kitchen/page.tsx](<../apps/web/app/kitchen/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L22.
- [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L97.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L48.
- [apps/web/app/pos/tables/page.tsx](<../apps/web/app/pos/tables/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L49.
- [apps/web/app/pos/transactions/page.tsx](<../apps/web/app/pos/transactions/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L46.
- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L25.
- [apps/web/components/staff-shell.tsx](<../apps/web/components/staff-shell.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L83.
- [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L31.
- [apps/web/features/ordering/order-status.tsx](<../apps/web/features/ordering/order-status.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L16.

#### `Badge` â€” fungsi

Label status bersama. Definisi L19; ekspor `Badge`.

- Produksi eksternal: **6 file**; 0 call, 0 new, 8 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L74.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 3 JSX, 0 tipe, 0 nilai; L63, L130, L205.
- [apps/web/app/pos/tables/page.tsx](<../apps/web/app/pos/tables/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L64.
- [apps/web/app/pos/transactions/page.tsx](<../apps/web/app/pos/transactions/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L71.
- [apps/web/features/ordering/order-status.tsx](<../apps/web/features/ordering/order-status.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L30.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L40.

#### `Empty` â€” fungsi

Empty state bersama. Definisi L26; ekspor `Empty`.

- Produksi eksternal: **5 file**; 0 call, 0 new, 5 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/page.tsx](<../apps/web/app/admin/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L104.
- [apps/web/app/kitchen/page.tsx](<../apps/web/app/kitchen/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L31.
- [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L114.
- [apps/web/app/pos/transactions/page.tsx](<../apps/web/app/pos/transactions/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L88.
- [apps/web/features/ordering/order-status.tsx](<../apps/web/features/ordering/order-status.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L21.

#### `Field` â€” fungsi

Label dan kontainer input konsisten. Definisi L29; ekspor `Field`.

- Produksi eksternal: **14 file**; 0 call, 0 new, 34 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/page.tsx](<../apps/web/app/admin/page.tsx>) â€” produksi; 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai; L37, L44.
- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) â€” produksi; 0 call, 0 new, 4 JSX, 0 tipe, 0 nilai; L58, L65, L92, L109.
- [apps/web/app/admin/staff/page.tsx](<../apps/web/app/admin/staff/page.tsx>) â€” produksi; 0 call, 0 new, 4 JSX, 0 tipe, 0 nilai; L56, L63, L71, L84.
- [apps/web/app/admin/tables/page.tsx](<../apps/web/app/admin/tables/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L83.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 4 JSX, 0 tipe, 0 nilai; L230, L246, L271, L357.
- [apps/web/app/staff/login/page.tsx](<../apps/web/app/staff/login/page.tsx>) â€” produksi; 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai; L51, L60.
- [apps/web/components/basis-points-field.tsx](<../apps/web/components/basis-points-field.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L15.
- [apps/web/components/image-upload-field.tsx](<../apps/web/components/image-upload-field.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L17.
- [apps/web/features/catalog/category-manager.tsx](<../apps/web/features/catalog/category-manager.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L66.
- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) â€” produksi; 0 call, 0 new, 6 JSX, 0 tipe, 0 nilai; L67, L74, L90, L112, L123, L131.
- [apps/web/features/catalog/modifier-groups-editor.tsx](<../apps/web/features/catalog/modifier-groups-editor.tsx>) â€” produksi; 0 call, 0 new, 3 JSX, 0 tipe, 0 nilai; L43, L52, L63.
- [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>) â€” produksi; 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai; L87, L171.
- [apps/web/features/ordering/variant-dialog.tsx](<../apps/web/features/ordering/variant-dialog.tsx>) â€” produksi; 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai; L70, L78.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L59.

### apps/web/features/catalog/category-manager.tsx

State/form kategori serta create/edit dan refresh; tidak disalin ke editor menu.

Sumber: [apps/web/features/catalog/category-manager.tsx](<../apps/web/features/catalog/category-manager.tsx>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/app/admin/menu/page.tsx](<../apps/web/app/admin/menu/page.tsx>) L6: import.

#### `Draft` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L8; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `emptyDraft` â€” fungsi/arrow

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L9; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `CategoryManager` â€” fungsi

Editor kategori dengan state/aksi tersendiri. Definisi L14; ekspor `CategoryManager`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/menu/page.tsx](<../apps/web/app/admin/menu/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L34.

#### `CategoryManager.reset` â€” fungsi

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L24; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/features/catalog/editor-model.ts

Factory draft kosong menu/kelompok/opsi, menggunakan default schema yang sama.

Sumber: [apps/web/features/catalog/editor-model.ts](<../apps/web/features/catalog/editor-model.ts>). Pemakai simbol eksternal: **2 file produksi**, **1 file tes**.

Operasi/referensi eksternal produksi: 3 call, 0 new, 0 JSX, 4 tipe, 0 nilai. Tes: 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) L18: import.
- [apps/web/features/catalog/modifier-groups-editor.tsx](<../apps/web/features/catalog/modifier-groups-editor.tsx>) L5: import.
- [tests/cart.test.ts](<../tests/cart.test.ts>) L20: import.

#### `ModifierGroupDraft` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L7; ekspor `ModifierGroupDraft`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 4 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/catalog/modifier-groups-editor.tsx](<../apps/web/features/catalog/modifier-groups-editor.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 4 tipe, 0 nilai; L15, L16, L18, L28.

#### `emptyMenuSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L8; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `emptyOptionSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L12; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `newMenuDraft` â€” fungsi/arrow

Default editor menu berasal dari schema. Definisi L13; ekspor `newMenuDraft`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **1 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L32.
- [tests/cart.test.ts](<../tests/cart.test.ts>) â€” tes; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L111, L112.

#### `newModifierOption` â€” fungsi/arrow

Default opsi dari schema editor. Definisi L15; ekspor `newModifierOption`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/catalog/modifier-groups-editor.tsx](<../apps/web/features/catalog/modifier-groups-editor.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L131.

#### `newModifierGroup` â€” fungsi/arrow

Membuat kelompok baru dengan opsi baru. Definisi L17; ekspor `newModifierGroup`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/catalog/modifier-groups-editor.tsx](<../apps/web/features/catalog/modifier-groups-editor.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L153.
- [tests/cart.test.ts](<../tests/cart.test.ts>) â€” tes; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L113.

### apps/web/features/catalog/menu-editor.tsx

Editor satu menu, proyeksi read model, foto, label dan submit schema; memakai editor modifier bersama.

Sumber: [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/app/admin/menu/page.tsx](<../apps/web/app/admin/menu/page.tsx>) L7: import.

#### `MenuEditor` â€” fungsi

Editor menu memakai proyeksi schema, uploader dan editor modifier bersama. Definisi L20; ekspor `MenuEditor`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/menu/page.tsx](<../apps/web/app/admin/menu/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L100.

### apps/web/features/catalog/modifier-groups-editor.tsx

Pengelolaan kelompok/opsi modifier; update group/option dan factory tidak diulang di halaman admin.

Sumber: [apps/web/features/catalog/modifier-groups-editor.tsx](<../apps/web/features/catalog/modifier-groups-editor.tsx>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) L19: import.

#### `ModifierGroupsEditor` â€” fungsi

Editor kelompok dan opsi; perubahan field tidak menyalin algoritme map di setiap input. Definisi L11; ekspor `ModifierGroupsEditor`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L150.

#### `ModifierGroupsEditor.group` â€” fungsi

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L18; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 6 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `ModifierGroupsEditor.option` â€” fungsi

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L25; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/features/ordering/cart-tray.tsx

Presentasi nampan, daftar item, ringkasan biaya, review dan tombol kirim dari controller bersama.

Sumber: [apps/web/features/ordering/cart-tray.tsx](<../apps/web/features/ordering/cart-tray.tsx>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/features/ordering/catalog-order.tsx](<../apps/web/features/ordering/catalog-order.tsx>) L6: import.

#### `CartTray` â€” fungsi

Presentasi nampan dari controller, tidak menyimpan ulang aturan order. Definisi L8; ekspor `CartTray`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/catalog-order.tsx](<../apps/web/features/ordering/catalog-order.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L117.

### apps/web/features/ordering/cart.ts

Operasi cart murni: merge, jumlah, repricing, schema draft dan proyeksi request tanpa metadata tampilan.

Sumber: [apps/web/features/ordering/cart.ts](<../apps/web/features/ordering/cart.ts>). Pemakai simbol eksternal: **3 file produksi**, **1 file tes**.

Operasi/referensi eksternal produksi: 7 call, 0 new, 0 JSX, 8 tipe, 2 nilai. Tes: 16 call, 0 new, 0 JSX, 0 tipe, 2 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/features/ordering/use-cart-draft.ts](<../apps/web/features/ordering/use-cart-draft.ts>) L3: import.
- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) L12: import.
- [apps/web/features/ordering/variant-dialog.tsx](<../apps/web/features/ordering/variant-dialog.tsx>) L13: import.
- [tests/cart.test.ts](<../tests/cart.test.ts>) L12: import.

#### `cartLineSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L10; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `cartDraftSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L15; ekspor `cartDraftSchema`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/use-cart-draft.ts](<../apps/web/features/ordering/use-cart-draft.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L27.
- [tests/cart.test.ts](<../tests/cart.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L84, L92.

#### `CartLine` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L20; ekspor `CartLine`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 9 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/use-cart-draft.ts](<../apps/web/features/ordering/use-cart-draft.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai; L76.

#### `CartDraft` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L21; ekspor `CartDraft`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/use-cart-draft.ts](<../apps/web/features/ordering/use-cart-draft.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai; L13, L39.

#### `CartSelection` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L22; ekspor `CartSelection`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L107.
- [apps/web/features/ordering/variant-dialog.tsx](<../apps/web/features/ordering/variant-dialog.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L21.

#### `emptyCartDraft` â€” fungsi/arrow

Membuat state kosong baru tanpa berbagi array mutable. Definisi L26; ekspor `emptyCartDraft`.

- Produksi eksternal: **1 file**; 2 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/use-cart-draft.ts](<../apps/web/features/ordering/use-cart-draft.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L19, L24, L82.

#### `cartStorageKey` â€” fungsi/arrow

Memisahkan draft menurut outlet/meja/sesi. Definisi L27; ekspor `cartStorageKey`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **1 file**; 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L42.
- [tests/cart.test.ts](<../tests/cart.test.ts>) â€” tes; 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L96, L97, L100, L101.

#### `signature` â€” fungsi/arrow

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L29; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `quotedMetadata` â€” fungsi

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L38; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `addCartItem` â€” fungsi

Merge pilihan identik dan batas jumlah bersama. Definisi L49; ekspor `addCartItem`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **1 file**; 6 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L108.
- [tests/cart.test.ts](<../tests/cart.test.ts>) â€” tes; 6 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L46, L47, L53, L62, L67, L85.

#### `changeCartQuantity` â€” fungsi

Perubahan jumlah serta penghapusan line bila jumlah habis. Definisi L79; ekspor `changeCartQuantity`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **1 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L110.
- [tests/cart.test.ts](<../tests/cart.test.ts>) â€” tes; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L55, L58.

#### `repriceCart` â€” fungsi

Memperbarui preview dari katalog setelah review eksplisit. Definisi L100; ekspor `repriceCart`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **1 file**; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L113.
- [tests/cart.test.ts](<../tests/cart.test.ts>) â€” tes; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L68, L71, L73.

#### `cartOrderInput` â€” fungsi

Membuang metadata tampilan dan membentuk payload schema. Definisi L120; ekspor `cartOrderInput`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L87.
- [tests/cart.test.ts](<../tests/cart.test.ts>) â€” tes; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L76.

### apps/web/features/ordering/catalog-order.tsx

Composer katalog/keranjang reusable untuk pemesanan pelanggan dan input manual staf.

Sumber: [apps/web/features/ordering/catalog-order.tsx](<../apps/web/features/ordering/catalog-order.tsx>). Pemakai simbol eksternal: **2 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) L27: import.
- [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>) L7: import.

#### `CatalogOrder` â€” fungsi

Composer yang sama dipakai storefront customer dan pemesanan manual kasir. Definisi L9; ekspor `CatalogOrder`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L110.
- [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L197.

#### `CatalogOrder.onOrdered` â€” callback bernama

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L17; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `CatalogOrder.open` â€” fungsi/arrow

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L22; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/features/ordering/customer-access.ts

Pembentuk endpoint katalog/join untuk satu link toko, pilihan meja dan QR lama; tidak menduplikasi aturan akses server.

Sumber: [apps/web/features/ordering/customer-access.ts](<../apps/web/features/ordering/customer-access.ts>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 3 call, 0 new, 0 JSX, 1 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>) L8: import.

#### `CustomerTarget` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L3; ekspor `CustomerTarget`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L25.

#### `outletPath` â€” fungsi/arrow

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L8; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `customerMenuPath` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L10; ekspor `customerMenuPath`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L28.

#### `joinCustomerTarget` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L15; ekspor `joinCustomerTarget`.

- Produksi eksternal: **1 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L163, L211.

### apps/web/features/ordering/customer-menu.tsx

Satu storefront untuk pilihan takeaway/meja di link toko berpola dan QR pintasan lama; URL mempertahankan pilihan, sedangkan akses dibuat melalui POST saat mengirim.

Sumber: [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>). Pemakai simbol eksternal: **2 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/app/m/[slug]/page.tsx](<../apps/web/app/m/[slug]/page.tsx>) L1: import.
- [apps/web/app/m/[slug]/t/[token]/page.tsx](<../apps/web/app/m/[slug]/t/[token]/page.tsx>) L3: import.

#### `CustomerMenu` â€” fungsi

Satu storefront untuk link toko dan meja; hanya mode pembatasan meja opsional yang menampilkan form kode. Definisi L14; ekspor `CustomerMenu`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/m/[slug]/page.tsx](<../apps/web/app/m/[slug]/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L12.
- [apps/web/app/m/[slug]/t/[token]/page.tsx](<../apps/web/app/m/[slug]/t/[token]/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L10.

### apps/web/features/ordering/order-status.tsx

Daftar/timeline order sendiri dengan status dan rincian item bersama.

Sumber: [apps/web/features/ordering/order-status.tsx](<../apps/web/features/ordering/order-status.tsx>). Pemakai simbol eksternal: **2 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/app/m/[slug]/orders/[token]/page.tsx](<../apps/web/app/m/[slug]/orders/[token]/page.tsx>) L1: import.
- [apps/web/app/m/[slug]/orders/page.tsx](<../apps/web/app/m/[slug]/orders/page.tsx>) L1: import.

#### `OrderStatusView` â€” fungsi

Timeline status sendiri yang memakai daftar status dan LineItems bersama. Definisi L11; ekspor `OrderStatusView`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/m/[slug]/orders/[token]/page.tsx](<../apps/web/app/m/[slug]/orders/[token]/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L11.
- [apps/web/app/m/[slug]/orders/page.tsx](<../apps/web/app/m/[slug]/orders/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L6.

### apps/web/features/ordering/use-cart-draft.ts

Pemulihan draft menurut scope dan penyimpanan sinkron kunci retry sebelum request; mencegah penulisan ke meja lain.

Sumber: [apps/web/features/ordering/use-cart-draft.ts](<../apps/web/features/ordering/use-cart-draft.ts>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 7 call, 0 new, 0 JSX, 1 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) L20: import.

#### `DraftState` â€” interface

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L10; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `useCartDraft` â€” fungsi

Menjaga scope storage dan menyimpan retry key sebelum request. Definisi L15; ekspor `useCartDraft`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L43.

#### `useCartDraft.requestKey` â€” fungsi

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L57; helper/tipe privat.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L76.

#### `useCartDraft.requestSession` â€” callback bernama

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L73; helper/tipe privat.

- Produksi eksternal: **1 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L70, L77.

#### `useCartDraft.bindRequestSession` â€” callback bernama

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L74; helper/tipe privat.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L83.

#### `useCartDraft.updateCart` â€” callback bernama

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L76; helper/tipe privat.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 1 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L64, L65.

#### `useCartDraft.clear` â€” callback bernama

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L82; helper/tipe privat.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L90.

### apps/web/features/ordering/use-order-cart.ts

Orkestrasi cart/estimasi/review/submit dan aksi UI; digunakan oleh composer customer maupun kasir.

Sumber: [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>). Pemakai simbol eksternal: **2 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 2 call, 0 new, 0 JSX, 2 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/features/ordering/cart-tray.tsx](<../apps/web/features/ordering/cart-tray.tsx>) L7: import.
- [apps/web/features/ordering/catalog-order.tsx](<../apps/web/features/ordering/catalog-order.tsx>) L7: import.

#### `OrderCartOptions` â€” interface

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L22; ekspor `OrderCartOptions`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/catalog-order.tsx](<../apps/web/features/ordering/catalog-order.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L9.

#### `useOrderCart` â€” fungsi

Mengorkestrasi draft, review, estimate, reprice dan submit. Definisi L32; ekspor `useOrderCart`.

- Produksi eksternal: **2 file**; 1 call, 0 new, 0 JSX, 1 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/cart-tray.tsx](<../apps/web/features/ordering/cart-tray.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L13.
- [apps/web/features/ordering/catalog-order.tsx](<../apps/web/features/ordering/catalog-order.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L15.

#### `useOrderCart.resetReview` â€” fungsi

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L47; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `useOrderCart.updateCart` â€” fungsi

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L64; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `useOrderCart.submit` â€” fungsi

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L73; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `useOrderCart.addSelection` â€” callback bernama

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L107; helper/tipe privat.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/catalog-order.tsx](<../apps/web/features/ordering/catalog-order.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L133.

#### `useOrderCart.changeQuantity` â€” callback bernama

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L109; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `useOrderCart.reprice` â€” callback bernama

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L111; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/features/ordering/variant-dialog.tsx

Pilihan varian/jumlah/catatan dengan quoteSelection dan batas yang sama seperti API.

Sumber: [apps/web/features/ordering/variant-dialog.tsx](<../apps/web/features/ordering/variant-dialog.tsx>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/features/ordering/catalog-order.tsx](<../apps/web/features/ordering/catalog-order.tsx>) L8: import.

#### `VariantDialog` â€” fungsi

Dialog pilihan yang membaca batas dan quote bersama. Definisi L14; ekspor `VariantDialog`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/catalog-order.tsx](<../apps/web/features/ordering/catalog-order.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L129.

### apps/web/features/pos/new-sale-button.tsx

Membuka transaksi takeaway kasir tanpa memilih meja, dengan retry key tetap selama komponen aktif.

Sumber: [apps/web/features/pos/new-sale-button.tsx](<../apps/web/features/pos/new-sale-button.tsx>). Pemakai simbol eksternal: **1 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>) L14: import.

#### `NewSaleButton` â€” fungsi

Membuat transaksi takeaway idempoten dan membuka composer kasir. Definisi L9; ekspor `NewSaleButton`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L35.

### apps/web/features/pos/order-card.tsx

Kartu operasional bersama untuk kasir/dapur dengan tipe payload dan tampilan harga yang terpisah.

Sumber: [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>). Pemakai simbol eksternal: **2 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/app/kitchen/page.tsx](<../apps/web/app/kitchen/page.tsx>) L4: import.
- [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>) L13: import.

#### `OrderCard` â€” fungsi

Kartu kasir/dapur dengan kontrak yang membatasi data harga. Definisi L21; ekspor `OrderCard`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/kitchen/page.tsx](<../apps/web/app/kitchen/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L26.
- [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>) â€” produksi; 0 call, 0 new, 1 JSX, 0 tipe, 0 nilai; L109.

#### `OrderCard.status` â€” fungsi

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L33; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### apps/web/features/pos/order-commands.ts

Mutation status bertipe dengan schema POS/kitchen sesuai konteks tanpa mengirim reason ke schema kitchen.

Sumber: [apps/web/features/pos/order-commands.ts](<../apps/web/features/pos/order-commands.ts>). Pemakai simbol eksternal: **2 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) L28: import.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) L18: import.

#### `changeOrderStatus` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L8; ekspor `changeOrderStatus`.

- Produksi eksternal: **2 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L54.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L34.

### apps/web/lib/api.ts

Transport HTTP terpusat, cookie/error/idempotency header, mutasi dan multipart upload.

Sumber: [apps/web/lib/api.ts](<../apps/web/lib/api.ts>). Pemakai simbol eksternal: **17 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 28 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/app/admin/menu/page.tsx](<../apps/web/app/admin/menu/page.tsx>) L8: import.
- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) L18: import.
- [apps/web/app/admin/staff/page.tsx](<../apps/web/app/admin/staff/page.tsx>) L5: import.
- [apps/web/app/admin/tables/page.tsx](<../apps/web/app/admin/tables/page.tsx>) L6: import.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) L29: import.
- [apps/web/app/pos/tables/page.tsx](<../apps/web/app/pos/tables/page.tsx>) L7: import.
- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) L14: import.
- [apps/web/app/staff/login/page.tsx](<../apps/web/app/staff/login/page.tsx>) L6: import.
- [apps/web/components/image-upload-field.tsx](<../apps/web/components/image-upload-field.tsx>) L3: import.
- [apps/web/components/staff-shell.tsx](<../apps/web/components/staff-shell.tsx>) L21: import.
- [apps/web/features/catalog/category-manager.tsx](<../apps/web/features/catalog/category-manager.tsx>) L6: import.
- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) L16: import.
- [apps/web/features/ordering/customer-access.ts](<../apps/web/features/ordering/customer-access.ts>) L1: import.
- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) L10: import.
- [apps/web/features/pos/new-sale-button.tsx](<../apps/web/features/pos/new-sale-button.tsx>) L5: import.
- [apps/web/features/pos/order-commands.ts](<../apps/web/features/pos/order-commands.ts>) L6: import.
- [apps/web/lib/hooks.ts](<../apps/web/lib/hooks.ts>) L4: import.

#### `ApiError` â€” kelas

Kelas pemilik perilaku file ini; lihat metode dan wiring framework/DI di bawah. Definisi L3; ekspor `ApiError`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 2 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `api` â€” fungsi

Satu transport HTTP bercredential dan normalisasi error. Definisi L11; ekspor `api`.

- Produksi eksternal: **8 file**; 11 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/menu/page.tsx](<../apps/web/app/admin/menu/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L82.
- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L49.
- [apps/web/app/admin/staff/page.tsx](<../apps/web/app/admin/staff/page.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L46, L141.
- [apps/web/app/admin/tables/page.tsx](<../apps/web/app/admin/tables/page.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L74, L146.
- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L36, L69.
- [apps/web/features/catalog/category-manager.tsx](<../apps/web/features/catalog/category-manager.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L51.
- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L57.
- [apps/web/lib/hooks.ts](<../apps/web/lib/hooks.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L15.

#### `mutate` â€” fungsi/arrow

POST dengan idempotency header melalui api. Definisi L53; ekspor `mutate`.

- Produksi eksternal: **10 file**; 16 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/tables/page.tsx](<../apps/web/app/admin/tables/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L136.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 5 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L89, L295, L317, L347, L370.
- [apps/web/app/pos/tables/page.tsx](<../apps/web/app/pos/tables/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L84.
- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L31.
- [apps/web/app/staff/login/page.tsx](<../apps/web/app/staff/login/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L43.
- [apps/web/components/staff-shell.tsx](<../apps/web/components/staff-shell.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L122.
- [apps/web/features/ordering/customer-access.ts](<../apps/web/features/ordering/customer-access.ts>) â€” produksi; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L20, L25, L29.
- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L85.
- [apps/web/features/pos/new-sale-button.tsx](<../apps/web/features/pos/new-sale-button.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L20.
- [apps/web/features/pos/order-commands.ts](<../apps/web/features/pos/order-commands.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L17.

#### `uploadImage` â€” fungsi

Satu multipart upload: field dan endpoint sama untuk logo/foto. Definisi L59; ekspor `uploadImage`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/components/image-upload-field.tsx](<../apps/web/components/image-upload-field.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L28.

### apps/web/lib/assets.ts

URL gambar menu dengan fallback ilustrasi yang konsisten.

Sumber: [apps/web/lib/assets.ts](<../apps/web/lib/assets.ts>). Pemakai simbol eksternal: **2 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/features/ordering/cart-tray.tsx](<../apps/web/features/ordering/cart-tray.tsx>) L6: import.
- [apps/web/features/ordering/catalog-order.tsx](<../apps/web/features/ordering/catalog-order.tsx>) L2: import.

#### `menuImageUrl` â€” fungsi/arrow

URL foto atau fallback ilustrasi. Definisi L1; ekspor `menuImageUrl`.

- Produksi eksternal: **2 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/cart-tray.tsx](<../apps/web/features/ordering/cart-tray.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L53.
- [apps/web/features/ordering/catalog-order.tsx](<../apps/web/features/ordering/catalog-order.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L79.

### apps/web/lib/hooks.ts

Satu pola resource loading/reload/socket/polling dan action busy/error untuk halaman web.

Sumber: [apps/web/lib/hooks.ts](<../apps/web/lib/hooks.ts>). Pemakai simbol eksternal: **20 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 59 call, 0 new, 0 JSX, 0 tipe, 2 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/app/admin/menu/page.tsx](<../apps/web/app/admin/menu/page.tsx>) L9: import.
- [apps/web/app/admin/page.tsx](<../apps/web/app/admin/page.tsx>) L12: import.
- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) L19: import.
- [apps/web/app/admin/staff/page.tsx](<../apps/web/app/admin/staff/page.tsx>) L6: import.
- [apps/web/app/admin/tables/page.tsx](<../apps/web/app/admin/tables/page.tsx>) L7: import.
- [apps/web/app/kitchen/page.tsx](<../apps/web/app/kitchen/page.tsx>) L5: import.
- [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>) L16: import.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) L30: import.
- [apps/web/app/pos/tables/page.tsx](<../apps/web/app/pos/tables/page.tsx>) L8: import.
- [apps/web/app/pos/transactions/page.tsx](<../apps/web/app/pos/transactions/page.tsx>) L14: import.
- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) L15: import.
- [apps/web/app/staff/login/page.tsx](<../apps/web/app/staff/login/page.tsx>) L7: import.
- [apps/web/components/staff-shell.tsx](<../apps/web/components/staff-shell.tsx>) L22: import.
- [apps/web/features/catalog/category-manager.tsx](<../apps/web/features/catalog/category-manager.tsx>) L7: import.
- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) L17: import.
- [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>) L13: import.
- [apps/web/features/ordering/order-status.tsx](<../apps/web/features/ordering/order-status.tsx>) L10: import.
- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) L11: import.
- [apps/web/features/pos/new-sale-button.tsx](<../apps/web/features/pos/new-sale-button.tsx>) L6: import.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) L19: import.

#### `useResource` â€” fungsi

Memuat dan menyegarkan snapshot, termasuk socket/polling dan error/loading. Definisi L5; ekspor `useResource`.

- Produksi eksternal: **14 file**; 19 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/menu/page.tsx](<../apps/web/app/admin/menu/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L11.
- [apps/web/app/admin/page.tsx](<../apps/web/app/admin/page.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L23, L27.
- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L22.
- [apps/web/app/admin/staff/page.tsx](<../apps/web/app/admin/staff/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L21.
- [apps/web/app/admin/tables/page.tsx](<../apps/web/app/admin/tables/page.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L9, L10.
- [apps/web/app/kitchen/page.tsx](<../apps/web/app/kitchen/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L7.
- [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L18, L22.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L37, L38.
- [apps/web/app/pos/tables/page.tsx](<../apps/web/app/pos/tables/page.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L10, L12.
- [apps/web/app/pos/transactions/page.tsx](<../apps/web/app/pos/transactions/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L22.
- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L22.
- [apps/web/components/staff-shell.tsx](<../apps/web/components/staff-shell.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L77.
- [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L28.
- [apps/web/features/ordering/order-status.tsx](<../apps/web/features/ordering/order-status.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L12.

#### `useAction` â€” fungsi

Menjalankan aksi async dengan busy/error dan refresh opsional. Definisi L40; ekspor `useAction`.

- Produksi eksternal: **14 file**; 16 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/menu/page.tsx](<../apps/web/app/admin/menu/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L12.
- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L23, L24.
- [apps/web/app/admin/staff/page.tsx](<../apps/web/app/admin/staff/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L22.
- [apps/web/app/admin/tables/page.tsx](<../apps/web/app/admin/tables/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L11.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L39.
- [apps/web/app/pos/tables/page.tsx](<../apps/web/app/pos/tables/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L11.
- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L23.
- [apps/web/app/staff/login/page.tsx](<../apps/web/app/staff/login/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L9.
- [apps/web/features/catalog/category-manager.tsx](<../apps/web/features/catalog/category-manager.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L21.
- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L35, L36.
- [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L29.
- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L44.
- [apps/web/features/pos/new-sale-button.tsx](<../apps/web/features/pos/new-sale-button.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L11.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L29.

#### `useAction.run` â€” fungsi

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L43; helper/tipe privat.

- Produksi eksternal: **14 file**; 24 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/menu/page.tsx](<../apps/web/app/admin/menu/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L81.
- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L48, L154.
- [apps/web/app/admin/staff/page.tsx](<../apps/web/app/admin/staff/page.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L45, L140.
- [apps/web/app/admin/tables/page.tsx](<../apps/web/app/admin/tables/page.tsx>) â€” produksi; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L73, L136, L145.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 6 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L54, L86, L294, L316, L347, L369.
- [apps/web/app/pos/tables/page.tsx](<../apps/web/app/pos/tables/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L82.
- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L30, L68.
- [apps/web/app/staff/login/page.tsx](<../apps/web/app/staff/login/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L42.
- [apps/web/features/catalog/category-manager.tsx](<../apps/web/features/catalog/category-manager.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L50.
- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L56, L105.
- [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L162.
- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L75, L112.
- [apps/web/features/pos/new-sale-button.tsx](<../apps/web/features/pos/new-sale-button.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L19.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L34.

### apps/web/lib/routes.ts

Pembentuk URL dokumen cetak bersama untuk antrean, sesi dan histori.

Sumber: [apps/web/lib/routes.ts](<../apps/web/lib/routes.ts>). Pemakai simbol eksternal: **3 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 5 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) L2: import.
- [apps/web/app/pos/transactions/page.tsx](<../apps/web/app/pos/transactions/page.tsx>) L2: import.
- [apps/web/components/order-documents.tsx](<../apps/web/components/order-documents.tsx>) L2: import.

#### `printDocumentUrl` â€” fungsi/arrow

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L2; ekspor `printDocumentUrl`.

- Produksi eksternal: **3 file**; 5 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L211, L219.
- [apps/web/app/pos/transactions/page.tsx](<../apps/web/app/pos/transactions/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L75.
- [apps/web/components/order-documents.tsx](<../apps/web/components/order-documents.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L13, L31.

### apps/web/next.config.ts

Konfigurasi Next.js: transpile contracts dan proxy API, Socket.IO serta gambar upload ke backend.

Sumber: [apps/web/next.config.ts](<../apps/web/next.config.ts>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

#### `apiInternalUrl` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L2; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `config` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L3; ekspor `default`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `rewrites` â€” metode

Operasi rewrites milik rewrites; konteks dan tanggung jawab mengikuti deskripsi file. Definisi L5; anggota class publik.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### packages/contracts/src/catalog.ts

Validasi/perhitungan varian dan proyeksi katalog menjadi draft editor tanpa ID metadata server.

Sumber: [packages/contracts/src/catalog.ts](<../packages/contracts/src/catalog.ts>). Pemakai simbol eksternal: **5 file produksi**, **3 file tes**.

Operasi/referensi eksternal produksi: 6 call, 0 new, 0 JSX, 1 tipe, 0 nilai. Tes: 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [packages/contracts/src/index.ts](<../packages/contracts/src/index.ts>) L2: re-export.

#### `quoteSelection` â€” fungsi

Memeriksa min/max, duplikat, ketersediaan dan kepemilikan opsi lalu menghitung harga unit. Definisi L7; ekspor `quoteSelection`.

- Produksi eksternal: **4 file**; 5 call, 0 new, 0 JSX, 1 tipe, 0 nilai.
- Tes eksternal: **1 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L58.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L85.
- [apps/web/features/ordering/cart.ts](<../apps/web/features/ordering/cart.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L40, L54, L109.
- [apps/web/features/ordering/variant-dialog.tsx](<../apps/web/features/ordering/variant-dialog.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L26.
- [tests/selection.test.ts](<../tests/selection.test.ts>) â€” tes; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L20, L32.

#### `menuDraftFromItem` â€” fungsi

Memproyeksikan katalog ke input editor memakai schema dan membuang metadata server. Definisi L47; ekspor `menuDraftFromItem`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **2 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L32.
- [tests/cart.test.ts](<../tests/cart.test.ts>) â€” tes; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L105.
- [tests/e2e/workflow.spec.ts](<../tests/e2e/workflow.spec.ts>) â€” tes; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L497.

### packages/contracts/src/documents.ts

DTO cetak bertipe union: KOT tanpa harga dan bill/receipt dengan Amounts serta payment snapshot.

Sumber: [packages/contracts/src/documents.ts](<../packages/contracts/src/documents.ts>). Pemakai simbol eksternal: **2 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [packages/contracts/src/index.ts](<../packages/contracts/src/index.ts>) L11: re-export.

#### `PrintBase` â€” interface

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L4; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `KitchenDocument` â€” interface

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L19; ekspor `KitchenDocument`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `FinancialDocument` â€” interface

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L24; ekspor `FinancialDocument`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `PrintDocument` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L34; ekspor `PrintDocument`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L22.
- [apps/web/lib/routes.ts](<../apps/web/lib/routes.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L2.

### packages/contracts/src/formatting.ts

Satu sumber format Rupiah, tanggal/jam Indonesia, timezone Jakarta, dan batas hari laporan.

Sumber: [packages/contracts/src/formatting.ts](<../packages/contracts/src/formatting.ts>). Pemakai simbol eksternal: **13 file produksi**, **2 file tes**.

Operasi/referensi eksternal produksi: 27 call, 0 new, 0 JSX, 0 tipe, 2 nilai. Tes: 6 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [packages/contracts/src/index.ts](<../packages/contracts/src/index.ts>) L3: re-export.
- [tests/formatting.test.ts](<../tests/formatting.test.ts>) L3: import.

#### `APP_LOCALE` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L2; ekspor `APP_LOCALE`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `BUSINESS_TIMEZONE` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L3; ekspor `BUSINESS_TIMEZONE`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `BUSINESS_UTC_OFFSET` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L4; ekspor `BUSINESS_UTC_OFFSET`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `DateInput` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L5; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `currencyFormatter` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L7; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `dateTimeFormatter` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L12; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `timeFormatter` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L21; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `businessDateFormatter` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L26; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `money` â€” fungsi/arrow

Memformat angka menjadi Rupiah; formatter dibuat sekali. Definisi L33; ekspor `money`.

- Produksi eksternal: **12 file**; 21 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/menu/page.tsx](<../apps/web/app/admin/menu/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L62.
- [apps/web/app/admin/page.tsx](<../apps/web/app/admin/page.tsx>) â€” produksi; 5 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L62, L72, L86, L100, L123.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L328.
- [apps/web/app/pos/transactions/page.tsx](<../apps/web/app/pos/transactions/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L69.
- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) â€” produksi; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L132, L159, L163.
- [apps/web/components/amount-summary.tsx](<../apps/web/components/amount-summary.tsx>) â€” produksi; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L34, L44, L49.
- [apps/web/components/line-items.tsx](<../apps/web/components/line-items.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L14.
- [apps/web/features/ordering/cart-tray.tsx](<../apps/web/features/ordering/cart-tray.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L84.
- [apps/web/features/ordering/catalog-order.tsx](<../apps/web/features/ordering/catalog-order.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L99, L125.
- [apps/web/features/ordering/order-status.tsx](<../apps/web/features/ordering/order-status.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L51.
- [apps/web/features/ordering/variant-dialog.tsx](<../apps/web/features/ordering/variant-dialog.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L65.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L54.

#### `formatDateTime` â€” fungsi/arrow

Memformat tanggal dan waktu Indonesia di timezone bisnis. Definisi L34; ekspor `formatDateTime`.

- Produksi eksternal: **3 file**; 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/page.tsx](<../apps/web/app/admin/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L147.
- [apps/web/app/pos/transactions/page.tsx](<../apps/web/app/pos/transactions/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L68.
- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L121, L153.
- [tests/formatting.test.ts](<../tests/formatting.test.ts>) â€” tes; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L20.

#### `formatTime` â€” fungsi/arrow

Memformat jam/menit WIB untuk antrean. Definisi L36; ekspor `formatTime`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L44.
- [tests/formatting.test.ts](<../tests/formatting.test.ts>) â€” tes; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L19.

#### `businessDate` â€” fungsi

Menghasilkan YYYY-MM-DD menurut hari bisnis Jakarta. Definisi L38; ekspor `businessDate`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Tes eksternal: **2 file**; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/page.tsx](<../apps/web/app/admin/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L21, L22.
- [tests/formatting.test.ts](<../tests/formatting.test.ts>) â€” tes; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L11, L12.
- [tests/integration/workflow.test.ts](<../tests/integration/workflow.test.ts>) â€” tes; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L501.

#### `businessDate.part` â€” fungsi/arrow

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L40; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `businessDayRange` â€” fungsi

Menghasilkan batas awal/akhir hari laporan. Definisi L43; ekspor `businessDayRange`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L221.
- [tests/formatting.test.ts](<../tests/formatting.test.ts>) â€” tes; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L13.

### packages/contracts/src/fulfillment.ts

Label lokasi meja/takeaway dan aturan serah langsung setelah pembayaran yang dipakai UI serta server.

Sumber: [packages/contracts/src/fulfillment.ts](<../packages/contracts/src/fulfillment.ts>). Pemakai simbol eksternal: **7 file produksi**, **1 file tes**.

Operasi/referensi eksternal produksi: 11 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 5 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [packages/contracts/src/index.ts](<../packages/contracts/src/index.ts>) L12: re-export.

#### `locationLabel` â€” fungsi/arrow

Menampilkan Meja atau Bawa pulang dari relasi lokasi nullable tanpa membuat meja fiktif. Definisi L1; ekspor `locationLabel`.

- Produksi eksternal: **6 file**; 8 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **1 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L61, L112.
- [apps/web/app/pos/transactions/page.tsx](<../apps/web/app/pos/transactions/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L67.
- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L119.
- [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L73, L201.
- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L39.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L39.
- [tests/policies.test.ts](<../tests/policies.test.ts>) â€” tes; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L28, L29.

#### `canHandOverTakeaway` â€” fungsi/arrow

Memeriksa pembayaran dan status yang boleh diserahkan langsung; server juga membatasi shortcut pada peran POS. Definisi L5; ekspor `canHandOverTakeaway`.

- Produksi eksternal: **2 file**; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **1 file**; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L198.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L155, L168.
- [tests/policies.test.ts](<../tests/policies.test.ts>) â€” tes; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L23, L24, L27.

### packages/contracts/src/index.ts

Pintu impor publik (barrel). Mengekspor ulang modul kontrak; pemakai @dineflow/contracts diarahkan ke deklarasi asli untuk penghitungan simbol.

Sumber: [packages/contracts/src/index.ts](<../packages/contracts/src/index.ts>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [apps/api/prisma/demo-config.ts](<../apps/api/prisma/demo-config.ts>) L1: import.
- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) L1: import.
- [apps/api/prisma/demo-policy.ts](<../apps/api/prisma/demo-policy.ts>) L1: import.
- [apps/api/prisma/demo-scenarios.ts](<../apps/api/prisma/demo-scenarios.ts>) L1: import.
- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) L1: import.
- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) L2: import.
- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) L3: import.
- [apps/api/src/auth/auth.controller.ts](<../apps/api/src/auth/auth.controller.ts>) L1: import.
- [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>) L3: import.
- [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>) L4: import.
- [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>) L2: import.
- [apps/api/src/core/credentials.ts](<../apps/api/src/core/credentials.ts>) L1: import.
- [apps/api/src/core/http.ts](<../apps/api/src/core/http.ts>) L1: import.
- [apps/api/src/kitchen/kitchen.controller.ts](<../apps/api/src/kitchen/kitchen.controller.ts>) L1: import.
- [apps/api/src/main.ts](<../apps/api/src/main.ts>) L2: import.
- [apps/api/src/orders/order.presenters.ts](<../apps/api/src/orders/order.presenters.ts>) L1: import.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) L1: import.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) L1: import.
- [apps/api/src/printing/printing.controller.ts](<../apps/api/src/printing/printing.controller.ts>) L1: import.
- [apps/api/src/printing/printing.service.ts](<../apps/api/src/printing/printing.service.ts>) L1: import.
- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) L2: import.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) L4: import.
- [apps/api/src/uploads/uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>) L3: import.
- [apps/web/app/admin/menu/page.tsx](<../apps/web/app/admin/menu/page.tsx>) L2: import.
- [apps/web/app/admin/page.tsx](<../apps/web/app/admin/page.tsx>) L2: import.
- [apps/web/app/admin/page.tsx](<../apps/web/app/admin/page.tsx>) L4: import.
- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) L2: import.
- [apps/web/app/admin/staff/page.tsx](<../apps/web/app/admin/staff/page.tsx>) L2: import.
- [apps/web/app/admin/tables/page.tsx](<../apps/web/app/admin/tables/page.tsx>) L2: import.
- [apps/web/app/kitchen/page.tsx](<../apps/web/app/kitchen/page.tsx>) L2: import.
- [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>) L2: import.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) L3: import.
- [apps/web/app/pos/tables/page.tsx](<../apps/web/app/pos/tables/page.tsx>) L2: import.
- [apps/web/app/pos/transactions/page.tsx](<../apps/web/app/pos/transactions/page.tsx>) L3: import.
- [apps/web/app/pos/transactions/page.tsx](<../apps/web/app/pos/transactions/page.tsx>) L5: import.
- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) L2: import.
- [apps/web/components/amount-summary.tsx](<../apps/web/components/amount-summary.tsx>) L1: import.
- [apps/web/components/basis-points-field.tsx](<../apps/web/components/basis-points-field.tsx>) L2: import.
- [apps/web/components/image-upload-field.tsx](<../apps/web/components/image-upload-field.tsx>) L2: import.
- [apps/web/components/line-items.tsx](<../apps/web/components/line-items.tsx>) L1: import.
- [apps/web/components/order-documents.tsx](<../apps/web/components/order-documents.tsx>) L3: import.
- [apps/web/components/staff-shell.tsx](<../apps/web/components/staff-shell.tsx>) L2: import.
- [apps/web/components/staff-shell.tsx](<../apps/web/components/staff-shell.tsx>) L5: import.
- [apps/web/components/staff-shell.tsx](<../apps/web/components/staff-shell.tsx>) L24: re-export.
- [apps/web/components/ui.tsx](<../apps/web/components/ui.tsx>) L2: import.
- [apps/web/features/catalog/category-manager.tsx](<../apps/web/features/catalog/category-manager.tsx>) L2: import.
- [apps/web/features/catalog/editor-model.ts](<../apps/web/features/catalog/editor-model.ts>) L1: import.
- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) L2: import.
- [apps/web/features/catalog/modifier-groups-editor.tsx](<../apps/web/features/catalog/modifier-groups-editor.tsx>) L2: import.
- [apps/web/features/ordering/cart-tray.tsx](<../apps/web/features/ordering/cart-tray.tsx>) L2: import.
- [apps/web/features/ordering/cart.ts](<../apps/web/features/ordering/cart.ts>) L1: import.
- [apps/web/features/ordering/catalog-order.tsx](<../apps/web/features/ordering/catalog-order.tsx>) L3: import.
- [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>) L2: import.
- [apps/web/features/ordering/order-status.tsx](<../apps/web/features/ordering/order-status.tsx>) L2: import.
- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) L2: import.
- [apps/web/features/ordering/variant-dialog.tsx](<../apps/web/features/ordering/variant-dialog.tsx>) L2: import.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) L2: import.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) L3: import.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) L20: re-export.
- [apps/web/features/pos/order-commands.ts](<../apps/web/features/pos/order-commands.ts>) L1: import.
- [apps/web/lib/api.ts](<../apps/web/lib/api.ts>) L2: import.
- [apps/web/lib/routes.ts](<../apps/web/lib/routes.ts>) L1: import.
- [tests/cart.test.ts](<../tests/cart.test.ts>) L4: import.
- [tests/domain.test.ts](<../tests/domain.test.ts>) L3: import.
- [tests/e2e/workflow.spec.ts](<../tests/e2e/workflow.spec.ts>) L2: import.
- [tests/integration/workflow.test.ts](<../tests/integration/workflow.test.ts>) L2: import.
- [tests/policies.test.ts](<../tests/policies.test.ts>) L3: import.
- [tests/selection.test.ts](<../tests/selection.test.ts>) L3: import.

**Barrel, bukan implementasi kedua.** Angka impor langsung di atas menunjukkan siapa mengakses pintu publik; pemakaian fungsi/type tetap dicatat pada file definisi masing-masing. Karena file ini hanya re-export, hitungan simbol miliknya dapat 0 tanpa berarti kontrak tidak digunakan.

Tidak memiliki deklarasi bernama yang memenuhi kategori audit. File tetap dijelaskan melalui entry point/configuration wiring.

### packages/contracts/src/models.ts

Tipe publik yang diturunkan dari schema, termasuk pemisahan QueueOrder dan KitchenOrder yang tidak membawa harga.

Sumber: [packages/contracts/src/models.ts](<../packages/contracts/src/models.ts>). Pemakai simbol eksternal: **27 file produksi**, **1 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 50 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [packages/contracts/src/catalog.ts](<../packages/contracts/src/catalog.ts>) L1: import.
- [packages/contracts/src/documents.ts](<../packages/contracts/src/documents.ts>) L2: import.
- [packages/contracts/src/index.ts](<../packages/contracts/src/index.ts>) L4: re-export.

#### `StaffIdentity` â€” interface

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L5; ekspor `StaffIdentity`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L21.
- [apps/web/components/staff-shell.tsx](<../apps/web/components/staff-shell.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L77.

#### `MenuDraft` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L12; ekspor `MenuDraft`.

- Produksi eksternal: **3 file**; 0 call, 0 new, 0 JSX, 4 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/catalog/editor-model.ts](<../apps/web/features/catalog/editor-model.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai; L7, L13.
- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L31.
- [packages/contracts/src/catalog.ts](<../packages/contracts/src/catalog.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L47.

#### `ModifierOption` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L13; ekspor `ModifierOption`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `ModifierGroup` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L16; ekspor `ModifierGroup`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `MenuItem` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L20; ekspor `MenuItem`.

- Produksi eksternal: **7 file**; 0 call, 0 new, 0 JSX, 11 tipe, 0 nilai.
- Tes eksternal: **1 file**; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/menu/page.tsx](<../apps/web/app/admin/menu/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L13.
- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L26.
- [apps/web/features/ordering/cart.ts](<../apps/web/features/ordering/cart.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai; L39, L51, L100.
- [apps/web/features/ordering/catalog-order.tsx](<../apps/web/features/ordering/catalog-order.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai; L13, L22.
- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L107.
- [apps/web/features/ordering/variant-dialog.tsx](<../apps/web/features/ordering/variant-dialog.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L19.
- [packages/contracts/src/catalog.ts](<../packages/contracts/src/catalog.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai; L8, L47.
- [tests/cart.test.ts](<../tests/cart.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L31.

#### `Category` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L25; ekspor `Category`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/catalog/category-manager.tsx](<../apps/web/features/catalog/category-manager.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L18.
- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L27.

#### `Outlet` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L26; ekspor `Outlet`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `OrderLine` â€” interface

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L30; ekspor `OrderLine`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/components/line-items.tsx](<../apps/web/components/line-items.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L8.
- [packages/contracts/src/documents.ts](<../packages/contracts/src/documents.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L26.

#### `Order` â€” interface

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L38; ekspor `Order`.

- Produksi eksternal: **3 file**; 0 call, 0 new, 0 JSX, 4 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/components/order-documents.tsx](<../apps/web/components/order-documents.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L5.
- [apps/web/features/ordering/order-status.tsx](<../apps/web/features/ordering/order-status.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L12.
- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai; L30, L85.

#### `KitchenOrderLine` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L51; ekspor `KitchenOrderLine`.

- Produksi eksternal: **3 file**; 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/orders/order.presenters.ts](<../apps/api/src/orders/order.presenters.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L7.
- [apps/web/components/line-items.tsx](<../apps/web/components/line-items.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L6.
- [packages/contracts/src/documents.ts](<../packages/contracts/src/documents.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L22.

#### `QueueOrder` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L55; ekspor `QueueOrder`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L18.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L23.

#### `KitchenOrder` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L58; ekspor `KitchenOrder`.

- Produksi eksternal: **3 file**; 0 call, 0 new, 0 JSX, 4 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/orders/order.presenters.ts](<../apps/api/src/orders/order.presenters.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai; L23, L25.
- [apps/web/app/kitchen/page.tsx](<../apps/web/app/kitchen/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L7.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L24.

#### `Bill` â€” interface

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L62; ekspor `Bill`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/pos/transactions/page.tsx](<../apps/web/app/pos/transactions/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L15.
- [packages/contracts/src/documents.ts](<../packages/contracts/src/documents.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L29.

#### `SalesReport` â€” interface

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L76; ekspor `SalesReport`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L220.
- [apps/web/app/admin/page.tsx](<../apps/web/app/admin/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L23.

#### `Session` â€” interface

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L86; ekspor `Session`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L22.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L37.

#### `Table` â€” interface

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L94; ekspor `Table`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/tables/page.tsx](<../apps/web/app/admin/tables/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai; L9, L20.
- [apps/web/app/pos/tables/page.tsx](<../apps/web/app/pos/tables/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L10.

#### `Catalog` â€” interface

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L100; ekspor `Catalog`.

- Produksi eksternal: **7 file**; 0 call, 0 new, 0 JSX, 7 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/menu/page.tsx](<../apps/web/app/admin/menu/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L11.
- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L22.
- [apps/web/app/admin/tables/page.tsx](<../apps/web/app/admin/tables/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L10.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L38.
- [apps/web/app/pos/tables/page.tsx](<../apps/web/app/pos/tables/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L12.
- [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L28.
- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L23.

### packages/contracts/src/money.ts

Menghitung subtotal, service, pajak, total integer dan batas aman nominal; UI hanya memakai hasilnya untuk estimasi.

Sumber: [packages/contracts/src/money.ts](<../packages/contracts/src/money.ts>). Pemakai simbol eksternal: **5 file produksi**, **2 file tes**.

Operasi/referensi eksternal produksi: 2 call, 0 new, 0 JSX, 4 tipe, 0 nilai. Tes: 6 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [packages/contracts/src/documents.ts](<../packages/contracts/src/documents.ts>) L1: import.
- [packages/contracts/src/index.ts](<../packages/contracts/src/index.ts>) L5: re-export.
- [packages/contracts/src/models.ts](<../packages/contracts/src/models.ts>) L2: import.

#### `totals` â€” fungsi/arrow

Menghitung biaya integer, pembulatan service/pajak dan total; server menjadi otoritas final. Definisi L2; ekspor `totals`.

- Produksi eksternal: **2 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **2 file**; 6 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L44.
- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L55.
- [tests/domain.test.ts](<../tests/domain.test.ts>) â€” tes; 5 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L10, L16, L17, L20, L27.
- [tests/policies.test.ts](<../tests/policies.test.ts>) â€” tes; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L88.

#### `Amounts` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L26; ekspor `Amounts`.

- Produksi eksternal: **3 file**; 0 call, 0 new, 0 JSX, 4 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/components/amount-summary.tsx](<../apps/web/components/amount-summary.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L16.
- [packages/contracts/src/documents.ts](<../packages/contracts/src/documents.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L24.
- [packages/contracts/src/models.ts](<../packages/contracts/src/models.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai; L62, L76.

### packages/contracts/src/payments.ts

Daftar metode pembayaran dan label manusia yang sama untuk kasir, admin, laporan dan cetakan.

Sumber: [packages/contracts/src/payments.ts](<../packages/contracts/src/payments.ts>). Pemakai simbol eksternal: **6 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 5 call, 0 new, 0 JSX, 1 tipe, 2 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [packages/contracts/src/index.ts](<../packages/contracts/src/index.ts>) L6: re-export.
- [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>) L2: import.

#### `paymentMethods` â€” konstanta

Satu daftar nilai metode pembayaran untuk schema dan pilihan UI. Definisi L1; ekspor `paymentMethods`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L129.
- [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L75.

#### `PaymentMethod` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L7; ekspor `PaymentMethod`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-scenarios.ts](<../apps/api/prisma/demo-scenarios.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L11.

#### `paymentLabels` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L8; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `paymentMethodLabel` â€” fungsi/arrow

Label pembayaran yang sama di berbagai layar/dokumen. Definisi L14; ekspor `paymentMethodLabel`.

- Produksi eksternal: **4 file**; 5 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/page.tsx](<../apps/web/app/admin/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L99.
- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L143.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L240, L327.
- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L149.

### packages/contracts/src/policies.ts

Konfigurasi batas pesanan/alasan/varian/upload/paginasi dan TTL sesi; bukan penyimpanan kredensial.

Sumber: [packages/contracts/src/policies.ts](<../packages/contracts/src/policies.ts>). Pemakai simbol eksternal: **32 file produksi**, **2 file tes**.

Operasi/referensi eksternal produksi: 13 call, 0 new, 0 JSX, 0 tipe, 113 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 14 nilai.

Impor/re-export langsung ke file ini:

- [packages/contracts/src/index.ts](<../packages/contracts/src/index.ts>) L7: re-export.
- [packages/contracts/src/money.ts](<../packages/contracts/src/money.ts>) L1: import.
- [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>) L3: import.
- [packages/contracts/src/workflow.ts](<../packages/contracts/src/workflow.ts>) L1: import.

#### `orderLimits` â€” konstanta

Batas jumlah/line/modifier/catatan dan subtotal. Definisi L1; ekspor `orderLimits`.

- Produksi eksternal: **5 file**; 0 call, 0 new, 0 JSX, 0 tipe, 14 nilai.
- Tes eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L113.
- [apps/web/features/ordering/cart-tray.tsx](<../apps/web/features/ordering/cart-tray.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L97.
- [apps/web/features/ordering/cart.ts](<../apps/web/features/ordering/cart.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai; L72, L87, L93.
- [apps/web/features/ordering/variant-dialog.tsx](<../apps/web/features/ordering/variant-dialog.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 4 nilai; L24, L74, L83, L84.
- [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 5 nilai; L56, L57, L60, L62, L69.
- [tests/cart.test.ts](<../tests/cart.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai; L49, L52, L59.

#### `reasonLimits` â€” konstanta

Batas panjang alasan tindakan. Definisi L9; ekspor `reasonLimits`.

- Produksi eksternal: **5 file**; 0 call, 0 new, 0 JSX, 0 tipe, 8 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L206.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L309, L314.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L361.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L63, L64.
- [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L22, L23.

#### `modifierLimits` â€” konstanta

Batas kelompok, opsi dan jumlah pilihan. Definisi L10; ekspor `modifierLimits`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 14 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/catalog/modifier-groups-editor.tsx](<../apps/web/features/catalog/modifier-groups-editor.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 7 nilai; L45, L56, L67, L82, L92, L128, L152.
- [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 7 nilai; L95, L96, L102, L103, L104, L108, L127.

#### `paginationLimits` â€” konstanta

Ukuran antrean/histori/audit dan batas halaman bersama. Definisi L17; ekspor `paginationLimits`.

- Produksi eksternal: **7 file**; 0 call, 0 new, 0 JSX, 0 tipe, 8 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L282.
- [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L201, L202.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L152.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L139.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L229.
- [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L60.
- [apps/web/app/pos/transactions/page.tsx](<../apps/web/app/pos/transactions/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L102.

#### `sessionLifetimes` â€” konstanta

Umur staf, guest dan kode join; dipakai expiry DB serta cookie. Definisi L23; ekspor `sessionLifetimes`.

- Produksi eksternal: **3 file**; 0 call, 0 new, 0 JSX, 0 tipe, 6 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Lokasi pemakaian:

- [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L69, L74.
- [apps/api/src/core/credentials.ts](<../apps/api/src/core/credentials.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L14.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai; L126, L162, L173.

#### `imageUploadPolicy` â€” konstanta

Field, format, ukuran, pixel, dimensi dan kualitas upload gambar. Definisi L28; ekspor `imageUploadPolicy`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 8 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 4 nilai.

Lokasi pemakaian:

- [apps/api/src/uploads/uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 7 nilai; L31, L32, L44, L47, L52, L53, L56.
- [apps/web/lib/api.ts](<../apps/web/lib/api.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L61.

#### `imageAccept` â€” konstanta

Nilai accept input diturunkan dari format yang diizinkan. Definisi L36; ekspor `imageAccept`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/components/image-upload-field.tsx](<../apps/web/components/image-upload-field.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L20.

#### `activeSessionStatuses` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L39; ekspor `activeSessionStatuses`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 4 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L143.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai; L35, L57, L220.

#### `isActiveSession` â€” fungsi/arrow

Definisi sesi aktif OPEN/BILLING. Definisi L40; ekspor `isActiveSession`.

- Produksi eksternal: **3 file**; 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L44.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L186, L300.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L367.

#### `voidedOrderStatuses` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L42; ekspor `voidedOrderStatuses`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L272.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L272.

#### `isVoidedOrder` â€” fungsi/arrow

Definisi order REJECTED/CANCELLED yang dikecualikan dari tagihan. Definisi L43; ekspor `isVoidedOrder`.

- Produksi eksternal: **7 file**; 8 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L42.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L204.
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L301.
- [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L105.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L181.
- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L112.
- [packages/contracts/src/workflow.ts](<../packages/contracts/src/workflow.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L54, L60.

#### `printOutcomeOptions` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L45; ekspor `printOutcomeOptions`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 1 nilai.

Lokasi pemakaian:

- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L63.
- [tests/policies.test.ts](<../tests/policies.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L73, L80.

#### `PrintOutcome` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L50; ekspor `PrintOutcome`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `printOutcomes` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L51; ekspor `printOutcomes`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Lokasi pemakaian:

- [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L161.
- [tests/policies.test.ts](<../tests/policies.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L74.

#### `isPrintOutcome` â€” fungsi/arrow

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L54; ekspor `isPrintOutcome`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/printing/printing.service.ts](<../apps/api/src/printing/printing.service.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L67.

#### `isNonVoidBill` â€” fungsi/arrow

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L56; ekspor `isNonVoidBill`.

- Produksi eksternal: **3 file**; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L41.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L210.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L52.

#### `menuLimits` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L58; ekspor `menuLimits`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 6 nilai.
- Tes eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai; L94, L116, L134.
- [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai; L118, L119, L122.
- [tests/policies.test.ts](<../tests/policies.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L35.

#### `staffPasswordLimits` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L63; ekspor `staffPasswordLimits`.

- Produksi eksternal: **3 file**; 0 call, 0 new, 0 JSX, 0 tipe, 9 nilai.
- Tes eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-policy.ts](<../apps/api/prisma/demo-policy.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 4 nilai; L5, L6.
- [apps/web/app/admin/staff/page.tsx](<../apps/web/app/admin/staff/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai; L33, L75, L76.
- [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L140, L141.
- [tests/policies.test.ts](<../tests/policies.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L47.

#### `tableLimits` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L64; ekspor `tableLimits`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/tables/page.tsx](<../apps/web/app/admin/tables/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L88.
- [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L132.

#### `settingsLimits` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L65; ekspor `settingsLimits`.

- Produksi eksternal: **4 file**; 0 call, 0 new, 0 JSX, 0 tipe, 7 nilai.
- Tes eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L111.
- [apps/web/components/basis-points-field.tsx](<../apps/web/components/basis-points-field.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L20.
- [packages/contracts/src/money.ts](<../packages/contracts/src/money.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L13, L14.
- [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai; L148, L149, L152.
- [tests/policies.test.ts](<../tests/policies.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai; L86, L87, L88.

#### `paymentLimits` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L66; ekspor `paymentLimits`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L274.
- [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L78.

#### `joinCodePolicy` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L67; ekspor `joinCodePolicy`.

- Produksi eksternal: **3 file**; 0 call, 0 new, 0 JSX, 0 tipe, 6 nilai.
- Tes eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/core/credentials.ts](<../apps/api/src/core/credentials.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L9.
- [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L175, L176.
- [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L39, L40.
- [tests/policies.test.ts](<../tests/policies.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai; L56, L64.

#### `paperWidths` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L72; ekspor `paperWidths`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L102.
- [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L151.

#### `themes` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L73; ekspor `themes`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L75.
- [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L153.

#### `themeLabels` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L74; ekspor `themeLabels`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L77.

#### `imageFormatLabel` â€” fungsi/arrow

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L78; ekspor `imageFormatLabel`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `imageFormatLabels` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L80; ekspor `imageFormatLabels`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/uploads/uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L60.
- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L152.

#### `imageSizeLabel` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L82; ekspor `imageSizeLabel`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L103.

#### `imagePixelLabel` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L83; ekspor `imagePixelLabel`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/uploads/uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L60.

#### `joinCodeHours` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L84; ekspor `joinCodeHours`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L102.
- [apps/web/app/pos/tables/page.tsx](<../apps/web/app/pos/tables/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L43.

### packages/contracts/src/protocol.ts

Prefix API dan nama header bersama; URL diturunkan dari defaults.json.

Sumber: [packages/contracts/src/protocol.ts](<../packages/contracts/src/protocol.ts>). Pemakai simbol eksternal: **3 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 3 call, 0 new, 0 JSX, 0 tipe, 3 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [packages/contracts/src/index.ts](<../packages/contracts/src/index.ts>) L10: re-export.

#### `API_PREFIX` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L2; ekspor `API_PREFIX`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Lokasi pemakaian:

- [apps/api/src/main.ts](<../apps/api/src/main.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L33.

#### `REQUEST_ID_HEADER` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L3; ekspor `REQUEST_ID_HEADER`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/core/http.ts](<../apps/api/src/core/http.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L31.
- [apps/api/src/main.ts](<../apps/api/src/main.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L42.

#### `apiPath` â€” fungsi/arrow

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L4; ekspor `apiPath`.

- Produksi eksternal: **2 file**; 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/main.ts](<../apps/api/src/main.ts>) â€” produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L54, L57.
- [apps/web/lib/api.ts](<../apps/web/lib/api.ts>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L15.

### packages/contracts/src/schemas.ts

Validasi Zod untuk input API/form dan bentuk modifier; mutasi tetap strict.

Sumber: [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>). Pemakai simbol eksternal: **20 file produksi**, **4 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 13 tipe, 63 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 20 nilai.

Impor/re-export langsung ke file ini:

- [packages/contracts/src/catalog.ts](<../packages/contracts/src/catalog.ts>) L2: import.
- [packages/contracts/src/index.ts](<../packages/contracts/src/index.ts>) L8: re-export.
- [packages/contracts/src/models.ts](<../packages/contracts/src/models.ts>) L3: import.

#### `id` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L18; ekspor `id`.

- Produksi eksternal: **5 file**; 0 call, 0 new, 0 JSX, 0 tipe, 21 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 4 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 8 nilai; L38, L48, L51, L61, L67, L70, L83, L89.
- [apps/api/src/kitchen/kitchen.controller.ts](<../apps/api/src/kitchen/kitchen.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L33.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 8 nilai; L58, L61, L68, L80, L99, L106, L116, L127.
- [apps/api/src/printing/printing.controller.ts](<../apps/api/src/printing/printing.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai; L24, L31, L40.
- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L85.

#### `reasonTextSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L19; ekspor `reasonTextSchema`.

- Produksi eksternal: **3 file**; 0 call, 0 new, 0 JSX, 0 tipe, 5 nilai.
- Tes eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.

Lokasi pemakaian:

- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L77.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai; L146, L185, L313.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L84.
- [tests/policies.test.ts](<../tests/policies.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L68.

#### `reasonSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L24; ekspor `reasonSchema`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L117.
- [tests/cart.test.ts](<../tests/cart.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L122.

#### `statusChangeSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L25; ekspor `statusChangeSchema`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Tes eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L98.
- [apps/web/features/pos/order-commands.ts](<../apps/web/features/pos/order-commands.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L16.
- [tests/cart.test.ts](<../tests/cart.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L119, L124.

#### `kitchenStatusChangeSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L28; ekspor `kitchenStatusChangeSchema`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/kitchen/kitchen.controller.ts](<../apps/api/src/kitchen/kitchen.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L32.
- [apps/web/features/pos/order-commands.ts](<../apps/web/features/pos/order-commands.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L15.

#### `loginSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L31; ekspor `loginSchema`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/auth/auth.controller.ts](<../apps/api/src/auth/auth.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L21.

#### `joinSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L34; ekspor `joinSchema`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Lokasi pemakaian:

- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L113.
- [tests/policies.test.ts](<../tests/policies.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L58, L62.

#### `tableAccessSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L44; ekspor `tableAccessSchema`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L84.

#### `orderSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L45; ekspor `orderSchema`.

- Produksi eksternal: **4 file**; 0 call, 0 new, 0 JSX, 0 tipe, 5 nilai.
- Tes eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L90.
- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L121.
- [apps/web/features/ordering/cart.ts](<../apps/web/features/ordering/cart.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L10, L127.
- [apps/web/features/ordering/variant-dialog.tsx](<../apps/web/features/ordering/variant-dialog.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L92.
- [tests/domain.test.ts](<../tests/domain.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L30, L32.

#### `OrderInput` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L72; ekspor `OrderInput`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L44.
- [apps/web/features/ordering/cart.ts](<../apps/web/features/ordering/cart.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai; L23, L123.

#### `paymentSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L73; ekspor `paymentSchema`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 1 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Lokasi pemakaian:

- [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L110.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L127.

#### `categorySchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L81; ekspor `categorySchema`.

- Produksi eksternal: **4 file**; 0 call, 0 new, 0 JSX, 3 tipe, 6 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L31, L38.
- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L25.
- [apps/web/features/catalog/category-manager.tsx](<../apps/web/features/catalog/category-manager.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 4 nilai; L8, L11, L12, L37, L53.
- [packages/contracts/src/models.ts](<../packages/contracts/src/models.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L25.

#### `imageKeySchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L88; ekspor `imageKeySchema`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `modifierOptionSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L93; ekspor `modifierOptionSchema`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Lokasi pemakaian:

- [apps/web/features/catalog/editor-model.ts](<../apps/web/features/catalog/editor-model.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L12.
- [packages/contracts/src/catalog.ts](<../packages/contracts/src/catalog.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L52.

#### `modifierGroupFieldsSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L100; ekspor `modifierGroupFieldsSchema`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Lokasi pemakaian:

- [packages/contracts/src/catalog.ts](<../packages/contracts/src/catalog.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L49.

#### `modifierGroupSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L111; ekspor `modifierGroupSchema`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `menuSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L115; ekspor `menuSchema`.

- Produksi eksternal: **6 file**; 0 call, 0 new, 0 JSX, 2 tipe, 5 nilai.
- Tes eksternal: **3 file**; 0 call, 0 new, 0 JSX, 0 tipe, 5 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L41, L48.
- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L46.
- [apps/web/features/catalog/editor-model.ts](<../apps/web/features/catalog/editor-model.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L8.
- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L59.
- [packages/contracts/src/catalog.ts](<../packages/contracts/src/catalog.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L56.
- [packages/contracts/src/models.ts](<../packages/contracts/src/models.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L12.
- [tests/cart.test.ts](<../tests/cart.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L32, L106.
- [tests/domain.test.ts](<../tests/domain.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L43.
- [tests/policies.test.ts](<../tests/policies.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L38, L40.

#### `tableSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L131; ekspor `tableSchema`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L54, L61.
- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L60.

#### `staffSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L134; ekspor `staffSchema`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 1 tipe, 2 nilai.
- Tes eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L76, L83.
- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L161.
- [tests/policies.test.ts](<../tests/policies.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L49, L51.

#### `settingsSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L145; ekspor `settingsSchema`.

- Produksi eksternal: **4 file**; 0 call, 0 new, 0 JSX, 3 tipe, 3 nilai.
- Tes eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L92.
- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L205.
- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 2 nilai; L20, L29, L51.
- [packages/contracts/src/models.ts](<../packages/contracts/src/models.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L26.
- [tests/e2e/workflow.spec.ts](<../tests/e2e/workflow.spec.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L252, L516.
- [tests/policies.test.ts](<../tests/policies.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L85.

#### `printOutcomeSchema` â€” skema

Schema validasi bersama; menjadi sumber bentuk input dan/atau tipe turunannya. Definisi L160; ekspor `printOutcomeSchema`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/printing/printing.controller.ts](<../apps/api/src/printing/printing.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L41.
- [tests/policies.test.ts](<../tests/policies.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L77, L82.

### packages/contracts/src/workflow.ts

Mendefinisikan peran, akses area, status, transisi, label serta antrean dapur bersama.

Sumber: [packages/contracts/src/workflow.ts](<../packages/contracts/src/workflow.ts>). Pemakai simbol eksternal: **21 file produksi**, **1 file tes**.

Operasi/referensi eksternal produksi: 2 call, 0 new, 0 JSX, 20 tipe, 23 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai.

Impor/re-export langsung ke file ini:

- [packages/contracts/src/index.ts](<../packages/contracts/src/index.ts>) L9: re-export.
- [packages/contracts/src/models.ts](<../packages/contracts/src/models.ts>) L4: import.
- [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>) L17: import.

#### `roles` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L2; ekspor `roles`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 1 nilai.

Lokasi pemakaian:

- [apps/web/app/admin/staff/page.tsx](<../apps/web/app/admin/staff/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L91.
- [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L142.

#### `Role` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L3; ekspor `Role`.

- Produksi eksternal: **5 file**; 0 call, 0 new, 0 JSX, 9 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-config.ts](<../apps/api/prisma/demo-config.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L9.
- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L36.
- [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai; L27, L51, L97.
- [apps/web/app/admin/staff/page.tsx](<../apps/web/app/admin/staff/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 3 tipe, 0 nilai; L11, L18, L88.
- [packages/contracts/src/models.ts](<../packages/contracts/src/models.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L9.

#### `staffPermissions` â€” konstanta

Matriks role untuk POS, dapur dan admin. Definisi L4; ekspor `staffPermissions`.

- Produksi eksternal: **5 file**; 0 call, 0 new, 0 JSX, 0 tipe, 5 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 1 nilai.

Lokasi pemakaian:

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L27.
- [apps/api/src/kitchen/kitchen.controller.ts](<../apps/api/src/kitchen/kitchen.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L20.
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L30.
- [apps/api/src/printing/printing.controller.ts](<../apps/api/src/printing/printing.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L16.
- [apps/api/src/uploads/uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L26.

#### `StaffArea` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L9; ekspor `StaffArea`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/components/staff-shell.tsx](<../apps/web/components/staff-shell.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L29.

#### `canAccessArea` â€” fungsi/arrow

Memeriksa izin area dari satu matriks role; UI dan backend memakai definisi yang sama. Definisi L10; ekspor `canAccessArea`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/components/staff-shell.tsx](<../apps/web/components/staff-shell.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L93.

#### `states` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L12; ekspor `states`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 1 tipe, 2 nilai.

Lokasi pemakaian:

- [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L26.

#### `OrderStatus` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L21; ekspor `OrderStatus`.

- Produksi eksternal: **8 file**; 0 call, 0 new, 0 JSX, 10 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 5 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai; L61, L62.
- [apps/api/prisma/demo-scenarios.ts](<../apps/api/prisma/demo-scenarios.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L8.
- [apps/api/src/orders/order.presenters.ts](<../apps/api/src/orders/order.presenters.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L29.
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai; L174, L194.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L53.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L33.
- [apps/web/features/pos/order-commands.ts](<../apps/web/features/pos/order-commands.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L10.
- [packages/contracts/src/models.ts](<../packages/contracts/src/models.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 1 tipe, 0 nilai; L43.

#### `fulfillmentActions` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L22; ekspor `fulfillmentActions`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L177.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L75.

#### `statusLabels` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L28; ekspor `statusLabels`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/components/ui.tsx](<../apps/web/components/ui.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L22.
- [apps/web/features/ordering/order-status.tsx](<../apps/web/features/ordering/order-status.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L43.

#### `transitions` â€” konstanta

Graf transisi fulfillment yang diizinkan server. Definisi L43; ekspor `transitions`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Lokasi pemakaian:

- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L194.
- [tests/domain.test.ts](<../tests/domain.test.ts>) â€” tes; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai; L37, L38, L39.

#### `fulfillmentFlow` â€” konstanta

Urutan timeline customer diturunkan dari daftar status. Definisi L53; ekspor `fulfillmentFlow`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/features/ordering/order-status.tsx](<../apps/web/features/ordering/order-status.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai; L33, L37.

#### `nextFulfillment` â€” konstanta

Aksi maju diturunkan dari graf, bukan graf kedua. Definisi L56; ekspor `nextFulfillment`.

- Produksi eksternal: **3 file**; 0 call, 0 new, 0 JSX, 0 tipe, 5 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/prisma/demo-data.ts](<../apps/api/prisma/demo-data.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L64.
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai; L165, L174, L177.
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L32.

#### `kitchenTargetStatuses` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L63; ekspor `kitchenTargetStatuses`.

- Produksi eksternal: **2 file**; 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L218.
- [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L29.

#### `kitchenQueueStatuses` â€” konstanta

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L64; ekspor `kitchenQueueStatuses`.

- Produksi eksternal: **1 file**; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Lokasi pemakaian:

- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>) â€” produksi; 0 call, 0 new, 0 JSX, 0 tipe, 1 nilai; L145.

#### `isKitchenPending` â€” fungsi/arrow

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L65; ekspor `isKitchenPending`.

- Produksi eksternal: **1 file**; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>) â€” produksi; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L52.

### playwright.config.ts

Konfigurasi tes browser: direktori tes, Chrome, timeout, artefak kegagalan dan startup/reuse server lokal.

Sumber: [playwright.config.ts](<../playwright.config.ts>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak memiliki deklarasi bernama yang memenuhi kategori audit. File tetap dijelaskan melalui entry point/configuration wiring.

### tests/cart.test.ts

Regresi merge/quantity/reprice, payload, storage scope, proyeksi editor dan alasan.

Sumber: [tests/cart.test.ts](<../tests/cart.test.ts>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring tes:** ditemukan oleh perintah test/test:integration/test:e2e sesuai lokasi dan konfigurasi. Angka lokal helper tidak menunjukkan jumlah eksekusi test runner.

#### `option` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L25; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `item` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L31; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 9 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `selection` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L39; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 6 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### tests/domain.test.ts

Regresi aturan uang, schema input, batas modifier dan transisi.

Sumber: [tests/domain.test.ts](<../tests/domain.test.ts>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring tes:** ditemukan oleh perintah test/test:integration/test:e2e sesuai lokasi dan konfigurasi. Angka lokal helper tidak menunjukkan jumlah eksekusi test runner.

Tidak memiliki deklarasi bernama yang memenuhi kategori audit. File tetap dijelaskan melalui entry point/configuration wiring.

### tests/e2e/workflow.spec.ts

Chrome E2E alur customer-kasir, retry respons terputus, draft antar meja, upload dan concurrent form edits.

Sumber: [tests/e2e/workflow.spec.ts](<../tests/e2e/workflow.spec.ts>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring tes:** ditemukan oleh perintah test/test:integration/test:e2e sesuai lokasi dan konfigurasi. Angka lokal helper tidak menunjukkan jumlah eksekusi test runner.

#### `uploadImageBuffer` â€” fungsi/arrow

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L6; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `isUploadResponse` â€” fungsi/arrow

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L8; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `loginOwner` â€” fungsi

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L11; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 6 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `addBreadAndSubmit` â€” fungsi

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L21; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `finishTakeaway` â€” fungsi

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L38; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `CreatedOrder` â€” tipe

Kontrak/type-checking; referensi tipe tidak sama dengan pemanggilan fungsi saat runtime. Definisi L84; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 2 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `releaseUpload` â€” fungsi/arrow

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L517; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 2 call, 0 new, 0 JSX, 0 tipe, 1 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### tests/formatting.test.ts

Memastikan batas hari dan jam menggunakan Asia/Jakarta, bukan timezone host.

Sumber: [tests/formatting.test.ts](<../tests/formatting.test.ts>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring tes:** ditemukan oleh perintah test/test:integration/test:e2e sesuai lokasi dan konfigurasi. Angka lokal helper tidak menunjukkan jumlah eksekusi test runner.

Tidak memiliki deklarasi bernama yang memenuhi kategori audit. File tetap dijelaskan melalui entry point/configuration wiring.

### tests/integration/demo-fixture.test.ts

Memverifikasi isi fixture, status transaksi dan rerun tanpa reset kredensial.

Sumber: [tests/integration/demo-fixture.test.ts](<../tests/integration/demo-fixture.test.ts>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring tes:** ditemukan oleh perintah test/test:integration/test:e2e sesuai lokasi dan konfigurasi. Angka lokal helper tidak menunjukkan jumlah eksekusi test runner.

Tidak memiliki deklarasi bernama yang memenuhi kategori audit. File tetap dijelaskan melalui entry point/configuration wiring.

### tests/integration/guest-identity.test.ts

Tes PostgreSQL nyata untuk expiry eksklusif dan lookup guest dalam transaksi.

Sumber: [tests/integration/guest-identity.test.ts](<../tests/integration/guest-identity.test.ts>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring tes:** ditemukan oleh perintah test/test:integration/test:e2e sesuai lokasi dan konfigurasi. Angka lokal helper tidak menunjukkan jumlah eksekusi test runner.

Tidak memiliki deklarasi bernama yang memenuhi kategori audit. File tetap dijelaskan melalui entry point/configuration wiring.

### tests/integration/staff-policy.test.ts

Race owner removal/demotion memakai PostgreSQL nyata dan transaksi serializable.

Sumber: [tests/integration/staff-policy.test.ts](<../tests/integration/staff-policy.test.ts>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring tes:** ditemukan oleh perintah test/test:integration/test:e2e sesuai lokasi dan konfigurasi. Angka lokal helper tidak menunjukkan jumlah eksekusi test runner.

Tidak memiliki deklarasi bernama yang memenuhi kategori audit. File tetap dijelaskan melalui entry point/configuration wiring.

### tests/integration/workflow.test.ts

Alur HTTP+PostgreSQL, isolasi guest/outlet, race order/bill/payment, printing, socket dan benchmark lokal.

Sumber: [tests/integration/workflow.test.ts](<../tests/integration/workflow.test.ts>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring tes:** ditemukan oleh perintah test/test:integration/test:e2e sesuai lokasi dan konfigurasi. Angka lokal helper tidak menunjukkan jumlah eksekusi test runner.

#### `databaseUrl` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L11; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `db` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L12; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 50 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `origin` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L13; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 5 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `base` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L14; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 4 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `server` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L15; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 4 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `staffCookie` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L16; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 17 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `kitchenCookie` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L17; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 4 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `outletId` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L18; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 23 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `tableId` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L19; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 5 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `tableToken` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L20; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 4 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `menuId` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L21; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `categoryId` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L22; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `otherItemId` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L23; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `foreignSessionId` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L24; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 3 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `guestA` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L25; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 11 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `guestB` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L26; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 6 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `sessionId` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L27; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 6 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `email` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L28; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 8 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `password` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L29; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 6 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `request` â€” fungsi

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L30; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 31 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `command` â€” fungsi/arrow

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L57; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 71 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `input` â€” fungsi/arrow

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L63; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 6 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `fresh` â€” fungsi

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L516; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `currentInput` â€” fungsi

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L533; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 5 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `change` â€” fungsi/arrow

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L927; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 5 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `p95` â€” fungsi/arrow

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L1180; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 3 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### tests/origins.test.ts

Memastikan allowlist localhost/LAN tidak menerima origin sembarang.

Sumber: [tests/origins.test.ts](<../tests/origins.test.ts>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring tes:** ditemukan oleh perintah test/test:integration/test:e2e sesuai lokasi dan konfigurasi. Angka lokal helper tidak menunjukkan jumlah eksekusi test runner.

Tidak memiliki deklarasi bernama yang memenuhi kategori audit. File tetap dijelaskan melalui entry point/configuration wiring.

### tests/policies.test.ts

Tes batas input, alasan, pilihan cetak dan keselarasan validator rate.

Sumber: [tests/policies.test.ts](<../tests/policies.test.ts>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring tes:** ditemukan oleh perintah test/test:integration/test:e2e sesuai lokasi dan konfigurasi. Angka lokal helper tidak menunjukkan jumlah eksekusi test runner.

Tidak memiliki deklarasi bernama yang memenuhi kategori audit. File tetap dijelaskan melalui entry point/configuration wiring.

### tests/selection.test.ts

Memastikan quote varian bersama menolak pilihan tidak valid dan menghitung tambahan.

Sumber: [tests/selection.test.ts](<../tests/selection.test.ts>). Pemakai simbol eksternal: **0 file produksi**, **0 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

**Wiring tes:** ditemukan oleh perintah test/test:integration/test:e2e sesuai lokasi dan konfigurasi. Angka lokal helper tidak menunjukkan jumlah eksekusi test runner.

#### `item` â€” konstanta

Definisi privat untuk implementasi modul; bukan API yang harus diimpor ulang. Definisi L4; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

### tests/support/database.ts

Resolver database tes dengan guard wajib nama berakhiran _test sebelum koneksi.

Sumber: [tests/support/database.ts](<../tests/support/database.ts>). Pemakai simbol eksternal: **0 file produksi**, **4 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [tests/integration/demo-fixture.test.ts](<../tests/integration/demo-fixture.test.ts>) L5: import.
- [tests/integration/guest-identity.test.ts](<../tests/integration/guest-identity.test.ts>) L7: import.
- [tests/integration/staff-policy.test.ts](<../tests/integration/staff-policy.test.ts>) L1: import.
- [tests/integration/workflow.test.ts](<../tests/integration/workflow.test.ts>) L3: import.

**Wiring harness:** helper diimpor oleh file tes; bukan entry test runner tersendiri.

#### `testDatabaseUrl` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L1; ekspor `testDatabaseUrl`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **4 file**; 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [tests/integration/demo-fixture.test.ts](<../tests/integration/demo-fixture.test.ts>) â€” tes; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L8.
- [tests/integration/guest-identity.test.ts](<../tests/integration/guest-identity.test.ts>) â€” tes; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L10.
- [tests/integration/staff-policy.test.ts](<../tests/integration/staff-policy.test.ts>) â€” tes; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L9.
- [tests/integration/workflow.test.ts](<../tests/integration/workflow.test.ts>) â€” tes; 1 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L11.

### tests/support/socket.ts

Helper koneksi socket dengan timeout/cleanup serta penantian event bounded untuk harness tes.

Sumber: [tests/support/socket.ts](<../tests/support/socket.ts>). Pemakai simbol eksternal: **0 file produksi**, **1 file tes**.

Operasi/referensi eksternal produksi: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Tes: 4 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Impor/re-export langsung ke file ini:

- [tests/integration/workflow.test.ts](<../tests/integration/workflow.test.ts>) L1: import.

**Wiring harness:** helper diimpor oleh file tes; bukan entry test runner tersendiri.

#### `connectSocket` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L3; ekspor `connectSocket`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **1 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [tests/integration/workflow.test.ts](<../tests/integration/workflow.test.ts>) â€” tes; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L1031, L1139.

#### `connectSocket.cleanup` â€” fungsi

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L5; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `connectSocket.connected` â€” fungsi

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L10; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 2 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `connectSocket.failed` â€” fungsi

Helper/callback di dalam modul pemilik; pemakaian lokal dan lintas file dibedakan pada hitungan. Definisi L14; helper/tipe privat.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 1 call, 0 new, 0 JSX, 0 tipe, 2 nilai.

Tidak ada referensi statis lintas file yang terdeteksi. Lihat pemakaian lokal dan wiring framework file ini; angka 0 tidak otomatis berarti kode mati.

#### `waitUntil` â€” fungsi

Definisi ekspor milik modul ini; dipakai oleh pemakai yang tercantum, tanpa menduplikasi definisinya. Definisi L28; ekspor `waitUntil`.

- Produksi eksternal: **0 file**; 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Tes eksternal: **1 file**; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai.
- Di file sendiri: 0 call, 0 new, 0 JSX, 0 tipe, 0 nilai.

Lokasi pemakaian:

- [tests/integration/workflow.test.ts](<../tests/integration/workflow.test.ts>) â€” tes; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai; L1035, L1168.

## 5. Inventaris satu per satu: konfigurasi, migrasi, aset dan dokumentasi

Untuk file non-modul, angka di bawah hanya referensi file yang dapat dibuktikan. Tidak ada konversi palsu dari konfigurasi menjadi jumlah call runtime.

### .dockerignore

Membatasi build context; khusus mengecualikan gambar runtime tanpa membuang src/uploads.

Lokasi: [.dockerignore](<../.dockerignore>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### .env.example

Nama variabel dan contoh setup development. Disalin operator ke .env, bukan sumber rahasia produksi.

Lokasi: [.env.example](<../.env.example>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### .env.production.example

Template variabel deployment dengan placeholder; bukan credential produksi.

Lokasi: [.env.production.example](<../.env.production.example>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### .github/workflows/ci.yml

Workflow remote untuk setup, migrasi, lint/typecheck/test/build/integration/browser; eksekusi remote tidak dihitung oleh audit statis.

Lokasi: [.github/workflows/ci.yml](<../.github/workflows/ci.yml>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### .gitignore

Mengecualikan dependency, build, rahasia environment, cache dan gambar runtime dari version control.

Lokasi: [.gitignore](<../.gitignore>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### Dockerfile

Build multi-stage bersama lalu target api/web; menjalankan aplikasi sebagai node dan menyiapkan penyimpanan gambar.

Lokasi: [Dockerfile](<../Dockerfile>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### IMPLEMENTATION_PLAN.md

Catatan milestone, hasil implementasi dan tautan audit lanjutan.

Lokasi: [IMPLEMENTATION_PLAN.md](<../IMPLEMENTATION_PLAN.md>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### README.md

Panduan setup, akun demo, struktur, pengujian dan batas operasional.

Lokasi: [README.md](<../README.md>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### apps/api/package.json

Manifest dependency dan perintah API, Prisma generate/migrate/seed, dev compiler dan start.

Lokasi: [apps/api/package.json](<../apps/api/package.json>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

Script yang didefinisikan: **8**. Ini jumlah definisi script, bukan jumlah eksekusi.

- `dev`: `pnpm build && concurrently -n compile,server "tsc --watch --preserveWatchOutput" "node --watch --env-file=../../.env dist/apps/api/src/main.js"`.
- `build`: `tsc -p tsconfig.json`.
- `start`: `node dist/apps/api/src/main.js`.
- `typecheck`: `tsc --noEmit`.
- `db:generate`: `node --env-file=../../.env node_modules/prisma/build/index.js generate`.
- `db:migrate`: `node --env-file=../../.env node_modules/prisma/build/index.js migrate deploy`.
- `db:seed`: `tsx --env-file=../../.env prisma/seed.ts`.
- `db:demo`: `tsx --env-file=../../.env prisma/demo.ts`.

### apps/api/prisma/migrations/20261203050554_initial/migration.sql

Membuat tabel, hubungan dan indeks awal.

Lokasi: [apps/api/prisma/migrations/20261203050554_initial/migration.sql](<../apps/api/prisma/migrations/20261203050554_initial/migration.sql>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

**Pemuat otomatis:** Prisma menemukan file migration.sql ini melalui direktori migrasi. Satu artefak terdaftar dalam urutan migrasi; berapa kali diterapkan pada database berbeda tidak dihitung audit ini.

### apps/api/prisma/migrations/20261203051240_ticket_snapshots/migration.sql

Menambah snapshot KOT dan tabel tiket koreksi.

Lokasi: [apps/api/prisma/migrations/20261203051240_ticket_snapshots/migration.sql](<../apps/api/prisma/migrations/20261203051240_ticket_snapshots/migration.sql>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

**Pemuat otomatis:** Prisma menemukan file migration.sql ini melalui direktori migrasi. Satu artefak terdaftar dalam urutan migrasi; berapa kali diterapkan pada database berbeda tidak dihitung audit ini.

### apps/api/prisma/migrations/20261203051741_branding_convenience/migration.sql

Menambah logo/convenience mode dan mendukung sesi yang dibuka otomatis secara eksplisit.

Lokasi: [apps/api/prisma/migrations/20261203051741_branding_convenience/migration.sql](<../apps/api/prisma/migrations/20261203051741_branding_convenience/migration.sql>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

**Pemuat otomatis:** Prisma menemukan file migration.sql ini melalui direktori migrasi. Satu artefak terdaftar dalam urutan migrasi; berapa kali diterapkan pada database berbeda tidak dihitung audit ini.

### apps/api/prisma/migrations/20261203060000_invariants/migration.sql

Constraint status/nominal dan unique index untuk sesi/tagihan aktif.

Lokasi: [apps/api/prisma/migrations/20261203060000_invariants/migration.sql](<../apps/api/prisma/migrations/20261203060000_invariants/migration.sql>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

**Pemuat otomatis:** Prisma menemukan file migration.sql ini melalui direktori migrasi. Satu artefak terdaftar dalam urutan migrasi; berapa kali diterapkan pada database berbeda tidak dihitung audit ini.

### apps/api/prisma/migrations/20261203061000_backfill_tickets/migration.sql

Mengisi snapshot tiket lama agar cetak berikutnya stabil.

Lokasi: [apps/api/prisma/migrations/20261203061000_backfill_tickets/migration.sql](<../apps/api/prisma/migrations/20261203061000_backfill_tickets/migration.sql>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

**Pemuat otomatis:** Prisma menemukan file migration.sql ini melalui direktori migrasi. Satu artefak terdaftar dalam urutan migrasi; berapa kali diterapkan pada database berbeda tidak dihitung audit ini.

### apps/api/prisma/migrations/20261203070000_query_indexes/migration.sql

Indeks relasi menu/modifier/guest/order/line untuk query operasional.

Lokasi: [apps/api/prisma/migrations/20261203070000_query_indexes/migration.sql](<../apps/api/prisma/migrations/20261203070000_query_indexes/migration.sql>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

**Pemuat otomatis:** Prisma menemukan file migration.sql ini melalui direktori migrasi. Satu artefak terdaftar dalam urutan migrasi; berapa kali diterapkan pada database berbeda tidak dihitung audit ini.

### apps/api/prisma/migrations/20261203071000_catalog_metadata/migration.sql

Urutan tampilan dan label diet/alergen pada menu.

Lokasi: [apps/api/prisma/migrations/20261203071000_catalog_metadata/migration.sql](<../apps/api/prisma/migrations/20261203071000_catalog_metadata/migration.sql>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

**Pemuat otomatis:** Prisma menemukan file migration.sql ini melalui direktori migrasi. Satu artefak terdaftar dalam urutan migrasi; berapa kali diterapkan pada database berbeda tidak dihitung audit ini.

### apps/api/prisma/migrations/20261203093000_flexible_ordering/migration.sql

Relasi meja opsional pada transaksi dan default pemesanan QR tanpa kode; data pesanan/histori tetap dipertahankan.

Lokasi: [apps/api/prisma/migrations/20261203093000_flexible_ordering/migration.sql](<../apps/api/prisma/migrations/20261203093000_flexible_ordering/migration.sql>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

**Pemuat otomatis:** Prisma menemukan file migration.sql ini melalui direktori migrasi. Satu artefak terdaftar dalam urutan migrasi; berapa kali diterapkan pada database berbeda tidak dihitung audit ini.

### apps/api/prisma/migrations/migration_lock.toml

Metadata provider migrasi Prisma.

Lokasi: [apps/api/prisma/migrations/migration_lock.toml](<../apps/api/prisma/migrations/migration_lock.toml>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### apps/api/prisma/schema.prisma

Satu schema database dan sumber Prisma Client; diproses generate/migrate, bukan diimpor sebagai fungsi.

Lokasi: [apps/api/prisma/schema.prisma](<../apps/api/prisma/schema.prisma>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### apps/api/tsconfig.json

Kompilasi Node16, metadata decorator NestJS dan incremental API.

Lokasi: [apps/api/tsconfig.json](<../apps/api/tsconfig.json>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### apps/web/AGENTS.md

Instruksi tooling Next.js untuk pengembangan; bukan kode aplikasi/runtime.

Lokasi: [apps/web/AGENTS.md](<../apps/web/AGENTS.md>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### apps/web/app/globals.css

Token visual dan style bersama, storefront/staf/modal/nampan/thermal serta aturan responsif.

Lokasi: [apps/web/app/globals.css](<../apps/web/app/globals.css>).

Referensi impor/aset langsung dari TS: **1 lokasi**, **1 file**. Pewarisan tsconfig: **0 file**.

- [apps/web/app/layout.tsx](<../apps/web/app/layout.tsx>) L2: import.

### apps/web/next-env.d.ts

Deklarasi dari tooling Next.js; bukan business logic yang ditulis ulang.

Lokasi: [apps/web/next-env.d.ts](<../apps/web/next-env.d.ts>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### apps/web/package.json

Manifest Next/React, dev/build/start dan typecheck web.

Lokasi: [apps/web/package.json](<../apps/web/package.json>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

Script yang didefinisikan: **4**. Ini jumlah definisi script, bukan jumlah eksekusi.

- `dev`: `next dev --port 3000`.
- `build`: `next build`.
- `start`: `next start --port 3000`.
- `typecheck`: `tsc --noEmit`.

### apps/web/public/pastry.svg

Ilustrasi SVG asli untuk hero/fallback dan input pembuatan gambar seed.

Lokasi: [apps/web/public/pastry.svg](<../apps/web/public/pastry.svg>).

Referensi impor/aset langsung dari TS: **3 lokasi**, **3 file**. Pewarisan tsconfig: **0 file**.

- [apps/api/prisma/demo-assets.ts](<../apps/api/prisma/demo-assets.ts>) L15: referensi aset.
- [apps/web/features/ordering/customer-menu.tsx](<../apps/web/features/ordering/customer-menu.tsx>) L137: referensi aset.
- [apps/web/lib/assets.ts](<../apps/web/lib/assets.ts>) L2: referensi aset.

**Pemuat otomatis:** 1 pemetaan aset publik Next.js pada `/pastry.svg`. Jumlah request/scan pengguna tidak tersedia dalam audit sumber.

### apps/web/public/qr-meja-01.png

Artefak QR Meja 01 demo pada alamat LAN saat dibuat; disajikan Next sebagai /qr-meja-01.png. Bukan komponen reusable atau bukti alamat jaringan tetap.

Lokasi: [apps/web/public/qr-meja-01.png](<../apps/web/public/qr-meja-01.png>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

**Pemuat otomatis:** 1 pemetaan aset publik Next.js pada `/qr-meja-01.png`. Jumlah request/scan pengguna tidak tersedia dalam audit sumber.

### apps/web/tsconfig.json

Kompilasi tipe JSX/Next.js dengan resolusi bundler.

Lokasi: [apps/web/tsconfig.json](<../apps/web/tsconfig.json>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### compose.postgres.yaml

Definisi umum PostgreSQL yang diwarisi Compose dev/production; password dan exposure tetap milik lingkungan masing-masing.

Lokasi: [compose.postgres.yaml](<../compose.postgres.yaml>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### compose.production.yaml

Template stack postgres/api/web/Nginx, environment dan persistent volumes. Bukan bukti deploy produksi.

Lokasi: [compose.production.yaml](<../compose.production.yaml>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### compose.yaml

PostgreSQL pengembangan, volume persisten dan healthcheck.

Lokasi: [compose.yaml](<../compose.yaml>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### docs/DRY_BACKLOG.md

Snapshot audit awal beserta status implementasi, keputusan kandidat opsional, dan hasil verifikasi refactor lanjutan.

Lokasi: [docs/DRY_BACKLOG.md](<../docs/DRY_BACKLOG.md>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### docs/architecture.md

Penjelasan arsitektur, sumber kebenaran, transaksi, real-time dan keamanan.

Lokasi: [docs/architecture.md](<../docs/architecture.md>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### docs/assets.md

Asal aset dan perbedaan ilustrasi dengan foto produk.

Lokasi: [docs/assets.md](<../docs/assets.md>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### docs/deployment.md

Panduan deployment, bootstrap, backup/restore, rollback dan insiden.

Lokasi: [docs/deployment.md](<../docs/deployment.md>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### docs/dry-refactor.md

Audit refactor, pemilik perilaku bersama dan hasil verifikasi.

Lokasi: [docs/dry-refactor.md](<../docs/dry-refactor.md>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### docs/flexible-ordering.md

Alur toko tanpa meja, QR sederhana, kode opt-in, handover dan integritas retry serta migrasi fleksibilitas pemesanan.

Lokasi: [docs/flexible-ordering.md](<../docs/flexible-ordering.md>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### docs/limitations.md

Batas implementasi dan readiness gates yang masih perlu diuji.

Lokasi: [docs/limitations.md](<../docs/limitations.md>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### docs/printer-setup.md

Panduan driver, lebar kertas, preview, hasil fisik dan ketidakpastian browser printing.

Lokasi: [docs/printer-setup.md](<../docs/printer-setup.md>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### docs/product-spec.md

Salinan spesifikasi pengguna; dokumen referensi, bukan kode executable/instruksi baru untuk audit ini.

Lokasi: [docs/product-spec.md](<../docs/product-spec.md>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### docs/testing.md

Baseline dan panduan pengujian, benchmark serta restore.

Lokasi: [docs/testing.md](<../docs/testing.md>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### eslint.config.mjs

Aturan lint proyek dan guard DRY untuk formatter, fetch, upload serta batas impor frontend.

Lokasi: [eslint.config.mjs](<../eslint.config.mjs>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### infra/nginx/default.conf

Reverse proxy web, API, upload dan upgrade Socket.IO untuk stack container.

Lokasi: [infra/nginx/default.conf](<../infra/nginx/default.conf>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### package.json

Manifest root: perintah workspace, build, test, lint, typecheck dan audit ini. Dibaca pnpm/npm; scripts bukan hitungan pemanggilan fungsi TS.

Lokasi: [package.json](<../package.json>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

Script yang didefinisikan: **12**. Ini jumlah definisi script, bukan jumlah eksekusi.

- `docs:reuse`: `node scripts/generate-reuse-report.mjs`.
- `dev`: `pnpm --filter @dineflow/contracts build && concurrently -n contracts,api,web "pnpm --filter @dineflow/contracts build --watch" "pnpm --filter @dineflow/api dev" "pnpm --filter @dineflow/web dev"`.
- `build`: `pnpm --filter @dineflow/contracts build && pnpm --filter @dineflow/api build && pnpm --filter @dineflow/web build`.
- `typecheck`: `tsc --noEmit && pnpm -r typecheck`.
- `lint`: `eslint .`.
- `test`: `tsx --test tests/*.test.ts`.
- `db:generate`: `pnpm --filter @dineflow/api db:generate`.
- `db:migrate`: `pnpm --filter @dineflow/api db:migrate`.
- `db:seed`: `pnpm --filter @dineflow/api db:seed`.
- `test:integration`: `tsx --test tests/integration/*.test.ts`.
- `test:e2e`: `playwright test`.
- `db:demo`: `pnpm --filter @dineflow/contracts build && pnpm --filter @dineflow/api db:demo`.

### packages/contracts/package.json

Menetapkan pintu main/types @dineflow/contracts dan perintah build/typecheck.

Lokasi: [packages/contracts/package.json](<../packages/contracts/package.json>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

Script yang didefinisikan: **2**. Ini jumlah definisi script, bukan jumlah eksekusi.

- `typecheck`: `tsc --noEmit`.
- `build`: `tsc --noEmit false --module Node16 --moduleResolution Node16 --outDir dist`.

### packages/contracts/src/defaults.json

Data prefix API, locale, currency dan timezone bersama; dapat dibaca generator Node tanpa build aplikasi.

Lokasi: [packages/contracts/src/defaults.json](<../packages/contracts/src/defaults.json>).

Referensi impor/aset langsung dari TS: **2 lokasi**, **2 file**. Pewarisan tsconfig: **0 file**.

- [packages/contracts/src/formatting.ts](<../packages/contracts/src/formatting.ts>) L1: import.
- [packages/contracts/src/protocol.ts](<../packages/contracts/src/protocol.ts>) L1: import.

### packages/contracts/tsconfig.json

Pemeriksaan/kompilasi kontrak bersama; build mengoverride opsi emit dari script package.

Lokasi: [packages/contracts/tsconfig.json](<../packages/contracts/tsconfig.json>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### pnpm-lock.yaml

Versi dependency yang terkunci; dibaca instalasi pnpm/frozen-lockfile, bukan implementasi aplikasi baru.

Lokasi: [pnpm-lock.yaml](<../pnpm-lock.yaml>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### pnpm-workspace.yaml

Mendaftarkan apps/* dan packages/* serta daftar build dependency yang diizinkan.

Lokasi: [pnpm-workspace.yaml](<../pnpm-workspace.yaml>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

### scripts/generate-reuse-report.mjs

Generator laporan ini: TypeScript TypeChecker, analisis referensi/alias, dan inventaris non-modul. Tidak menjalankan operasi bisnis atau membaca .env pribadi.

Lokasi: [scripts/generate-reuse-report.mjs](<../scripts/generate-reuse-report.mjs>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

**Pemakaian:** dijalankan melalui perintah Node di awal laporan atau script package `docs:reuse`. Ini alat dokumentasi; 0 impor TS bukan kode aplikasi yang tidak terpakai.

### tsconfig.base.json

Opsi TypeScript bersama yang diwarisi konfigurasi root dan workspace.

Lokasi: [tsconfig.base.json](<../tsconfig.base.json>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **4 file**.

- [apps/api/tsconfig.json](<../apps/api/tsconfig.json>): properti `extends`.
- [apps/web/tsconfig.json](<../apps/web/tsconfig.json>): properti `extends`.
- [packages/contracts/tsconfig.json](<../packages/contracts/tsconfig.json>): properti `extends`.
- [tsconfig.json](<../tsconfig.json>): properti `extends`.

### tsconfig.json

Pemeriksaan tipe tests/config root; mewarisi tsconfig.base.json.

Lokasi: [tsconfig.json](<../tsconfig.json>).

Referensi impor/aset langsung dari TS: **0 lokasi**, **0 file**. Pewarisan tsconfig: **0 file**.

## 6. Contoh reuse penting dari hasil audit

- **totals**: 2 file produksi; 2 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Menghitung biaya integer, pembulatan service/pajak dan total; server menjadi otoritas final.
- **quoteSelection**: 4 file produksi; 5 call, 0 new, 0 JSX, 1 tipe, 0 nilai. Memeriksa min/max, duplikat, ketersediaan dan kepemilikan opsi lalu menghitung harga unit.
- **Commands.run**: 3 file produksi; 9 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Mengklaim idempotency key, memeriksa hash dan menyimpan hasil bersama efek transaksi.
- **Database.serial**: 4 file produksi; 13 call, 0 new, 0 JSX, 0 tipe, 0 nilai. Menjalankan transaksi SERIALIZABLE dengan retry konflik/backoff.
- **AmountSummary**: 3 file produksi; 0 call, 0 new, 3 JSX, 0 tipe, 0 nilai. Baris biaya bersama untuk estimasi, bill dan thermal; nilai diterima dari caller.
- **ImageUploadField**: 2 file produksi; 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai. Mengambil file, menjalankan transport bersama dan mengirim key ke editor.
- **CatalogOrder**: 2 file produksi; 0 call, 0 new, 2 JSX, 0 tipe, 0 nilai. Composer yang sama dipakai storefront customer dan pemesanan manual kasir.
- **StaffShell**: 3 file produksi; 0 call, 0 new, 3 JSX, 0 tipe, 0 nilai. Identitas, navigasi capability dan logout untuk layout staf.

## 7. Batas interpretasi dan cara memperbarui

- Angka adalah snapshot. Setelah kode dipindah/diubah, regenerasikan laporan; baris dan pemakai dapat berubah.
- Pemanggilan dinamis lewat router, dependency injection, return callback, refleksi, script shell dan request eksternal tidak seluruhnya dapat dihitung sebagai direct call. Laporan menunjukkan callback/metadata dan wiring yang diketahui tanpa mengarang frekuensi eksekusi.
- Generic/inferred type tertentu dapat menyamarkan target referensi. Ini audit struktur sumber menggunakan compiler, bukan profiling atau jaminan analisis dinamis lengkap.
- Komponen yang digunakan satu kali tetap bisa menjadi pemisahan tanggung jawab yang baik. Reuse banyak bukan satu-satunya ukuran kualitas.
- Tipe, nilai policy, call dan JSX tidak disamakan. Impor melalui barrel tidak dihitung dua kali sebagai implementasi baru.
- Guard outlet, langkah transaksi finansial dan struktur layar/thermal yang berbeda sengaja tetap eksplisit; tidak dijadikan satu fungsi generik hanya agar teks terlihat lebih pendek.
- Menjalankan generator hanya membaca sumber dan menulis Markdown ini. Ia tidak menjalankan tes, transaksi, seed, migrasi atau deployment. Hasil pengujian terpisah berada di dry-refactor.md/testing.md.
