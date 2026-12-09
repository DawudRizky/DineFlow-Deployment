# Superadmin account administration

## Shared login verification (2026-12-09)

At the user's request, all accounts now use `/staff/login` with email/password.
The authenticator prompt and login requirement have been removed. Platform and
tenant sessions/authorization remain independent. Verified locally: four targeted
integration tests, the browser provisioning/activation/logout regression, and the
existing local superadmin login without a code. The legacy login URL redirects.
Earlier MFA verification entries below describe historical behavior only.

## Policy and boundaries

Only platform superadmins create login identities. Public `/auth/register` is
closed. Owner `POST /admin/staff` and acceptance of invitations for unknown email
addresses cannot create users. Owners retain outlet membership/permission
management and can invite existing activated users with recipient consent.
New emails use the account-request form at `/admin/staff` and need platform
approval. Guest QR ordering does not require a staff login account and is unchanged.
Financial account creation (cash/bank) is distinct from login-account creation.

The platform identity and session tables are independent of tenant users and
memberships. A platform cookie is never accepted by tenant financial endpoints.
Superadmin pages expose identity/access metadata, not balances, transactions,
private evidence or impersonation. Existing users remain usable; existing financial
history is not rewritten. Null creation dates on legacy users mean unknown dates.

## Setup and deployment

### Explicit superadmin seed

Run `pnpm db:seed:superadmin` from the repository root after migrations. It reads
the ignored root `.env` configured below. This is a separate,
explicit host command, never part of restaurant/demo seeds or API startup.
It reuses bootstrap validation, Argon2 hashing, transaction
locking and audit. The first run creates the platform identity without tenant
membership. Repeating it for the same email preserves password, status and
sessions; a different existing administrator causes refusal. Use explicit host
recovery below to rotate credentials. No default password is added.

Back up the database before deployment. Deploy all platform/activation migrations,
generate Prisma, build contracts, API and web, then run the CLI once on the trusted
host. Do not seed demo users in production.

Set PLATFORM_ADMIN_EMAIL, PLATFORM_ADMIN_NAME and PLATFORM_ADMIN_PASSWORD in the ignored root `.env`. Set an administrator
email/name and a unique password of at least 16 characters. Protect this file
outside source control. No authenticator enrollment or code is required.
Runtime `LINK_TOKEN_KEY` remains necessary for activation/recovery links.

```powershell
pnpm db:generate
pnpm db:migrate
pnpm build
node --env-file=.env apps/api/dist/apps/api/prisma/platform-bootstrap.js
```

Bootstrap serializes concurrent attempts and refuses if a platform administrator
already exists. It does not create a dummy organization/outlet. Remove bootstrap
variables from runtime environments. The file is for operator setup/recovery,
never passed into the normal API service. In Docker, run the same compiled CLI
through a one-off API container on the database network with the private variables
injected by your secret manager. Do not put passwords in command-line arguments.

Open `/staff/login` and enter email/password. The server recognizes platform
identities and the page opens `/superadmin`. Legacy `/superadmin/login` redirects
to this shared form. Platform cookies/sessions remain separate from tenant access;
platform access never grants financial or private-file access. Session lifetime is
four hours; sensitive operations require a login within fifteen minutes. Origin
checks, HttpOnly cookies, production Secure cookies and login rate limits remain.

Local seed configuration uses the ignored root `.env`; no separate superadmin env file is needed.
Existing legacy MFA columns are retained to preserve schema compatibility, but
login does not read them. Old enrollment material is no longer needed for login.

## Account operations

Platform lists share `readPage` (API snapshot count + bounded query), `PageInfo`
and `pageInfo` (contracts), and `Pagination` (web). Accounts, outlets, pending
requests and audit return total, page, pageSize, totalPages and hasMore. Page size
is centrally set to 25. Search/status use the same predicate for count and rows;
out-of-range requests clamp to the last page. Empty results have zero pages.
Counts and rows use a RepeatableRead transaction to avoid inconsistent metadata
during concurrent writes. Only one page is loaded; total counts add a database
query per list request. Stable ID tie-breakers keep timestamp ordering predictable.

- Dashboard: counts of active, pending and inactive accounts and pending requests.
- Accounts: server pagination of 25 records, name/email search and status filters.
- Detail: memberships, per-outlet roles, recorded creation/login times and up to
  fifty active sessions; loaded only when selected.
- Create: choose an existing outlet or create a new business/first outlet with an
  owner. Shared commands enforce atomic, idempotent creation. New accounts are
  disabled and pending until the recipient sets their password.
- Activation: generate/reissue a single-use, 24-hour link. Only token hashes are
  stored. Reissuing revokes the old unconsumed link. Activation never creates a new
  user; it consumes the link, sets a password and increments credential version.
- SMTP is not configured locally. Activation links can be shared manually and
  securely. When valid SMTP configuration is available, creating an account or
  approving an account request automatically queues an activation email in the
  same transaction. Account detail also provides resend with a one-minute cooldown
  and a manual delivery-status refresh. Manual link reissue revokes older links,
  including links already sent by email. Password recovery
  reuses the existing mail queue; missing SMTP fails clearly rather than claiming
  successful delivery. Superadmin can request recovery from account detail.
- Suspend/reactivate: requires a reason, retains history and revokes sessions and
  outstanding password reset links. The final active owner of any outlet cannot
  be suspended. Pending users must activate rather than bypass activation via an
  enable action.
- Revoke sessions: increments credential version and invalidates sessions/reset/
  activation links. A new activation link can subsequently be issued for pending
  users. Existing realtime delivery rechecks staff identity before emitting events.
- Requests: owner submissions are outlet scoped; repeated submissions reuse the
  request. Superadmin approval checks the submitting owner is still authorized,
  atomically creates the pending account and records review. Duplicate review is
  rejected. Rejected requests remain visible; the operator can provision manually
  after clarifying the rejection, rather than silently replaying a rejected request.
- Audit: paginated global account lifecycle records, separate from tenant audit.
  Passwords, raw session/activation tokens and MFA secrets are never returned in
  account lists, details or logs.

## Recovery and rollback

Host recovery requires explicit operator access, a new password and
`PLATFORM_RECOVERY_REASON` (at least ten characters) in the private file:

```powershell
node --env-file=.env apps/api/dist/apps/api/prisma/platform-recover.js
```

This rotates credentials, revokes every platform session and records host recovery.
There is no public reset/bootstrap endpoint or tenant-to-platform promotion route.
Legacy `bootstrap.ts` now exits with an explanatory error and performs no database
writes. It cannot create a tenant owner outside the platform provisioning flow.
There is no administrator deletion endpoint, preventing UI removal of the last
administrator. Additional platform operators require a separately reviewed future
workflow; the current UI creates tenant accounts, not platform administrators.

Restore encrypted database backups using the existing recovery guide. Retain the
link encryption key for existing activation/recovery token delivery. Old binaries would reopen registration,
so rolling back application code also rolls back the account-creation policy:
keep account-creation paths blocked at the gateway until the fixed version returns.
Do not drop platform tables as a routine rollback. Existing database backups
include the new tables; SMTP delivery, production TLS and offsite scheduling still
need their existing deployment setup.

## Efficiency and verification

Reuse the existing transport, hooks, password helpers, token encryption, mail queue
and command/idempotency service. Platform responses are never retained in the staff
cache. Platform logout replaces the document. Dashboard sections and outlet pages
load on demand; account/outlet/request/audit pages are bounded. Search currently
uses bounded paginated substring queries; evaluate indexed text search against
measured account volume before introducing a new search service.

Test fixtures provision synthetic users directly in local test/demo databases,
then authenticate through real login; there is no application test-mode bypass.
Security tests exercise the real blocked registration and old creation endpoints.
Regression checks and final results are recorded below after completion.

### Verified locally (2026-12-08)

- Both additive migrations applied to the local development and dedicated test DBs.
- 36 unit tests passed, including RFC TOTP vectors and drift rejection.
- All 41 integration tests passed. A further targeted five-test run passed after
  adding the recovery action and relationship constraints; missing SMTP correctly
  returned 503. Local SMTP delivery/retries remain covered by access tests.
- All 26 browser tests passed after fixture migration. The platform browser test
  additionally passed with a same-browser staff login tab, verifying tenant
  BroadcastChannel changes do not redirect the independently authenticated
  superadmin tab. Staff scope caches are still cleared at those boundaries.
- Lint, root/API/web type checks and production web/API builds passed.
- Actual local bootstrap, MFA login, dashboard statistics and logout passed.
- Setup credentials and enrollment QR are ignored by Git and restricted to the
  current Windows user and SYSTEM. No production deployment was performed.

The initial six implementation stages are complete locally. Scheduled email
delivery for activation links is implemented; quotas/subscriptions, security notifications and
additional platform-operator management remain optional follow-up features, not
part of the current working dashboard. Production TLS/offsite backups and external
SMTP still require deployment configuration.

## Activation email follow-up

Migration `20261208180000_activation_email` extends the existing activation record
with encrypted queued tokens and bounded delivery metadata; password resets gain
the same database delivery lease. Reuse the existing `SMTP_*`, `APP_ORIGIN` and
`LINK_TOKEN_KEY` configuration. No new runtime dependency or separate mail service
is required. Rebuild/redeploy after applying the additive migration.

The existing mail worker handles both password resets and activations with one
timer. It selects bounded batches and processes at most three messages per cycle,
oldest first, with transport timeouts. Each job must be claimed atomically through
a 90-second database lease before SMTP delivery; concurrent worker instances cannot
normally deliver the same job. Three attempts maximum, with a one-minute retry
delay. A worker crash can result in an SMTP-accepted email being retried after lease
expiry if its database acknowledgement was lost: SMTP is not an exactly-once
delivery protocol. The same token may be emailed twice after that failure, but
activation still consumes one existing account/token atomically and never creates
duplicate accounts. Abandoned final attempts are cleaned up and marked failed.

Plaintext tokens are not stored or logged. Encrypted tokens are cleared on SMTP
acceptance, activation, revocation, expiration or terminal failure. User state and
credential version are rechecked before delivery. Legacy manual links remain usable
until they expire or are superseded. Creating a manual link cancels any previously
queued activation. Requesting email while SMTP is unavailable returns 503 without
revoking a valid manual link. Queueing or SMTP failure does not reactivate users.

The dashboard distinguishes pending queue, retry, terminal failure, expiry,
revocation, activation, manual-only links and SMTP acceptance. SMTP acceptance
means the configured server accepted the message; it does not confirm inbox delivery.
No background dashboard polling is introduced. The SMTP status indicates valid
configuration, not a connectivity or inbox-delivery guarantee.

## Public feedback email

`/feedback` is public for visitors and QR customers. The footer link disables route
prefetch. Submit requires name, reply email, category, title and bounded text.
Recipient is fixed server-side by `FEEDBACK_TO_EMAIL`, defaulting to
`jovanku1@gmail.com`; the request schema rejects recipient/tenant overrides.
Submission explicitly tells visitors their contact details/message are stored and
emailed to the developer. It collects no attachments, financial data or page/QR
tokens automatically. A currently authenticated staff membership may add authorized
business/outlet names as context. Visitor contact details are self-reported, not
claimed as verified identity. Reply-To uses the visitor address; From remains the
verified SMTP sender. No confirmation email is sent to arbitrary visitor addresses.

Migration `20261209090000_public_feedback` creates nonfinancial feedback records
with delivery metadata and optional authenticated user/outlet relationships. Data
is retained in PostgreSQL; no public listing or deletion endpoint is provided.
Receipt-protected status returns only ID, delivery state, attempt count and SMTP
acceptance timestamp, not message/contact data. A receipt is a random-looking HMAC
derived from the existing link key and idempotency key; only its hash is stored.
Idempotency records contain only submission ID, never the receipt. Preserve
`LINK_TOKEN_KEY` across ordinary upgrades; an existing client receipt still matches
its stored hash after key rotation, but reconstructing it on an old submission
retry with a new key is not supported. Receipts stay in page memory, not persistent
browser storage or URL parameters. Closing confirmation loses the local receipt.

The backend limits submissions to five per IP per hour, alongside existing public
rate/origin controls, rejects honeypot content and deduplicates retries in PostgreSQL.
Status checks do not consume the submission quota but retain the public request
limit. There is no unauthenticated account creation or financial access involved.

SMTP configuration is shared with activation/password recovery. Feedback without
SMTP remains stored with `WAITING_SMTP`; after configuration/restart it becomes
eligible for delivery. The single `AccountMailWorker` owns the existing timer and
shared lease/retry policy. Critical account emails get up to two slots when
feedback is waiting; feedback receives the remaining slot(s), with three messages
maximum per cycle. Feedback failures stop after three attempts and retain the
message with `FAILED`; there is no claim of inbox delivery, exactly-once SMTP or
automatic retry of terminal failures. Feedback does not expire like account tokens.
Retention/cleanup of feedback content is an operator policy, not a ledger operation.

Deploy API/web with the migration and ensure Compose passes `FEEDBACK_TO_EMAIL`.
No separate mail worker service or dependency is needed. A recipient mailbox
address is not SMTP authentication; configure the provider's sender/authentication
through existing SMTP environment variables. Never send those credentials in chat.

Verified on 2026-12-09: 37 unit tests, all 49 integration tests and all 27 browser
tests passed, including public QR-to-feedback navigation without login, status
receipt isolation, concurrent retry deduplication, recipient override rejection,
rate limiting, bounded failure retries and actual delivery into a loopback SMTP
receiver. Lint, root/API/web typechecks and production web/API builds passed.
Feedback tests cancel their own pending synthetic messages to avoid later delivery
when SMTP is configured. No external message was sent to the real recipient inbox
during verification; production SMTP remains an operator configuration step.

Verified for this follow-up: 36 unit tests, all 44 integration tests, four affected
browser tests (platform and access), lint, repository/API/web type checks, Prisma
validation and the production web build passed. The SMTP receiver runs on loopback
and verified actual mail contents, automatic queueing after approval, single-use
activation, concurrent claims, terminal retry failure, manual cancellation and
unchanged password recovery delivery. This is not a real external inbox delivery
test. Local production SMTP remains unconfigured; no external emails were sent.
