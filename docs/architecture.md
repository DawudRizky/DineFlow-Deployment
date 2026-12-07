# Architecture and DRY boundaries

The single store entry `/m/{slug}` now offers takeaway or active table selection. Human-readable `?table={label}` URLs preserve selection on reload; legacy opaque table-QR routes remain shortcuts. The public catalog exposes only active table ID/label pairs. Query selection is scoped to the outlet, and the selected-table join endpoint resolves the table internally before delegating to the existing join rules, including optional code protection. GET selection remains read-only. Frontend access routing is shared; carts are scoped per fulfillment target and show that target at confirmation.

Ordering now supports tableless takeaway and optional dine-in. See [flexible ordering](flexible-ordering.md). `DiningSession.tableId` is nullable; each takeaway visitor/sale gets its own context, with no synthetic shared table. Public GET never creates a session. Simple QR ordering provisions guest access during POST submission, while owner-opted code protection remains available for table QR links. Public session IDs are checked against the authenticated guest rather than used as authorization. Paid takeaway handover may advance accepted products directly to served for POS staff, and closes the sale using the same transactional closure guard when every chargeable line is fulfilled.

Modular monolith: Next.js renders UI, NestJS owns business behavior, Prisma/PostgreSQL owns persistence and constraints. One API replica in P0. No Redis or external payment dependency.

## Sources of truth

| Concern | Owner | Consumers |
|---|---|---|
| Valid input and public types | packages/contracts | API parsers, web forms |
| Money rounding/tax/service | contracts totals | billing service, cart estimate, unit tests |
| Allowed fulfillment transitions | contracts transitions | orders service |
| Status text/next action | contracts | guest status, staff cards |
| Catalog queries | CatalogService | public menu, POS, administration |
| Order validation and price snapshots | OrdersService.submit | public and staff endpoints |
| Serializable retry | Database.serial | all sensitive commands |
| Request idempotency | Commands.run | open/order/status/bill/payment/close |
| Identity/outlet scope | AuthService + StaffGuard | protected controllers, socket room authorization |
| Client HTTP/error handling | web/lib/api.ts | all web features |
| Resource refresh and pending/error UI | web/lib/hooks.ts | staff and customer pages |
| Menu/variant/cart presentation | CatalogOrder | guest ordering, staff manual ordering |
| Thermal document presentation | print route | KOT, bill, receipt |

The contracts barrel now exports focused modules for formatting, money, payments, workflow/capabilities, policies, schemas, public models and catalog projections. Staff navigation and backend role decorators use the same capability sets. Editable menu/settings fields derive from canonical Zod schemas; explicit read-model projections remove server IDs before strict mutation validation.

UI responsibilities are separated into cart persistence, cart operations, ordering orchestration, tray presentation and variant selection. Category/menu/modifier editors are separate modules. Shared `AmountSummary`, `LineItems` and `ImageUploadField` remove repeated financial presentation and upload logic. The kitchen presenter is price-free and shared with ticket snapshot creation. See [DRY refactor audit](dry-refactor.md) for source ownership and verification.

DRY is applied to rules that must stay consistent, without forcing unrelated actions into a generic CRUD framework. Financial commands remain explicit and reviewable.

## Transaction correctness

Each mutation with duplicate effects stores a normalized validated-body hash and JSON result in the same SERIALIZABLE transaction as the mutation. Same actor/action/key and same body returns the previous result; a different body conflicts. Unique settlement billId prevents a second payment even with distinct keys. Active-session and active-bill partial unique indexes enforce database-level invariants.

Serialization/uniqueness conflicts retry with a bounded retry count. Every read needed for a business guard occurs within the transaction. Cross-outlet category/item/session references are checked explicitly before association. Public callers cannot choose an authorized session by posting an ID: their session derives from the guest cookie.

Order fulfillment, bill status, payment status and print attempts are independent. Issuing a bill freezes line and outlet/fee snapshots; a void bill cannot be settled. Early settlement leaves kitchen fulfillment active and table occupied. Session closure requires paid charges and served items unless owner provides an audited override; empty sessions require an owner cancellation reason.

## Real-time correctness

Outbox rows are committed with mutations, then emitted with event IDs. Socket rooms derive only from authenticated cookies; there is no client room subscription command. Events contain IDs and minimal metadata. Browser reconnect refreshes the authoritative snapshot; polling every 8 seconds also recovers missed events. Duplicate events only cause another snapshot fetch. The outbox intentionally offers at-least-once delivery rather than claiming exactly-once sockets.

## Security

Argon2id staff hashes, opaque token hashes, HttpOnly/SameSite cookies (Secure in production), strict trusted-Origin checks for every mutation, role guards and scoped queries. Image uploads are restricted to 5 MB, decoded with pixel limit and re-encoded WebP. Notes render as React text. Login/public routes are rate limited. Backend errors hide internals and include a request ID.

Static table QR tokens are public locators stored in clear text to allow reprinting; private guest/staff tokens and join codes are hashed. Staff-only table routes expose the locator. Rotate QR when needed. Customer cookie is scoped to the currently joined dining session in that browser; separate devices get separate guest identities.

Issued join-code responses are retained inside the protected idempotency result for reliable staff retries; apply the same restricted access and retention policy to that table as to operational credentials. Session records store the code hash.

## Operational assumptions

Sessions now select one active outlet from explicit multi-business memberships. Organization ownership derives through outlet. See [Flowbase architecture](flowbase-architecture.md) and [verified MVP scope](flowbase-progress.md) for the additive tenant and financial domains; this is not a complete subscription SaaS platform. Rate limits are process-local for one API instance. Currency/timezone fixed to IDR/Asia-Jakarta in P0. Idempotency records retained until explicitly maintained; never purge them during a retry window.
