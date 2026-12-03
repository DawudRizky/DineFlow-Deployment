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

Target: VPS Ubuntu, satu instalasi dan satu API replica. Siapkan domain dengan DNS A/AAAA menuju VPS, akses SSH, [Docker Engine](https://docs.docker.com/engine/install/ubuntu/), [Compose plugin](https://docs.docker.com/compose/install/linux/) dan [Caddy pada host](https://caddyserver.com/docs/install#debian-ubuntu-raspbian). Buka port 80/443 dan port SSH sesuai server. Database/API tidak perlu port publik.

### 1. Source dan environment

Upload source ke `/srv/dineflow`, termasuk lockfile, apps, packages, infra, Dockerfile dan semua file Compose. Perintah deploy berikut memakai **Bash di VPS**, bukan PowerShell lokal.

```bash
cd /srv/dineflow
cp .env.production.example .env.production
chmod 600 .env.production
openssl rand -hex 24
nano .env.production
```

Isi `POSTGRES_PASSWORD` dengan hasil acak tadi, `APP_ORIGIN=https://roti.domain-anda.com` tanpa path/trailing slash, dan `PROXY_PORT=8085`. Password hex menghindari masalah karakter URL database. Jangan commit file rahasia ini. Mengganti password env saja tidak mengganti password PostgreSQL dalam volume lama.

Definisikan fungsi berikut sekali pada shell yang sama agar konfigurasi selalu konsisten:

```bash
dcprod() { docker compose -p dineflow --env-file .env.production -f compose.production.yaml "$@"; }
dcprod config --quiet
dcprod build
dcprod up -d postgres
dcprod run --rm --no-deps api node apps/api/node_modules/prisma/build/index.js migrate deploy --schema apps/api/prisma/schema.prisma
```

Build memasang dependency, menghasilkan Prisma Client, dan mengompilasi API/web dalam image. Jika migrasi terlalu cepat, tunggu PostgreSQL healthy melalui `dcprod ps` lalu ulangi migrasi.

### 2. Owner produksi

Gunakan bootstrap pada database tanpa pengguna. Jangan jalankan seed dummy di produksi. Password minimal 16 karakter; slug disarankan huruf kecil, angka dan tanda hubung, misalnya `roti-jaya`.

```bash
read -r -p 'Email owner: ' OWNER_EMAIL
read -r -s -p 'Password owner (minimal 16 karakter): ' OWNER_PASSWORD
printf '\n'
read -r -p 'Nama toko: ' OUTLET_NAME
read -r -p 'Slug toko: ' OUTLET_SLUG
export OWNER_EMAIL OWNER_PASSWORD OUTLET_NAME OUTLET_SLUG
dcprod run --rm --no-deps -e OWNER_EMAIL -e OWNER_PASSWORD -e OUTLET_NAME -e OUTLET_SLUG api node node_modules/tsx/dist/cli.mjs apps/api/prisma/bootstrap.ts
unset OWNER_EMAIL OWNER_PASSWORD OUTLET_NAME OUTLET_SLUG
dcprod up -d
dcprod ps
curl --fail http://127.0.0.1:8085/api/v1/health/ready
```

Bootstrap menolak instalasi yang sudah mempunyai pengguna. Setelah login, owner membuat kategori, menu, staf dan meja jika diperlukan. Toko takeaway tidak wajib membuat meja.

### 3. HTTPS dan domain

Tambahkan blok berikut ke `/etc/caddy/Caddyfile`, pertahankan konfigurasi domain lain:

```caddyfile
roti.domain-anda.com {
    reverse_proxy 127.0.0.1:8085
}
```

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
curl --fail https://roti.domain-anda.com/api/v1/health/ready
```

Caddy mengurus [HTTPS otomatis](https://caddyserver.com/docs/automatic-https) setelah DNS/port sesuai dan mendukung [WebSocket](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy). Domain harus sama dengan `APP_ORIGIN`; cookie produksi memerlukan HTTPS.

- Staf: `https://roti.domain-anda.com/staff/login`.
- Pelanggan: `https://roti.domain-anda.com/m/roti-jaya`, sesuaikan slug bootstrap.
- Pintasan meja: `https://roti.domain-anda.com/m/roti-jaya?table=01` jika meja 01 tersedia.

Tes login setiap peran, pemesanan dari HP, pembaruan dapur, pembayaran, upload dan cetak sebelum dipakai berjualan. Gunakan domain pada HP, karena localhost menunjuk perangkat itu sendiri.

### 4. Staging dengan dummy

Salin `.env.production.example` menjadi `.env.staging`, lindungi dengan `chmod 600`. Isi password database tersendiri, `APP_ORIGIN=https://uji.domain-anda.com` dan `PROXY_PORT=8086`. Nama proyek berbeda membuat [network/volume terpisah](https://docs.docker.com/compose/how-tos/project-name/).

```bash
dcstage() { docker compose -p dineflow-staging --env-file .env.staging -f compose.production.yaml "$@"; }
dcstage config --quiet
dcstage build
dcstage up -d postgres
dcstage run --rm --no-deps api node apps/api/node_modules/prisma/build/index.js migrate deploy --schema apps/api/prisma/schema.prisma
read -r -s -p 'Password dummy (minimal 12 karakter): ' DEMO_PASSWORD
printf '\n'
export DEMO_PASSWORD
dcstage run --rm --no-deps -e NODE_ENV=development -e DEMO_PASSWORD api node node_modules/tsx/dist/cli.mjs apps/api/prisma/demo.ts
unset DEMO_PASSWORD
dcstage up -d
```

Override development hanya pada container seed sekali jalan; API staging tetap production dengan HTTPS. Jangan gunakan `dcprod` untuk langkah ini. Tambahkan blok Caddy subdomain staging ke port 8086, validasi/reload seperti langkah 3. Buka `/m/uji-roti` dan gunakan akun dummy di atas. Bootstrap tidak diperlukan karena seed membuat akun uji. Batasi akses staging bila berisi informasi internal.

### 5. Backup dan update

Definisikan lagi fungsi `dcprod` jika membuka sesi SSH baru. Sebelum update, ambil backup:

```bash
mkdir -p backups
chmod 700 backups
stamp=$(date +%Y%m%d-%H%M%S)
dcprod exec -T postgres pg_dump -U dineflow -d dineflow -Fc -f /tmp/dineflow-backup.dump
dcprod cp postgres:/tmp/dineflow-backup.dump "backups/database-$stamp.dump"
dcprod exec -T api tar -C /data/uploads -czf /tmp/dineflow-images.tar.gz .
dcprod cp api:/tmp/dineflow-images.tar.gz "backups/images-$stamp.tar.gz"
chmod 600 backups/*
```

Lakukan saat penulisan data dihentikan agar database dan gambar konsisten. Simpan salinan terenkripsi di luar VPS, dan latih restore di lingkungan terpisah; lihat [pemulihan](docs/deployment.md#backup-and-restore).

Setelah source baru tersedia:

```bash
dcprod build
dcprod run --rm --no-deps api node apps/api/node_modules/prisma/build/index.js migrate deploy --schema apps/api/prisma/schema.prisma
dcprod up -d
dcprod ps
dcprod logs --tail=100 api web proxy
```

Volume mempertahankan database/gambar saat container diganti. Jangan gunakan `docker compose down -v` untuk update karena menghapus volume. Rollback image tidak membatalkan migrasi; tinjau kompatibilitas atau gunakan prosedur restore terencana.

| Masalah | Pemeriksaan |
|---|---|
| Connection refused / 502 | `dcprod ps`, logs API/web/proxy, port dan Caddy |
| Migrasi gagal | Database healthy; password env sesuai volume lama |
| API menolak start | APP_ORIGIN wajib HTTPS; password bukan placeholder |
| Login gagal | Domain sesuai APP_ORIGIN, HTTPS dan cookie browser |
| Upload gagal | `/data/uploads` dapat ditulis pengguna container node (UID 1000) |
| Bootstrap ditolak | Sudah ada pengguna; gunakan akun sebelumnya |

Deploy ke VPS nyata belum dilakukan. DNS, sertifikat, firewall, backup dan akses domain perlu diverifikasi pada server tujuan.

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
$env:DATABASE_URL = 'postgresql://dineflow:local-development-only@localhost:55439/dineflow_test'
node apps/api/node_modules/prisma/build/index.js migrate deploy --schema apps/api/prisma/schema.prisma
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
| OWNER_EMAIL / OWNER_PASSWORD / OUTLET_NAME / OUTLET_SLUG | Hanya bootstrap instalasi kosong |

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

Layar kasir saat ini memuat maksimal 200 pesanan terbaru; history tagihan dipaginasi 50 per halaman. Laporan menghitung settlement berhasil, memisahkan subtotal/service/pajak, tidak menghitung laba. Label produk terlaris dikelompokkan berdasarkan nama snapshot. Belum ada ingredient inventory, shift, promo, multi-outlet SaaS atau subscription.

Panduan [printer](docs/printer-setup.md), [deployment/backup](docs/deployment.md), [batasan dan pekerjaan tersisa](docs/limitations.md). Deployment produksi belum dilakukan.
