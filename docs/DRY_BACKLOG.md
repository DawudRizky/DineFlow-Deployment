# Daftar backlog DRY DineFlow

Tanggal audit: **3 Desember 2026, Asia/Jakarta**.

## Status implementasi lanjutan

Perubahan fitur berikutnya menyederhanakan QR dan menambah takeaway tanpa meja melalui modul bersama, bukan order engine kedua. Lihat [pemesanan fleksibel](flexible-ordering.md). Hasil terbaru: 17 unit, 21 integration dan 5 tes browser lulus; catatan verifikasi refactor sebelumnya di bawah tetap menjadi riwayat tahap itu.

Refactor mulai diterapkan setelah audit. Daftar di bawah tetap merupakan snapshot lokasi sebelum refactor; nomor baris dapat bergeser.

- **D01–D28 selesai diterapkan** untuk temuan terkonfirmasi pada snapshot audit ini.
- **20 kandidat opsional diterapkan**: O01–O05, O08–O16, O19–O22, O25, O28.
- **8 kandidat sengaja dipertahankan** setelah ditinjau: O06, O07, O17, O18, O23, O24, O26, O27. Alasan per item tercatat di bawah; ini keputusan scope, bukan klaim bahwa seluruh teks berulang harus dihapus.
- Verifikasi lanjutan: lint, typecheck, build produksi, 16 tes unit, 20 tes integrasi PostgreSQL dan 2 tes Chrome E2E lulus. Compose dev/production valid; `docker build --check` tanpa peringatan. Tidak menjalankan deployment, pembayaran nyata, printer fisik, atau full image build pada tahap lanjutan ini.
- Benchmark lokal pada run integrasi ini: menu P95 23 ms, submit P95 2.215 ms, event visibility P95 2.447 ms, duplikasi order 0. Lulusnya invariant tes tidak berarti target visibilitas 2 detik sudah tercapai.

### Implementasi per kelompok

| Item | Implementasi akhir |
|---|---|
| D01 | `auth/guest-identity.ts` dipakai join/reuse, HTTP dan socket; token tepat pada waktu expiry sudah tidak berlaku. Syarat sesi OPEN tetap khusus pemesanan. Tes PostgreSQL mencakup sebelum/tepat/sesudah expiry, token hilang/salah, dan transaction client. |
| D02 | `printOutcomeOptions` memiliki pasangan value/label, tipe dan daftar outcome diturunkan darinya; schema, service, dan UI membaca sumber tersebut. |
| D03–D04 | `voidedOrderStatuses`/`isVoidedOrder` dan `isNonVoidBill` dibagi oleh filter API/FE sesuai konsep masing-masing. |
| D05 | UI menilai alasan melalui `reasonTextSchema`, termasuk trim dan batas panjang; server tetap memvalidasi. |
| D06–D11 | Batas menu, password staf, meja, footer, reference dan kode join berada di contracts/policies serta dipakai schema/form/generator yang terkait. Kode yang dihasilkan tetap 6 digit, rentang penerimaan tetap 4–12. Bootstrap owner tetap 16+. |
| D12–D16 | Durasi join, informasi gambar, fallback menu, rate maksimum, pilihan theme/paper width diturunkan dari policy/metadata bersama. |
| D17 | `defaults.json`/`protocol.ts` menjadi sumber prefix; server, middleware, FE, generator dan healthcheck mengikutinya. Generator membaca JSON sumber tanpa mengharuskan build aplikasi. |
| D18–D20 | Resolver upload, primitive token seed, dan metadata demo dengan key stabil dipakai bersama. Nama/data ilustrasi serta urutan file demo tetap dipertahankan. |
| D21–D22 | Ukuran sidebar berupa CSS variable per breakpoint; rewrite membaca satu upstream. |
| D23–D26 | Docker memakai common OS base; Compose mewarisi PostgreSQL umum; pnpm mengikuti packageManager; dependency yang dipakai lintas package memiliki catalog workspace dan lockfile yang konsisten. CI PostgreSQL tetap deklaratif tersendiri sesuai lingkungannya. |
| D27–D28 | Guard DB tes `_test` terpusat dan Origin request E2E diturunkan dari URL browser. |

### Keputusan kandidat opsional

| Item | Keputusan |
|---|---|
| O01–O05 | Diterapkan: command status bertipe, BasisPointsField, DTO print union tanpa harga pada KOT, factory draft staf, dan builder URL dokumen. Orkestrasi serta izin server tetap terpisah. |
| O06 | Dipertahankan: teks item pada thermal, layar dan cart mempunyai prefix, separator dan susunan berbeda; renderer layar sudah memakai LineItems bersama. |
| O07 | Dipertahankan: useResource/useAction dan primitive loading/error sudah reusable; editor draft dan halaman guest memiliki state boundary berbeda. |
| O08–O09 | Diterapkan: reset review lokal serta token warna semantic. |
| O10–O16 | Diterapkan: normalisasi email, room, cookie, writer audit upload, snapshot JSON, action order lokal dan request ID header. Tidak mengubah filesystem menjadi seolah transaksi DB atomik. |
| O17 | Dipertahankan: pemeriksaan APP_ORIGIN saat startup dan allowlist request memiliki cakupan serta kegagalan yang berbeda; predicate trust request/socket sudah dibagi. |
| O18 | Dipertahankan: fixture owner-race, alur API dan benchmark sengaja memperlihatkan data/setup berbeda. Guard koneksi DB sudah dibagi melalui D27. |
| O19–O22 | Diterapkan: fixture gambar/predicate upload browser, helper koneksi/wait socket, tanggal setup laporan serta timezone generator dari defaults bersama. Expected value tes tetap independen. |
| O23 | Dipertahankan: program compiler audit sengaja menyatukan backend/frontend, berbeda dari satu konfigurasi build workspace. |
| O24 | Dipertahankan: CI dan Docker sama-sama memilih Node 24 dengan format konfigurasi berbeda. Docker kini hanya memiliki satu base Node; tidak menambah generator konfigurasi runtime demi dua deklarasi lintas tooling. |
| O25 | Diterapkan: proyeksi metadata quote bersama, dengan perilaku image saat reprice dipertahankan. |
| O26–O27 | Dipertahankan: brand/heading/statistik bersifat presentasi dan konteksnya berbeda; komponen akses serta algoritme utama sudah dibagi. Tidak membuat UI framework generik untuk mengurangi beberapa baris markup. |
| O28 | Diterapkan: predicate kuantitas menggunakan schema quantity bersama. |

### Catatan konsistensi

- F1: variabel timezone/currency yang tidak dikonsumsi dihapus dari `.env.example`; aplikasi tetap fixed Jakarta/IDR dan `.env` pribadi tidak diedit.
- F2: timezone IANA dan offset tetap fixed Jakarta; dukungan multi-timezone bukan bagian refactor ini.
- F3: form modifier kini membaca batas nama/harga opsi dari policy yang dipakai schema.
- F4: batas string label gabungan 480 dihapus; daftar label tetap divalidasi berdasarkan jumlah dan panjang tiap label oleh schema yang sama.

Bagian di bawah adalah **arsip temuan audit sebelum implementasi**. Judul kolom dan nomor baris menggambarkan snapshot awal, sedangkan status terkini mengacu pada bagian implementasi di atas. Tidak ada migrasi database dalam refactor ini.

Ringkasan: **28 temuan terkonfirmasi (D01–D28), 28 kandidat opsional (O01–O28), dan 4 catatan konsistensi**. Jumlah ini adalah kelompok pekerjaan, bukan jumlah baris/file duplikat. Temuan yang menyentuh FE dan BE hanya dihitung satu kali.

## Cara membaca

- **D**: pengulangan pengetahuan/implementasi yang terkonfirmasi pada lokasi yang disebutkan. Ini daftar peluang DRY, bukan pernyataan bahwa setiap item menyebabkan bug.
- **O**: kandidat refactor opsional. Ada kemiripan yang nyata, tetapi keputusan abstraksi perlu mempertimbangkan tujuan masing-masing pemakai.
- **P1**: konsistensi identitas/akses; dahulukan dan verifikasi dengan tes yang relevan.
- **P2**: aturan bisnis, schema, validasi, atau informasi pengguna yang perlu berubah bersama.
- **P3**: konfigurasi, tooling, fixture, dan perapian dengan dampak langsung lebih kecil.
- Nomor `L` adalah baris sumber saat audit, bukan jumlah pemakaian runtime. Satu item dapat memiliki beberapa lokasi dalam satu file.
- Sepuluh temuan pada percakapan sebelumnya digabung dan diperinci di sini; jangan menjumlahkan kedua daftar sebagai temuan yang semuanya berbeda.

Seluruh sumber TS/TSX proyek saat audit diperiksa: **43 file web, 28 file API, 3 script Prisma, 9 file contracts, 8 file tes, dan 1 konfigurasi Playwright**. CSS, generator laporan, manifest, tsconfig, Docker, Compose, Nginx, CI, dan contoh environment juga diperiksa. Inventaris ada di akhir dokumen.

Ini daftar lengkap **temuan dari cakupan audit tersebut**, bukan bukti matematis bahwa tidak mungkin ada duplikasi semantik lain. Dependensi pihak ketiga, output build, cache, gambar runtime, `.env` pribadi, dan isi gambar tidak menjadi sasaran refactor.

## A. Aturan lintas frontend, backend, dan contracts

| ID | Prioritas | Yang belum DRY | Lokasi saat audit | Sumber bersama yang disarankan / batas perubahan |
|---|---|---|---|---|
| D01 | P1 | Lookup token guest dan penentuan kedaluwarsa ditulis pada jalur join/reuse, HTTP, dan socket. Perbandingan `< now` dan `> now` juga berbeda pada batas waktunya. | [tables.service.ts](<../apps/api/src/tables/tables.service.ts>) L124–134, L173–188; [realtime.ts](<../apps/api/src/realtime/realtime.ts>) L34–42. | Resolver identitas guest bersama yang dapat memakai DB/transaction client dan waktu. Respons exception HTTP serta disconnect socket tetap di adaptor masing-masing; syarat sesi `OPEN` tetap khusus pemesanan. |
| D02 | P2 | Pilihan hasil cetak `CONFIRMED`, `UNKNOWN`, `FAILED` didefinisikan ulang. UI juga memasangkan value/label lewat dua array berdasarkan indeks. | [printing.controller.ts](<../apps/api/src/printing/printing.controller.ts>) L44; [printing.service.ts](<../apps/api/src/printing/printing.service.ts>) L67; [halaman cetak](<../apps/web/app/print/[type]/[id]/page.tsx>) L84, L98. | `printOutcomes`, tipe, schema, dan metadata value/label. Urutan tombol boleh berbeda secara sengaja. Bedakan outcome yang dapat dikirim dari status lain seperti `REQUESTED`/`UNPRINTED`. |
| D03 | P2 | Definisi order void/non-fulfillment `REJECTED` dan `CANCELLED` diulang pada beberapa filter. | [policies.ts](<../packages/contracts/src/policies.ts>) L40–41; [workflow.ts](<../packages/contracts/src/workflow.ts>) L53, L60; [admin.service.ts](<../apps/api/src/admin/admin.service.ts>) L270; [halaman cetak](<../apps/web/app/print/[type]/[id]/page.tsx>) L133. | Daftar `voidedOrderStatuses` sebagai sumber predicate, filter Prisma, dan pengecualian fulfillment. Graf transisi tetap eksplisit; tidak perlu menghapus seluruh literal status dari setiap command. |
| D04 | P2 | Predikat keberadaan bill yang bukan `VOID` diulang untuk menolak bill kedua, menolak pembatalan order, dan memilih bill di UI. | [billing.service.ts](<../apps/api/src/billing/billing.service.ts>) L40; [orders.service.ts](<../apps/api/src/orders/orders.service.ts>) L198; [detail sesi](<../apps/web/app/pos/tables/[id]/page.tsx>) L43. | Predicate bernama untuk bill non-VOID. Jangan menyamakannya dengan aturan bill belum lunas, sudah lunas, atau sesi boleh ditutup. |
| D05 | P2 | UI memeriksa `reason.length`, sedangkan schema alasan memakai `trim()` dan batas min/max. Aturan yang sama memiliki dua implementasi; spasi bisa membuat tombol aktif lalu ditolak server. | [order-card.tsx](<../apps/web/features/pos/order-card.tsx>) L86; [detail sesi](<../apps/web/app/pos/tables/[id]/page.tsx>) L137, L159, L285; [schemas.ts](<../packages/contracts/src/schemas.ts>) L6–11. | Derivasikan kelayakan alasan dari `reasonTextSchema.safeParse(...)` atau helper yang memakai schema itu. Validasi server tetap berjalan. |
| D06 | P2 | Batas harga menu `10.000.000`, urutan `10000`, dan deskripsi `500` disalin dari schema ke form. | [schemas.ts](<../packages/contracts/src/schemas.ts>) L100–104; [menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) L92, L114, L133. | Policy batas menu atau metadata batas dari schema yang sama untuk atribut form dan schema API. Jangan menyatukan batas urutan dengan rate/pagination hanya karena sama-sama bernilai `10000`. |
| D07 | P2 | Minimal password staf `12` disalin ke atribut form, petunjuk UI, dan pemeriksaan password demo. | [schemas.ts](<../packages/contracts/src/schemas.ts>) L120; [staf admin](<../apps/web/app/admin/staff/page.tsx>) L30, L71; [seed.ts](<../apps/api/prisma/seed.ts>) L12. | Kebijakan password staf; form dan pesan mengikuti kebijakan. Password bootstrap owner `16+` mempunyai konteks berbeda dan tidak otomatis diturunkan ke `12`. Putuskan dahulu apakah demo harus mengikuti kebijakan staf yang sama. |
| D08 | P2 | Batas label meja `40` ditulis lagi pada form. | [schemas.ts](<../packages/contracts/src/schemas.ts>) L113; [meja admin](<../apps/web/app/admin/tables/page.tsx>) L59. | Batas field meja bersama untuk schema dan `maxLength`. |
| D09 | P2 | Batas footer struk `200` ditulis lagi pada form. | [schemas.ts](<../packages/contracts/src/schemas.ts>) L131; [settings](<../apps/web/app/admin/settings/page.tsx>) L119. | Batas footer bersama untuk schema dan `maxLength`. |
| D10 | P2 | Batas referensi pembayaran `120` ditulis lagi pada form. | [schemas.ts](<../packages/contracts/src/schemas.ts>) L60; [detail sesi](<../apps/web/app/pos/tables/[id]/page.tsx>) L247. | Batas referensi bersama. Jangan mencampurnya dengan batas string lain yang kebetulan sama. |
| D11 | P2 | Batas panjang kode join `12` ditulis lagi pada form; informasi kode `6 digit` juga terkait dengan generator. | [schemas.ts](<../packages/contracts/src/schemas.ts>) L24; [menu customer](<../apps/web/app/m/[slug]/t/[token]/page.tsx>) L119–120; [credentials.ts](<../apps/api/src/core/credentials.ts>) L8. | Jadikan batas input dan panjang kode yang dihasilkan sebagai policy yang jelas. **Keduanya bukan otomatis angka yang sama**: schema saat ini menerima rentang 4–12, generator menghasilkan 6 digit. |
| D12 | P2 | Teks masa berlaku kode meja `12 jam` ditulis langsung, sementara daftar meja sudah membaca policy. | [detail sesi](<../apps/web/app/pos/tables/[id]/page.tsx>) L95–96; [daftar meja](<../apps/web/app/pos/tables/page.tsx>) L36; [policies.ts](<../packages/contracts/src/policies.ts>) L24. | Bentuk label durasi dari `sessionLifetimes.joinCode`; bila dibutuhkan, satu formatter durasi untuk kedua layar. |
| D13 | P2 | Informasi batas/format upload ditulis ulang: `5 MB` di foto, `PNG/JPEG/WebP` di logo, dan `20 megapiksel` serta format di error server. | [menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>) L101; [settings](<../apps/web/app/admin/settings/page.tsx>) L160; [uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>) L53; [policies.ts](<../packages/contracts/src/policies.ts>) L26–33. | Turunkan label ukuran, format, dan batas pixel dari `imageUploadPolicy`. Kalimat konteks foto/logo boleh berbeda. Tetap validasi isi gambar di server. |
| D14 | P2 | Konstruksi URL gambar menu beserta fallback menyalin helper yang sudah tersedia. | [catalog-order.tsx](<../apps/web/features/ordering/catalog-order.tsx>) L72–77; [assets.ts](<../apps/web/lib/assets.ts>) L1–2. | Pakai `menuImageUrl(item.imageKey)` seperti pemakai lain. Logo dan hero belum tentu memakai fallback menu yang sama. |
| D15 | P2 | Maksimum service/tax rate `10000` bps diulang pada perhitungan, schema, dan batas UI 100 persen. | [money.ts](<../packages/contracts/src/money.ts>) L12–13; [schemas.ts](<../packages/contracts/src/schemas.ts>) L127–128; [settings](<../apps/web/app/admin/settings/page.tsx>) L78, L93. | Satu batas bisnis `maxRateBps` dan schema rate. Bedakan batas maksimum dengan pembagi matematika basis point `10000` dan pembulatan `5000`. |
| D16 | P3 | Pilihan theme `forest/caramel` dan paper width `58/80` didefinisikan di schema sekaligus opsi/cast UI. | [schemas.ts](<../packages/contracts/src/schemas.ts>) L130, L132; [settings](<../apps/web/app/admin/settings/page.tsx>) L69–70, L109–114. | Daftar opsi/metadata bersama untuk schema dan select. CSS tiap theme dan ukuran printer tetap mempunyai implementasi masing-masing. |
| D17 | P3 | Prefix protokol `/api/v1` harus diselaraskan secara manual pada server, transport FE, generator endpoint, dan healthcheck. | [main.ts](<../apps/api/src/main.ts>) L31, L52, L55; [api.ts](<../apps/web/lib/api.ts>) L15; [generator laporan](<../scripts/generate-reuse-report.mjs>) L359; [Compose production](<../compose.production.yaml>) L31. | Konstanta prefix ringan untuk kode; tooling/healthcheck memakai konfigurasi atau pemeriksaan konsistensi. Bukan keharusan membangun satu abstraksi besar untuk seluruh endpoint. |

## B. Backend dan seed

| ID | Prioritas | Yang belum DRY | Lokasi saat audit | Sumber bersama yang disarankan / batas perubahan |
|---|---|---|---|---|
| D18 | P2 | Resolver direktori upload `resolve(process.env.UPLOAD_DIR ?? "./uploads")` disalin. | [main.ts](<../apps/api/src/main.ts>) L56; [uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>) L56; [demo-assets.ts](<../apps/api/prisma/demo-assets.ts>) L31. | Helper konfigurasi storage backend. Path filesystem server tidak perlu menjadi kontrak publik frontend. |
| D19 | P3 | Generator token meja pada seed menyalin algoritme produksi. | [seed.ts](<../apps/api/prisma/seed.ts>) L131; [commands.ts](<../apps/api/src/core/commands.ts>) L9; pemakai produksi [admin.service.ts](<../apps/api/src/admin/admin.service.ts>) L116, L119. | Pakai `token()` atau pisahkan primitive token ke modul ringan yang bisa dipakai seed dan runtime. |
| D20 | P3 | Enam identitas menu demo ditulis sebagai nama tampilan pada daftar menu sekaligus key peta ilustrasi. Hubungan `images[name]` bergantung pada penulisan nama yang sama. | [seed.ts](<../apps/api/prisma/seed.ts>) L57–96; [demo-assets.ts](<../apps/api/prisma/demo-assets.ts>) L17–29. | Fixture demo dengan ID/key stabil dan tipe, dipakai daftar data serta generator aset. Nama tampilan tetap data yang dapat diganti. |

## C. Frontend CSS dan konfigurasi/tooling

| ID | Prioritas | Yang belum DRY | Lokasi saat audit | Sumber bersama yang disarankan / batas perubahan |
|---|---|---|---|---|
| D21 | P3 | Lebar sidebar harus sama dengan margin dan pengurangan lebar konten; `235px` dan versi responsif `200px` masing-masing ditulis tiga kali. | [globals.css](<../apps/web/app/globals.css>) L997, L1067–1068, L1485, L1493–1494. | Satu CSS custom property `--sidebar-width` dengan override breakpoint. Pertahankan perilaku layout mobile. |
| D22 | P3 | Pembacaan `API_INTERNAL_URL` dan fallback upstream disalin pada tiga rewrite. | [next.config.ts](<../apps/web/next.config.ts>) L8, L12, L16. | Satu konstanta lokal `apiInternalUrl`; tiga path rewrite tetap dibedakan. |
| D23 | P3 | Setup paket OS OpenSSL dan CA identik di stage build/runtime. | [Dockerfile](<../Dockerfile>) L1–2, L14–15. | Base stage Node + paket OS bersama. Pertahankan pemisahan build/runtime dan user non-root. |
| D24 | P3 | Definisi PostgreSQL umum dev/production diulang: image, nama DB/user, volume, healthcheck. CI mendeklarasikan konfigurasi serupa. | [Compose dev](<../compose.yaml>) L3–14; [Compose production](<../compose.production.yaml>) L3–13; [CI](<../.github/workflows/ci.yml>) L8–16. | Common Compose base dengan override dev/production, bila mengurangi beban pemeliharaan. Password wajib production dan port khusus dev harus tetap berbeda. Deklarasi CI boleh independen bila pemusatan justru menyulitkan. |
| D25 | P3 | Versi pnpm menjadi satu kebijakan yang ditulis di tiga tempat. | [package.json](<../package.json>) L4; [Dockerfile](<../Dockerfile>) L3; [CI](<../.github/workflows/ci.yml>) L23. | `packageManager` sebagai otoritas versi; installer CI/container mengikuti nilai tersebut. |
| D26 | P3 | Constraint versi dependency yang sama di beberapa manifest harus dirawat bersama, sebagian memakai exact/range berbeda. | [manifest root](<../package.json>), [manifest API](<../apps/api/package.json>), [manifest web](<../apps/web/package.json>), [manifest contracts](<../packages/contracts/package.json>). Contoh: Prisma, Argon2, Zod, socket.io-client. | Kebijakan versi workspace/catalog bersama. Tetap deklarasikan dependency pada package yang memerlukannya. Perbedaan constraint bukan bukti bahwa versi yang terpasang pasti berbeda. |

## D. Test harness

| ID | Prioritas | Yang belum DRY | Lokasi saat audit | Sumber bersama yang disarankan / batas perubahan |
|---|---|---|---|---|
| D27 | P2 | Pemilihan URL database integration dan guard nama database `_test` ditulis ulang. | [workflow integration](<../tests/integration/workflow.test.ts>) L8–12; [staff policy integration](<../tests/integration/staff-policy.test.ts>) L8–12. | Helper `testDatabaseUrl()` untuk environment, fallback dan penolakan DB non-test. Tetap jalankan guard sebelum setiap koneksi. |
| D28 | P3 | Origin browser pada request mutasi/cleanup E2E ditulis langsung beberapa kali dan terpisah dari konfigurasi `baseURL`. | [workflow E2E](<../tests/e2e/workflow.spec.ts>) L216, L226, L286; [playwright.config.ts](<../playwright.config.ts>) L7. | Derivasikan origin dari `baseURL`/URL halaman melalui helper test. Tetap sertakan header Origin agar proteksi server diuji dengan benar. |

## E. Kandidat opsional — tentukan manfaatnya sebelum membuat abstraksi

Item berikut mempunyai kemiripan nyata, tetapi **bukan semuanya kewajiban refactor**. Hindari membuat helper generik yang lebih sulit dipahami daripada dua operasi pendek yang berbeda.

| ID | Area | Lokasi saat audit | Kandidat dan batasnya |
|---|---|---|---|
| O01 | FE, mutation status | [order-card.tsx](<../apps/web/features/pos/order-card.tsx>) L33–40; [detail sesi](<../apps/web/app/pos/tables/[id]/page.tsx>) L44–51. | Helper perintah status bertipe untuk pembentukan payload `{status, reason?}`. Endpoint kitchen/POS dan pembatasan statusnya tetap berbeda. |
| O02 | FE, input biaya/pajak | [settings](<../apps/web/app/admin/settings/page.tsx>) L73–100. | `BasisPointsField` atau helper konversi persen ↔ bps untuk kedua field. Jangan mengubah pembulatan/satuan penyimpanan secara tidak sengaja. |
| O03 | FE/contracts, DTO cetak | [halaman cetak](<../apps/web/app/print/[type]/[id]/page.tsx>) L14–38; [money.ts](<../packages/contracts/src/money.ts>) `Amounts`; [models.ts](<../packages/contracts/src/models.ts>) `Bill.payment`. | DTO dokumen cetak bertipe union: KOT tanpa harga, bill/receipt dengan `Amounts` dan payment snapshot yang tepat. Jangan memaksa semua dokumen mewarisi `OrderLine` berharga atau seluruh `Bill`. |
| O04 | FE, default draft staf | [staf admin](<../apps/web/app/admin/staff/page.tsx>) L18–23, L47. | Factory default draft untuk inisialisasi dan reset form, bila bentuk draft sering berubah. Jangan membuat satu object mutable bersama. |
| O05 | FE, tautan dokumen | [order-documents.tsx](<../apps/web/components/order-documents.tsx>) L8–46; [detail sesi](<../apps/web/app/pos/tables/[id]/page.tsx>) L184/L192; [transactions](<../apps/web/app/pos/transactions/page.tsx>) L69. | Builder URL/`PrintDocumentLink` atau komponen kecil untuk tautan tiket + peringatan. Tiket biasa, pembatalan, bill, dan receipt mempunyai syarat, warna, label, dan pesan berbeda yang harus dipertahankan. |
| O06 | FE, ringkasan modifier/catatan | [line-items.tsx](<../apps/web/components/line-items.tsx>); [halaman cetak](<../apps/web/app/print/[type]/[id]/page.tsx>); [cart-tray.tsx](<../apps/web/features/ordering/cart-tray.tsx>). | Helper teks hanya jika aturan penggabungan modifier/catatan memang perlu sama. Layout layar, cart, dan thermal tidak otomatis menjadi satu komponen. |
| O07 | FE, batas resource loading/error | [settings](<../apps/web/app/admin/settings/page.tsx>); [detail sesi](<../apps/web/app/pos/tables/[id]/page.tsx>); [halaman cetak](<../apps/web/app/print/[type]/[id]/page.tsx>); halaman customer. | Wrapper resource state hanya bila memang ingin satu perilaku. Loading draft editor, halaman guest yang gagal, dan background refresh punya kebutuhan berbeda. `useResource`/`Loading`/`ErrorMessage` sudah reusable. |
| O08 | FE, reset review cart | [use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>) L43–44, L58–59, L72–73. | Helper lokal untuk reset pasangan `review` dan `priceReviewed`, jika keduanya memang selalu berubah bersama pada titik itu. Tidak perlu hook/framework baru. |
| O09 | FE/CSS, token warna | [globals.css](<../apps/web/app/globals.css>) L8/L51, L181–182/L198, L477/L660/L932. | Gunakan `--accent` untuk focus bila semantiknya sama; pertimbangkan token danger dan border storefront. Jangan mengganti setiap warna/gap yang sama dengan token tanpa makna desain bersama. |
| O10 | BE, normalisasi email | [auth.ts](<../apps/api/src/auth/auth.ts>) L54; [admin.service.ts](<../apps/api/src/admin/admin.service.ts>) L176, L181; [bootstrap.ts](<../apps/api/prisma/bootstrap.ts>) L26. | Helper normalisasi identitas atau minimal hitung sekali sebelum create/update staf. Jangan menambah aturan `trim`/case-folding baru tanpa memutuskan perilakunya. |
| O11 | BE, nama room realtime | [realtime.ts](<../apps/api/src/realtime/realtime.ts>) L32/L77 dan L41/L79. | `outletRoom(id)`/`guestRoom(id)` agar subscriber dan publisher memakai format yang sama. Privasi room tetap diperiksa server. |
| O12 | BE, nama cookie | [auth.ts](<../apps/api/src/auth/auth.ts>); [tables.service.ts](<../apps/api/src/tables/tables.service.ts>); [public.controller.ts](<../apps/api/src/public/public.controller.ts>); [realtime.ts](<../apps/api/src/realtime/realtime.ts>). | Konstanta nama cookie `staff` dan `guest` untuk HTTP/socket. Kebijakan cookie sudah terpusat melalui `cookieOptions`; tidak perlu mengulang implementasinya. |
| O13 | BE, writer audit upload | [uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>) L59–66; [commands.ts](<../apps/api/src/core/commands.ts>) L17–28. | Writer audit bersama yang menerima DB maupun transaction client. Filesystem dan database tidak otomatis menjadi satu transaksi atomik. |
| O14 | BE, serialisasi snapshot JSON | [commands.ts](<../apps/api/src/core/commands.ts>) L74; [billing.service.ts](<../apps/api/src/billing/billing.service.ts>) L61. | Helper snapshot JSON bertipe bila perlu. Pertahankan perlakuan Dates, `undefined`, hasil idempotency, dan tipe JSON Prisma. |
| O15 | BE, nama action order | [orders.service.ts](<../apps/api/src/orders/orders.service.ts>) L253, L260. | Hitung `order.${target.toLowerCase()}` sekali sebagai variabel lokal untuk audit/outbox. Tidak membutuhkan event framework generik. |
| O16 | BE, nama request ID header | [main.ts](<../apps/api/src/main.ts>) L40; [http.ts](<../apps/api/src/core/http.ts>) L30. | Konstanta protokol `X-Request-ID` bila ingin satu pemilik nama header. |
| O17 | BE/config, parsing origin | [main.ts](<../apps/api/src/main.ts>) L23–24; [origins.ts](<../apps/api/src/core/origins.ts>) L15–16. | Parser konfigurasi origin bersama. Startup APP_ORIGIN dan allowlist request mempunyai cakupan berbeda; jangan sekadar menghapus salah satu check HTTPS. |
| O18 | Tes, factory fixture | [staff-policy.test.ts](<../tests/integration/staff-policy.test.ts>) L15–39; [workflow.test.ts](<../tests/integration/workflow.test.ts>) setup dan bagian benchmark. | Factory minimal untuk organization/outlet/user/table yang sering dibuat. Tetap buat fixture independen per tes dan jangan menyembunyikan data penting skenario di helper besar. |
| O19 | Tes, fixture upload browser | [workflow E2E](<../tests/e2e/workflow.spec.ts>) L173–186 dan L243–261. | Helper pembuat gambar 16×16 dan pencocokan response upload. Tes kedua sengaja menahan response; kontrol race tersebut harus tetap terlihat. |
| O20 | Tes, koneksi socket/waiting | [workflow integration](<../tests/integration/workflow.test.ts>) bagian koneksi scoped socket dan benchmark, serta loop menunggu event L750/L889. | Helper koneksi dengan timeout dan helper `waitUntil` untuk harness. Tetap bedakan timeout kesiapan server, koneksi, dan visibilitas event/benchmark. |
| O21 | Tes, tanggal setup laporan | [workflow integration](<../tests/integration/workflow.test.ts>) L501–503; [formatting.ts](<../packages/contracts/src/formatting.ts>) `businessDate`. | Reuse formatter tanggal bisnis untuk memilih hari query dalam setup. **Expected value tes formatter/uang tetap independen**, bukan dihitung oleh fungsi yang sedang diuji. |
| O22 | Tooling, timezone laporan | [generator laporan](<../scripts/generate-reuse-report.mjs>) L371; [formatting.ts](<../packages/contracts/src/formatting.ts>) L2. | Dapat mengikuti policy timezone bersama jika generator tetap berjalan tanpa build aplikasi. Locale bahasa laporan boleh sengaja berbeda dari locale UI. |
| O23 | Tooling, opsi compiler audit | [generator laporan](<../scripts/generate-reuse-report.mjs>) L30–34; konfigurasi tsconfig workspace. | Membaca opsi dari tsconfig dapat membantu bila perlu fidelity lebih tinggi. Program sintetik saat ini memang menggabungkan API dan web; jangan menggantinya secara buta dengan satu tsconfig. |
| O24 | Config, versi Node | [Dockerfile](<../Dockerfile>) L1/L14; [CI](<../.github/workflows/ci.yml>) L25; panduan README. | Satu kebijakan runtime untuk proses upgrade. Ini berbeda dari daftar dependency dan tidak mengharuskan semua file konfigurasi dipaksa menjadi JavaScript. |
| O25 | FE, proyeksi metadata cart | [cart.ts](<../apps/web/features/ordering/cart.ts>) L44–50, L111–119. | Helper kecil untuk metadata item/quote yang diulang saat add dan reprice. Perilaku gambar saat reprice berbeda dari add; jangan mengubah snapshot diam-diam. `quoteSelection` sendiri sudah terpusat. |
| O26 | FE, brand visual | [home](<../apps/web/app/page.tsx>) L7–9; [login](<../apps/web/app/staff/login/page.tsx>) L14–16; [staff-shell.tsx](<../apps/web/components/staff-shell.tsx>) L88. | Komponen brand DineFlow untuk ikon/nama bersama. Brand outlet customer mempunyai logo/nama outlet tersendiri dan tidak otomatis disamakan. |
| O27 | FE, presentasi heading/statistik | Halaman admin/POS/kitchen; [laporan admin](<../apps/web/app/admin/page.tsx>) L61–82 dan [dashboard POS](<../apps/web/app/pos/page.tsx>) L34–57. | `PageHeading`/`StatCard` bila ingin konsistensi markup. Konten dan perhitungan tetap milik page; kesamaan struktur ini bukan bukti algoritme bisnis diduplikasi. |
| O28 | FE, predicate kuantitas | [variant-dialog.tsx](<../apps/web/features/ordering/variant-dialog.tsx>) L88–93; [schemas.ts](<../packages/contracts/src/schemas.ts>) L35–39. | Gunakan schema quantity/helper untuk integer dan batas. Saat ini policy min/max sudah dibagi, sehingga prioritasnya lebih rendah daripada batas yang masih hardcoded. |

## F. Catatan konsistensi yang berkaitan, tetapi bukan duplikasi yang wajib direfactor

1. `.env.example` masih menawarkan `DEFAULT_TIMEZONE` dan `DEFAULT_CURRENCY`, sedangkan sumber aplikasi menetapkan Jakarta/IDR di `contracts/formatting.ts`. Variabel itu belum dikonsumsi sumber aplikasi. Pilih menghapus konfigurasi semu atau merancang dukungan konfigurasi yang benar; jangan menganggap mengganti `.env` sudah mengubah aplikasi.
2. Timezone IANA `Asia/Jakarta` dan offset `+07:00` berhubungan, tetapi saat ini aplikasi memang fixed Jakarta. Derivasi batas hari dari timezone dibutuhkan bila kelak mendukung timezone lain; bukan refactor mendesak hanya demi mengurangi satu string.
3. Form modifier belum menampilkan seluruh batas yang ada di schema, misalnya batas nama/harga opsi. Itu keselarasan UX/validasi, bukan contoh nilai yang sudah disalin dua kali. Jika dilengkapi, baca dari sumber batas yang sama.
4. Input label menu memakai `maxLength={480}` di `menu-editor.tsx` L124, sementara schema membatasi 8 label × 60 karakter. Angka batas string gabungan tidak mencakup separator dengan makna yang sama; jangan langsung menggantinya dengan perkalian dua angka. Tentukan UX input label terlebih dahulu, lalu derivasikan batas yang sesuai.

## G. Yang tidak perlu digabung hanya agar terlihat DRY

- Validasi di client **dan** server tetap diperlukan. Definisi aturannya yang dibagi; pemeriksaan server jangan dihapus.
- `findFirst({id, outletId})`, guard role, audit, dan event di command berbeda tetap perlu terlihat jelas. Kesamaan sintaks saja bukan alasan membuat repository/command generik.
- Issue bill, void bill, payment, dan close session mempunyai syarat dan transaksi berbeda.
- Bill `PAID`, bill bukan `VOID`, dan bill aktif belum dibayar adalah konsep berbeda.
- `kitchenQueueStatuses` berbeda dari `kitchenTargetStatuses`; jangan menyamakan daftar hanya karena sama-sama memuat beberapa status.
- Snapshot KOT tanpa harga, snapshot bill, dan receipt mempunyai kebutuhan privasi/historis berbeda. Jangan memberi KOT semua field finansial.
- Bootstrap owner `16+` dan staf/demo `12+` tidak otomatis satu kebijakan.
- Batas total dan uang diterima sama-sama Rp2 miliar belum membuktikan keduanya harus selalu berubah bersama.
- Angka `10000` pada basis point, sort order, dan pagination mempunyai makna berbeda.
- Proses gambar seed 640×480/quality90 berbeda dari upload max1000/quality82.
- Historical SQL migrations jangan diedit demi menghapus literal yang berulang. Constraint DB dan schema runtime tetap perlu konsisten, tetapi berada di lapisan berbeda.
- Nilai harapan tes jangan dihitung memakai implementasi yang sedang diuji hanya demi reuse.
- Layout thermal, layar kasir, dan cart tidak otomatis menjadi satu renderer generik.
- Next.js rewrites dan Nginx berlaku pada runtime berbeda. Penyelarasan konfigurasi tidak mengharuskan keduanya menjadi satu file.
- Flag TypeScript Node16 API dan Bundler frontend sengaja berbeda; opsi umumnya sudah diwarisi dari `tsconfig.base.json`.
- Tiga layout pendek admin/kitchen/POS sudah memakai `StaffShell`. Route group bersama hanya opsi reorganisasi; tiga entry framework itu tidak menduplikasi aturan bisnis dan tidak wajib diubah.
- Generated Markdown, `next-env.d.ts`, lockfile dan output build bukan implementasi bisnis kedua yang perlu diubah secara manual.

## H. Urutan kerja yang disarankan

1. D01: samakan resolusi identitas guest beserta perilaku batas expiry.
2. D02–D05: pusatkan outcome cetak, klasifikasi status, dan validasi alasan.
3. D06–D16: samakan sumber aturan form/informasi dengan contracts; pertahankan validasi server.
4. D18 dan D27: resolver storage serta guard database tes.
5. D14 dan D21: pemakaian helper gambar dan satu ukuran sidebar.
6. D17, D19–D20, D22–D26, D28: konfigurasi, demo, tooling, dan harness.
7. Tinjau O01–O28 hanya saat manfaatnya jelas. Tidak semua kandidat perlu dikerjakan.

Saat implementasi kelak, jalankan pemeriksaan sesuai perubahan: unit untuk policy/schema, integration untuk akses/transaksi, browser untuk alur/form/printing, dan cek build/config untuk infrastruktur. Audit dokumentasi ini tidak mengulang pengujian runtime.

## I. Inventaris cakupan

Daftar file sumber berikut adalah cakupan pemeriksaan, **bukan daftar file yang semuanya bermasalah**. File yang tidak disebut dalam temuan tidak memiliki tambahan kandidat yang terkonfirmasi pada audit ini. Penjelasan fungsi dan pemakaian ulang yang sudah ada tersedia di [laporan file dan reuse](<PENJELASAN_FILE_DAN_REUSE.md>).


### Script Prisma: 3 file

- [apps/api/prisma/bootstrap.ts](<../apps/api/prisma/bootstrap.ts>)
- [apps/api/prisma/demo-assets.ts](<../apps/api/prisma/demo-assets.ts>)
- [apps/api/prisma/seed.ts](<../apps/api/prisma/seed.ts>)

### Backend API: 28 file

- [apps/api/src/admin/admin.controller.ts](<../apps/api/src/admin/admin.controller.ts>)
- [apps/api/src/admin/admin.service.ts](<../apps/api/src/admin/admin.service.ts>)
- [apps/api/src/admin/staff-policy.ts](<../apps/api/src/admin/staff-policy.ts>)
- [apps/api/src/app.module.ts](<../apps/api/src/app.module.ts>)
- [apps/api/src/auth/auth.controller.ts](<../apps/api/src/auth/auth.controller.ts>)
- [apps/api/src/auth/auth.ts](<../apps/api/src/auth/auth.ts>)
- [apps/api/src/auth/passwords.ts](<../apps/api/src/auth/passwords.ts>)
- [apps/api/src/billing/billing.service.ts](<../apps/api/src/billing/billing.service.ts>)
- [apps/api/src/catalog/catalog.queries.ts](<../apps/api/src/catalog/catalog.queries.ts>)
- [apps/api/src/catalog/catalog.service.ts](<../apps/api/src/catalog/catalog.service.ts>)
- [apps/api/src/core/commands.ts](<../apps/api/src/core/commands.ts>)
- [apps/api/src/core/credentials.ts](<../apps/api/src/core/credentials.ts>)
- [apps/api/src/core/database.ts](<../apps/api/src/core/database.ts>)
- [apps/api/src/core/http.ts](<../apps/api/src/core/http.ts>)
- [apps/api/src/core/origins.ts](<../apps/api/src/core/origins.ts>)
- [apps/api/src/kitchen/kitchen.controller.ts](<../apps/api/src/kitchen/kitchen.controller.ts>)
- [apps/api/src/main.ts](<../apps/api/src/main.ts>)
- [apps/api/src/orders/order.presenters.ts](<../apps/api/src/orders/order.presenters.ts>)
- [apps/api/src/orders/order.queries.ts](<../apps/api/src/orders/order.queries.ts>)
- [apps/api/src/orders/orders.service.ts](<../apps/api/src/orders/orders.service.ts>)
- [apps/api/src/pos/pos.controller.ts](<../apps/api/src/pos/pos.controller.ts>)
- [apps/api/src/printing/print-status.ts](<../apps/api/src/printing/print-status.ts>)
- [apps/api/src/printing/printing.controller.ts](<../apps/api/src/printing/printing.controller.ts>)
- [apps/api/src/printing/printing.service.ts](<../apps/api/src/printing/printing.service.ts>)
- [apps/api/src/public/public.controller.ts](<../apps/api/src/public/public.controller.ts>)
- [apps/api/src/realtime/realtime.ts](<../apps/api/src/realtime/realtime.ts>)
- [apps/api/src/tables/tables.service.ts](<../apps/api/src/tables/tables.service.ts>)
- [apps/api/src/uploads/uploads.controller.ts](<../apps/api/src/uploads/uploads.controller.ts>)

### Frontend TS/TSX: 43 file

- [apps/web/app/admin/layout.tsx](<../apps/web/app/admin/layout.tsx>)
- [apps/web/app/admin/menu/page.tsx](<../apps/web/app/admin/menu/page.tsx>)
- [apps/web/app/admin/page.tsx](<../apps/web/app/admin/page.tsx>)
- [apps/web/app/admin/settings/page.tsx](<../apps/web/app/admin/settings/page.tsx>)
- [apps/web/app/admin/staff/page.tsx](<../apps/web/app/admin/staff/page.tsx>)
- [apps/web/app/admin/tables/page.tsx](<../apps/web/app/admin/tables/page.tsx>)
- [apps/web/app/kitchen/layout.tsx](<../apps/web/app/kitchen/layout.tsx>)
- [apps/web/app/kitchen/page.tsx](<../apps/web/app/kitchen/page.tsx>)
- [apps/web/app/layout.tsx](<../apps/web/app/layout.tsx>)
- [apps/web/app/m/[slug]/orders/[token]/page.tsx](<../apps/web/app/m/[slug]/orders/[token]/page.tsx>)
- [apps/web/app/m/[slug]/orders/page.tsx](<../apps/web/app/m/[slug]/orders/page.tsx>)
- [apps/web/app/m/[slug]/t/[token]/page.tsx](<../apps/web/app/m/[slug]/t/[token]/page.tsx>)
- [apps/web/app/page.tsx](<../apps/web/app/page.tsx>)
- [apps/web/app/pos/layout.tsx](<../apps/web/app/pos/layout.tsx>)
- [apps/web/app/pos/page.tsx](<../apps/web/app/pos/page.tsx>)
- [apps/web/app/pos/tables/[id]/page.tsx](<../apps/web/app/pos/tables/[id]/page.tsx>)
- [apps/web/app/pos/tables/page.tsx](<../apps/web/app/pos/tables/page.tsx>)
- [apps/web/app/pos/transactions/page.tsx](<../apps/web/app/pos/transactions/page.tsx>)
- [apps/web/app/print/[type]/[id]/page.tsx](<../apps/web/app/print/[type]/[id]/page.tsx>)
- [apps/web/app/staff/login/page.tsx](<../apps/web/app/staff/login/page.tsx>)
- [apps/web/components/amount-summary.tsx](<../apps/web/components/amount-summary.tsx>)
- [apps/web/components/dialog.tsx](<../apps/web/components/dialog.tsx>)
- [apps/web/components/image-upload-field.tsx](<../apps/web/components/image-upload-field.tsx>)
- [apps/web/components/line-items.tsx](<../apps/web/components/line-items.tsx>)
- [apps/web/components/order-documents.tsx](<../apps/web/components/order-documents.tsx>)
- [apps/web/components/staff-shell.tsx](<../apps/web/components/staff-shell.tsx>)
- [apps/web/components/ui.tsx](<../apps/web/components/ui.tsx>)
- [apps/web/features/catalog/category-manager.tsx](<../apps/web/features/catalog/category-manager.tsx>)
- [apps/web/features/catalog/editor-model.ts](<../apps/web/features/catalog/editor-model.ts>)
- [apps/web/features/catalog/menu-editor.tsx](<../apps/web/features/catalog/menu-editor.tsx>)
- [apps/web/features/catalog/modifier-groups-editor.tsx](<../apps/web/features/catalog/modifier-groups-editor.tsx>)
- [apps/web/features/ordering/cart-tray.tsx](<../apps/web/features/ordering/cart-tray.tsx>)
- [apps/web/features/ordering/cart.ts](<../apps/web/features/ordering/cart.ts>)
- [apps/web/features/ordering/catalog-order.tsx](<../apps/web/features/ordering/catalog-order.tsx>)
- [apps/web/features/ordering/order-status.tsx](<../apps/web/features/ordering/order-status.tsx>)
- [apps/web/features/ordering/use-cart-draft.ts](<../apps/web/features/ordering/use-cart-draft.ts>)
- [apps/web/features/ordering/use-order-cart.ts](<../apps/web/features/ordering/use-order-cart.ts>)
- [apps/web/features/ordering/variant-dialog.tsx](<../apps/web/features/ordering/variant-dialog.tsx>)
- [apps/web/features/pos/order-card.tsx](<../apps/web/features/pos/order-card.tsx>)
- [apps/web/lib/api.ts](<../apps/web/lib/api.ts>)
- [apps/web/lib/assets.ts](<../apps/web/lib/assets.ts>)
- [apps/web/lib/hooks.ts](<../apps/web/lib/hooks.ts>)
- [apps/web/next.config.ts](<../apps/web/next.config.ts>)

### Contracts: 9 file

- [packages/contracts/src/catalog.ts](<../packages/contracts/src/catalog.ts>)
- [packages/contracts/src/formatting.ts](<../packages/contracts/src/formatting.ts>)
- [packages/contracts/src/index.ts](<../packages/contracts/src/index.ts>)
- [packages/contracts/src/models.ts](<../packages/contracts/src/models.ts>)
- [packages/contracts/src/money.ts](<../packages/contracts/src/money.ts>)
- [packages/contracts/src/payments.ts](<../packages/contracts/src/payments.ts>)
- [packages/contracts/src/policies.ts](<../packages/contracts/src/policies.ts>)
- [packages/contracts/src/schemas.ts](<../packages/contracts/src/schemas.ts>)
- [packages/contracts/src/workflow.ts](<../packages/contracts/src/workflow.ts>)

### Konfigurasi TS root: 1 file

- [playwright.config.ts](<../playwright.config.ts>)

### Tes: 8 file

- [tests/cart.test.ts](<../tests/cart.test.ts>)
- [tests/domain.test.ts](<../tests/domain.test.ts>)
- [tests/e2e/workflow.spec.ts](<../tests/e2e/workflow.spec.ts>)
- [tests/formatting.test.ts](<../tests/formatting.test.ts>)
- [tests/integration/staff-policy.test.ts](<../tests/integration/staff-policy.test.ts>)
- [tests/integration/workflow.test.ts](<../tests/integration/workflow.test.ts>)
- [tests/origins.test.ts](<../tests/origins.test.ts>)
- [tests/selection.test.ts](<../tests/selection.test.ts>)

### CSS, tooling, dan konfigurasi pendukung

- [apps/web/app/globals.css](<../apps/web/app/globals.css>)
- [scripts/generate-reuse-report.mjs](<../scripts/generate-reuse-report.mjs>)
- [eslint.config.mjs](<../eslint.config.mjs>)
- [package.json](<../package.json>)
- [apps/api/package.json](<../apps/api/package.json>)
- [apps/web/package.json](<../apps/web/package.json>)
- [packages/contracts/package.json](<../packages/contracts/package.json>)
- [pnpm-workspace.yaml](<../pnpm-workspace.yaml>)
- [tsconfig.base.json](<../tsconfig.base.json>)
- [tsconfig.json](<../tsconfig.json>)
- [apps/api/tsconfig.json](<../apps/api/tsconfig.json>)
- [apps/web/tsconfig.json](<../apps/web/tsconfig.json>)
- [packages/contracts/tsconfig.json](<../packages/contracts/tsconfig.json>)
- [Dockerfile](<../Dockerfile>)
- [compose.yaml](<../compose.yaml>)
- [compose.production.yaml](<../compose.production.yaml>)
- [infra/nginx/default.conf](<../infra/nginx/default.conf>)
- [.github/workflows/ci.yml](<../.github/workflows/ci.yml>)
- [.env.example](<../.env.example>)
- [.env.production.example](<../.env.production.example>)
- [.dockerignore](<../.dockerignore>)
- [.gitignore](<../.gitignore>)

Artefak khusus yang dikenali: `apps/web/next-env.d.ts`, `apps/web/AGENTS.md`, `apps/api/prisma/schema.prisma`, SQL migrations, `pnpm-lock.yaml`, dan aset publik. File generated/historical tersebut tidak disarankan direfactor hanya untuk menghilangkan teks berulang.

Fingerprint 92 file TS/TSX pada snapshot: `891f7c8a0d72ea73ed1ec834c2b3c4a8ba0bfccd8cd3dee0be03249311556462`.
