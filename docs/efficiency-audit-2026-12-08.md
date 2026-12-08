# Efficiency audit — 2026-12-08

Scope: frontend loading/cache/navigation architecture, latest table QR generator,
customer catalog entry, existing storage verification and regression coverage.
This is not a line-by-line audit of all business services or a production load test.

| Requirement | Finding |
| --- | --- |
| Critical data first | Identity establishes protected scope; visible finance sections request only their required resources. |
| Selective route/data intent | Authorized primary routes use delayed hover/focus, cancellation, cooldown, one speculative data request and connection/visibility checks. |
| Cache expiry and deduplication | Existing memory cache is bounded to 100 entries, uses 5/30 second expiry and shares in-flight protected requests; writes invalidate retained reads. |
| Tenant/outlet/permission isolation | Identity fingerprint includes user, organization, outlet, permissions and account scope; epochs reject stale responses; security boundaries clear mounted data and notify other tabs. Backend remains authoritative. |
| Lazy loading and skeletons | Existing finance dialogs/charts and customer ordering load dynamically. QR library loads on demand, not on initial page load. |
| Background limits | One shared realtime connection/fallback clock per document; hidden pages skip refresh and refresh concurrency is limited. |
| QR request efficiency | Generation operates on already-loaded tables with no additional API calls. Audit removed the full catalog GET from table administration; outlet identity now reuses the shared workspace and identity reads. |
| Separation of concerns / dependencies | Existing API client, resource hooks, action hook, contracts and QR library are reused; no new dependency, cache or backend endpoint was added in this audit. |
| Performance measurement | Local browser timings exist; field INP, representative mobile/network conditions and production load capacity remain unverified. |

The workspace response already contained the outlet slug. Its shared TypeScript
contract now declares that existing field so QR administration can reuse it safely.
The browser regression asserts table administration does not fetch `/pos/catalog`,
QR generation issues no extra API requests, downloads work and customer entry
lands at the catalog after the lazy ordering module is ready.

## Current diagnostic sample

Three fresh Chrome contexts, production web build and local API/PostgreSQL/Silo,
1440×1000 viewport, finance to accounts navigation, sixteen seconds observation.
Raw sample: `performance-audit-2026-12-08.json`. These measurements preceded the
QR-only data-source change; that page is not part of this benchmark journey.
The development machine was also used for code/build work during the audit, so
this is a diagnostic sample, not a controlled before/after comparison.

| Metric | Observation |
| --- | ---: |
| Initial completed requests, median | 32 |
| Total completed requests, median | 49 |
| API requests per journey, median | 11 |
| LCP, median | 276 ms |
| Click to account heading, median | 34 ms |
| Browser-observed API duration, pooled median | 20.747 ms |
| Longest browser-observed API duration | 2076.487 ms |
| Reportable interaction timing samples | 0 |

Do not interpret no interaction samples as zero INP. The slow response is an
observed outlier whose cause is not established; browser duration includes proxy,
network and scheduling overhead. There is no server execution tracing here.

## Remaining limits

- Validate field p75 LCP/INP, mobile devices, constrained networks and realistic
  concurrency before claiming scalable production performance.
- Profile slow API requests with correlated server timing before optimizing their
  database queries or attributing the diagnostic outlier to a specific layer.
- Mutation invalidation deliberately remains broad for correctness; it can refresh
  more mounted readers than a precise dependency graph. Measure before adding one.
- Guest reads deliberately bypass the protected staff cache; do not share their
  responses across guest identities without a separate scoped design.
- Bulk QR generation retains image data in memory and renders one card per active
  table. Very large table sets need a measured batch/worker or pagination design;
  ordinary local fixtures do not establish its maximum capacity.
- Private object-store buckets and verified restore drills do not provide offsite
  backup, high availability or production durability on their own.

The architecture follows the requested principles in the audited paths. There is
no evidence to support a claim of maximum efficiency or that every production
performance requirement has been verified.

## Verification after the audit change

Passed: 35 unit tests, all 25 browser tests, workspace typecheck, lint and
production web build. Browser coverage includes protected cache deduplication,
outlet/logout isolation, restricted account permissions, QR generation/download/
print/catalog entry, homepage editing, financial posting, private evidence and
POS workflows. No backend behavior or database schema changed in this audit;
the previously completed 40 integration tests were not rerun for this frontend
data-source and contract declaration change. The updated production web server
is running locally.
