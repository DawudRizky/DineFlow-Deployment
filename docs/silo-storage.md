# Self-hosted Silo storage

Public product, logo and homepage images can use PGSTY Silo through the standard
S3 API. Private financial evidence remains in PostgreSQL with authorized downloads.
The local provider is still available; there is no database migration for storage.

## Local setup

Copy `.env.silo.example` to ignored `.env.silo.local`. Generate separate root and
application credentials. Use random secrets of at least 32 characters. Root
credentials belong only to Silo/bootstrap, never the application or browser.

```powershell
docker compose --project-name flowbase-storage --env-file .env.silo.local -f compose.silo.yaml up -d
```

The template binds API port 19000 and console port 19001 to localhost. The init
service creates a private bucket and application credentials with list/read/write
access to this dedicated bucket. Application credentials cannot delete objects or
create buckets. Silo's filtered bucket listing may still show the allowed bucket.
Do not enable anonymous bucket access.

Before enabling S3 in the application, load the storage settings from the private
environment file and copy existing files. Keep UPLOAD_DIR pointing to the existing
image directory. Build the API first:

```powershell
pnpm --filter @dineflow/api build
node --env-file=.env --env-file=.env.silo.local apps/api/dist/apps/api/prisma/storage-assets.js migrate
node --env-file=.env --env-file=.env.silo.local apps/api/dist/apps/api/prisma/storage-assets.js migrate --apply
```

The first command is a dry run. Apply copies files and verifies read-back SHA256;
it never deletes local sources or changes database references. Then set the S3
settings in the API environment and restart it. Do not copy root credentials into
the API environment. Normal operation uses `S3_LOCAL_FALLBACK=false` so missing
objects are visible rather than silently masked. Explicit fallback is available
only for staged migrations; it does not hide service outages or access denial.

## URLs, isolation and compression

Existing `/uploads/:key` URLs are preserved through the API streaming controller.
The bucket itself remains private, while these images are intentionally public.
Successful immutable image responses receive long cache headers; errors use
`no-store`. New keys map to `organizations/{id}/outlets/{id}/{uuid}.webp`;
legacy files map to `legacy/{key}`. Existing backend ownership and permission
checks remain mandatory; object prefixes alone are not authorization.

Uploads retain Sharp validation: 5 MiB input limit, 20 megapixel limit, maximum
1000 pixel dimension and WebP quality 82. Identical retries are accepted;
different bytes cannot replace an existing key. No private evidence is uploaded
to the public asset bucket. Failed database writes can leave unreferenced public
objects; review these manually before any future cleanup implementation.

## Production and recovery

Merge `compose.silo.production.yaml` after `compose.production.yaml`. Persist
`ASSET_STORAGE_PROVIDER=s3`, `S3_ENDPOINT=http://silo:9000` and
`S3_ALLOW_INSECURE_INTERNAL=true` in the production environment file as well:
one-off backup commands use the base Compose file. External endpoints require
HTTPS. Keep Silo ports private and expose customer images through the existing
HTTPS application proxy. Protect the console through SSH tunneling or equivalent
restricted administration access.

Use the existing encrypted backup command in the deployment guide with the new
API image. It exports both S3 objects and remaining local assets into the image
archive, including objects that have no local copy. It needs temporary disk space
for the export. Unknown bucket key layouts fail explicitly. Restore drills check
the database, evidence and image archive in disposable containers. To recover S3,
restore the flat image archive to UPLOAD_DIR and run the verified migration into
a fresh bucket before switching the application. Keep the old volume until the
recovery and application checks succeed. Store encrypted backups off the VPS and
keep their encryption key separately. A bucket on the same VPS is not an offsite
backup or high availability. Do not delete the Silo volume during redeployment.

The image is pinned to the supplied, verified November 12 release and digest in
`compose.silo.yaml`, not a floating latest tag. Review upstream fixes, compatibility
and the project's AGPL license before each production upgrade; test read/write,
backup and recovery before updating the pin.

Sources: [PGSTY repository](https://github.com/pgsty/silo),
[release](https://silo.pgsty.com/release/silo-20261112/),
[compatibility](https://silo.pgsty.com/compatibility/versions/).

## Local verification (2026-12-08)

Silo was activated locally on ports 19000/19001. The migration copied and
read-back verified 125 existing images (784344 bytes); source files were retained.
Signed write/read and immutable retry passed. Anonymous reads, application delete
and bucket creation were denied. HTTP image delivery returned WebP with immutable
cache headers; missing objects returned 404 with no-store.

Validation passed: 35 unit tests, 40 integration tests (isolated local provider),
24 browser tests against the running S3-backed API, lint, typecheck, runtime
dependency audit and Linux Docker build. An isolated Docker rehearsal created
S3-only dummy assets, encrypted the database and object export, then restored
13 journals, 27 entries, one private evidence attachment and 16 public images.
The rehearsal containers were stopped; the main local Silo service stays active.
Production deployment, TLS exposure and scheduled offsite backups are still
operator deployment steps, not completed by this local verification.
