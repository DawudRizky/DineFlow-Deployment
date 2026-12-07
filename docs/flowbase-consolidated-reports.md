# Step 5: consolidated outlet cashflow

The existing FinanceService summary calculation is extracted into a transaction-aware method and reused for single-outlet and consolidated reports. Every selected outlet uses the same repeatable-read database snapshot, Jakarta date range, immutable ledger, settlement/refund formulas and current account policy. This avoids a second reporting formula or changing the active workspace to read another outlet.

Reports belong to the active outlet's organization only. Every requested outlet must have an active membership for the current user, an active global account and effective finance.read permission. Owner membership in one outlet never grants implicit access to other outlets. Explicit unknown, revoked, foreign-organization or forbidden selections reject the entire request; they are never silently included or dropped. Account-restricted memberships retain their own selected-account scope. UI and CSV clearly label this as the selected authorized scope, not necessarily the entire business.

Selection is explicit, unique and limited to 20 outlets per report and 366 Jakarta calendar days. Options contain only authorized memberships in the active organization. Report output includes period opening, opening posted in-period, closing, available/pending cash, external inflow/outflow, net movement, sales net of refunds, scope movements, merged daily cashflow and per-outlet comparison. Totals must reconcile to the sum of branch metrics. Existing cross-outlet ledger transfers remain unsupported; transfers inside each outlet retain existing treatment.

CSV exports the same branch comparison and aggregate totals, with formula-safe text cells and explicit account-scope labels. Every selected outlet must additionally authorize report.export. File downloads or detailed multi-outlet journals are not introduced. A fresh export rechecks permission rather than trusting a prior report or client metrics. Authorization, data and aggregation share one read snapshot. No membership, active session, data or database schema is changed.

Current product currency/timezone remains IDR / Asia/Jakarta. A report rejects incompatible organization currency/timezone rather than summing different money units. Up to 20 branches reuse bounded existing queries; this is a local implementation, not a production-scale performance guarantee. Production load testing and indexing review remain in step 6.


## Usage and API

Open **Laporan gabungan** in the finance navigation. The first 20 authorized outlets are selected initially; check/uncheck branches and change the date range. Each branch shows ALL/SELECTED account coverage and its slug to distinguish identical display names. The active workspace remains unchanged. Clearing all checkboxes displays no report rather than implicitly widening the scope. A restricted export is disabled and explained; deselect branches without export permission to export the remaining authorized selection.

- `GET /finance/consolidated/options`: current business name and authorized outlet choices, scope and export eligibility.
- `GET /finance/consolidated?from=YYYY-MM-DD&to=YYYY-MM-DD&outlets=id1,id2`: consistent totals, branch comparison and merged daily cashflow.
- `GET /finance/consolidated/export` with the same query: fresh authorized CSV with business/date/currency/coverage metadata, branch names/slugs, branch metrics, aggregate totals and daily cashflow.

The existing single-outlet CSV and new report CSV share one formula-safe formatter. The existing cashflow dashboard and report share the chart component; CSV download behavior also reuses one helper. No runtime dependency or schema migration is introduced.

## Verification

Local checks on 2026-12-07: contracts/API/Next.js production build, lint, typecheck and diff whitespace checks passed. Unit: 23 tests; PostgreSQL integration: 35 tests; Chrome browser: 14 tests. The new integration case compares every branch metric with the single-outlet summary, verifies global and account-restricted reconciliation, merged daily totals, hidden outlets/accounts, foreign organizations, explicit bad selections, date bounds, changed export rights, revoked memberships and unchanged active session. Browser coverage checks branch/date filters, explicit empty selection, CSV content/download and preservation of the active workspace. Desktop 1440px and mobile 390px screenshots are `test-results/consolidated-desktop.png` and `test-results/consolidated-mobile.png`; visual inspection and the mobile global overflow assertion are included.

An initial concurrent integration run exposed multiple isolated test API processes consuming the same database outbox, causing a realtime regression timeout. The integration script now runs files with `--test-concurrency=1`, matching the documented single-API-replica architecture without weakening the realtime assertion or changing production delivery behavior. Concurrent financial requests within integration cases still execute and verify their races. Multi-replica realtime/outbox support remains a separate production architecture concern.

No production deployment, production capacity claim or SMTP activation is included. The final roadmap stage is production hardening and deployment preparation.
