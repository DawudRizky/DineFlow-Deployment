# Deployment Flowbase

**Kebijakan akun terbaru:** pembuatan akun login hanya melalui superadmin.
Siapkan migrasi, bootstrap, MFA dan pemulihan platform mengikuti
[panduan superadmin](superadmin-implementation.md). Registrasi publik ditutup;
owner mengajukan akun melalui menu anggota. Jangan menjalankan ulang bootstrap
owner lama untuk menggantikan bootstrap superadmin.

Ini adalah panduan deployment terkini untuk branding per bisnis, akses outlet/akun, cashflow, POS opsional, refund, bukti privat, laporan gabungan dan dummy Geng Ayam. Contoh memakai **Bash pada VPS Linux**, bukan PowerShell. Paket telah diuji lokal; deployment pada VPS/domain sungguhan belum dilakukan.

## Pembaruan rilis — 2026-12-09

Rebuild **API dan web** untuk perubahan superadmin, email aktivasi dan pengamanan
seed dan feedback publik. Jalankan `migrate deploy`; migrasi tambahan sejak fitur homepage ialah
`20261208160000_platform_identity`, `20261208163000_platform_references` dan
`20261208180000_activation_email` dan `20261209090000_public_feedback`. Perintah yang sama melewati migrasi yang sudah
diterapkan. Backup database dan aset sebelum mengubah instalasi lama.

Registrasi publik ditutup. Bootstrap superadmin sekali jika belum tersedia,
kemudian buat owner melalui `/superadmin`. Akun tenant yang sudah ada tetap
dipertahankan. Jangan memakai `bootstrap.ts` lama atau seed dummy untuk produksi.
Pertahankan `LINK_TOKEN_KEY`: key ini juga melindungi secret MFA superadmin dan
token email yang masih mengantre. Kredensial/MFA lokal bukan kredensial produksi.

SMTP memakai variabel yang sudah ada. Jika terkonfigurasi, akun baru dan akun yang
disetujui otomatis mengantrekan email aktivasi; retry/status ditangani worker di
proses API yang sama. Tidak perlu service mail/cron tambahan. Tanpa SMTP, gunakan
tautan manual. Status diterima SMTP tidak menjamin penerimaan inbox. Detail:
[superadmin dan aktivasi](superadmin-implementation.md).

## 1. Lingkungan dan prasyarat

Siapkan Docker Engine, Compose **2.24.4+**, akses SSH/sudo, domain yang mengarah ke VPS dan sertifikat TLS tepercaya beserta private key. Node.js **24** diperlukan pada host untuk preflight/backup. pnpm **10.32.1** dipakai untuk verifikasi source; Docker memasang packageManager yang dipin saat build.

Gunakan satu API replica. Jangan membuka port database/API/web ke internet. Jalur utama di sini memakai Nginx TLS langsung pada port 443; buka port SSH sesuai server dan 443. DNS AAAA hanya dipasang jika rute/binding IPv6 juga disiapkan. Sertifikat dan renewal dikelola operator; Compose tidak otomatis meminta sertifikat atau mengubah DNS.

| Lingkungan | Project contoh | Penggunaan |
|---|---|---|
| Production baru | `flowbase` | Owner/bisnis asli; tanpa dummy |
| Staging | `flowbase-staging` | Secret, domain, database dan volume terpisah |
| Development | Project lokal yang sudah ada | Seed dan pengujian |

**Instalasi lama:** jika sebelumnya memakai `-p dineflow`, tetap pakai nama itu saat update. Mengubah nama project akan memilih volume lain dan bisa membuat instalasi terlihat kosong. Catat project yang benar melalui `docker compose ls`; jangan mengganti nama project/volume sebagai cara upgrade.

## 2. Source dan secret

Tempatkan source yang telah direview di `/srv/flowbase` atau direktori instalasi lama. Sertakan lockfile, `tsconfig*.json`, `apps`, `packages`, `scripts`, `infra`, Dockerfile dan Compose. Jangan menyalin `.env` development, key uji, `tmp`, backup atau akun dummy ke production.

```bash
cd /srv/flowbase
# Direktori harus dimiliki akun deploy dan hanya dapat diakses akun tersebut.
sudo install -d -m 700 -o "$(id -u)" -g "$(id -g)" /srv/flowbase-private
export FLOWBASE_PROJECT=flowbase
export FLOWBASE_ENV_FILE=/srv/flowbase-private/.env.production

# Hanya untuk file baru: tidak menimpa secret lama dan tidak mencetak nilainya.
node --input-type=module - "$FLOWBASE_ENV_FILE" <<'NODE'
import { readFile, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
const template = await readFile('.env.production.example', 'utf8');
const contents = template
  .replace(/^POSTGRES_PASSWORD=.*$/m, 'POSTGRES_PASSWORD=' + randomBytes(24).toString('hex'))
  .replace(/^LINK_TOKEN_KEY=.*$/m, 'LINK_TOKEN_KEY=' + randomBytes(32).toString('hex'));
await writeFile(process.argv[2], contents, { flag: 'wx', mode: 0o600 });
console.log('Environment dibuat; lengkapi domain, TLS dan release tag.');
NODE
nano "$FLOWBASE_ENV_FILE"
```

Pada instalasi lama, gunakan file secret yang sudah benar dan lewati generator. Mengubah POSTGRES_PASSWORD pada file saja tidak mengganti password PostgreSQL di volume lama. Pertahankan LINK_TOKEN_KEY saat update biasa; perubahan key membuat secret MFA dan material undangan/aktivasi/pemulihan tertunda tidak dapat didekripsi. Pemulihan MFA memerlukan prosedur host recovery, bukan sekadar restart.

Lengkapi file tersebut:

```dotenv
APP_ORIGIN=https://kas.domain-anda.com
CUSTOMER_OUTLET_SLUG=geng-ayam-hampton
NEXT_PUBLIC_PLATFORM_NAME=Flowbase
RELEASE_TAG=reviewed-release-id
TLS_DIR=/srv/flowbase-private/tls
HTTPS_BIND=0.0.0.0
HTTPS_PORT=443
```

APP_ORIGIN harus satu origin HTTPS sungguhan tanpa path/trailing slash. CUSTOMER_OUTLET_SLUG mengikuti slug toko asli yang akan dibuat. RELEASE_TAG mengidentifikasi source/commit yang direview; jangan menimpa tag rilis lama. Nama platform adalah nilai build-time: rebuild web jika diubah.

Letakkan sertifikat pada `TLS_DIR/fullchain.pem` dan private key pada `TLS_DIR/privkey.pem`. Batasi akses key, pastikan validator dapat membacanya dan mount Nginx dapat menggunakannya. Jangan commit file itu. SMTP boleh kosong; email pemulihan belum tersedia sampai provider dikonfigurasi.

```bash
node --env-file="$FLOWBASE_ENV_FILE" scripts/check-production.mjs

# Definisikan kembali setelah membuka sesi shell baru.
dcprod() {
  docker compose --project-name "$FLOWBASE_PROJECT" --env-file "$FLOWBASE_ENV_FILE" \
    -f compose.production.yaml -f compose.https.yaml "$@"
}
dcprod config --quiet
```

Preflight memeriksa konfigurasi, hostname/masa berlaku sertifikat dan pasangan key tanpa mencetak kredensial. Kepercayaan chain tetap diperiksa melalui domain aktif. Self-signed hanya diizinkan untuk rehearsal localhost yang eksplisit.

### Jika memakai Silo self-hosted

Ganti definisi `dcprod` di atas dengan versi yang menyertakan override storage:

```bash
dcprod() {
  docker compose --project-name "$FLOWBASE_PROJECT" --env-file "$FLOWBASE_ENV_FILE" \
    -f compose.production.yaml -f compose.silo.production.yaml -f compose.https.yaml "$@"
}
dcprod config --quiet
```

Persistenkan `ASSET_STORAGE_PROVIDER=s3`, `S3_ENDPOINT=http://silo:9000` dan
`S3_ALLOW_INSECURE_INTERNAL=true` pada environment produksi; lengkapi kredensial
root Silo dan aplikasi yang berbeda. Port API/console Silo tetap loopback.
Pertahankan volume dan kredensial pada upgrade biasa. Jika baru pindah dari file
lokal, ikuti [migrasi dan verifikasi checksum](silo-storage.md) sebelum mengalihkan
aplikasi. Jangan menghapus salinan lokal saat migrasi pertama. Fungsi backup memakai
base Compose, sehingga konfigurasi provider/endpoint harus tetap ada di env file.

## 3. Build, migrasi dan startup

Verifikasi source/CI dan audit dependensi sebelum rilis sesuai [readiness report](flowbase-production-readiness.md). Gunakan source yang sudah di-commit dan direview untuk tag production.

```bash
dcprod build api web
dcprod up -d --wait postgres

# Jika database sudah berisi data: backup terenkripsi dahulu, lihat bagian 7.
dcprod run --rm --no-deps api node apps/api/node_modules/prisma/build/index.js \
  migrate deploy --config apps/api/prisma.config.ts

dcprod up -d --wait
dcprod ps
curl --fail https://kas.domain-anda.com/api/v1/health/ready
```

Periksa setiap exit code. Jika preflight, build, backup atau migrasi gagal, hentikan rollout dan perbaiki penyebabnya. Tidak ada seed otomatis. API memakai UID 1000 dan root filesystem read-only; `/tmp` dan volume gambar tetap writable. Catat image digest dan versi migrasi rilis.

TLS langsung mengganti forwarded header klien sebelum API mempercayai satu proxy hop. Bila sudah memiliki TLS edge host Nginx/Caddy, gunakan hanya `compose.production.yaml` dengan port loopback dan tinjau rantai trusted proxy/client IP secara terpisah. Menambahkan edge tanpa konfigurasi real-IP dapat menggabungkan rate limit semua klien pada IP edge. Lihat [batas konfigurasi proxy](flowbase-production-readiness.md).

Sesudah sertifikat diperbarui:

```bash
dcprod exec -T proxy nginx -t
dcprod exec -T proxy nginx -s reload
```

## 4. Owner dan bisnis production

Pada instalasi baru, buat superadmin pertama dengan bootstrap di bawah. Login ke
`/superadmin/login` menggunakan password dan authenticator, buat akun owner serta
bisnis/outlet asli, lalu kirim aktivasi lewat SMTP atau bagikan tautan manual.
Owner menentukan kata sandinya sendiri dan masuk melalui `/staff/login` untuk
menyelesaikan `/onboarding`. `/staff/register` tidak lagi membuat akun. Masukkan
saldo awal yang telah diverifikasi lalu pilih modul POS/meja/dapur jika dibutuhkan.
Akun dan nominal dummy tidak dipakai sebagai saldo usaha nyata.

### Bootstrap superadmin pertama di Docker

Hanya jika belum ada superadmin. Gunakan kredensial produksi yang baru, bukan file
`.env.platform.local` dari komputer development. File setup terpisah dari environment
runtime API; pembuatan file berikut memakai `wx` agar tidak menimpa secret lama.

```bash
export FLOWBASE_PLATFORM_FILE=/srv/flowbase-private/.env.platform
node --input-type=module - "$FLOWBASE_PLATFORM_FILE" <<'NODE'
import { readFile, writeFile } from 'node:fs/promises';
await writeFile(process.argv[2], await readFile('.env.platform.example'), {flag:'wx',mode:0o600});
NODE
nano "$FLOWBASE_PLATFORM_FILE"
# Isi email/nama, password unik (16+ karakter) dan secret base32 acak (32 karakter).
# Enroll secret tersebut ke authenticator; simpan material pemulihannya secara aman.
dcprod run --rm --no-deps --user "$(id -u):$(id -g)" \
  --volume "$FLOWBASE_PLATFORM_FILE:/run/platform-bootstrap.env:ro" \
  api node --env-file=/run/platform-bootstrap.env \
  apps/api/dist/apps/api/prisma/platform-bootstrap.js
```

Gunakan owner file/UID yang sama dengan akun deploy pada contoh ini agar one-off
container dapat membaca file mode 0600. File hanya di-mount read-only pada CLI;
service API normal tetap memakai UID 1000 dan tidak menerima variabel bootstrap.
Jika superadmin sudah ada, lewati langkah ini. Bootstrap tidak mereset akun/MFA.
Pemulihan oleh operator menggunakan prosedur terpisah di panduan superadmin.

- **Identitas & modul:** nama, slogan, warna, logo/sampul, modul dan izin anggota.
- **Kelola workspace:** tambah/pilih bisnis dan outlet.
- **Akun keuangan:** kas/bank/dana tertunda serta pemetaan penerimaan.
- **Transaksi keuangan:** pemasukan, pengeluaran, transfer, settlement dan bukti privat.
- **Laporan gabungan:** outlet/akun yang secara eksplisit diizinkan.
- **Pengaturan:** kontak/identitas struk outlet; struk lama mempertahankan snapshot.

Bootstrap owner lama di `apps/api/prisma/bootstrap.ts` sudah dinonaktifkan dan tidak membuat data. Jalankan bootstrap superadmin di `platform-bootstrap.ts` sesuai [panduan platform](superadmin-implementation.md), lalu buat akun owner melalui dashboard superadmin. Registrasi web publik ditutup. Seed dummy hanya untuk development/test dan tidak mengirim email aktivasi.

Staf masuk melalui `/staff/login`, pelanggan melalui `/m/<slug-outlet>`. Pilih workspace yang benar sebelum mengunggah aset atau mengatur akses.

## 5. Staging dan seed Geng Ayam

Gunakan **file environment, domain, password, key, project dan volume terpisah**. Contoh `/srv/flowbase-private/.env.staging`: APP_ORIGIN=`https://uji.domain-anda.com`, CUSTOMER_OUTLET_SLUG=`geng-ayam-hampton-demo`, TLS_DIR berisi sertifikat staging dan RELEASE_TAG menunjuk image yang diuji.

Jika staging berbagi VPS, sediakan IP/binding/port atau reverse proxy yang tidak berbenturan. Dua proxy tidak dapat memakai binding IP:443 yang sama. Jika port HTTPS berbeda, sertakan port itu pada APP_ORIGIN dan URL pengujian; validasi rantai proxy yang digunakan.

```bash
export FLOWBASE_STAGE_ENV_FILE=/srv/flowbase-private/.env.staging
dcstage() {
  docker compose --project-name flowbase-staging --env-file "$FLOWBASE_STAGE_ENV_FILE" \
    -f compose.production.yaml -f compose.https.yaml "$@"
}

node --env-file="$FLOWBASE_STAGE_ENV_FILE" scripts/check-production.mjs
dcstage config --quiet
dcstage build api web
dcstage up -d --wait postgres
dcstage run --rm --no-deps api node apps/api/node_modules/prisma/build/index.js \
  migrate deploy --config apps/api/prisma.config.ts

read -r -s -p 'Password dummy staging (minimal 12 karakter): ' DEMO_PASSWORD
printf '\n'
export DEMO_PASSWORD
dcstage run --rm --no-deps -e NODE_ENV=development -e DEMO_PASSWORD \
  api node node_modules/tsx/dist/cli.mjs apps/api/prisma/geng-ayam.ts
unset DEMO_PASSWORD

dcstage up -d --wait
```

Override development hanya untuk container seed sekali jalan pada **staging**, karena seed menolak mode production. API staging tetap production/HTTPS. Jangan memakai `dcprod` untuk seed atau mengganti mode API production menjadi development.

Seed membuat tujuh pengguna, dua outlet, contoh menu/ilustrasi, lima akun keuangan terlihat, 13 jurnal, refund dan bukti privat. Password mengikuti DEMO_PASSWORD saat pertama dibuat; pengulangan tidak mereset data/password atau menggandakan saldo. Email/izin ada di [panduan Geng Ayam](geng-ayam-demo.md); password development bukan kredensial VPS.

Pada development PowerShell gunakan `pnpm db:demo:geng-ayam`. Demo lama masih tersedia melalui `pnpm db:seed` dan `pnpm db:demo`. Data sintetis tidak memindahkan uang, mengirim email atau mencetak fisik.

## 6. Aset dan persistensi

| Data | Penyimpanan Docker | Kepemilikan / akses |
|---|---|---|
| Logo/sampul | Volume `images`, `/data/uploads` | Organization; gambar publik |
| Foto menu | Volume `images` yang sama | MenuItem/outlet; gambar publik |
| Bukti transaksi/refund | PostgreSQL / JournalAttachment | Privat; sesi dan izin akun/jurnal terkait |
| Saldo/transaksi | PostgreSQL / ledger | Membership, outlet dan penugasan akun |

Staf berbagi aset toko sesuai izin, bukan folder per email/password. Container baru mempertahankan named volume. Backup harus mencakup database **dan** gambar; database saja tidak membawa logo/foto. Jangan unggah invoice, rekening atau bukti pembayaran sebagai branding/menu yang publik.

UPLOAD_DIR container sudah absolut `/data/uploads`. Di development gunakan path absolut yang sama pada API dan seed bila folder proses berbeda. Tidak ada S3 aktif saat ini. Lihat [panduan aset](geng-ayam-demo.md#cara-menyimpan-aset-tiap-akun).

## 7. Backup and restore

Jalankan dari root checkout pada host Node.js 24 yang dapat mengakses Docker. Simpan key terpisah dari backup, dengan salinan pemulihan terlindungi/off-site. `keygen` hanya untuk key baru, tidak untuk menimpa/membuang key lama.

```bash
node scripts/operations.mjs keygen --key-file /srv/flowbase-private/backup.key
sudo install -d -m 700 -o "$(id -u)" -g "$(id -g)" /srv/flowbase-backups
FLOWBASE_BACKUP_DIR="/srv/flowbase-backups/$(date -u +%Y%m%dT%H%M%SZ)"

node scripts/operations.mjs backup \
  --project "$FLOWBASE_PROJECT" --env-file "$FLOWBASE_ENV_FILE" \
  --key-file /srv/flowbase-private/backup.key --directory "$FLOWBASE_BACKUP_DIR"

# Drill terisolasi, bukan restore ke database/volume aktif.
# Gunakan tag yang kompatibel dengan backup.
node scripts/operations.mjs restore-drill --allow-local-drill \
  --image flowbase-api:reviewed-release-id \
  --key-file /srv/flowbase-private/backup.key --directory "$FLOWBASE_BACKUP_DIR"
```

Backup memakai project/volume dari `compose.production.yaml`; override TLS tidak dibutuhkan karena service PostgreSQL dan volume gambar sama. Dump database dan arsip gambar terenkripsi ditulis ke direktori unik, beserta manifest. Bukti privat ikut dump. Drill mengautentikasi/dekripsi lalu memulihkan ke container sementara terpisah, memeriksa integritas ledger/refund/bukti, mencatat hasil dan membersihkan container miliknya.

Jangan menghapus upload secara manual saat backup. Atur jadwal melalui scheduler host, pantau kegagalan/disk, simpan ciphertext off-site, sepakati retensi dan uji salinan yang diunduh dari off-site. Jadwal/retensi/kredensial off-site tidak dibuat otomatis. Lindungi metadata dan key; jangan menaruh key bersama backup di penyimpanan yang tidak dibatasi.

Pada insiden nyata, hentikan penulisan, pertahankan volume lama, restore ke project/volume kosong baru, lalu verifikasi sebelum mengalihkan trafik. Rekonsiliasi transaksi setelah waktu backup. SMTP dinonaktifkan pada salinan restore selama validasi. Detail pemulihan dan pencabutan sesi/link lama ada di [runbook](flowbase-production-readiness.md#encrypted-backup-and-restore-drill). Drill bukan restore production atau bukti RTO/RPO server nyata.

## 8. Update dan rollback

1. Konfirmasi project, secret, volume dan release aktif. Buat backup dengan key yang dapat dipulihkan dan verifikasi integritasnya.
2. Pilih source yang telah di-commit/review dan RELEASE_TAG baru. Simpan tag/digest lama. Definisikan ulang environment/function shell jika sesi berubah.
3. Jalankan:

```bash
dcprod build api web
dcprod run --rm --no-deps api node apps/api/node_modules/prisma/build/index.js \
  migrate deploy --config apps/api/prisma.config.ts
dcprod up -d --wait
dcprod ps
curl --fail https://kas.domain-anda.com/api/v1/health/ready
```

4. Periksa login superadmin + MFA, login staf, penolakan registrasi publik, izin
outlet/akun, laporan, gambar dan bukti privat dari domain asli. Uji alur POS/refund
pada staging terlebih dahulu. Refund mencatat payout manual, bukan mentransfer dana.
5. Jika SMTP digunakan, periksa koneksi/TLS/auth tanpa mengirim email:

```bash
dcprod run --rm --no-deps api node apps/api/dist/apps/api/prisma/verify-mail.js
```

Verifikasi inbox memakai akun uji staging yang dibuat superadmin. Periksa antrean,
retry dan status SMTP di detail akun. Tidak ada seed, SMTP provider atau pengiriman
email eksternal yang diaktifkan otomatis oleh panduan ini.

Rollback aplikasi memilih image/tag lama yang kompatibel lalu menjalankan `dcprod up -d --no-build api web`. Jangan menjalankan migrasi turun atau menghapus ledger. Migrasi tidak kompatibel memerlukan restore terencana ke lingkungan baru dan rekonsiliasi. **Jangan gunakan `down -v` untuk update/rollback**, karena menghapus volume.

Rollback ke kode sebelum kebijakan superadmin juga membuka kembali jalur
registrasi lama. Jangan gunakan rilis tersebut sebagai rollback tanpa memblokir
jalur pembuatan akun lama di gateway. Pertahankan database dan key untuk pemulihan.

## 9. Pemeriksaan operasional

| Masalah | Pemeriksaan |
|---|---|
| API gagal start | Origin HTTPS, secret kuat, password sesuai volume, LINK_TOKEN_KEY, migrasi dan preflight |
| TLS/domain | DNS, binding, hostname/masa berlaku/chain sertifikat, pasangan key dan izin file |
| Login/rate limit | Origin, cookie Secure, satu trusted hop dan header dari proxy |
| Gambar hilang | Project/volume `images`, UPLOAD_DIR dan file saat pindah host |
| Unggah gagal | Volume writable UID 1000, ukuran dan format file |
| Bukti privat ditolak | Membership/izin seluruh akun jurnal/pembayaran; jangan membuat URL publik sebagai jalan pintas |
| Pemulihan email belum aktif | Konfigurasi SMTP; verifikasi provider sebelum aktivasi |
| Cabang tidak ada di laporan | Organisasi aktif dan finance.read pada cabang; ekspor butuh report.export di semua cabang terpilih |

Pantau readiness, restart count, kapasitas database/gambar/backup, outbox dan hasil backup. Hindari credential, cookie, token, body/bukti pelanggan pada log. Log container sudah dirotasi. Printer fisik, operator, off-site recovery dan kapasitas server nyata masih memerlukan penerimaan operasional; hasil lokal/batas benchmark ada di [readiness report](flowbase-production-readiness.md).

### Optional self-hosted asset storage

Public images support PGSTY Silo via the standard S3 API. Follow [the storage guide](silo-storage.md) for setup, compression, migration and backups. Private financial evidence stays in PostgreSQL.
