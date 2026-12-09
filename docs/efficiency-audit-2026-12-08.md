# Efficiency audit — 2026-12-08

## API and outbox measurements

Set `API_PERFORMANCE_SAMPLE_RATE` on the API process to a fraction between
zero and one. It defaults to off. Use `1` for a short run on synthetic data,
or a small fraction for sustained observation. With Docker Compose, set it
in the deployment env file and recreate the API container to apply the change.
API samples report the route template, request ID, status and response
duration. Serializable attempt
duration includes transaction acquisition and execution. It excludes retry
backoff and does not count individual SQL queries. Outbox samples report
the oldest row's age when read and dispatch time for the batch. Row age starts
at creation inside the transaction, so it includes time before commit.

Compare the existing 30-guest workflow, a first order after an idle period,
and concurrent report/export requests on the same build and fixture. Use
`EXPLAIN (ANALYZE, BUFFERS)` on representative read-only finance queries in
the test database to identify expensive SQL before changing indexes.

For a scoped ledger aggregate on the local test database, a read-only
`EXPLAIN (ANALYZE, BUFFERS)` comparison returned a sequential scan with
`accountId::text` (1.056 ms total execution) and a bitmap scan using the
existing `LedgerEntry_accountId_journalId_idx` with a UUID parameter
(0.167 ms). The summary now uses UUID parameters for both selected-account
predicates. This single comparison verifies index eligibility for the sample
query. Dashboard and consolidated report latency still need a larger fixture.

Journal CSV export reads up to 500 journals per cursor page in one
repeatable-read transaction. The existing 10,000-journal limit, ordering and
account redaction still apply. The API assembles the CSV for its existing JSON
response, so peak memory still depends on the final CSV size. Concurrent
exports near the limit need a load test before changing the response format.

The email worker checks the queue every second while jobs are available and
backs off to two and then four seconds when there are no eligible jobs.
With SMTP enabled, an idle worker therefore checks each of the three queues
about 15 times per minute instead of 60. The first job after an idle period
can wait up to about four seconds for the next check. Existing leases, retry
deadlines and periodic cleanup are preserved.

Bulk QR generation reuses one canvas and encodes each PNG as a binary Blob.
Preview and download share an object URL, which is revoked when the current
preview closes or its scope changes. The browser regression verifies the PNG
renders, downloads, and releases its URL. Printing all codes still renders
one card per table. The follow-up below samples JavaScript heap.

## Follow-up measurements

On Windows with the local PostgreSQL port, the same code and 30-guest POS
fixture recorded submit/visibility P95 of 2163/2285 ms via `localhost`
and 165/465 ms via `127.0.0.1`. Both runs had zero duplicate orders.
All 30 submissions in an earlier sampled slow run made one serializable
attempt. In the six slowest HTTP samples, the transaction took 57–61 ms.
The development default now uses IPv4 loopback. Production Compose keeps
its internal database hostname. New orders also wake the outbox worker
after commit, with the periodic scan still handling recovery and other events.

On temporary tables with 50,000 journals and 100,000 entries, the page query
at offset 4,500 took about 4 ms. Adding a journal-first index cut the entry
lookup for that page from 40.55 to 3.29 ms and the single-journal balance
check from 4.20 to 0.14 ms in this run. The additive migration adds
`LedgerEntry_journalId_idx`. The existing journal date index stays in place
because PostgreSQL did not choose the wider index in this probe. Schedule index
creation on a large live ledger with its potential write blocking in mind.

The opt-in report integration probe (`FINANCE_LOAD_PROBE=1`,
`API_PERFORMANCE_SAMPLE_RATE=1`) adds 9,500 balanced fixture journals per
outlet to two outlets. In one completed run, page 180 took 64 ms, the
consolidated report took 524 ms and three concurrent exports completed in
1.85–3.95 s. Sampled API RSS was 113 MiB before the requests and reached
188 MiB at a response boundary. The final IPv4 run recorded 52 ms for page
180, 467 ms for the report and 1.50–1.54 s for the three exports. Sampled API
RSS went from 114 to 204 MiB. These are local response-boundary samples,
not peak or VPS capacity measurements. An earlier run via localhost returned
a server error under concurrent load. Production sizing still needs repetition.

A local production web build at a 390 × 844 viewport with 4× CPU throttling
served 272 kB of JavaScript, 115 kB of images and 1.6 kB of API response
body for the six-product Geng Ayam starter view. The first socket connection
no longer forces an extra read. The browser saw one initial menu read and
one more during the subsequent 17-second observation. Creating a table with a
mocked write triggered three reads: identity, tables and workspaces.

In the same browser conditions, a mocked list of 150 tables took 5.9 s to
show all QR previews. JavaScript heap after garbage collection was 6.0 MB
before, 7.7 MB open and 7.4 MB closed. Object URLs were confirmed revoked.
These measurements exclude native image buffers and do not substitute for
measurements on a physical phone.

### Prisma 7.10.1

On the local PostgreSQL 17 test container, the 30-guest workflow recorded
P95 submit/visibility of 417/818 ms and zero duplicate orders. A separate
19,000-journal run returned page 180 in 59 ms, the consolidated report in
565 ms and three concurrent CSV exports in 1.28–1.31 s. Sampled API RSS
went from 150 to 336 MiB during that run. The earlier Prisma 6 sample
reached 204 MiB in a different run, so repeat before attributing the
difference to the driver. Include concurrent exports when sizing the VPS.

## Validasi pada VPS dan ponsel

Tanggal 9 Desember 2026, VPS tujuan dan ponsel fisik belum tersedia.
Pengujian di bawah bisa dijalankan kembali setelah lingkungan tersedia.
Runner gabungan telah diuji terhadap database lokal khusus tes. Seluruh 30
pesanan unik terlihat, dengan P95 submit 327 ms dan tampil 695 ms, sambil
menjalankan laporan dan tiga ekspor masing-masing sembilan jurnal.
Runner browser juga telah diuji dalam emulasi desktop dengan 150 QR.

### Beban gabungan di staging

Siapkan project dan database staging terpisah dengan fixture Geng Ayam
sesuai [panduan deployment](deploy-flowbase.md#5-staging-dan-seed-geng-ayam).
Catat versi build, spesifikasi VPS, dan jumlah jurnal yang terukur. Fixture
standar memberi sembilan jurnal pada outlet utama. Gunakan volume yang
representatif saat menilai kapasitas ekspor, dan bandingkan dengan
`FINANCE_LOAD_PROBE=1` yang sudah memakai sekitar 19.000 jurnal lokal.

Dari checkout dengan dependensi dan paket contracts yang sudah dibangun,
isi `DEMO_PASSWORD` lewat environment lalu jalankan:

```bash
node scripts/measure-staging.mjs "$STAGING_ORIGIN" --read-only
node scripts/measure-staging.mjs "$STAGING_ORIGIN" --synthetic-orders
```

Mode pertama hanya membaca data bisnis. Mode kedua membuat 30 pesanan
takeaway pada katalog Geng Ayam bertanda DATA UJI, tanpa pembayaran, sambil
menjalankan ringkasan, laporan dua outlet dan tiga ekspor. Gunakan staging
yang memang disediakan untuk pesanan sintetis. Beri jeda lebih dari satu
menit antarpercobaan agar hasil tidak terkena batas request publik.

Saat driver berjalan, ambil sampel host dari VPS. Gunakan fungsi `dcstage`
dari panduan deployment. Jalankan komando berikut di terminal terpisah:

```bash
docker stats --format '{{json .}}' $(dcstage ps -q api web postgres) > staging-resources.jsonl
```

```bash
while true; do
  date -Is
  dcstage exec -T postgres psql -U dineflow -d dineflow -Atc "
    SELECT state, count(*) FROM pg_stat_activity
    WHERE datname = current_database() AND backend_type = 'client backend'
      AND pid <> pg_backend_pid()
    GROUP BY state ORDER BY state"
  sleep 1
done > staging-postgres-connections.log
```

Mulai sampler sebelum driver dan hentikan setelah hasil tercatat. Bandingkan
CPU, RAM, dan koneksi idle dengan saat beban berjalan. Target POS adalah
30 pesanan unik, seluruhnya terlihat, dan P95 dari submit sampai terlihat
paling lama dua detik. Catat juga status serta durasi tiap laporan dan
ekspor. Jalankan migrasi indeks pada staging lebih dulu dan ukur lama
pembuatan indeks sebelum menjadwalkannya pada ledger aktif.

### Katalog dan QR pada Android dengan Chrome

Pada ponsel/profil uji khusus staging, aktifkan debugging USB dan sambungkan
perangkat. Pastikan `adb devices` menampilkan perangkat berstatus
`device`. Buka Chrome di ponsel lalu jalankan dari komputer penguji:

```bash
adb forward tcp:9222 localabstract:chrome_devtools_remote
export FLOWBASE_MOBILE_CDP=http://127.0.0.1:9222
node scripts/measure-mobile.mjs "$STAGING_ORIGIN" geng-ayam-hampton-demo
adb forward --remove tcp:9222
```

Driver mengukur waktu sampai kartu produk terlihat, sampel LCP, jumlah
pembacaan menu, dan byte respons. Jika `DEMO_PASSWORD` diisi, driver juga
menyimulasikan 150 meja hanya di tab uji, membuat pratinjau QR, dan memeriksa
pelepasan URL gambar saat ditutup. Pengukuran heap JavaScript tidak
mencakup buffer gambar native. Ambil juga `adb shell dumpsys meminfo
com.android.chrome` sebelum, saat terbuka, dan sesudah pratinjau untuk
membandingkan RAM proses browser. Catat model, versi Android/Chrome dan
jaringan, lalu ulangi pada Wi-Fi serta jaringan seluler yang ingin didukung.
Tanpa `FLOWBASE_MOBILE_CDP`, hasil driver diberi label emulasi desktop.

Scope: frontend loading/cache/navigation architecture, latest table QR generator,
customer catalog entry, existing storage verification and regression coverage.
This is not a line-by-line audit of all business services or a production load test.

| Requirement | Finding |
| --- | --- |
| Critical data first | Identity establishes protected scope; visible finance sections request only their required resources. |
| Selective route/data intent | Authorized primary routes use delayed hover/focus, cancellation, cooldown, one speculative data request and connection/visibility checks. |
| Cache expiry and deduplication | Existing memory cache is bounded to 100 entries, uses 5/30 second expiry and shares in-flight protected requests; writes invalidate retained reads. |
| Tenant/outlet/permission isolation | Identity fingerprint includes user, organization, outlet, permissions and account scope; epochs reject stale responses; security boundaries clear mounted data and notify other tabs. Backend remains authoritative. |
| Lazy loading and skeletons | Existing finance dialogs/charts and customer ordering load dynamically. QR library loads on demand, not on initial page load. |
| Background limits | One shared realtime connection/fallback clock per document; hidden pages skip refresh and refresh concurrency is limited. |
| QR request efficiency | Generation operates on already-loaded tables with no additional API calls. Audit removed the full catalog GET from table administration; outlet identity now reuses the shared workspace and identity reads. |
| Separation of concerns / dependencies | Existing API client, resource hooks, action hook, contracts and QR library are reused; no new dependency, cache or backend endpoint was added in this audit. |
| Performance measurement | Local browser timings exist; field INP, representative mobile/network conditions and production load capacity remain unverified. |

The workspace response already contained the outlet slug. Its shared TypeScript
contract now declares that existing field so QR administration can reuse it safely.
The browser regression asserts table administration does not fetch `/pos/catalog`,
QR generation issues no extra API requests, downloads work and customer entry
lands at the catalog after the lazy ordering module is ready.

## Current diagnostic sample

Three fresh Chrome contexts, production web build and local API/PostgreSQL/Silo,
1440×1000 viewport, finance to accounts navigation, sixteen seconds observation.
Raw sample: `performance-audit-2026-12-08.json`. These measurements preceded the
QR-only data-source change; that page is not part of this benchmark journey.
The development machine was also used for code/build work during the audit, so
this is a diagnostic sample, not a controlled before/after comparison.

| Metric | Observation |
| --- | ---: |
| Initial completed requests, median | 32 |
| Total completed requests, median | 49 |
| API requests per journey, median | 11 |
| LCP, median | 276 ms |
| Click to account heading, median | 34 ms |
| Browser-observed API duration, pooled median | 20.747 ms |
| Longest browser-observed API duration | 2076.487 ms |
| Reportable interaction timing samples | 0 |

Do not interpret no interaction samples as zero INP. The slow response is an
observed outlier whose cause is not established; browser duration includes proxy,
network and scheduling overhead. There is no server execution tracing here.

## Remaining limits

- Validate field p75 LCP/INP, mobile devices, constrained networks and realistic
  concurrency before claiming scalable production performance.
- Profile slow API requests with correlated server timing before optimizing their
  database queries or attributing the diagnostic outlier to a specific layer.
- Mutation invalidation deliberately remains broad for correctness; it can refresh
  more mounted readers than a precise dependency graph. Measure before adding one.
- Guest reads deliberately bypass the protected staff cache; do not share their
  responses across guest identities without a separate scoped design.
- Bulk QR generation retains image data in memory and renders one card per active
  table. Very large table sets need a measured batch/worker or pagination design;
  ordinary local fixtures do not establish its maximum capacity.
- Private object-store buckets and verified restore drills do not provide offsite
  backup, high availability or production durability on their own.

The architecture follows the requested principles in the audited paths. There is
no evidence to support a claim of maximum efficiency or that every production
performance requirement has been verified.

## Verification after the audit change

Passed: 35 unit tests, all 25 browser tests, workspace typecheck, lint and
production web build. Browser coverage includes protected cache deduplication,
outlet/logout isolation, restricted account permissions, QR generation/download/
print/catalog entry, homepage editing, financial posting, private evidence and
POS workflows. No backend behavior or database schema changed in this audit;
the previously completed 40 integration tests were not rerun for this frontend
data-source and contract declaration change. The updated production web server
is running locally.
