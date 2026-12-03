# DineFlow implementation

Scope: local implementation of the supplied specification; no production deployment or live payment transactions.

## Architecture and DRY
- Shared contracts own schemas, state labels, currency formatting and pure total calculation.
- API feature services own business rules. Controllers only authorize, validate and delegate.
- Transaction runner centralizes serializable retry, idempotency, audit and outbox writes.
- Web uses one API client, catalog/cart components and staff shell across workflows.
- No generic CRUD abstraction for financially sensitive operations; explicit commands preserve invariants.

## Milestones / acceptance
- [x] Foundation: workspace, environment, PostgreSQL schema/migrations, auth/RBAC; startup and role boundaries verified.
- [x] Catalog/tables: category/menu/variant management, QR, staff-opened session, join and code rotation; optional convenience mode.
- [x] Customer: mobile menu/tray, modifiers, persisted order, stable retry keys and private status page.
- [x] Operations: scoped Socket.IO/outbox, queue, manual/add-on orders, immutable KOT, cancellation tickets, fulfillment and print outcomes.
- [x] Settlement: immutable bill/version, reopen, cash/manual QRIS verification, concurrency protection, receipt and eligible closure.
- [ ] Final operational hardening: reports/audit/security/docs/basic accessibility implemented; remaining gates below.

## Verification record
Actual local verification (3 December 2026):
- `pnpm install`, Prisma generate and seven migrations: passed. Dedicated local PostgreSQL uses port 55439 because 5432 belonged to another project.
- `pnpm lint`: passed.
- `pnpm typecheck`: passed, including root tests and all workspaces.
- `pnpm test`: 6 passed.
- `pnpm test:integration`: 18 passed (HTTP + real PostgreSQL, races, RBAC, private sockets and benchmark).
- `pnpm test:e2e`: full Chrome workflow at 360px passed, including response dropped after server commit, safe retry with one order, catalog labels and sort persistence, and cold startup.
- `pnpm build`: host production web/API build passed. Final Linux Docker targets `api` and `web` both built successfully.
- Development and production `docker compose config --quiet`: passed. Development OpenAPI JSON returned HTTP 200.
- Container runtime: Nginx homepage/readiness 200, login 201, protected catalog 200, logout 201. API UID 1000 and image directory write verified. Temporary smoke containers stopped.
- Local pg_dump/pg_restore smoke: original/restored bill count and total matched (2 / 55440 rupiah).
- Representative 101-item/20-table/30-guest/2-cashier benchmark: menu p95 15ms; submit p95 2555ms; socket visibility p95 2842ms; 30 unique persisted orders. Visibility target 2s not met under simultaneous burst.

## Remaining operational gates
- Physical thermal printer, driver, actual cashier/guest devices and noncash merchant workflow.
- HTTPS/production deployment, encrypted off-site backup plus image restore, CI execution on remote runner.
- Full accessibility/manual failure-mode review and further performance tuning for the 2-second burst visibility target.

## Deferred
P1/P2: automated printer agent, gateway, refunds, partial/split payments, inventory, SaaS subscriptions.

## DRY refactor follow-up

The requested follow-up refactor is complete for the audited shared behaviors and modules. Canonical definitions now own formatting, validation/projections, workflow/capabilities, limits/TTLs, upload transport, cart persistence and editing responsibilities. Current verification results and intentional boundaries are maintained in [the DRY audit](docs/dry-refactor.md). Final local login and readiness checks returned HTTP 200. Operational hardware/deployment gates above remain separate from this code refactor.
