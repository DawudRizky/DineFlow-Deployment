# Step 6: production preparation

Panduan operasional terbaru dalam bahasa Indonesia, termasuk staging Geng Ayam dan aset: [Deployment Flowbase](deploy-flowbase.md). Bagian di bawah menjelaskan keputusan teknis dan hasil verifikasi lokal.

The scope is code/configuration hardening, current dependency audit, repeatable encrypted backup plus isolated restore verification, production container builds and a local HTTPS/Secure-cookie smoke test. No real server, domain, DNS, certificate or SMTP provider has been supplied; this phase does not authorize or claim an actual production deployment.

Preserve the modular monolith and single API replica. Financial/session/outlet/account policies, immutable journals/refunds/evidence and command idempotency remain authoritative. No new infrastructure service is introduced. Production startup must reject placeholder secrets, invalid origin/link-token configuration and unsafe proxy trust settings. Protected API responses must not be cached. The proxy must replace forwarded client headers and avoid logging URLs, tokens, cookies or request bodies. Container privilege reduction and bounded log rotation apply to the application services.

Backup includes a PostgreSQL custom dump (including private evidence) and the append-only public upload directory. Files are encrypted with a separate 256-bit backup key and authenticated AES-GCM; a manifest records encrypted artifact checksums. The restore drill uses a fresh isolated database container and a separate image extraction directory, never the live database or upload volume. Verification compares financial/account/payment/membership counts and balances, evidence content digests and public image hashes. A wrong key or corrupted archive must fail authentication. Backup keys and LINK_TOKEN_KEY require independent protected/off-site custody; local encryption alone is not an off-site backup strategy.

The supplied deployment remains one VPS / one API replica. Local rehearsal cannot prove real DNS/HTTPS, delivery to real inboxes, physical printer behavior, off-site retention, server capacity or operational recovery SLA. The final handoff must list measured checks and remaining external setup, with concrete commands and rollback/recovery guidance.


## Deployment configuration

Use Node.js 24 and the pinned pnpm version from package.json. `pnpm audit:runtime` is a release gate; CI runs it before tests. This phase updates Sharp to 0.35.6, Zod to 4.6.7 (shared contracts migrated and regression-tested), ws to 8.23.0 and Prisma configuration dependencies to patched Effect 3.22.1 / deepmerge-ts 8.0.2. The initial audit reported eight high-severity advisories. Sources: [Sharp advisory](https://github.com/advisories/GHSA-f88m-g3jw-g9cj), [Zod advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5), [ws advisory](https://github.com/advisories/GHSA-37g9-w4hg-h9qr), [deepmerge-ts advisory](https://github.com/advisories/GHSA-ggr8-5vv4-36mx). Check the current registry again before an actual release; a clean audit is not proof of absence of every vulnerability.

Copy `.env.production.example` to a protected file outside version control. Generate a URL-safe random database password of at least 24 characters and a separate 64-hex LINK_TOKEN_KEY. Never use the development password, placeholders or a repeated-character key. Keep the link key stable across ordinary restarts; key rotation invalidates encrypted pending invitation/recovery material. APP_ORIGIN must be one exact HTTPS origin without a trailing path/query. SMTP may remain blank, matching the current user decision; recovery delivery stays unavailable until a provider is configured and `mail:verify` succeeds.

`node --env-file=/secure/.env.production scripts/check-production.mjs` validates configuration without printing credentials. If TLS_DIR is supplied it checks certificate hostname, validity dates and private-key match. Only explicit localhost rehearsal may use `--allow-local-self-signed`; the real deployment needs a trusted certificate and a live chain check. This validator does not connect to the real database or send email.

The base Compose proxy binds HTTP to loopback only for an existing trusted TLS edge. Recommended direct termination uses `compose.https.yaml` (Compose 2.24.4+), a TLS_DIR containing `fullchain.pem` and `privkey.pem`, and HTTPS_PORT=443. HTTPS_BIND defaults to 0.0.0.0; the local rehearsal explicitly binds 127.0.0.1:8446. Certificate renewal belongs to the operator's certificate service. Reload the proxy after renewal. No automatic external DNS/certificate request is made by these files.

The direct TLS proxy replaces X-Forwarded-For with the actual peer address and clears Forwarded; API trust is bounded to one trusted proxy hop. Do not expose the API or database directly. If another TLS proxy/load balancer is added in front, configure its exact trusted IP chain and test client-IP rate limiting before rollout; do not blindly enable arbitrary proxy trust. Using the loopback HTTP proxy behind an external edge without additional real-IP configuration aggregates limits at that edge's IP.

API and web run as the node user with dropped capabilities and no-new-privileges; API root filesystem is read-only with a writable /tmp and public-upload volume. JSON logs rotate at 10 MiB x 3 per service. Nginx access logs contain request IDs, method, status and duration rather than URLs, queries or cookies; error logging is restricted to critical proxy failures. Application 500 logs use sanitized route templates and request IDs. Protected API responses, including failed authorized-area requests, use no-store.

Example release sequence (review on the intended host; these commands have only been rehearsed locally):

```sh
node --env-file=/secure/.env.production scripts/check-production.mjs
# Set RELEASE_TAG to an immutable reviewed release identifier in that file.
docker compose --project-name flowbase --env-file /secure/.env.production -f compose.production.yaml -f compose.https.yaml config --quiet
docker compose --project-name flowbase --env-file /secure/.env.production -f compose.production.yaml -f compose.https.yaml build api web
docker compose --project-name flowbase --env-file /secure/.env.production -f compose.production.yaml -f compose.https.yaml up -d --wait postgres
# Take an encrypted backup first when upgrading an existing database.
docker compose --project-name flowbase --env-file /secure/.env.production -f compose.production.yaml -f compose.https.yaml run --rm --no-deps api node apps/api/node_modules/prisma/build/index.js migrate deploy --config apps/api/prisma.config.ts
docker compose --project-name flowbase --env-file /secure/.env.production -f compose.production.yaml -f compose.https.yaml up -d --wait
```

Record the resulting image digests and migration version in the release record. For an additive-schema application rollback, select the previous compatible image tag and restart API/web; retain data and volumes. Never drop ledger tables or run `down -v` as an application rollback. Incompatible schema rollback needs an explicitly planned restore to a new isolated project and reconciliation of all writes after the backup.

## Encrypted backup and restore drill

`node scripts/operations.mjs keygen --key-file /secure/flowbase-backup.key` creates a new 256-bit key without printing it. Store it separately from the backup destination, with a protected offline/off-site copy. Unix file modes are 0600; on Windows apply equivalent account-specific ACLs. A key file must never be uploaded to the same unrestricted storage as encrypted artifacts.

```sh
node scripts/operations.mjs backup --project flowbase --env-file /secure/.env.production --key-file /secure/flowbase-backup.key --directory /backups/flowbase/UNIQUE-UTC-TIMESTAMP
node scripts/operations.mjs restore-drill --allow-local-drill --image flowbase-api:REVIEWED-TAG --key-file /secure/flowbase-backup.key --directory /backups/flowbase/UNIQUE-UTC-TIMESTAMP
```

Backup invokes `pg_dump -Fc`, then archives public uploads through a one-off API image with the same named image volume. The source is append-only: do not manually delete public upload files during backup. Private evidence is already inside the database dump. Each artifact uses a fresh random IV, AES-256-GCM authentication and a checksum in manifest.json. Use a fresh directory per backup; existing encrypted files are never overwritten. Temporary plaintext files exist only in a private temporary directory during the command and are removed afterwards; the host itself still needs disk/access protection.

The drill requires a local npipe/unix Docker context. It authenticates/decrypts both artifacts before restoring to a fresh throwaway PostgreSQL container and image extraction container, without mounting live database/image volumes. It validates balanced journals, nonnegative financial balances, refund limits and stored evidence digests, records count/digest results without plaintext balances, and removes only its own randomly named containers and temporary directory. `restore-drill.json` is a verification receipt, not another database backup. A successful drill proves those local artifacts restore; it does not prove an off-site copy or production RTO/RPO.

Schedule backup outside the app using the host scheduler, alert on nonzero exit, copy encrypted artifacts off-site with integrity verification, and define retention with the business owner. Scheduling frequency, off-site credentials and retention were not provided and are not silently created. Test a downloaded off-site copy periodically. Do not delete the last known-good backup until a newer one has passed a drill.

For an actual incident, stop writes, keep the old stack/volumes, restore into a new empty project, verify it before routing traffic, and reconcile writes after the backup. Authenticate/decrypt using the recovery utility into an access-restricted staging directory; use pg_restore --no-owner --exit-on-error against the new empty database and extract images only into the new image volume, restoring node ownership. Keep SMTP disabled during validation so restored pending jobs do not send messages prematurely. Revoke restored staff sessions and stale one-time links on the restored copy before public reactivation, then verify owner login, permissions, balances, refunds and private evidence. A real restore/cutover remains an operator-approved action; the rehearsal utility never targets a live database.

## Final external handoff

Required before go-live: intended VPS/access method, real domain/DNS, trusted TLS certificate and renewal, deployment secrets, SMTP provider if password email is needed, off-site backup destination/key custody, agreed backup frequency/retention, and operator/printer acceptance. Single-API operation remains intentional. The existing 30-guest benchmark is a regression probe rather than server sizing or an SLA. No multi-replica socket adapter, stock system or payment gateway was added.


## Executed local verification (2026-12-07)

- Host contracts/API/Next.js production build, strict typecheck, lint and `git diff --check` passed.
- Unit: 25 passed. Dedicated PostgreSQL integration: 37 passed. Chrome browser: 14 passed (full final rerun). Financial command races and realtime isolation assertions remain enabled. An earlier browser run encountered a transient connection reset on a read; the complete rerun passed without weakening assertions.
- Runtime and full dependency audits reported no known vulnerabilities after the updates; the initial runtime audit had eight high-severity entries. This result is time-bound to this registry check.
- Both Linux Docker targets built with the pinned lockfile and generated Prisma client. The production image excludes host .env and web .env.local; container checks confirmed UID 1000 and blocked root-filesystem writes.
- A separate `flowbase-hardening-local` Compose project used a fresh isolated PostgreSQL volume, all 15 migrations, NODE_ENV=production, a generated local-only self-signed localhost certificate and loopback HTTPS on 8446. API/web health passed. The rehearsal used only synthetic accounts and amounts; no existing development database was migrated or replaced in this phase.
- `scripts/https-smoke.mjs` verified the production cookie's Secure/HttpOnly/SameSite flags, authenticated browser dashboard, public image upload/read, private evidence upload/download/no-store/nosniff, rejection of a public evidence URL, disabled Swagger, rejected foreign Origin, and a login limiter that could not be bypassed with forged forwarded addresses. Ignoring the generated self-signed certificate is restricted to this localhost test context.
- Encrypted backup artifacts were created at `backups/stage6-rehearsal-20261207`. A fresh throwaway database and image container restored one journal/two ledger entries/one private evidence image/one public image, with zero unbalanced journals, negative financial balances, invalid evidence digests or over-refunds. The restored user/membership/account/payment/refund counts, per-account balance digest, private evidence digest and public image digest matched the controlled unchanged source. Temporary drill containers were removed; live data/volumes were never restore targets.
- Crypto tests verified round-trip restoration, wrong-key failure, ciphertext tampering rejection, removal of failed plaintext output, and preservation of existing destination files. Windows rehearsal secret files were restricted to the current user and SYSTEM; no keys were printed or committed.

The local backup contains synthetic data only. Real backup retention, off-site transfer, trusted public certificate, DNS/server security and physical printer acceptance still need the intended operational environment. The latest existing 30-guest local regression benchmark recorded zero duplicate orders, menu P95 26 ms, submit P95 2,325 ms and socket visibility P95 2,508 ms; it is not a production SLA and does not satisfy the earlier 2-second visibility target. Optimize/size against the actual server workload before promising that target.

All six implementation/preparation roadmap stages are complete locally. Public deployment and external operational activation remain pending the handoff details above.

Final local image IDs: `flowbase-api:stage6` = `sha256:cf7fbb73ec193eaa51c6ca85e7fcc20ac74c2faa685235ace04475bfb49512d7`; `flowbase-web:stage6` = `sha256:120ca8119940d75556ce6808a167ae72ac8c85af034aa742ed57e632476d6b70`. The final images passed the HTTPS smoke again. The rehearsal stack was then stopped and removed without deleting its named data/image volumes; the normal local application remains available on port 3000.
