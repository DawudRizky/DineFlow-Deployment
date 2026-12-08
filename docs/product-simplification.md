# Product simplification and storefront editor

## Audit before implementation

Scope: existing Nest modular monolith, Prisma/PostgreSQL schema/migrations,
Next client routes, shared contracts, cookie/membership guards, finance/ordering
services, upload pipeline, realtime outbox, deployment scripts and regression tests.
Keep all working ledger, refund, payment, printing and guest ordering workflows.

Verified issues: sidebar interleaves finance, operations and settings; public
catalog access is coupled to QR ordering; catalog reads the outlet repeatedly;
cashier queue takes the newest 200 orders regardless of whether older orders
remain active; auth guard reloads the same organization after identity resolution.
Homepage editing and dashboard widget preferences do not exist. Current draft
branding is not a separate homepage publishing mechanism.

Not established: unused runtime dependencies, duplicate financial calculations,
production query bottlenecks or production INP. Do not remove dependencies or
replace ledger services on suspicion. A production-scale capacity claim is not
supported. Existing preload measurements remain lab evidence only.

## Decisions

Finance remains core; Sales uses POS/TABLES/KITCHEN; Storefront is independently
enabled, with legacy QR_ORDERING retaining storefront compatibility. QR ordering
continues to require POS. No freeform code, CMS framework or new infrastructure.
Use the existing organization identity, outlet product catalog and upload audit.

Homepage defaults apply to the organization; product references render only from
the current outlet catalog. No outlet override layer is introduced. Draft and
published JSON, previous publication and optimistic revision live in one small
organization record. Publication/restore validates all references and commits
atomically with audit/outbox. Reset affects draft only. Public reads never expose
draft/previous data. The public cache is bounded, organization-keyed and explicitly
invalidated on publication, under the existing single API replica assumption.

Personal dashboard card visibility/order belongs to the current membership, not
global branding. Use simple up/down controls and checkboxes, not drag-and-drop.
Keep existing URLs compatible; group navigation and link related settings rather
than duplicating settings forms. No history is deleted.

External production blockers remain: real SMTP credentials/from address,
VPS/domain/trusted HTTPS, encrypted off-site backup destination/retention/key
custody, physical printer acceptance and representative load/field timing tests.
Local templates and checks are not evidence these external operations are active.

## Owner usage

1. Open **Identitas & modul** and enable **Katalog & homepage publik**. Legacy
   businesses with **Pemesanan QR** already have storefront access. Read-only
   storefront does not require POS; ordering still requires QR/POS.
2. Open **Homepage toko** (`/storefront`). Edit the eight fixed sections: Header,
   Banner utama, Tentang bisnis, Kategori produk, Katalog produk, Produk unggulan,
   Informasi bisnis and Footer. Toggle visibility and use Naik/Turun for ordering.
3. Empty titles/text/images inherit existing identity where appropriate. Upload
   hero/about images through the existing image field. Featured items reference
   active products in the selected outlet; they do not duplicate product data.
4. Choose Klasik, Ringkas or Etalase for a simple reusable starting template.
   Changing template replaces the local draft; it does not publish automatically.
5. Check desktop/mobile preview. Both preview and public view use HomepageRenderer
   and the same public catalog projection. A sandboxed iframe provides a real
   375px/1100px viewport and isolates workspace styles; React portals reuse the
   renderer without serializing user HTML or loading scripts in the frame.
   Preview links are inert. There is no
   separate preview implementation or arbitrary HTML/CSS/JavaScript support.
6. **Simpan draft** keeps changes private. **Publikasikan** validates and publishes
   the current draft atomically. Review its confirmation for business-wide scope.
   Conflicting editor revisions fail instead of overwriting a newer edit.
7. **Reset draft** restores the classic draft without modifying the live page.
   **Pulihkan publikasi sebelumnya** swaps the current/previous published config.
   Only one previous publication is retained; restoration rechecks current asset
   and product authorization/availability.

Homepage defaults apply to all outlets in the organization. Featured references
are selected from the active outlet; public responses remove references not in
their own outlet catalog. Edit a featured selection from its originating outlet,
or use **Kosongkan produk unggulan** before choosing a new one. Outlet-specific
homepage overrides and cross-outlet product selection are intentionally absent.

Dashboard **Atur kartu** supports visibility and order of the six metric cards.
Preferences are personal to the current membership/outlet, included in identity
without another initial dashboard request, and never change ledger calculations.
Reports retain all cards. Chart and account/journal table layout remains fixed.

Navigation is grouped into Finance, Sales, Storefront and Pengaturan. Related
onboarding, legacy staff, receipt and QR setup links live under **Identitas &
modul**, and category management is linked from accounts. Existing URLs continue
to work. Owner receipt/settings configuration remains available directly even
without Sales; operating Sales endpoints remain module-guarded. Onboarding has a
dashboard shortcut so optional setup need not block using the core.

Sidebar coordinates survive shell remounts when navigating between route layouts,
including back navigation. Desktop vertical and mobile horizontal positions are
kept in a single in-memory record scoped to user/organization/outlet/permissions
and enabled modules. No page data or persistent browser storage is added; a full
document change on outlet switch/logout starts a fresh position. The main page
retains Next's normal navigation scrolling behavior.

## Security, storage and performance boundaries

- New `Homepage` table: organization primary/foreign key, draft/published/previous
  JSON and separate edit/publication revisions. No existing row is overwritten by
  migration. Membership gains nullable dashboardLayout; absent config uses defaults.
- Additive order indexes cover guest history and outlet/status/time queue queries.
  An ordinary index build can hold writes on a large table: rehearse migration on
  staging and schedule rollout appropriately, after backing up database/images.
- Owner membership and enabled storefront are rechecked inside the publication
  transaction. Shared requireBusinessImages validates upload audit ownership for
  branding and homepage; product validation is scoped to the current outlet.
- Public config cache: at most 100 organizations, twenty-second expiry, no draft
  data or guest identity. Publish/restore invalidates after commit. An epoch keeps
  an older read from repopulating it after publication. Draft-only saves do not
  invalidate published cache. Existing client protected-cache isolation remains.
- All application API responses except health now explicitly use no-store,
  including personalized public guest/menu responses. Public image assets remain
  separate. No HTTP/shared caching of guest context is introduced.
- Cashier filters are applied before the 200-row limit. Active/pending pages show
  oldest first and expose previous/next controls; all-history mode keeps latest
  first. Pagination is bounded OFFSET, not a claim of unlimited queue scalability.
  Kitchen's existing bounded queue remains; cursor pagination is deferred until
  representative workload demonstrates a need.
- Auth guard reuses the authoritative organization already loaded in identity;
  the now-unused duplicate organization lookup helper was removed. Public catalog
  loads outlet/organization together, filters active categories at the database,
  and reuses the published config cache.
- ProductCard, module toggles, homepage schemas/registry and renderer are shared.
  Ordering/cart code is dynamically imported when ordering UI actually renders.
  No editor module is imported into the public page. Existing preloading budgets,
  skeletons, request deduplication and shared live refresh continue to apply.
- No runtime dependency was added or removed. Dependency removal was not justified
  by the audit. No Redis, extra API replica, external CMS or site-builder engine.

## Verification scope and operational handoff

Before changes, the existing integration suite passed 38 checks. The existing
three-context navigation benchmark was recorded against the prior production
build. After implementation, tests include conflicting publications, public cache
invalidation, unpublished draft privacy, previous-version restore, foreign image
and product rejection, cross-outlet featured-ID removal, owner revocation, personal
dashboard scope and active queue visibility behind 201 newer completed orders.
Browser coverage exercises actual editor controls, section visibility/order,
desktop/mobile preview, public draft separation, publish/restore/reset and saved
dashboard cards, alongside existing financial/guest/printing workflows.

The local development database was backed up to the ignored
`backups/flowbase-before-homepage-20261208.dump` before additive migration
`20261208110000_homepage_preferences`. Migration was applied to local development
and the dedicated `_test` database, not to production. Existing database/image
backup and isolated restore procedures remain in
[the deployment runbook](deploy-flowbase.md). A fresh homepage-inclusive restore
drill and physical printer checks still belong to deployment acceptance.

External SMTP delivery, public DNS/HTTPS, scheduled off-site transfer/retention,
field INP, real-user capacity, multi-replica realtime and physical printer output
are not verified or activated by these changes. No production-ready claim is made.

## Changed files in this phase

- Contracts: `packages/contracts/src/{homepage,finance,models,index}.ts`.
- Database: `apps/api/prisma/schema.prisma` and
  `migrations/20261208110000_homepage_preferences/migration.sql`.
- API: `app.module.ts`, `main.ts`, `auth/auth.ts`, `catalog/catalog.service.ts`,
  `orders/orders.service.ts`, `pos/pos.controller.ts`, workspace controller/service,
  `workspaces/public-module.guard.ts`, `uploads/image-ownership.ts`, and the new
  `storefront/homepage.controller.ts` / `homepage.service.ts`.
- Web: `lib/{api,navigation}.ts`, `components/staff-shell.tsx`, `app/globals.css`,
  business/onboarding/POS pages, new `app/storefront/{layout,page}.tsx`, finance
  workspace/preferences, ordering catalog/customer menu/product card, and
  `features/storefront/homepage-renderer.tsx` / `homepage-preview.tsx`.
- Tests: `tests/homepage.test.ts`, `tests/integration/reports.test.ts`,
  `tests/e2e/storefront.spec.ts`.
- Documentation: this document, README, AGENTS.MD and implementation progress.
  Earlier unrelated/preloading changes in the working tree were preserved.

## Executed verification and measurements (2026-12-08)

- Lint, strict workspace type checking, contracts/API builds and Next production
  build passed. Unit tests: **32 passed**. Full HTTP/PostgreSQL integration suite:
  **40 passed**, including the expanded cross-outlet/HTTP-cache assertions.
- Full Chrome browser suite: **22 passed**. The two homepage/dashboard tests were
  rerun successfully after the final isolated preview viewport change. Existing
  receipt/settings URLs remain covered. Desktop/mobile screenshots were inspected.
- No new runtime dependency or removed runtime dependency; the unused auth lookup
  was removed and duplicated module toggles/image-ownership checks were consolidated.
- `git diff --check` passed. CI itself and a fresh production Docker rebuild were
  not executed in this phase; the host production builds were verified.

Navigation benchmark: same Windows/Node/Chrome, production build, local PostgreSQL,
three fresh contexts per version, 1440x1000, dashboard to accounts and sixteen
seconds of subsequent observation, no throttling or concurrent test suite.

| Median | Before this phase | After |
| --- | ---: | ---: |
| Completed initial requests | 35 | 32 |
| Completed journey requests | 51 | 49 |
| API requests | 11 | 11 |
| LCP | 332 ms | 224 ms |
| Navigation to destination heading | 40 ms | 49 ms |
| Browser-observed API response duration (pooled) | 24.95 ms | 19.61 ms |

LCP improved in this small local sample; navigation-to-heading was nine milliseconds
slower. Do not claim universal improvement. Browser API timing includes transport
and endpoint mix, not only database execution. Before had one interaction with
24ms Event Timing entries; after had no entries at the 16ms threshold. Neither is
enough to establish field/p75 INP improvement. No comparable historical encoded-JS
byte baseline was captured, so no percentage bundle-size reduction is claimed.
See [all six raw navigation runs](performance-simplification-2026-12-08.json).

Existing simultaneous-load probe (101 items, 20 tables, 30 guests, two cashiers):

| P95 / invariant | Before | Final after |
| --- | ---: | ---: |
| Menu response | 26 ms | 33 ms |
| Order submission | 2,179 ms | 2,233 ms |
| Order-to-socket visibility | 2,458 ms | 2,729 ms |
| Duplicate orders | 0 | 0 |

The burst probe did **not** improve and the two-second visibility target remains
unmet. Visibility is measured from the start of submission, so it includes command
processing/serialization plus the existing 500ms outbox clock. Submission itself
exceeds two seconds at P95. We preserved financial/session validation and did not
increase idle polling to mask this result. Profile serializable retries/connection
pressure on intended hardware before proposing further concurrency changes.

`EXPLAIN (ANALYZE, BUFFERS)` on a small local test fixture used the new status index
for active queue reads (34 rows, 0.335ms execution) and the new guest/time index for
guest history (one row, 0.050ms). These are query-shape checks, not production-scale
capacity evidence. Plans are retained in ignored `tmp/simplification/query-plans.json`.
One post-test idle snapshot showed API working set 165.1MiB and web 110.1MiB;
there is no comparable pre-change/peak CPU or RSS trace. It is not a VPS sizing SLA.

Next operational checks: staged migration/index timing, representative queue and
ledger workload, field LCP/INP, actual scheduled off-site backup/restore, external
SMTP delivery and physical printer acceptance. The existing single API replica
and external setup requirements remain intentional and explicitly unresolved.
