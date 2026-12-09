# Flowbase development

Login accounts are provisioned only by superadmin. Platform dashboard/login:
`/superadmin` and `/superadmin/login`. Owners request accounts at `/admin/staff`
and manage membership for existing users. See [superadmin setup, MFA and recovery](docs/superadmin-implementation.md).

Activation emails automatically enter the shared SMTP queue when configured;
superadmin can resend and inspect delivery status. Manual activation links remain
available without SMTP. See the activation-email section of the same guide.

Public feedback is available at `/feedback` and through the footer, including for
QR customers without login. It is persisted and queued to `jovanku1@gmail.com`
by default (`FEEDBACK_TO_EMAIL` is a server setting). It uses the same SMTP worker,
bounded retries and private receipt-based delivery checks. Missing SMTP is shown
as waiting, never successful delivery. Five submissions per IP per hour, a honeypot
and idempotency protect the public form. No attachment or transaction data is
collected automatically.

Current Flowbase deployment/recovery instructions: [production readiness and executed local checks](docs/flowbase-production-readiness.md). All six local implementation/preparation stages are complete; actual public deployment and external SMTP/off-site backup setup are still pending.

The application now starts with business cashflow. See [architecture and migration plan](docs/flowbase-architecture.md) and [implementation status](docs/flowbase-progress.md) for verified scope and limitations.

Selective preloading, cache isolation, request budgets and reproducible performance checks: [loading architecture](docs/selective-preloading.md).

- Homepage editor: `/storefront` (owner, Storefront enabled); eight configurable sections, draft/publish/restore, three templates and desktop/mobile preview. Storefront can run as a read-only catalog without POS. [Usage, audit and limitations](docs/product-simplification.md).
- Dashboard: **Atur kartu** configures six financial cards for the current user/outlet. Related configuration is grouped under **Identitas & modul**; existing advanced URLs remain available.

- Consolidated cashflow: `/finance/consolidated` (**Laporan gabungan**), with branch filters, account-scoped totals/comparison and authorized CSV export. See [report scope](docs/flowbase-consolidated-reports.md).
- Business dashboard: `/finance`; accounts, transactions, categories, transfers and CSV reports are linked in navigation.
- Dummy Geng Ayam: `pnpm db:demo:geng-ayam` with `DEMO_PASSWORD` set; creates seven staff accounts, two outlets, cashflow/refund/settlement examples and demo images. See [accounts and asset storage](docs/geng-ayam-demo.md).
- Asset storage: local images and private database evidence remain in use; future object-storage migration will use the standard S3 API when measured needs justify it. See [the agreed storage direction](docs/assets.md#agreed-storage-direction-2026-12-08).
- New business registration: `/staff/register`; existing users can add businesses and outlets at `/workspaces`.
- New owners resume guided setup at `/onboarding`. Owners create private, expiring team links at `/business`; recipients accept at `/staff/invitation`.
- Password recovery: `/staff/forgot-password`. Configure SMTP and `LINK_TOKEN_KEY` before activating external delivery; run `pnpm mail:verify` to check connection/authentication without sending mail. See [setup and security behavior](docs/flowbase-onboarding-access.md).
- Business name, slogan, logo, cover, colors and optional operational modules: `/business`.
- Per-member permissions and financial account assignments: `/business` > Izin anggota dan akun keuangan. Restrictions also apply to reports, CSV and POS payment destinations; invitations can carry the initial policy. See [access behavior and limits](docs/flowbase-permissions.md).
- Account/category editing and archive/restore, payment-account mapping and receipt contact identity are now available. See [customization phase](docs/flowbase-customization.md); receipt settings are at `/admin/settings`.
- Platform name: `NEXT_PUBLIC_PLATFORM_NAME` at web build time (local: `apps/web/.env.local`; Docker: `.env.production` then rebuild).
- Refund pembayaran sebagian/penuh: tombol **Refund pembayaran** pada riwayat POS atau jurnal penerimaan POS. Bukti gambar privat: tombol **Bukti transaksi** pada jurnal/refund. Payout dilakukan manual di luar aplikasi. See [refund and evidence limits](docs/flowbase-refunds-evidence.md).
- Existing POS, orders, public store links and print history remain available when their modules are enabled.
- After backing up local data, run `pnpm db:generate` and `pnpm db:migrate`. This adds memberships and an empty ledger; it does not import old receipts. Validate and enter opening balances at financial cutover to avoid counting historical receipts twice.

## Existing operational documentation

# DineFlow

Panduan baru: [data dummy](#data-dummy-lengkap) dan [tutorial deploy VPS](#tutorial-deploy-vps).

## Data dummy lengkap

Setelah database lokal aktif dan migrasi selesai, jalankan dari folder proyek:

```powershell
$env:DEMO_PASSWORD = 'DineFlow-local-demo-2026!'
pnpm db:demo
Remove-Item Env:DEMO_PASSWORD
```

Data masuk ke outlet terpisah **uji-roti**, tanpa mereset `rumah-rasa`. Pelanggan: http://localhost:3000/m/uji-roti. Staf: http://localhost:3000/staff/login.

| Peran | Email |
|---|---|
| Owner | owner.uji@dineflow.test |
| Kasir | cashier.uji@dineflow.test |
| Dapur | kitchen.uji@dineflow.test |

Password mengikuti `DEMO_PASSWORD` saat pertama dibuat. Untuk data lokal yang dibuat pada sesi ini: `DineFlow-local-demo-2026!`. Rerun tidak menggandakan data maupun mengganti password/data yang sudah diedit. Slug yang sudah dipakai data lain tanpa penanda demo akan ditolak. Jalankan satu proses seed pada satu waktu.

| Isi awal | Jumlah / skenario |
|---|---|
| Kategori | 3: dua aktif, satu tersembunyi |
| Menu | 9: enam dasar, satu habis, satu arsip, satu dalam kategori tersembunyi |
| Meja | 5: 01–05 |
| Pesanan | 10: pending, diterima, disiapkan, siap, disajikan, ditolak, dibatalkan |
| Tagihan | 4: dua PAID, satu ISSUED, satu VOID |
| Pembayaran | 2: CASH dan QRIS_MANUAL |
| Dokumen | KOT, koreksi pembatalan, struk, contoh cetak CONFIRMED/FAILED, audit/outbox |

Uji antrean kasir, dapur, takeaway, meja, tagihan, pembatalan, pembayaran dan laporan. Pesanan ditandai `DATA UJI`; tanggal laporan mengikuti waktu seed. Pembayaran sintetis tidak memindahkan uang dan contoh cetak tidak mencetak fisik. Menu arsip/kategori tersembunyi tidak tampil di katalog publik; menu habis tidak dapat dipesan.

Seed memakai service aplikasi yang sama untuk harga, pajak, transisi, idempotency dan pembayaran. `db:seed` tetap membuat demo dasar `rumah-rasa`; `db:demo` menambah skenario lengkap. Keduanya menolak mode production.

## Tutorial deploy VPS

Panduan deployment terbaru ada di **[Deployment Flowbase, staging, aset, backup dan update](docs/deploy-flowbase.md)**. Panduan tersebut menggantikan langkah deployment DineFlow lama di README ini dan mengikuti konfigurasi Compose saat ini.

- Instalasi baru: production dengan HTTPS langsung, secret terpisah, migrasi dan pendaftaran owner.
- Staging: database/volume terpisah, termasuk seed **Geng Ayam** dan akun dummy.
- Aset: volume `images` untuk logo/foto publik dan PostgreSQL untuk bukti transaksi privat.
- Update: backup terenkripsi sebelum migrasi, pertahankan nama proyek/volume, lalu verifikasi dan siapkan rollback.

Baca [hasil pengujian dan batas kesiapan produksi](docs/flowbase-production-readiness.md) serta [akun/aset Geng Ayam](docs/geng-ayam-demo.md). Deployment ke VPS/domain nyata belum dilakukan.

Sistem toko roti untuk takeaway dan dine-in opsional: menu QR dengan nampan interaktif, POS kasir, dapur, tagihan, pembayaran manual, struk, serta pengelolaan outlet. Pelanggan dapat langsung memesan tanpa kode meja; toko tanpa meja memakai nomor pesanan. Bahasa Indonesia, IDR integer rupiah, waktu bisnis Asia/Jakarta.

Spesifikasi acuan disimpan di [product-spec](docs/product-spec.md). Katalog mendukung urutan tampilan dan label diet/alergen yang diisi owner; aplikasi tidak menyimpulkan label makanan secara otomatis.

## Menjalankan lokal (PowerShell)

Prasyarat: Node.js 24, Docker Desktop berjalan, pnpm 10.32.1. Bila pnpm belum tersedia, jalankan `npm install -g pnpm@10.32.1`, atau ganti `pnpm` dengan `npm exec --yes --package=pnpm@10.32.1 -- pnpm`.

```powershell
pnpm install --frozen-lockfile
Copy-Item .env.example .env
docker compose up -d postgres
pnpm db:generate
pnpm db:migrate
$env:DEMO_PASSWORD = 'Ganti-dengan-password-demo-12-karakter'
pnpm db:seed
Remove-Item Env:DEMO_PASSWORD
pnpm dev
```

`db:seed` hanya memasukkan data sintetis dengan perintah eksplisit; dinonaktifkan dalam mode production dan tidak mereset data yang sudah ada. Akun demo: `owner@dineflow.test`, `cashier@dineflow.test`, `kitchen@dineflow.test`, menggunakan DEMO_PASSWORD yang dipilih. Berisi 6 menu, 2 kategori, varian minuman, 3 meja. Gambar awal adalah ilustrasi SVG asli proyek, bukan foto produk.

Seed menolak slug tanpa penanda kepemilikan dummy dan benturan email, termasuk
untuk demo dasar. Dataset lama tanpa marker perlu ditinjau terlebih dahulu; seed
tidak otomatis mengadopsi atau menandainya sebagai dummy. CLI seed hanya untuk
fixture development/test dan tidak mengirim email aktivasi. Pembuatan akun
produksi mengikuti dashboard superadmin; bootstrap owner lama dinonaktifkan.

- Web: http://localhost:3000
- Login staf: http://localhost:3000/staff/login
- API readiness: http://localhost:3001/api/v1/health/ready
- Development OpenAPI: http://localhost:3001/api/docs (disabled in production); request schemas live in packages/contracts.
- PostgreSQL lokal: `localhost:55439` (dipisahkan dari proyek lain).
- Satu link pemesanan: http://localhost:3000/m/rumah-rasa (pilih bawa pulang atau nomor meja).
- Pintasan nomor meja: http://localhost:3000/m/rumah-rasa?table=01 (gunakan label meja persis seperti di pengaturan).
- QR/menu: login owner → QR & meja → Lihat QR toko. QR meja tersedia sebagai pilihan.

Kasir dapat menekan **Penjualan baru** tanpa memilih meja. Untuk takeaway siap serah: terima pesanan → tagihan → pembayaran → **Serahkan pesanan**; transaksi selesai otomatis. Rincian mode kode opsional, perubahan data, dan alur bersama ada di [pemesanan fleksibel](docs/flexible-ordering.md).

Default akun lokal yang dibuat pada sesi implementasi ini memakai password demo `DineFlow-local-demo-2026!`. Kredensial ini hanya untuk data demo lokal; bootstrap produksi selalu meminta password tersendiri.

## Struktur dan DRY

Penjelasan per file, fungsi, lokasi pemakaian ulang, dan jumlah referensi ada di [laporan file dan reuse](docs/PENJELASAN_FILE_DAN_REUSE.md). Perbarui snapshot dengan `npm run docs:reuse`; hitungan membedakan produksi, tes, tipe, dan pemanggilan langsung.

[Status backlog DRY](docs/DRY_BACKLOG.md) mencatat implementasi 28 temuan terkonfirmasi, 20 kandidat opsional, dan alasan mempertahankan 8 kandidat lainnya. Batas form dan informasi UI mengikuti contracts; resolusi guest HTTP/socket memakai expiry eksklusif yang sama. Versi dependency bersama berada di catalog `pnpm-workspace.yaml` dan PostgreSQL dev/production mewarisi `compose.postgres.yaml`.

```text
apps/api/src/
  core/       database, transaksi serializable, idempotency, audit/outbox, error
  auth/       sesi cookie, Argon2id, guard peran
  catalog/    satu sumber pembacaan katalog
  tables/     meja, sesi makan, akses guest
  orders/     validasi menu/harga/varian, pesanan guest dan kasir, fulfillment
  billing/    tagihan immutable, pembayaran atomik
  printing/   dokumen dan percobaan cetak
  admin/      pengelolaan, laporan, audit
  realtime/   Socket.IO dan persistent outbox
  uploads/    validasi/re-encode gambar
apps/web/
  app/        rute pelanggan, kasir, dapur, admin, print
  features/   komponen katalog/keranjang dan operasional
  components/ shell staf dan komponen UI bersama
  lib/        satu API client dan resource/action hooks
packages/contracts/ skema Zod, tipe, uang, transisi dan label bersama
tests/        domain, HTTP+PostgreSQL, browser E2E
```

Aturan transaksi hanya berada di backend. Kasir dan pelanggan memanggil `OrdersService.submit` yang sama; komponen `CatalogOrder` dipakai keduanya. Semua nominal final melalui `totals`; browser hanya menampilkan estimasi. `Commands.run` menyatukan retry, scope kunci dan penyimpanan hasil atomik. Penjelasan lebih rinci: [architecture](docs/architecture.md).

Hasil refactor DRY, pemilik setiap aturan/komponen bersama, dan hasil pengujiannya dicatat di [audit refactor](docs/dry-refactor.md). Aturan lint mencegah penambahan formatter tanggal, transport fetch, dan input upload yang menduplikasi jalur bersama.

## Pengujian

```powershell
pnpm lint
pnpm typecheck
pnpm test
pnpm build
docker compose exec -T postgres createdb -U dineflow dineflow_test
$env:DATABASE_URL = 'postgresql://dineflow:local-development-only@127.0.0.1:55439/dineflow_test'
pnpm db:migrate
Remove-Item Env:DATABASE_URL
pnpm test:integration
# Di terminal lain: pnpm dev; Chrome harus tersedia untuk browser test
$env:DEMO_PASSWORD = 'password-demo-yang-dipakai-saat-seed'
pnpm test:e2e
```

Lewati `createdb` bila database tes sudah ada. Integration test memakai database berakhiran `_test`, membuat fixture sintetis baru dan menjalankan API terisolasi port 3101. Tidak menggunakan database produksi. Tes browser memakai outlet demo lokal dan membuat meja berlabel E2E, lalu mengarsipkannya setelah alur selesai. Tes yang gagal dapat meninggalkan fixture untuk diagnosis. Jangan menjalankan tes browser terhadap outlet sungguhan.

Lihat [testing](docs/testing.md) untuk cakupan aktual, hasil dan checklist manual. Pengujian printer fisik dan transaksi keuangan nyata tidak dilakukan otomatis.

## Environment

| Variabel | Kegunaan |
|---|---|
| DATABASE_URL | PostgreSQL API/migrasi |
| APP_ORIGIN | Origin browser yang diizinkan untuk mutasi/Socket.IO |
| TRUSTED_ORIGINS | Origin tambahan eksplisit dipisahkan koma, misalnya alamat Wi-Fi untuk uji HP; gunakan HTTPS dalam produksi |
| API_INTERNAL_URL | Target proxy web ke API, default localhost:3001 |
| PORT | Port API, default 3001 |
| UPLOAD_DIR | Direktori persisten gambar; relatif terhadap working directory API |
| DEMO_PASSWORD | Hanya perintah seed eksplisit |
| TEST_DATABASE_URL | Override database integration, nama harus berakhiran `_test` |
| BROWSER_TEST_DATABASE_URL | Override database fixture Playwright. Gunakan PostgreSQL lokal dengan database `dineflow` atau nama berakhiran `_test`. |
| PLATFORM_ADMIN_EMAIL / PLATFORM_ADMIN_NAME / PLATFORM_ADMIN_PASSWORD / PLATFORM_ADMIN_TOTP_SECRET | Bootstrap superadmin sekali pakai; simpan privat di luar runtime API. Bootstrap owner lama dinonaktifkan. |

Sesi staf/guest memakai token acak 256-bit yang disimpan dalam database dalam bentuk hash; tidak memerlukan signing secret. Staf berlaku 8 jam, akses guest 24 jam, kode masuk meja 12 jam. Credential guest yang sesinya ditutup hanya dapat membaca pesanan sendiri sampai expiry. QR token adalah locator publik yang bisa dirotasi, bukan bukti keberadaan di restoran.

## Alur uji manual

1. Owner membuat kategori/menu/varian dan meja. Unduh QR.
2. Pelanggan membuka link toko, memilih Bawa pulang atau meja. Kode join hanya diperlukan jika owner mengaktifkan mode kode meja.
3. Pelanggan memilih menu, varian dan catatan; lihat konsistensi nampan dan daftar.
4. Kirim pesanan; kasir menerima; cetak KOT dan pastikan tidak memuat harga.
5. Tambah pesanan kedua sebelum tagihan; terima dan cetak KOT tambahan.
6. Tandai disiapkan, siap, disajikan. Periksa status di perangkat pelanggan.
7. Terbitkan tagihan. Pesanan baru harus ditolak. Cetak tagihan BELUM LUNAS.
8. Catat tunai dengan kembalian, atau cek dana QRIS di aplikasi merchant lalu konfirmasi manual.
9. Cetak struk LUNAS, tutup sesi, pastikan meja tersedia dan guest lama tidak bisa memesan.
10. Periksa laporan, audit, retry jaringan, role, cetak ulang serta layout 58/80 mm.

## Operasional dan batasan

Pembayaran noncash adalah pencatatan oleh kasir, bukan integrasi gateway. Satu pembayaran penuh per bill; tidak ada refund, partial payment atau split bill. Browser print tidak dapat membuktikan printer berhasil mencetak; hasil awal UNKNOWN dan harus dikonfirmasi staf. Tidak ada silent print.

Layar kasir saat ini memuat maksimal 200 pesanan terbaru; history tagihan dipaginasi 50 per halaman. Laporan menghitung settlement berhasil, memisahkan subtotal/service/pajak, tidak menghitung laba. Label produk terlaris dikelompokkan berdasarkan nama snapshot. Keanggotaan multi-bisnis/outlet dan ledger cashflow tersedia pada MVP Flowbase; lihat cakupan terbaru di atas. Inventori bahan, shift, promo dan subscription belum tersedia.

Panduan [printer](docs/printer-setup.md), [deployment/backup](docs/deployment.md), [batasan dan pekerjaan tersisa](docs/limitations.md). Deployment produksi belum dilakukan.

### Optional self-hosted asset storage

Public images support PGSTY Silo via the standard S3 API. Follow [the storage guide](docs/silo-storage.md) for setup, compression, migration and backups. Private financial evidence stays in PostgreSQL.
