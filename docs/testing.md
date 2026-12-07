# Verification

Latest Flowbase preparation: **25 unit, 37 PostgreSQL integration and 14 Chrome browser tests passed**, plus strict typecheck, lint, host/Linux builds, dependency audits, local production HTTPS and an authenticated encrypted database/image restore drill. See [the current readiness report](flowbase-production-readiness.md) for exact evidence and remaining external gates. Historical results below remain as their original baseline.

Latest single-link ordering follow-up: **17 unit tests, 22 PostgreSQL integration tests and 6 Chrome E2E tests passed**, with lint, typecheck and production build. The shared store link now selects takeaway or a numbered table, preserves the table in a human-readable query on reload, separates drafts per target and shows the target in the cart. The public list omits tokens and archived/foreign tables; selected-table joining retains optional code checks and the existing guest authorization. The new mobile picker regression also checks sufficient control width at 360px after a responsive CSS override was corrected. No database migration was required for this follow-up. Latest local benchmark: menu P95 24 ms, submit P95 2,189 ms, event visibility P95 2,429 ms, zero duplicate orders; the 2-second visibility target remains unmet.

Latest flexible-ordering changes (3 December 2026): **17 unit tests, 21 real PostgreSQL integration tests, and 5 Chrome E2E tests passed**, plus lint, typecheck and production build. The new tests cover a shop with zero tables, isolated guest sales, context/session assertions, paid handover and automatic closure, direct cashier sales, optional table codes, and retry after a lost order response even after cashier completion. Mobile output was inspected at 360px. Local and dedicated test databases received the non-destructive optional-table migration. Web, shop menu and API readiness returned HTTP 200 afterward; demo simple ordering remained enabled. See [flexible ordering](flexible-ordering.md).

The latest local benchmark recorded menu P95 26 ms, submit P95 2,201 ms, event visibility P95 2,422 ms, zero duplicate orders. The visibility target of 2 seconds remains unmet; this change targets ordering simplicity rather than performance tuning.

Earlier backlog follow-up: **16 unit tests, 20 PostgreSQL integration tests and 2 Chrome E2E tests passed**, alongside lint, typecheck, production build, Compose config checks and Docker build checks. See [implementation decisions and verification](DRY_BACKLOG.md). Counts and benchmark figures below describe earlier runs.

For the subsequent comprehensive DRY refactor, see [the current refactor audit](dry-refactor.md), including expanded test coverage and final results. The initial implementation record below remains as its baseline.

Results are recorded after commands actually execute. Current software verification covers domain totals/schema invariants, real HTTP+PostgreSQL transaction races and a Chrome mobile end-to-end flow. Final command counts/status are listed in IMPLEMENTATION_PLAN.md.

## Automated coverage

- Integer totals, rounding, configurable tax base, invalid input and state transitions.
- Public GET does not create session; invalid QR handling.
- Concurrent table opening; two guests isolated.
- Staff/guest/kitchen RBAC, cross-outlet session denial, trusted-Origin mutation enforcement.
- Manipulated price/cross-outlet menu rejection.
- Eight concurrent order retries return one order; changed body/same key conflicts.
- Pending orders block bill; accepting produces one KOT without prices.
- Bill freeze/reopen/version; old bill payment rejection.
- Insufficient cash and unverified noncash rejection.
- Eight distinct-key payment attempts produce one settlement.
- Early pay does not release table or stop kitchen; closure after serving.
- Immutable line prices after catalog changes, print attempt audit, successful revenue counted once.
- Chrome at 360px: join, add item/note, persistent cart after reload, submit, status, cashier acceptance, KOT print-media preview, serve, issue bill, cash, close; owner menu edit saves.

## Manual checks before operational handoff

- Two actual guest phones, cashier machine and kitchen staff; acceptable realtime latency after network reconnect.
- Disconnect just before/after submit; retry same cart/key and confirm one order. Reopen status to reconcile uncertain delivery.
- At keyboard only: modal focus order, all controls, screen-reader live feedback; reduced-motion; contrast and touch targets.
- Menu unavailable/sold out, expired code/guest session, invalid QR and unavailable API.
- Staff credential reset and disabling; last owner protection; cross-outlet object attempts.
- Upload invalid binary/SVG/oversized images, notes containing HTML, login/public rate limits.
- Bill issue/order race, bill void/payment race and printer-copy uncertainty with actual operator workflow.
- Print dimensions, long notes, Indonesian characters, 58mm and 80mm physical receipt; verify no price on KOT.
- Full clean checkout/install using README and production-container build; HTTPS secure cookie smoke test on intended deployment.
- Representative load test and encrypted DB/image backup restore drill.

Performance thresholds in the specification are engineering targets, not measured SLA. Hardware and live noncash confirmation are separate from software E2E.

## Local benchmark and restore (3 December 2026)

Final checks: lint and strict TypeScript passed; 6 domain tests, 18 HTTP/PostgreSQL integration checks and 1 full Chrome E2E passed. Browser check includes a response aborted after server commit, safe retry producing exactly one order, cold startup, and owner-entered label/sort persistence. Host production build and both Linux Docker targets succeeded.

Local container smoke used PostgreSQL + compiled API/web + the supplied Nginx configuration. Homepage/readiness/protected catalog returned 200; login/logout returned 201. API ran with UID 1000 and writable `/data/uploads`. Test API used NODE_ENV=test with synthetic demo data over loopback HTTP; this does not verify production HTTPS or Secure-cookie behavior. Smoke containers were stopped afterwards. Remote GitHub Actions workflow has not been executed in this session.

Windows x64, Node v24.13.1, PostgreSQL 17 in Docker Desktop on the development machine; API on the host. Fixture: 101 catalog items, 20 simulated tables, 30 concurrent guest submissions, 2 cashier identities. No external network or real devices. Measured menu p95 15 ms, submit p95 2555 ms, socket visibility p95 2842 ms; 30 unique persisted orders, no duplicates. The 2-second visibility target was **not achieved** for this simultaneous burst. Benchmark on the intended hardware before promising that threshold.

`pg_dump -Fc` of the local synthetic demo DB was restored with `pg_restore --no-owner` into isolated `dineflow_restore_test`. Source/restored bill aggregate checks both returned 2 bills, total 55440 rupiah. This verifies local database restore, not encrypted off-site backups, image restore, or production recovery time.
