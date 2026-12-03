# Deployment, backup and recovery

Panduan utama ada di [tutorial deploy README](../README.md#tutorial-deploy-vps): langkah VPS, bootstrap, HTTPS, staging dummy, backup dan update. Gunakan `-p dineflow` pada seluruh perintah production di bawah agar nama proyek/volume sama dengan tutorial. Untuk staging gunakan `-p dineflow-staging` dan port berbeda melalui `PROXY_PORT`.

No production deployment has been performed. Compose templates target a single VPS and one API replica. Configure real HTTPS/DNS and credentials before using them.

## Preparation

Copy `.env.production.example` to `.env.production`; set a long random URL-safe database password and actual HTTPS APP_ORIGIN. Never commit this file. Password characters in DATABASE_URL must be URL-encoded; a random hex password avoids encoding errors. Do not use demo accounts in production.

```sh
docker compose -p dineflow --env-file .env.production -f compose.production.yaml build
docker compose -p dineflow --env-file .env.production -f compose.production.yaml up -d postgres
docker compose -p dineflow --env-file .env.production -f compose.production.yaml run --rm --no-deps api node apps/api/node_modules/prisma/build/index.js migrate deploy
```

Bootstrap an empty installation via a one-off API container, passing OWNER_EMAIL, OWNER_PASSWORD (16+), OUTLET_NAME and OUTLET_SLUG through securely supplied environment variables, then run:

```sh
node node_modules/tsx/dist/cli.mjs apps/api/prisma/bootstrap.ts
```

This command is run from `/app` inside the API image. Bootstrap refuses an installation with any existing user. Remove bootstrap credentials after account creation. Then:

```sh
docker compose -p dineflow --env-file .env.production -f compose.production.yaml up -d
docker compose -p dineflow --env-file .env.production -f compose.production.yaml ps
```

The supplied proxy listens only on VPS loopback `127.0.0.1:8085`. Terminate HTTPS with an existing host Nginx/Caddy and forward the public domain to this port; preserve Host/Origin and WebSocket upgrade. Obtain/renew certificates with your chosen ACME setup. Do not expose database, API or dev ports. Test secure cookies and CSRF from the real domain before restaurant use. Backend mutations only trust the configured APP_ORIGIN.

Docker image runs as `node`; named image volume at `/data/uploads` must be writable by UID 1000 (initialize ownership through a one-off container if required). PostgreSQL persists in a named volume. No seed runs automatically. Migrations execute once explicitly before rollout. Frontend proxy routes are also handled directly by Nginx, so API_INTERNAL_URL does not need to be public.

## Backup and restore

Schedule encrypted `pg_dump -Fc` backups plus image-volume archives at an interval appropriate for the outlet. Retain daily/weekly copies on separate storage. Use a protected backup principal, encryption-at-rest and restricted file permissions. Avoid PowerShell text redirection for binary pg_dump output; run dumping inside the container to a temporary binary file and copy it out with `docker cp`.

Restore practice: start an isolated PostgreSQL instance/database, restore a backup with `pg_restore`, restore matching image files, run readiness, verify bill/payment counts and sample immutable receipts. Record backup timestamp, checksum and observed restore duration. A written backup plan is not evidence of a successful restore test.

## Upgrades and incidents

- Inspect `docker compose ... logs --tail 200 api web proxy`; do not log credentials or customer notes.
- Back up DB/images before migrations; deploy images built from the reviewed lockfile.
- Schema migrations can make old binaries incompatible. Rollback may require a tested data/schema restoration rather than simply reverting the image.
- Keep unsent customer cart during network outage. Never queue offline payments. Use numbered paper fallback and reconcile once; do not automatically replay uncertain transactions.
- Monitor readiness, restart counts, database disk usage and outbox backlog. Container restart policies are included.
- Periodically delete expired staff sessions/guest credentials under your retention policy. Keep financial snapshots and audit according to the business's record policy; purge private token hashes separately.

Capacity estimates in the spec are targets only. Representative 100-menu/20-table/30-guest load benchmarking remains necessary before claiming operational capacity or SLA.
