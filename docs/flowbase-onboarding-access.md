# Step 2: onboarding, invitations and password recovery

## Audit and decisions

Existing opaque sessions, Argon2id passwords, outlet memberships, serializable commands, financial posting, settings contracts and reusable UI will be extended. Legacy users require no forced onboarding. New businesses/outlets receive persisted onboarding state; steps save real configuration and draft financial accounts, and account/opening-balance provisioning is atomic and idempotent. Progress uses a revision to reject stale saves from a second device.

Invitations grant one explicit outlet/role and must be accepted by the intended email account. Existing users authenticate; new invited users create their own credentials without creating an unrelated business. Tokens are random 256-bit values, hashed for redemption and encrypted for authorized owner link retrieval. Only invitation IDs enter idempotency results. Links place tokens in fragments and pages remove them from the address bar after loading. Expired, revoked, consumed or former-owner invitations cannot grant access.

Password recovery uses configured SMTP with Nodemailer (https://nodemailer.com/smtp), plus a bounded database delivery queue so request responses do not reveal whether an address exists or claim delivery before it occurs. Raw tokens are encrypted at rest and never logged. Successful password reset consumes the token, invalidates other reset links, increments credential version and removes all staff sessions. Session version checks prevent a concurrent old-password login from surviving reset. Production delivery requires TLS and configured credentials/from address. SMTP is not yet available for this installation; configuration will be supplied without pretending messages were sent.

Migration is additive. Existing operational and financial data is retained. Local development token-encryption material is generated only in the ignored local environment file, never in production or tracked files. SMTP secrets remain environment configuration. No actual external mail is sent during implementation; automated tests use an in-memory local SMTP receiver.

Verification will cover resume/retry/concurrent onboarding, tenant/role scopes, invite expiry/revocation/email matching, new/existing user acceptance, reset queue delivery, cooldown, expiry, one-time consumption and session invalidation; existing POS regressions remain required.

## Implemented workflows

### Guided setup

`/onboarding` has identity, accounts/opening balances, optional modules and review steps. Registering a business and creating a new workspace/outlet provisions its OnboardingState in the same transaction. Legacy outlets without a state are not forced through setup. Owner login resumes an incomplete selected workspace; direct finance/settings routes remain available.

Each saved draft has a revision. A stale device receives a conflict rather than overwriting the newer draft. Account provisioning reuses FinanceService.provisionAccount and the same ledger posting engine as other finance actions. Opening balances and accounts commit atomically. Idempotency records retain command results without repeating account or journal creation; even a new key cannot repeat a completed accounts step. Zero opening balances require no monetary posting. Existing active accounts may be used instead of creating another set.

### Invitations

Owners generate/retrieve/revoke private invitation links at `/business`. No email is automatically sent for invitations; the owner shares the link with the named recipient. A new invitation for the same email/outlet revokes earlier pending invitations. The owner UI preserves the idempotency key across network retries. Listing is bounded to the latest 100 invitations for the selected outlet and never includes token hashes or encrypted material.

A valid invitation grants only its recorded outlet and role. Existing users prove the recorded email account using their current password or an authenticated matching session; new users create their own password and get the invited outlet as their legacy home context without creating another organization. Acceptance and membership creation are atomic. Already-active memberships are not silently overwritten. Role/access changes through the existing team administration invalidate pending invitations addressed to or created by that account in the outlet. Reinstating an owner does not revive its old invitations. Removing a membership deletes its selected-outlet sessions (including legacy home sessions), so later membership reactivation does not revive revoked cookies. A user with no active memberships can accept a new invitation using password proof without first passing the standalone staff-login workspace check. The password is verified with the shared credential service and is never replaced by invitation acceptance. Password-authenticated acceptance opens a fresh session in the invited outlet, even when another home outlet remains active. Invitations from a creator who is no longer an active owner are rejected.

Tokens expire after 72 hours. They use 32 random bytes, SHA-256 lookup hashes, and AES-256-GCM protected retrieval material. Only IDs enter idempotency results and audit records. Redemption/revocation clears encrypted material. Expired encrypted invitation/reset material is cleaned periodically, including when SMTP is disabled. All invitation, auth and onboarding API responses use Cache-Control: no-store. Secret-link pages read tokens from fragments, remove the fragment from the URL, and keep tokens only in component memory. Reloading requires reopening the original link.

### Password recovery

`/staff/forgot-password` reports unavailable delivery when configuration is missing. Once configured, requests return the same generic response for existing and unknown email addresses and enforce an email cooldown. Registered users receive a queued 30-minute, single-use link. The queue stores encrypted tokens, retries at most three times with a one-minute delay, and records only a generic failure code. Failure is never recorded as successful delivery. `deliveredAt` means the SMTP server accepted the message, not proof that it reached the inbox.

Reset consumes the link, revokes other links, increments User.credentialVersion and deletes all sessions. Sessions carry the credential version so a concurrent old-password login cannot leave a valid session behind. Existing staff-admin password changes also advance this version. HTTP rate limits and the existing strict Origin policy protect public mutation routes. SMTP debug logging, attachment file access and URL fetching are disabled.

## SMTP setup (not yet activated)

Fill environment variables in `.env` locally or `.env.production` for Docker deployment. Do not put credentials into browser variables or commit them. Use a separate production key; the generated local development key stays only in the ignored local `.env`.

| Variable | Purpose |
|---|---|
| LINK_TOKEN_KEY | 64 hexadecimal characters, generated from 32 random bytes; required for invitation retrieval and recovery delivery |
| APP_ORIGIN | Exact public application origin, no trailing slash; HTTPS in production |
| SMTP_HOST | Your provider's SMTP hostname |
| SMTP_PORT | Usually 587 for STARTTLS or 465 for implicit TLS |
| SMTP_SECURE | true for implicit TLS (normally 465), false for STARTTLS |
| SMTP_REQUIRE_TLS | Defaults true; production always requires TLS regardless of this value |
| SMTP_USER / SMTP_PASSWORD | Provider credentials; set both, or use a deliberately configured trusted relay |
| SMTP_FROM | Valid sender email authorized by the provider |

Generate the key on the deployment machine, for example with `openssl rand -hex 32`, and store it directly in the protected environment file. Do not share it in chat. Retain the key with protected environment backups. Before rotating it, revoke outstanding invitations/reset links and clear their encrypted delivery material; rotation alone does not invalidate previously issued lookup hashes.

After configuration, run `pnpm mail:verify` locally. It checks configuration and SMTP connection/authentication/TLS without sending a message or printing credentials. Under Docker, run `docker compose ... run --rm api node apps/api/dist/apps/api/prisma/verify-mail.js` with the same reviewed Compose/env flags used for the deployment. Authentication verification does not prove sender authorization or inbox delivery; request a reset for your own account to verify actual delivery after configuration. Provider setup and external delivery are not verified in this installation because SMTP is not supplied.

The SMTP transport uses the documented [Nodemailer SMTP configuration](https://nodemailer.com/smtp). It is the only new runtime dependency; its TypeScript declarations are a development dependency. No mail service, Redis or microservice has been added.

## Storage, migration and API

`20261207140000_onboarding_access` adds:

| Entity/change | Ownership and lifecycle |
|---|---|
| OnboardingState | Outlet FK, one row/outlet, step/revision/draft/completion constraints; no legacy progress backfill |
| Invitation | Composite outlet/organization FK, email/role, creator, token hash/ciphertext, expiry and acceptance/revocation; no destructive membership changes |
| PasswordReset | User FK, hash/ciphertext, credential version, expiry/consumption/revocation and bounded delivery metadata |
| User / StaffSession credentialVersion | Default 0 preserves legacy sessions; password changes invalidate earlier versions |

No historical financial/operational records are removed. A local development dump was created under `backups/onboarding-access-before-*.dump` before applying the additive migration to development and test databases. Backups and local scratch/export material are excluded from Docker build context. Production migration/deployment has not occurred. Rollback should retain additive tables and use a compatible image; an old image cannot enforce the new credential-version protections, so do not roll back auth code without invalidating sessions and reviewing the security impact.

API additions:

- Owner: `GET /onboarding`, `POST /onboarding/identity`, `PATCH /onboarding/draft`, `POST /onboarding/accounts`, `POST /onboarding/modules`, `POST /onboarding/complete`.
- Owner: `GET/POST /workspaces/invitations`, `POST /workspaces/invitations/:id/link`, `POST /workspaces/invitations/:id/revoke`.
- Public bearer-link flow: `POST /auth/invitations/inspect`, `POST /auth/invitations/accept`.
- Public recovery: `GET /auth/password/status`, `POST /auth/password/forgot`, `POST /auth/password/reset`.

The queue follows the existing single-API-replica deployment model; multi-worker claiming and extended operational monitoring belong to production hardening. Successful SMTP acceptance is not an inbox guarantee. Email verification for general registration, multi-outlet invitation batches remain separate scope. Per-account permissions and invitation policy snapshots are now available in [step 3](flowbase-permissions.md). Financial attachments/refunds, consolidated reports and production rollout remain future steps.

```mermaid
flowchart LR
 Register --> State[Persist owner workspace + setup state]
 State --> Identity[Save identity]
 Identity --> Draft[Save account draft + revision]
 Draft --> Atomic[Atomic accounts + opening ledger]
 Atomic --> Modules[Save optional modules]
 Modules --> Review
 Review --> Complete[Persist completion + dashboard]
```

```mermaid
flowchart LR
 Owner --> Invite[Random token + hashed/encrypted record]
 Invite --> Share[Owner privately shares fragment link]
 Share --> Recipient[Authenticate intended email or create invited account]
 Recipient --> Validate[Expiry + owner authority + single-use validation]
 Validate --> Grant[Atomic membership + token consumption]
 Grant --> Context[Selected authorized outlet]
```

```mermaid
flowchart LR
 Request[Generic reset request] --> Queue[Encrypted delivery record]
 Queue --> SMTP[Bounded SMTP retries]
 SMTP --> Link[30-minute fragment link]
 Link --> Consume[Validate hash + expiry + credential version]
 Consume --> Password[Update password + increment version]
 Password --> Revoke[Delete sessions + revoke other links]
 Revoke --> Login[Sign in with new password]
```

## Reuse and verification

Reused cookie authentication, Argon2id, Database.serial, Commands.run, audit/outbox, shared finance account/posting logic, canonical role/module/account schemas, API/action/resource hooks, StaffShell, Dialog, Field and loading/error states. New services isolate invitation, onboarding and recovery behavior; AES helpers and fragment-token capture have one owner. Existing workflows are preserved through additive migrations and legacy-state defaults.

Verification completed locally on 2026-12-07:

| Check | Result |
|---|---|
| Lint and repository/package type checks | Passed |
| Unit tests | 20 passed |
| HTTP/PostgreSQL integration tests | 29 passed |
| Chrome browser tests | 11 passed |
| Production build | Contracts, API and Next.js build passed; final API security-guard update also compiled successfully |
| Visual QA | Desktop/mobile onboarding and mobile invitation screenshots inspected; no global horizontal overflow in the guided flow |
| Migration and backup | Additive migration applied to local development and `_test` databases after local backup |
| SMTP delivery | Actual local TCP SMTP acceptance, failure/retry and reset consumption passed in isolated integration tests |
| External SMTP verification | Not available: no SMTP host/sender/credentials were supplied; `pnpm mail:verify` correctly exits 1 for incomplete configuration |

Coverage includes cross-session draft resume, stale revision rejection, transactional rollback of invalid account batches, idempotent account provisioning, recipient matching, concurrent invitation acceptance, expiry/revocation, retained original home access when a new invited session is created, reinvitation after all memberships were removed, dead old cookies after rejoining, and permanent invalidation of a demoted owner's invitations even after restoring that owner. A former home-outlet admin cannot reset a shared account merely because its home membership is inactive: the legacy profile/password guard counts all membership history, not only active memberships. Password-reset races verify that a concurrent old-password login leaves no usable session. SMTP failures remain undelivered and stop after three attempts.

Modified areas: Prisma schema/new migration; shared access contracts; auth credential/session versioning and recovery queue; encrypted-link helpers; owner authorization; invitation/onboarding controllers and services; shared financial-account provisioning; legacy team protections; new onboarding/invitation/recovery UI and staff navigation; SMTP environment/Compose configuration, verification command and dependencies; Docker exclusions; unit/integration/browser tests; README and progress documentation. Unrelated user changes and existing financial history were retained.

Remaining roadmap after step 3: refunds/protected evidence, consolidated reports and production hardening. Per-member permission/account assignment is now implemented; see [step 3](flowbase-permissions.md). SMTP delivery activation remains a deployment configuration task once a provider is supplied. General email verification, refunds/protected evidence, consolidated reports and production hardening remain outside the onboarding phase.

 No production credentials were edited and no external recipient received an implementation-time email. Integration SMTP tests use a real TCP SMTP receiver in memory; the browser reset test provisions a one-time token only for a synthetic just-registered account in the explicit local demo database, then exercises the actual reset API/form. It does not simulate an email being delivered to a real mailbox.
