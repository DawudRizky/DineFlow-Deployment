# DRY refactor

## Simplified, flexible ordering

The [flexible-ordering change](flexible-ordering.md) reuses one storefront and composer for shop takeaway/table QR, one guest-access issuer/cookie policy, one closure guard for manual/automatic completion, and shared location/handover policies. Tables are optional; no synthetic table is introduced. Drafts add an optional requestSessionId alongside the persisted retry key to preserve a submission's original sale across lost responses and cashier completion. Earlier claims about retaining the exact draft shape describe the prior refactor; old drafts remain readable. This feature adds one non-destructive database migration and passes 17 unit, 21 integration and 5 browser tests.

## Follow-up backlog implementation (3 December 2026)

The [backlog status](DRY_BACKLOG.md) now records all 28 confirmed findings implemented, 20 optional candidates implemented and 8 deliberately retained with reasons. Shared guest identity enforces exclusive expiry across HTTP/socket/join; FE validation and copy derive from shared limits, print outcomes and metadata. Print DTOs separate kitchen documents without prices from financial documents. Storage, protocol, demo fixtures, Compose/Docker, package versions and test harness knowledge now have designated shared owners.

Follow-up checks passed: lint, strict typecheck, production build, 16 unit tests, 20 real PostgreSQL integration tests, 2 Chrome E2E tests, both Compose configurations and Docker build checks. New coverage verifies guest expiry before/at/after the boundary. This stage did not deploy, run real payments, test physical printers, or build complete Docker images. Current local benchmark event visibility P95 is 2,447 ms, above the 2-second target, with zero duplicate orders.

Scope: remove duplicated knowledge and responsibilities while preserving ordering, billing, authorization, data snapshots and print behavior. No database schema migration or production deployment.

## Stages

- [x] Shared date/currency/payment presentation and reusable line/amount/image-upload components.
- [x] Shared schema projections, limits, session policies and transactional owner protection.
- [x] Split ordering and catalog editing into focused modules; keep one implementation per behavior.
- [x] Audit call sites, check types/lint/domain tests, real PostgreSQL integration, browser and production build.

## Review principles

Extract shared behavior when its consumers must change together. Keep explicit financial commands and object/outlet authorization checks visible. Similar syntax in unrelated actions is not enough reason for a generic abstraction. A clone detector does not prove DRY: the baseline scan found no token clones at 70 tokens/6 lines, while manual inspection found duplicated semantics in formatters, upload handling, line/amount markup, TTLs and limits.

## Verification

Completed 3 December 2026:

- Strict typecheck and production build: passed.
- Domain/unit tests: 14 passed, including Jakarta day boundaries, cart merge/quantity/reprice, payload projections, scoped drafts and shared reason validation.
- Real PostgreSQL integration: 19 passed, including concurrent owner removal/demotion, transaction races, private kitchen payloads and socket scopes.
- Chrome E2E: 2 passed. The complete 360px ordering/payment flow now also checks draft separation across tables, persisted retry after a committed-but-lost response, shared menu photo upload, and logo upload while editing another field.
- Lint guards: confirmed to reject raw UI formatters, direct fetch and inline file inputs.
- Browser verification initially could not start because Docker/PostgreSQL had stopped; database was restarted and readiness restored before the passing run. A first warm-up login check failed; both tests passed on the subsequent stable-server run.

No database schema migrations, production deployment, real payments or physical printer tests were performed for this refactor. Existing public URLs, storage keys and draft JSON structure are retained. Draft metadata is validated before restoration; retry keys are persisted synchronously before HTTP submission. Shared reason validation now consistently trims whitespace rather than accepting blank status/session reasons.

## Sources after refactor

| Shared knowledge | Owner |
|---|---|
| Currency, Jakarta timestamps, business date bounds | contracts/formatting.ts |
| Total calculation | contracts/money.ts |
| Roles, capability scopes, fulfillment graph/labels | contracts/workflow.ts |
| Payment method set and human labels | contracts/payments.ts |
| Order/reason/image/pagination limits and session TTLs | contracts/policies.ts |
| Mutation validation, modifier schemas, canonical input types | contracts/schemas.ts |
| Public read types and staff/kitchen privacy boundaries | contracts/models.ts |
| Modifier quotes and schema-derived editor projection | contracts/catalog.ts |
| Lines and financial rows across screens | web/components/line-items.tsx, amount-summary.tsx |
| Image input/error lifecycle and upload transport | ImageUploadField, web/lib/api.ts |
| Cart merge, quantities, repricing, request projection | ordering/cart.ts |
| Scoped draft + synchronous retry-key persistence | ordering/use-cart-draft.ts |
| Ordering workflow orchestration | ordering/use-order-cart.ts |
| Admin editing responsibilities | catalog/category-manager.tsx, menu-editor.tsx, modifier-groups-editor.tsx |
| Password policy and code expiry/creation | api/auth/passwords.ts, api/core/credentials.ts |
| Last-owner protection inside serializable transactions | api/admin/staff-policy.ts |
| Menu/order relational includes and price-free kitchen projection | api/catalog/catalog.queries.ts, api/orders/order.queries.ts, order.presenters.ts |

Frontend lint guards reject local date formatters, direct fetch, inline file inputs and backend/ORM imports outside their designated owners. Guard smoke checks confirmed date, fetch and upload copies are rejected. Structural similarity in ordinary fields, distinct API commands and print/screen layout remains deliberate; it does not duplicate financial/security algorithms.
