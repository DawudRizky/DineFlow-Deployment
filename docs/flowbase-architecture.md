# Flowbase: audit and incremental implementation

## Existing system assessment

Next.js 16.5 / React 19 frontend, NestJS 11 modular monolith, Prisma and PostgreSQL. Shared Zod contracts own validation and integer IDR formatting. Auth uses Argon2id and hashed opaque cookie sessions; staff roles and queries currently select one outlet per user. Organizations already own outlets, but memberships and workspace switching are absent. POS, QR ordering, kitchen, bill snapshots, manual cash/QRIS confirmation, thermal printing, audit and transactional outbox are working domains to preserve.

Reuse: Database.serial for serializable retries; Commands.run for atomic idempotency; audit/event helpers; StaffGuard and session resolver; shared API/resource/action hooks; Field, Empty, Loading, ErrorMessage, ImageUploadField; canonical contracts. No new infrastructure or dependencies are needed.

## Findings and target

The outlet field on User cannot represent multiple businesses. Add memberships and session-selected outlet while retaining the legacy field for compatibility. Resolve every active context from current membership, never from a client header. Switching replaces the full browser document to clear local state and socket connections. Realtime delivery must revalidate current membership before emitting protected events.

Add organization branding/module configuration and owner workspace provisioning. Legacy restaurant modules remain enabled on existing organizations; new businesses default to cashflow only. Central module validation guards APIs, not merely navigation. Public images remain public branding assets; private financial attachments are excluded until a protected storage lifecycle exists.

The existing sales report is not a ledger. Add outlet-scoped financial accounts, categories, immutable journals and balanced signed entries, with organization IDs and composite relationships. A single ledger service posts manual receipts, expenses, opening balances, transfers, reversals, POS receipts and settlements. All writes reuse Commands and serializable transactions. Reports aggregate the same entries; cashflow is not profit. IDR precision is zero; bound each transaction to 2 billion rupiah and aggregate with bigint in PostgreSQL, converting only safe JS integers.

## Business flow and implementation roadmap

1. Audit (this document).
2. Add memberships, selected session context, secure workspace creation/switching and outlet provisioning.
3. Business branding, cashflow-first navigation and optional operational module enforcement.
4. Accounts, categories, immutable balanced postings, transfers and reversals.
5. Dashboard, paginated history, date filters and authorized CSV.
6. Atomic POS ledger integration and manual QRIS settlement.
7. Regression/integration tests, build verification and documented remaining scope.

```mermaid
flowchart LR
  Browser --> NestJS
  NestJS --> Session[Session + current membership]
  Session --> Scope[Authorized organization/outlet]
  Scope --> Finance[Ledger service]
  POS --> Finance
  Finance --> Journal[Atomic journal + balanced entries + audit]
  Journal --> PostgreSQL
  PostgreSQL --> Dashboard
```

## Migration strategy and risks

Only additive migrations; backfill legacy outlet memberships from existing users. Do not run production migrations or remove history. Use a cutover: existing verified payments stay in the legacy sales report; new confirmed payments post atomically after migration. Owners enter validated opening balances at cutover, excluding subsequent receipts. Do not also reconstruct those historical payments. Back up database and images using existing deployment procedures before rollout; reconcile cutover balances against bank/cash records. Roll back application traffic to a compatible image without dropping new tables; restore backup in a separate database if recovery is required.

Acceptance: cross-business/outlet references fail; membership changes invalidate access; idempotent retries post once; concurrent debits cannot violate nonnegative policy; transfers balance and do not create revenue; clearing settlements move gross funds and expense fees without new sales; reversals retain history; dashboard reconciles to entries. Existing POS and print workflows must pass regression tests. No deployment or claim of full SaaS production readiness is implied by this phase.

### Prisma ORM 7

The API and database fixtures share one `Database` constructor backed by
`@prisma/adapter-pg`. The Prisma generator emits a CommonJS client for the
existing NestJS build. Client generation runs in the API build without
connecting to PostgreSQL. The CLI reads its migration URL from
`apps/api/prisma.config.ts`, and the runtime reads the same
`DATABASE_URL` variable when it creates the adapter.

Each API process has one PostgreSQL pool with a default limit of 10
connections, a 5-second connection timeout and a 300-second idle timeout.
Existing `connection_limit` and `connect_timeout` URL settings override
the first two defaults. Size the pool against concurrent workload on the
target VPS. The ORM upgrade requires no database model changes or rewrite
of the existing migration history.

Serializable retries cover PostgreSQL serialization failures and deadlocks
whether the adapter throws directly or Prisma wraps the SQLSTATE in a raw
query error. Idempotency still uses the same database constraints and
transaction boundaries.

Run `pnpm db:generate` to refresh editor types after schema changes and
`pnpm db:migrate` to apply pending SQL migrations. Keep VS Code's Prisma
language server on Prisma 7 for this workspace. The official
[Prisma 7 upgrade guide](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7)
describes the generator and connection-pool changes.

## Entity relationships

```mermaid
erDiagram
 Organization ||--o{ Outlet : owns
 User ||--o{ Membership : joins
 Outlet ||--o{ Membership : grants
 User ||--o{ StaffSession : authenticates
 Outlet ||--o{ FinancialAccount : owns
 Outlet ||--o{ FinanceCategory : owns
 Outlet ||--o{ Journal : owns
 FinanceCategory o|--o{ Journal : labels
 Journal ||--|{ LedgerEntry : balances
 FinancialAccount ||--o{ LedgerEntry : records
 Journal o|--o| Journal : reverses
```

## Implemented business flows

Registration provisions the first workspace atomically; additional business identity/account setup can be completed later through their respective settings pages. A multi-step resumable wizard is deferred.

```mermaid
flowchart LR
 Register[Register owner + business + first outlet] --> Session[Secure session]
 Session --> Accounts[Create financial accounts]
 Accounts --> Opening[Review and post opening balance]
 Opening --> Dashboard[Cashflow dashboard]
 Dashboard --> Settings[Optional branding and modules]
```

```mermaid
flowchart LR
 Select[Select outlet] --> Check[Validate active membership]
 Check --> Update[Update selected session outlet]
 Update --> Reload[Full browser document navigation]
 Reload --> Context[Resolve new branding and role]
 Context --> Fresh[New scoped queries and socket connection]
```

```mermaid
flowchart LR
 Manual[Income or expense form] --> Review[Review immutable posting]
 Review --> Guard[Session + role + account/category tenant validation]
 Guard --> Retry[Claim idempotency key]
 Retry --> Atomic[Serializable journal + signed entries + audit/outbox]
 Atomic --> Summary[Ledger-derived balances and reports]
```

```mermaid
flowchart LR
 Transfer[Transfer source and target] --> Validate[Same authorized outlet + different accounts]
 Validate --> Balance[Check source balance and effective date]
 Balance --> Both[Source negative and target positive in one transaction]
 Both --> Commit[Balanced deferred constraint + commit]
 Commit --> Neutral[No consolidated external inflow or outflow]
```

```mermaid
flowchart LR
 Order[Order / bill] --> Confirm[Cashier confirms payment]
 Confirm --> Payment[Payment with unique bill reference]
 Payment --> Ledger[Shared finance service in same database transaction]
 Ledger --> Account[Cash or pending settlement system account]
 Account --> Receipt[Commit payment + journal + audit before receipt]
```

```mermaid
flowchart LR
 Confirmed[Confirmed QRIS receipt] --> Pending[Clearing account gross funds]
 Pending --> Verify[Manual settlement verification outside application]
 Verify --> Post[Review and post settlement]
 Post --> Gross[Debit gross clearing]
 Post --> Net[Credit net bank amount]
 Post --> Fee[Record processing fee]
 Gross --> Balanced[Atomic balanced journal]
 Net --> Balanced
 Fee --> Balanced
 Balanced --> Report[No additional sale; fee appears as cash outflow]
```

```mermaid
flowchart LR
 Original[Posted manual journal] --> Reason[Provide reversal reason]
 Reason --> Validate[Check scope, role and no earlier reversal]
 Validate --> Reverse[Create new inverse entries referencing original]
 Reverse --> Commit[Commit audit and current effective date]
 Commit --> History[Original retained; no update or deletion]
```

```mermaid
flowchart LR
 Cookie[Opaque cookie token] --> Session[Hashed session + exclusive expiry]
 Session --> Active[Active user and selected outlet membership]
 Active --> Role[Required role/capability]
 Role --> Module[Required optional module]
 Module --> Resource[Scoped resource relationships]
 Resource --> Command[Transactional financial validation]
```

```mermaid
flowchart LR
 Backup[Backup local database and images] --> Add[Additive schema migration]
 Add --> Members[Backfill home memberships]
 Members --> Empty[Start empty financial ledger]
 Empty --> Cutover[Validate cutover opening balances]
 Cutover --> New[Post only new confirmed receipts]
 New --> Reconcile[Reconcile ledger and source records]
 Reconcile --> Rollout[Separate reviewed production rollout]
```
