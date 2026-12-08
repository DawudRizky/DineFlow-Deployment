# Asset provenance

`apps/web/public/pastry.svg` and vectors in `apps/api/prisma/demo-assets.ts` are original illustrations created for this repository. Explicit development seed rasterizes them to transparent WebP in UPLOAD_DIR. They represent croissant, almond croissant, chocolate pastry, cinnamon roll, coffee and matcha. They are illustrations, not real product photography.

No reference-post screenshots, proprietary bakery branding or external food photos are copied or hotlinked. Icons come from the installed Lucide package under its package license. Google Fonts DM Sans/Playfair Display are requested through CSS with system sans/Georgia fallbacks. Production outlet owners may replace illustrations with their own authorized product photos.

## Agreed storage direction (2026-12-08)

The user selected self-hosted PGSTY Silo. Public images now support a configurable
S3 adapter alongside local storage. See [setup, migration and recovery](silo-storage.md).
Private financial evidence remains in PostgreSQL with scoped downloads.
Compression and tenant ownership checks remain enforced before upload.
Existing URLs are retained, migration verifies checksums and keeps local copies.
Back up both database and objects offsite; a Silo volume on the same VPS is not
a separate recovery location.
