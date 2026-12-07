# Flowbase: customization phase

## Scope and decisions

This phase completes step 1 of the six-step follow-up roadmap: account/category editing and archival, receipt identity and POS payment-account mapping. It extends the existing NestJS/Prisma modular monolith and shared Zod/UI components; it does not change authentication, add infrastructure, move money externally or reconstruct historical transactions.

### Account and category lifecycle

Accounts can be renamed. A custom account's type can change only before it has any ledger entries or payment mappings. System account types cannot change; internal counterpart accounts are never exposed for editing. This protects historical cash/clearing reports from retroactive reclassification.

Custom accounts can be archived only when their current ledger balance is zero and no POS method points to them. Restore is supported. Every financial write, including a reversal, now requires the affected financial accounts to be active; restore an archived account before correcting its history. Existing system fallback accounts remain available and cannot be archived.

Categories can be renamed, archived and restored even when previously used. Archived categories are excluded from new transaction selectors and rejected by the backend, while historical journal references remain intact. Names are editable display labels: existing journal rows, account IDs, category IDs and amounts are not rewritten. Historical views show the current account/category display name. Unique category names remain reserved across active and archived records.

All lifecycle changes use tenant-scoped queries, current membership/role validation, serializable transactions, audit records and the existing outbox. The UI confirms archive/restore and payment-mapping changes. API validation remains authoritative when another user changes an account while an editor is open.

### POS payment-account mapping

`PaymentAccountMapping` stores one optional explicit account per outlet/payment method. Composite account/outlet/organization foreign keys prevent cross-tenant references; unique outlet/method prevents ambiguous destinations. Mapping configuration supports the existing methods rather than inventing unsupported payment providers.

| Method | Permitted account types | Automatic fallback |
|---|---|---|
| CASH | CASH | Existing POS_CASH system account |
| QRIS_MANUAL | CLEARING | Existing POS_CLEARING system account |
| CARD_MANUAL | CLEARING | Existing POS_CLEARING system account |
| TRANSFER_MANUAL | BANK, WALLET, CLEARING | Existing POS_CLEARING system account |

A confirmed manual bank/wallet transfer may be recorded directly into its explicitly mapped available account. QRIS/card receipts remain pending until the existing settlement workflow moves funds and fees. Manual verification is still required by the existing cashier payment flow. There is no automatic QRIS/bank verification or external funds transfer.

Resetting a mapping selects the legacy automatic fallback; it does not move existing funds. Mapping reads, account lifecycle checks, payment confirmation and financial posting run transactionally. The same confirmed payment still creates only one journal. Changes affect future confirmations only; earlier ledger entries retain their original account IDs. New mapping commands reuse Commands.run and Idempotency-Key.

### Receipt identity

Each outlet can set an optional receipt name, additional header, address, telephone, email, http(s) website and logo visibility. Existing paper width (58/80 mm), footer and tax/service settings are reused. An empty receipt name follows business identity. New optional fields preserve compatibility with older settings requests: omitted fields are not reset.

One shared `buildReceiptIdentity` function builds both the live settings preview and the immutable identity copied when a bill is issued. The print route and settings preview reuse `ReceiptIdentityHeader`; no duplicate receipt calculations or test payments are used for preview. Existing issued bills/receipts retain their original JSON identity snapshot even after settings change. Existing receipt snapshots without the new fields remain renderable. Public menu responses omit the seven new receipt-only identity/contact settings and the internal organization identifier.

Text is rendered as React text; email and website inputs are validated, and website schemes are limited to http(s). Images use existing validated public logo assets, with stable uploaded file keys retained for older snapshots. This phase does not implement private financial attachments or physical printer confirmation automation.

## Database migration and rollout

`20261207120000_finance_customization` adds seven defaulted receipt columns to Outlet and the PaymentAccountMapping table. It does not update historical journals, bills or payments, or prepopulate mappings. Existing POS behavior remains the fallback until a user chooses a mapping. A local backup under `backups/finance-customization-before-*.dump` was taken before applying the additive migration. The migration was applied to local development and the dedicated test database only; production remains untouched.

Restore by using the established database/image backup procedure in a separate database. For application rollback, use an image compatible with the new additive schema; keep the mapping table and historical financial records. Review payment routing before intentionally rolling back to an older build that does not honor explicit mappings.

## API additions

- `PATCH /finance/accounts/:id`: validated name and optional type, with history/mapping restrictions.
- `PATCH /finance/accounts/:id/status`: `{active:boolean}`; legacy archive endpoint remains compatible.
- `GET /finance/categories?includeArchived=true`: management list; default remains active categories only.
- `PATCH /finance/categories/:id`: rename.
- `PATCH /finance/categories/:id/status`: archive/restore.
- `GET /finance/payment-accounts`: explicit/current/default mapping and enabled-method state.
- `POST /finance/payment-accounts`: `{method,accountId}`; null account resets to automatic fallback; idempotency key required.
- Existing `PATCH /admin/settings` accepts optional receipt settings, owner only.

Finance roles may read these financial resources; Owner, Manager and Finance may mutate them under the current role matrix. Viewer cannot mutate. Receipt settings remain owner-only. Configurable per-account permissions remain a later roadmap step.

## Code reuse and verification

Reused Database.serial, Commands.run, writer checks, audit/outbox, shared payment methods, settings schema, Dialog, Field, ErrorMessage, loading/empty states, shared API/resource/action hooks and existing printing workflow. Extracted account/category/mapping UI from the cashflow workspace and reused one resource editor. No runtime dependencies were added.

New tests cover lifecycle transitions, cross-tenant edits/mappings, immutable ledger IDs/amounts, archived-category rejection, nonzero/mapped-account archive rejection, mapping/account archive races, idempotent configuration retries, actual POS cash/QRIS/transfer postings, Viewer denials and old/new receipt snapshots. Browser coverage exercises editing, mapping confirmation/reset, archive/restore, persisted receipt settings, 58/80 mm previews and mobile overflow. Final verification completed locally on 2026-12-07:

| Check | Result |
|---|---|
| Lint | Passed |
| Repository and package type checks | Passed |
| Unit tests | 19 passed |
| HTTP/PostgreSQL integration tests | 25 passed |
| Chrome browser tests | 8 passed, including six existing operational regressions |
| Production build | Contracts, API and Next.js build passed |
| Additive migrations | Applied successfully to local development and test databases after local backup |
| Receipt visual QA | 58 mm and 80 mm identity previews inspected; mobile overflow assertion passed |
| Working tree whitespace check | Passed |

The final browser pass used the compiled local web/API preview to avoid development watcher restarts during concurrent verification. Both valid race outcomes are asserted: either a new mapping wins and archive is rejected, or archive wins and mapping is rejected. No successful mapping may reference an archived account. The database cross-tenant mapping test explicitly checks foreign-key rejection (P2003), rather than accepting an unrelated error.

The integration scenarios confirm all four configured methods, resetting to the system fallback, retained receipt snapshots, preserved settings when older clients omit the new optional fields, and exclusion of receipt-only contact settings from public menu responses. Financial corrections against archived accounts are rejected until the account is restored.

Screenshots: `test-results/receipt-identity-58.png` and `test-results/receipt-identity-80.png`. Physical thermal printer output remains a manual validation task; no automated test claims physical print success.

Modified files for this phase: Prisma schema and migration `20261207120000_finance_customization`; contracts `finance`, `schemas`, `documents`; finance controller/service; billing and public catalog projection; account/category/mapping/editor UI; shared receipt identity renderer; outlet settings and print pages; scoped styles; financial unit/integration/E2E tests; README and development-progress documentation. No prior user changes or historical records were removed.

At the end of this phase, five steps remained. Step 2 has since been implemented; see [onboarding/access progress](flowbase-onboarding-access.md). Four steps now remain. Currency/timezone customization, operational refunds, private evidence attachments, granular permissions, organization reports and production rollout remain outside this phase. See the main progress report for full outstanding scope.
