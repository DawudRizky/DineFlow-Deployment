# Superadmin account administration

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

Back up the database before deployment. Deploy both additive platform migrations,
generate Prisma, build contracts, API and web, then run the CLI once on the trusted
host. Do not seed demo users in production.

Copy `.env.platform.example` to ignored `.env.platform.local`. Set an administrator
email/name, a unique password of at least 16 characters and a cryptographically
random 32-character base32 secret using A-Z and 2-7. Enroll that secret in an
authenticator (SHA1, six digits, 30 seconds). Store its recovery material securely.
Keep this private file outside source control and restrict filesystem access.
Runtime `LINK_TOKEN_KEY` must be a secure 32-byte hex key; MFA secrets use the
existing authenticated encryption utility and this key must be backed up securely.

```powershell
pnpm db:generate
pnpm db:migrate
pnpm build
node --env-file=.env --env-file=.env.platform.local apps/api/dist/apps/api/prisma/platform-bootstrap.js
```

Bootstrap serializes concurrent attempts and refuses if a platform administrator
already exists. It does not create a dummy organization/outlet. Remove bootstrap
variables from runtime environments. The file is for operator setup/recovery,
never passed into the normal API service. In Docker, run the same compiled CLI
through a one-off API container on the database network with the private variables
injected by your secret manager. Do not put passwords in command-line arguments.

Open `/superadmin/login`. Login requires password and TOTP. Session lifetime is
four hours; sensitive operations require a login within the past fifteen minutes.
TOTP codes cannot be reused, even concurrently. Origin checks, HttpOnly cookies,
production Secure cookies and dedicated login/activation rate limits apply.

Local verification created `admin@flowbase.local`. Its generated password and
authenticator secret are in ignored `.env.platform.local`; the enrollment QR is
`tmp/platform-setup/authenticator.png`. Both files have restricted Windows ACLs.
They are local setup artifacts, not defaults or production credentials. Enroll MFA
and move the bootstrap file into secure credential storage after setup. Never
publish the enrollment QR; it contains the authenticator secret.

## Account operations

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
- SMTP is not configured locally. Activation links must be shared manually and
  securely; the UI explicitly says they have not been emailed. Password recovery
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

Host recovery requires explicit operator access, a new password/TOTP secret and
`PLATFORM_RECOVERY_REASON` (at least ten characters) in the private file:

```powershell
node --env-file=.env --env-file=.env.platform.local apps/api/dist/apps/api/prisma/platform-recover.js
```

This rotates credentials, revokes every platform session and records host recovery.
There is no public reset/bootstrap endpoint or tenant-to-platform promotion route.
There is no administrator deletion endpoint, preventing UI removal of the last
administrator. Additional platform operators require a separately reviewed future
workflow; the current UI creates tenant accounts, not platform administrators.

Restore encrypted database backups using the existing recovery guide. Retain the
link encryption key; without it, existing encrypted MFA secrets cannot be opened
and must be re-enrolled via host recovery. Old binaries would reopen registration,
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
delivery for activation links, quotas/subscriptions, security notifications and
additional platform-operator management remain optional follow-up features, not
part of the current working dashboard. Production TLS/offsite backups and external
SMTP still require deployment configuration.
