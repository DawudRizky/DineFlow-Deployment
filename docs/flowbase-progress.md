# Flowbase MVP implementation report

## Implemented scope

Product simplification now adds grouped Finance/Sales/Storefront navigation,
independent read-only storefront, owner homepage draft/publish/previous-version
restore and membership-scoped dashboard card preferences. Cashier queue filtering
is performed on the server with bounded pagination so old active orders do not
disappear behind newer completed orders. See [current design, verification and
limits](product-simplification.md); earlier phase documents describe their scope
at the time, rather than the current missing-feature list.

Follow-up step 6 (local production preparation) is implemented: patched dependencies/current audit, stricter production configuration, protected-response no-store, trusted proxy handling, safer logs/container settings, optional direct TLS, encrypted backups and an isolated restore drill. See [executed readiness checks and deployment/recovery runbook](flowbase-production-readiness.md). All six local implementation/preparation stages are complete. Actual production deployment, trusted domain/certificate, SMTP activation and off-site backup operations still require the intended environment.

Follow-up step 5 is implemented: consolidated cashflow across explicitly authorized outlets in the active business, account-scoped branch comparison, consistent reconciliation/daily trends and CSV export. Open `/finance/consolidated` or **Laporan gabungan** in navigation. See [consolidated report design and verification](flowbase-consolidated-reports.md). 

Follow-up step 4 is implemented: partial/full ledger-backed POS refunds, separate refund status/history and private image evidence. Refunds are recorded after manual payout; the application does not transfer money. See [refund and private evidence behavior](flowbase-refunds-evidence.md). 

Follow-up step 3 is implemented: per-member permissions, ALL/SELECTED financial account scope, scoped reports/CSV, authorized POS payment destinations and invitation policy snapshots. Owners configure these at `/business`. See [permission model and verification](flowbase-permissions.md). 

Follow-up step 2 is implemented: resumable server-side onboarding, secure outlet invitations, and SMTP-backed one-time password recovery. External mail remains disabled until SMTP is configured; see [onboarding, access and SMTP setup](flowbase-onboarding-access.md). 

Follow-up step 1 (customization) is complete: account/category editing, archive/restore, outlet receipt identity and configurable POS payment-account mapping. See [customization decisions, API and verification](flowbase-customization.md).

The product entry point and owner login now prioritize cashflow. `/finance` shows available cash, pending settlement, period inflows/outflows, net cashflow, sales receipts, daily movement, account balances and paginated journals. `/finance/accounts`, `/finance/transactions`, `/finance/categories`, `/finance/transfers`, `/finance/reports` provide account creation/archive, categories, review-and-post transactions, transfers, settlement fees, reversals and bounded CSV export. This is cash-based reporting, not a profit-and-loss statement.

`/staff/register` atomically creates a business, first outlet and owner. `/workspaces` creates additional businesses/outlets and selects authorized outlet memberships. Switching performs full document navigation, clearing component state and reconnecting sockets. Existing users are backfilled into memberships; the legacy home-outlet field remains for staff-account compatibility. An active membership determines role and outlet for each request. Revoking one membership leaves other businesses and the global user account available; a user whose selected membership is revoked must sign in again to select another active membership.

`/business` edits organization name, slogan, description, logo, cover, colors, business type and optional POS/QR/table/kitchen modules. Images are decoded/re-encoded by the existing upload pipeline; business settings reject image keys uploaded outside the business. Public store identity and newly issued receipt identity use business branding; existing receipt snapshots are preserved. Brand colors decorate borders/swatches without replacing readable text/background combinations. Platform display name is `NEXT_PUBLIC_PLATFORM_NAME`, default Flowbase, configured at web build time.

Core finance and access modules are always available to authorized roles. Optional operational APIs enforce enabled modules. Existing organizations retain restaurant modules; new businesses start without them. Disabling POS disables dependent operational modules in the UI; invalid dependencies are rejected by the shared schema. Historical data is retained.

## Reuse and refactoring

- Reused `Database.serial`, `Commands.run`, `audit`, transactional outbox, cookie sessions, Argon2id, StaffGuard, strict Zod contracts, money/date formatters, API/resource/action hooks, Field, Dialog, Empty, ErrorMessage, Loading and ImageUploadField.
- Added one financial posting service with a small pure posting-plan function. POS confirmation and manual finance call this same service inside their existing transaction; no parallel balance field or separate financial infrastructure was introduced.
- Extended the shared role/capability registry for Manager, Finance and Viewer. A single active session context supplies all protected outlet IDs.
- Resource responses are tagged by path and sequenced so a slow earlier filter request cannot replace the current result. Failed requests clear their prior data.
- Realtime staff delivery revalidates membership/session before emitting each protected event; financial events only reach financial roles. Dashboard refresh uses the existing outbox/socket/polling mechanism.
- Legacy staff profile/password changes are refused for shared accounts to prevent an outlet admin taking over a user who also accesses another business. Membership management changes only the selected outlet. The last active owner is protected.

## Database and financial rules

| Entity | Purpose and ownership | Constraints / lifecycle |
|---|---|---|
| Membership | User access to an outlet; organization derives through outlet | Unique user/outlet, valid role; deactivate instead of deleting |
| FinancialAccount | Outlet-owned IDR cash/bank/wallet/clearing/internal account | Composite tenant key, unique system account key; only zero-balance custom accounts may be archived |
| FinanceCategory | Outlet-owned configurable classification labels | Unique name per outlet, composite tenant key; referenced categories remain retained |
| Journal | Immutable posted financial event, effective date, actor, source and reversal reference | Unique source ID and reversal-of ID; tenant-safe category/reversal foreign keys |
| LedgerEntry | Immutable signed integer rupiah movements | Composite journal/account tenant foreign keys; nonzero bounded amount; indexed account/journal |
| StaffSession.outletId | Selected workspace for an existing opaque session | Every resolution verifies a current active membership; legacy sessions fall back to home outlet |
| Organization branding/modules | Shared identity and optional operations for its outlets | Validated by canonical contracts; default currency/timezone remain IDR/Asia/Jakarta in this MVP |

Database triggers reject journal/entry updates and deletion, adding entries to a previously committed journal, and committing an empty or unbalanced journal. Each journal must contain at least two entries summing to zero. Monetary entries use bigint integer rupiah, with a transaction bound of Rp2 billion and safe integer validation on API aggregates.

Saldo akhir seluruh akun = saldo sebelum periode + saldo awal dibukukan dalam periode + arus kas bersih. Transfers cancel within the outlet scope. Opening balances and their reversals do not become current income/sales. Available cash excludes CLEARING; pending settlement reports CLEARING separately. Confirmed POS receipts use the outlet's explicit payment mapping, or the legacy system cash/clearing fallback. QRIS/card methods remain in clearing; verified manual transfers may use a mapped bank/wallet account. A manual settlement reduces gross clearing, adds net bank funds, and records fees without creating another sale. No automatic bank/QRIS verification is claimed.

Negative account balances are rejected transactionally. Backdated debits before any later movement of the same account are conservatively rejected; future-dated postings are unsupported. Manual corrections create a new reversal at the current effective time and retain original history. POS journals cannot be manually reversed; use the linked partial/full refund workflow for ledger-backed payments. Original receipts remain intact. Refunds reduce the payout account and net sales on the refund date, without reopening fulfillment.

## Migration and recovery

`20261207090000_flowbase` is additive. Existing orders, bills, payments, print snapshots and images remain intact. It backfills memberships and establishes an initially empty financial ledger. New confirmed payments post atomically after cutover. Old verified receipts remain in the existing POS gross-sales report; no historical unpaid orders become cash.

Use validated opening balances at cutover and do not also backfill those receipts. For existing stores, enter opening balances before recording subsequent transactions into that account. A local database dump was taken under `backups/flowbase-before-*.dump` before applying the migration. Only local databases were migrated; no production deployment occurred. Existing deployment backup/restore instructions still apply. Roll back to a compatible application version without dropping the financial tables; rehearse restoration to a separate database before production rollout.

## Authorization matrix

| Role | Finance read/export | Finance post/reverse | Business/modules/team | Existing POS | Kitchen |
|---|---|---|---|---|---|
| Owner | Yes | Yes | Yes | When enabled | When enabled |
| Manager | Assigned outlet | Assigned outlet | No | No | No |
| Finance | Assigned outlet | Assigned outlet | No | No | No |
| Viewer | Assigned outlet | No | No | No | No |
| Cashier | No | Only confirmed POS payment posting | No | When enabled | When enabled |
| Kitchen | No | No | No | No | When enabled |

Owner access is also limited to explicit outlet memberships. Step 3 adds per-member subsets of role permissions and explicit financial account assignments. Step 5 adds reports across selected authorized outlets of the active organization. Arbitrary custom role creation remains deferred. All current finance APIs derive tenant scope from the authenticated session rather than accepting client organization/outlet IDs. The transaction body cannot override source, actor or posting status.

## API additions

- `POST /auth/register`: create business, outlet, owner and session.
- `GET /workspaces`, `POST /workspaces`, `POST /workspaces/switch`, `POST /workspaces/outlets`.
- `PATCH /workspaces/settings`, `GET /workspaces/members`, `POST /workspaces/members` (owner only for settings/team).
- `GET /finance/summary?from=YYYY-MM-DD&to=YYYY-MM-DD`.
- `GET /finance/transactions?from=...&to=...&page=1&search=...` (50 journals/page).
- `GET /finance/export?from=...&to=...` returns CSV content in JSON through the shared API transport, up to 10,000 journals; text cells prevent spreadsheet formula injection.
- `POST /finance/accounts`, `PATCH /finance/accounts/:id/archive`.
- `GET /finance/categories`, `POST /finance/categories`.
- `POST /finance/transactions`, `POST /finance/transactions/:id/reverse`.

Financial creation/posting/reversal and workspace provisioning reuse `Idempotency-Key`. Report periods are limited to 366 days in Jakarta business time. Sensitive APIs use existing strict Origin checks; auth registration/login share rate limiting. Private image evidence is stored atomically in PostgreSQL and served through authenticated endpoints; it never enters public branding-image storage.

## Known remaining scope

This is an incremental MVP, not completion of every phase in AGENTS.MD. Remaining work includes SMTP provider configuration/activation, general email verification, configurable currency/timezone, organization contact settings beyond receipt identity, custom domains, subscription administration and actual production rollout. Dashboard metric cards now support personal visibility/order; chart/table layout remains fixed. Inventory, forecasting, approvals and AI remain future extensions outside the simplification scope.

Performance: reporting periods, journal pages and CSV sizes are bounded; summary queries run under RepeatableRead for consistent metrics. SERIALIZABLE commands protect concurrent financial writes and membership owner changes. No Redis or microservices were introduced. Step 2 adds Nodemailer as the sole new runtime dependency for SMTP. A production-scale ledger benchmark and query-plan review remain necessary before claiming production capacity.

## Verification

Verified locally on 2026-12-07:

| Check | Result |
|---|---|
| `pnpm lint` | Passed |
| `pnpm typecheck` | Passed for repository tests and all three packages |
| `pnpm test` | 25 passed |
| `pnpm test:integration` | 37 passed against a dedicated `_test` database |
| `pnpm test:e2e` | 14 passed in Chrome, including the six existing POS/ordering regressions |
| `pnpm build` | Contracts, API and Next.js production build passed |
| Database migration | Successfully applied to local development and test databases after local development backup |
| Visual inspection | Desktop 1440px and mobile 390px screenshots inspected; mobile global horizontal overflow assertion passed |
| `git diff --check` | Passed |

The financial integration test verifies opening balances, duplicate retry handling/body mismatch, atomic transfers, foreign accounts/categories, insufficient-balance concurrency, settlement gross/net/fee totals, immutable/unbalanced journal rejection, reversal protection, tenant-scoped export, Viewer write denial, revoked membership rejection and a new empty workspace after switching. Existing tests cover POS payment races, fulfillment, printing snapshots and realtime room isolation. E2E covers registration, account creation, reviewed posting, opening/income/expense totals, business logo/cover/slogan saving and isolated workspace switching.

Screenshots are `test-results/flowbase-desktop.png` and `test-results/flowbase-mobile.png`. The synthetic E2E example reconciles Rp500,000 opening + Rp125,000 inflow - Rp45,000 outflow = Rp580,000 available cash. Local synthetic businesses are labeled DATA UJI and no test transfers real money. The integration benchmark retained zero duplicate orders under its existing 30-guest/2-cashier scenario; it is not a production capacity guarantee.

Modified areas: Prisma schema/additive migration; auth/session/membership and legacy staff policy; workspace and finance controllers/services/contracts; POS payment posting and new receipt identity; public module/branding resolution; realtime authorization; shared resource hook; staff shell, landing/login/register, finance/business/workspace UI; Docker build-name configuration; environment examples; regression and financial tests; architecture/progress documentation. Unrelated pre-existing changes were retained. The earlier financial phases added no runtime dependencies; step 2 adds Nodemailer for SMTP.

All six local roadmap stages are implemented and verified; see the production readiness handoff before an actual rollout. SMTP configuration must be supplied before external recovery messages can be delivered. Production deployment remains unperformed.
