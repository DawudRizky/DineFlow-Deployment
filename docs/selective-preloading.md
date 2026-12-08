# Selective loading and cache boundaries

Latest follow-up: [efficiency audit, QR request reduction and remaining measurement limits](efficiency-audit-2026-12-08.md).

## Inspection and decisions

The existing Next 16.5 client uses `lib/api.ts` for transport, `useResource`
for reads and `useAction` for writes. StaffShell and its children independently
read `/auth/me`. Each live hook previously opened a socket and an eight-second
poller. Every finance section fetched summary, journal history and categories,
even when it did not render them. Visible sidebar links automatically prefetched
all their destinations. These are the optimization targets; server authorization,
ledger services, money calculations and API contracts are unchanged.

The installed Next prefetching/lazy-loading guides were consulted. Reuse the
existing client/hooks rather than adding a query library or persistent storage.

## Policy

| Resource | Policy |
| --- | --- |
| Identity | Deduplicated, five-second memory lifetime; checked before protected cached reads; StaffShell also revalidates through the shared live clock |
| Finance summary, journals and ordinary protected GETs | Five-second memory lifetime; explicit reload and live updates bypass freshness |
| Workspace list, active finance categories | Thirty-second lifetime, with mutation invalidation |
| Exports, evidence, invitations and tokens | No retained response cache |
| Public/guest requests and requests with a caller AbortSignal | Existing direct transport; no protected cache reuse |
| Writes | Never cached; invalidate reads before/after completion, including failed writes; unattached image uploads do not invalidate business data |

Cache storage is bounded to 100 entries in document memory. Errors are not cached.
Concurrent identical protected reads share a promise. A forced reload also joins
an already-running request rather than issuing another one. There is no service
worker, localStorage cache or change to protected HTTP `no-store` policy.

Critical identity loads first; workspace lists wait for identity. Finance sections
fetch history only where rendered, categories only for posting forms, and skip
summary on the category-management screen. The existing finance form, evidence
dialog and chart use dynamic imports with skeleton fallbacks. Other routes keep
Next's route splitting. Small shared controls remain eagerly imported.

Primary sidebar navigation disables automatic prefetch. Hover/focus lasting 150ms can prefetch
only the primary finance, POS, table and kitchen routes already allowed by the
rendered navigation. This explicit product-level list is not inferred analytics.
Finance intent warms at most one matching default-period data query. No exports,
consolidated reports, mutation endpoints or unrelated outlet data are prefetched.
Leave/blur cancels pending intent. A global two-second interval, thirty-second
per-user/outlet/route cooldown and one speculative data request at a time limit
work. Offline, hidden, Save-Data and 2G clients skip speculation. Critical requests
do not wait behind a speculative request queue.

Live readers share one lazily imported socket and one eight-second fallback
clock. Changes are coalesced for 150ms; at most two live readers refresh together,
overlapping refresh cycles are skipped, and hidden documents do not poll. The
fallback remains necessary for selected-account users excluded from broad
finance socket events and for disconnected sockets. Visibility/focus resumes
refresh; the connection and clock stop when the last live reader unmounts.

## Security and invalidation

Identity establishes a scope fingerprint containing user, organization, outlet,
role, effective permissions, account scope/IDs and organization configuration.
Only one scope is retained at a time. A changed fingerprint discards all entries,
clears mounted snapshots and reloads them. An epoch prevents late requests from
an older scope or before a mutation from restoring sensitive data.

Login/logout, password reset and outlet switching clear visible snapshots and
cached/in-flight reads at both ends of the operation. Outlet switching and logout
use full navigation to replace the document and Next router cache. BroadcastChannel
clears/reloads other open tabs on those boundaries; restored back-forward-cache
documents reload. A 401 clears visible data and redirects protected readers to
login; 403 responses discard retained entries without retry loops. These resets
apply only to staff identity/protected endpoints. A public guest-session 401 must
remain a local resource error: clearing its subscribers cancels its error handler
and can leave "Pesananku" loading indefinitely. Guest errors must not invalidate
staff sessions or redirect customers to staff login. Backends still
authorize every actual read/write; client cache keys never confer access.

Remote permission revocation is detected on the next identity check, not pushed
instantly. Identity cache freshness is at most five seconds; visible staff pages
revalidate on the eight-second live clock and on focus. Hidden tabs stop background
work and refresh on return. Browsers lacking BroadcastChannel rely on this identity
revalidation; no cross-tab persistent cache exists. This is a deliberate small,
bounded freshness window, not a substitute for backend session revocation.

Normal mutations refresh mounted resources while keeping current UI/form state.
Identity hooks are not reset for unrelated writes; the next authoritative identity
read still detects permission/configuration changes. This avoids destroying
unsaved branding edits during file upload. Financial writes continue to use their
existing idempotency keys and explicit post-write reloads.

## Reproduction and validation

Use the production web build and local API/database, with the Geng Ayam development
seed created using password `GengAyam-demo-2026!`. This synthetic fixture is also
seeded explicitly in CI for the preloading browser tests. Do not seed production.

```
pnpm --filter @dineflow/web build
# Start built API and web server using the normal local configuration.
node scripts/measure-navigation.mjs tmp/performance/after.json
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
```

The measurement script runs three fresh Chrome browser contexts at 1440x1000,
authenticates outside the measured page, visits finance, hovers the accounts link
for 400ms, navigates, and observes another sixteen seconds of activity. It records
initial/total completed network requests, browser-observed API durations, LCP,
navigation-to-heading time and Event Timing entries. Use the same machine and
build mode, without concurrent test traffic. Local authentication rate limits
still apply; do not disable them for benchmarks. Results are lab observations,
not field Core Web Vitals or evidence of changed backend execution speed.

Unit tests cover deduplication, forced reload, non-retention, failures, security
scope replacement and late-response rejection. Browser tests cover initial read
deduplication, omitted unrelated reads, keyboard intent, outlet switching across
tabs, logout/back navigation and selected-account visibility. Existing browser
coverage exercises onboarding, branding uploads, financial posting, permissions,
refund/evidence, consolidated reports and POS/guest ordering.

Customer-order regression tests also verify missing/invalid guest sessions leave
the loading state and display a neutral session explanation with a working link
back to the originating store menu instead of requiring a table code. HTTP status
is exposed by the existing resource hook so this handling applies only to 401;
genuine server errors remain visible. The takeaway workflow opens "Pesananku"
and verifies the submitted order renders under its authorized guest session.

## Local before/after observation — 2026-12-08

Three fresh contexts per version, installed headless Chrome on Windows, production
web build, local API/Postgres, no CPU/network throttling. Medians below; network
counts include route/static resources, fonts, API and Socket.IO traffic.

| Metric | Before | After |
| --- | ---: | ---: |
| Completed requests at initial checkpoint | 88 | 36 |
| Completed requests through navigation + sixteen seconds | 132 | 53 |
| API requests over that journey | 14 | 11 |
| LCP | 256 ms | 204 ms |
| Click-to-account-heading time | 72 ms | 33 ms |
| Browser-observed API response duration, pooled median | 25.79 ms | 18.75 ms |
| Interaction entries at/above Event Timing's 16ms threshold | 0 | 0 |

Total completed requests fell about 60%; median LCP improved about 20% in this small
local sample. API duration differences include endpoint mix and local variance;
the backend has not been sped up. LCP ranges were 232–592ms before and 204–568ms
after. No interaction qualified for reporting, so **a numeric INP and field INP
improvement are unverified**. Do not interpret empty Event Timing samples as zero
INP. Validate p75 LCP/INP with real users and representative mobile/network
conditions after deployment. Raw six-run measurements are retained in
[the measurement artifact](performance-preloading-2026-12-08.json).

Final checks: lint, workspace type checking and the production web build passed;
29 unit tests and all 17 browser tests passed. The two existing finance browser
workflows additionally passed three repetitions after the superseded-read fix.
API integration tests were not rerun because backend/schema/business logic were
unchanged. No dependency or migration was added.
