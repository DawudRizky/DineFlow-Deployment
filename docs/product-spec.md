# DineFlow — Product Requirements & Codex Implementation Instructions

**Tagline:** Scan. Order. Serve.  
**Product:** Interactive QR-based self-ordering, restaurant POS, kitchen order and billing system  
**Target:** UMKM F&B Indonesia — restaurants, coffee shops, bakeries, warung, and small food outlets  
**Document status:** Implementation brief, v1.0  
**Default locale:** Indonesian (`id-ID`), IDR, Asia/Jakarta  
**Primary workflow:** Dine-in, pay at cashier after placing an order (postpaid)

---

## 0. Instructions for Codex

Act as a senior full-stack engineer, product designer, and QA engineer. Build a working, maintainable application from this specification, not just a landing page or UI prototype. This file is the source of truth for product behavior.

- Inspect the repository and existing code first. Preserve compatible existing work and conventions. If empty, initialize the project using the stack below. Do not delete unrelated files or secrets.
- Create `IMPLEMENTATION_PLAN.md` with milestones and acceptance tests, then implement the project; do not stop after writing the plan. Record progress and any blockers there.
- Prioritize the MVP end-to-end workflow. Implement complete vertical slices with real persistence, API, frontend, and tests. Do not add unrelated features before core tests pass.
- Use the simplest robust architecture. Avoid unnecessary microservices, infrastructure, frameworks, or paid dependencies. No AI integration is required.
- Use strict TypeScript, clear module boundaries, database migrations, validated APIs, and reusable UI components. Do not hard-code order totals, credentials, business data, or simulated success responses in production paths.
- Keep all business rules server-side. The frontend may preview calculations, but the server is authoritative.
- Use synthetic demo data only through an explicit seed/demo command. Provide real CRUD, live updates, error states, and authentication. Do not claim a feature works if it is mocked or untested.
- If a requirement depends on hardware or external credentials, deliver a functional local alternative and document the limitation. Do not fake a printer acknowledgment or payment settlement.
- Run lint, type checking, tests, migrations, and build. Fix failures where possible. Do not fabricate command output. Report actual results and any tests not run.
- Provide a README with exact setup commands, local URLs, environment variables, demo account creation, deployment instructions, and a manual end-to-end test checklist.
- Use safe defaults for unresolved low-risk details, document assumptions, and continue. Do not silently replace the required order-to-payment flow. Do not perform production deployment or live financial transactions without explicit permission.

## 1. Product vision

DineFlow makes restaurant ordering easy for customers while simplifying cashier and kitchen operations. Its distinctive feature is a **virtual food tray**, not a generic static menu. Customers scan a table QR code, choose items on a mobile website, and send the order to the cashier. Staff accept the order, print a kitchen ticket, prepare/serve the food, issue a bill, accept payment at the cashier, and close the table session.

The visual reference is the interactive bakery menu in this Threads post: https://www.threads.com/share/BAdEsMFibO. The provided screenshot shows a warm cream background, large serif headings, product photography, quantity controls, and a wooden tray that fills with selected food. Use these concepts as inspiration; do not copy proprietary assets, code, brand identity, or layout pixel-for-pixel. Access to the live reference is not a prerequisite for implementation.

### Product goals

- No app installation or customer account required.
- Make selecting food visually engaging, fast, accessible, and mobile-first.
- Deliver submitted orders to the cashier in real time without duplicates.
- Produce accurate kitchen tickets, unpaid bills, and paid receipts.
- Keep orders, table sessions, and payments consistent even under concurrent requests or retries.
- Enable a small business to manage its menu and review actual sales independently.
- Run economically on a modest VPS and support standard cashier hardware.
- Keep the code extensible for future multi-outlet/SaaS commercialization.

## 2. Scope and priorities

| Module | P0 — MVP (must work) | P1 — next release | P2 — SaaS / advanced |
|---|---|---|---|
| Customer | QR entry, menu, tray, variants, cart, notes, submit, order status | Call waiter, bill request, richer themes | Loyalty, pickup, multilingual UI |
| Cashier | Live queue, accept/reject, manual order, add-on order, kitchen ticket, bill, manual payment, history | Shift management, controlled discounts, split/merge bill | Advanced POS and accounting integration |
| Kitchen | Printable KOT, staff-updated preparation/served statuses | KDS, station routing, timing | Multi-kitchen analytics |
| Tables | QR generation, session open/close, table status, session validation | Move/merge tables, rotating join PINs | Floor-plan editor |
| Admin | Menu/category CRUD, photos, variants, availability, staff, branding, tax/service settings, sales report, audit | Ingredient stock, Excel export, promotion rules | Multi-outlet management, subscriptions, custom domains |
| Payments | Cash and manually verified QRIS/noncash; receipt | Refund workflows, dynamic QRIS/payment provider | Automated reconciliation |
| Printing | Browser print with 58/80 mm layout, reprint log | Local ESC/POS agent and automatic printing | Fleet management and station failover |

P0 is one restaurant in operation, with organization-aware data and access controls. Do not build a subscription system, full inventory ERP, or mandatory payment gateway for the first release. P1/P2 features must not block delivery of P0; if not implemented, mark them clearly in the roadmap instead of showing nonfunctional controls.

## 3. Actors and permissions

| Role | Access |
|---|---|
| Guest customer | Public menu, own active table/session ordering, own submitted orders, own status; no staff data |
| Cashier | Outlet orders, tables, manual orders, accept/reject, print, bill, payment, history, allowed operational status updates |
| Kitchen staff | Accepted kitchen orders, notes and prep/ready status; no customer financial reports |
| Owner/Admin | All permitted outlet operations, menu and staff management, pricing, settings, reports, audit |
| Super admin | Future SaaS platform role, out of P0 scope |

Enforce roles and organization/outlet ownership in backend guards and queries. No privilege elevation through client-supplied IDs. Guest sessions must not expose staff routes or other guest order details by guessing an ID.

## 4. Mandatory end-to-end flow

```mermaid
flowchart TD
  A[Customer scans table QR] --> B[Mobile menu and virtual tray]
  B --> C[Select items, quantities, variants and notes]
  C --> D[Submit order - no online payment required]
  D --> E[Cashier receives new order in real time]
  E --> F{Cashier accepts?}
  F -- No --> G[Reject with reason and notify customer]
  F -- Yes --> H[Print Kitchen Order Ticket]
  H --> I[Deliver ticket to kitchen and prepare food]
  I --> J[Mark ready and served]
  J --> K[Cashier issues unpaid bill]
  K --> L[Customer pays at cashier]
  L --> M[Cashier verifies and records payment]
  M --> N[Print paid receipt]
  N --> O[Close table session and release table]
  J -. Additional order .-> B
```

The customer's original seven/eight-step concept is preserved. The unpaid bill is issued before payment is recorded; if the customer approaches the cashier intending to pay, the cashier opens the bill and then accepts payment. Kitchen tickets and payment receipts are different documents. The restaurant does not require payment before cooking in the default workflow.

### 4.1 Table/session rules

1. Each table has an opaque, revocable public QR token, not a predictable table ID. Example: `/m/{outletSlug}/t/{publicToken}`.
2. Opening a QR URL displays the outlet/menu/table number. A GET request alone must never create an order or alter state.
3. Create a new dining session only after staff opens the table in production (default). Staff can give guests a short-lived join code for the active session. Allow an explicitly enabled convenience mode for automatic session creation, with rate limiting and staff acceptance as a gate; document that a static QR cannot prove physical presence.
4. Give each guest an opaque scoped credential via a secure cookie or equivalent. Multiple guests can join the same active table session; each sees their own orders/status by default, while staff sees the whole session. Do not expose previous diners' data or unrelated guests' notes.
5. Multiple add-on orders are supported before billing. New order batches get their own order number and KOT; the cashier aggregates accepted, nonvoided charges into the table bill.
6. Once a bill is issued, freeze charge changes and new orders until authorized staff explicitly voids/reopens the unpaid bill. Existing kitchen status changes may continue. Record the reason and invalidate stale bill versions.
7. Close the session only after successful settlement of its payable amount (or authorized cancellation of an empty/unpaid session). Invalidate guest ordering credentials, preserve historical records, and mark table available. Guests may retain a read-only link to their own completed order status for a limited period.

### 4.2 State model

Keep order fulfillment, ticket printing, billing, and payment separate. Do not model all of them using one `status` field.

| Entity | States / transitions |
|---|---|
| Table session | `OPEN` -> `BILLING` -> `CLOSED`; unpaid bill void can restore `OPEN`; controlled `CANCELLED` for eligible unpaid sessions |
| Order | `PENDING` -> `ACCEPTED` -> `PREPARING` -> `READY` -> `SERVED`; `PENDING` -> `REJECTED`; authorized `CANCELLED` before settlement with reason |
| Bill | `ISSUED` -> `PAID` or `VOID`; new bill version on reopen |
| Payment | `PENDING` -> `SUCCEEDED` / `FAILED` / `CANCELLED`; cash and manually verified noncash can be recorded as successful in one transaction |
| Print job / attempt | `REQUESTED` -> `DISPATCHED` / `FAILED` / `UNKNOWN`; `CONFIRMED` only on reliable hardware acknowledgment or explicit staff confirmation |

Illegal transitions must be rejected server-side. A cashier can mark preparation/ready/served if no kitchen terminal exists. P0 issue-bill guard: no pending orders; all included orders are accepted and nonvoided. Normally bill after serving, but allow authorized cashier to settle early while preserving order fulfillment. Payment must not cancel remaining kitchen work. If settled before serving, keep the table unavailable until fulfillment is complete or a supervisor closes it with an audited reason.

## 5. Functional requirements

### 5.1 Customer web (mobile-first)

- Display outlet branding, menu availability, table number, and clear ordering instructions.
- Menu categories, product search, image, name, description, price, optional dietary/allergen labels (entered by the outlet, not inferred).
- Quantity controls; variant/add-on groups with required/min/max selection rules; special instructions with bounded length.
- Virtual tray that reflects actual cart state, with smooth add/remove animations, quantity indicators, empty state, and a normal accessible cart list. Prevent animation from delaying order submission.
- Sticky tray/cart summary, item subtotal, service/tax preview and total estimate. Show final server-calculated values before confirming when prices change.
- Submit with explicit confirmation and stable idempotency key per attempt. Show an order number, confirmation, and status timeline. Disable repeated taps while the request is in flight; safe retries after network errors.
- Persist draft cart locally, scoped to outlet/table/session; never silently transfer a cart to another table or submit on behalf of the customer. Clear only after server confirmation, or explicit discard.
- Show pending, accepted, preparing, ready, served and rejected states in Indonesian. Allow additional orders on an open session.
- Handle invalid QR, closed session, unavailable menu, offline mode, slow network, stale price, and sold-out items with actionable messages.
- No compulsory customer login, app download, QRIS payment upload, or checkout payment gateway.

### 5.2 Cashier POS

- Authenticated staff login and logout; live new-order queue with badge, timestamp, table, notes and totals; optional sound after browser user interaction.
- Table overview showing available, occupied, billing and settled-but-still-serving states.
- Accept/reject pending orders; require rejection reason. Accepting creates a kitchen ticket record atomically. Staff explicitly triggers print in P0. Show unprinted or unknown tickets prominently.
- Manual counter/staff order input using same menu validation, price logic and idempotency rules as guest ordering.
- Add items as a new order batch. If an accepted/printed order needs correction, use authorized, audited void/correction tickets; do not silently modify a KOT already sent to the kitchen. No editing a paid order.
- Update preparation and served status; view kitchen queue and outstanding items.
- Issue bill with item breakdown, tax, service and grand total. Print unpaid bill; reopen/void with reason only before settlement. Prevent payment on an obsolete bill.
- Payment methods: `CASH`, `QRIS_MANUAL`, `CARD_MANUAL`, `TRANSFER_MANUAL` (outlet-configurable). Cash requires amount tendered >= amount due and computes change. Noncash requires staff verification and optional external reference. For P0, one full successful payment per bill; no split/partial payments.
- A manually marked QRIS payment is **not gateway verification**. Cashier must confirm funds through their merchant app/POS terminal. Do not require customer proof uploads or store card details.
- Print/reprint paid receipt after settlement. Search transaction history by date, order, table, bill number. Show actual payment status. Restrict void actions by permission and audit.

### 5.3 Kitchen workflow

- P0 uses a physical Kitchen Order Ticket (KOT) printed by the cashier and delivered to the kitchen. A dedicated kitchen screen is optional in P0; cashier can maintain preparation status.
- Ticket includes outlet, unique ticket/order number, table, date/time, items, quantity, selected variants, and notes. No prices or payment details. Mark add-on/correction tickets and copies clearly.
- Provide an accepted-order queue and controls to mark preparing/ready/served. A future KDS can consume the same API and events, separated by stations (kitchen/bar).
- Do not treat printing as proof that cooking has started or food has been served.

### 5.4 Admin and business reporting

- Categories, menu products, variants/add-ons, images, price, sort order and active/sold-out states. Preserve historical snapshots when catalog entries change or are archived.
- Table CRUD, QR token creation/rotation, downloadable/printable QR code with table label. Prevent deletion of tables with active sessions.
- Staff accounts, roles and permissions. Owner can reset staff credentials securely; no public staff registration. Prevent deleting the last owner.
- Outlet settings: name, logo, theme preset, currency, timezone, tax/service rates, supported payment methods, paper width and receipt footer.
- Dashboard: settled sales, transaction count, average transaction value, top items and method breakdown, filtered by outlet-local date. Report only successful settlements for revenue; separately show unpaid and cancelled orders. Clearly distinguish gross sales, tax and service components; do not call gross revenue profit.
- Audit trail for staff/admin changes, order cancellations, bill reopen/void, payment, and print attempts. Optional CSV export in P0 if core is complete; guard spreadsheet formula injection and access.

## 6. UI/UX design direction

### 6.1 Brand and customer experience

Design a distinctive restaurant storefront rather than a generic SaaS dashboard. Default demo concept: warm artisan cafe/bakery. Themes should be editable per outlet.

| Token | Default direction |
|---|---|
| Background | Warm ivory `#F8F0E1` |
| Text | Deep espresso `#3D2A22` |
| Primary | Dark forest `#244C3B` |
| Accent | Caramel `#B87945` |
| Surface | Natural wood / warm paper |
| Typography | Editorial serif for display headings; readable sans-serif for controls |
| Motion | Subtle tray placement, transitions and tactile button feedback |

Example microcopy: “Nampanmu masih kosong.” / “Pilih yang kamu suka.” / “Kirim pesanan ke kasir” / “Pesanan diterima!” / “Pembayaran di kasir.”

Build the tray using lightweight HTML/CSS and motion, with transparent product image assets where available. Use a deterministic layout so items never obscure essential controls. Group repeated items with counts. On phones, use a collapsible tray preview and bottom checkout bar; on larger screens, use a two-column menu/tray layout. Use real seeded local/appropriately licensed images or original SVG placeholders with documented provenance; do not hotlink the reference screenshots or fake real photography. Reduce motion for `prefers-reduced-motion` and maintain a fully usable list view.

### 6.2 Staff UI

Prioritize speed, clarity, touch targets and keyboard support. Cashier dashboard should use a compact table grid, live queue, selected order detail and visible next action. Use clear text labels plus colors for status, not color alone. Admin uses a restrained functional design with meaningful empty/loading/error states and working filters.

### 6.3 Required routes (illustrative, may adapt without changing behavior)

| Route | Purpose |
|---|---|
| `/m/[outletSlug]/t/[publicToken]` | Guest menu and session join |
| `/m/[outletSlug]/cart` | Scoped guest cart and review |
| `/m/[outletSlug]/orders/[publicOrderToken]` | Guest status |
| `/staff/login` | Staff authentication |
| `/pos` | Live cashier dashboard |
| `/pos/tables/[tableId]` | Table session, orders and bill |
| `/pos/orders/[orderId]` | Order detail and actions |
| `/pos/transactions` | Paid/unpaid history |
| `/kitchen` | Staff preparation queue (simple P0 view or cashier-integrated equivalent) |
| `/admin` | Reports and overview |
| `/admin/menu`, `/admin/tables`, `/admin/staff`, `/admin/settings` | Management pages |
| `/print/kot/[id]`, `/print/bill/[id]`, `/print/receipt/[id]` | Authenticated print views |

Accessibility: semantic HTML, meaningful alt text, focus states, keyboard navigation, readable contrast, screen-reader feedback, responsive layouts at 360 px and above. Optimize images and minimize animation/bundle weight for low-end phones.

## 7. Technical architecture

Use a modular monolith with two application processes (web and API), one PostgreSQL database, and no mandatory Redis in P0. Use a compatible stable dependency set and pin exact versions in the lockfile. If implementing within an existing repository, adapt the stack only where necessary and document the change.

| Layer | Default technology |
|---|---|
| Monorepo | pnpm workspaces |
| Frontend | Next.js App Router, React, TypeScript |
| UI | Tailwind CSS, shadcn/ui where useful, Motion for tray animations |
| API | NestJS, REST, DTO validation, OpenAPI |
| ORM/database | Prisma, PostgreSQL |
| Real-time | Socket.IO with authenticated, scoped rooms |
| Authentication | Staff password hashing (Argon2id), short-lived sessions/tokens, secure HttpOnly cookies |
| Guest access | Opaque scoped session credentials and order status tokens |
| Images | Local persistent volume initially, optional S3-compatible adapter |
| Printing | Browser print CSS in P0; ESC/POS local bridge in P1 |
| Background work | PostgreSQL outbox and lightweight worker; Redis/BullMQ only when justified |
| Tests | Unit tests, PostgreSQL integration tests, Playwright E2E |
| Deployment | Docker Compose, Nginx, HTTPS, persistent storage |

```mermaid
flowchart LR
  G[Guest smartphone] --> W[Next.js web]
  C[Cashier browser] --> W
  K[Kitchen browser optional] --> W
  A[Admin browser] --> W
  W --> API[NestJS modular API]
  G -. Scoped real-time .-> API
  C -. Scoped real-time .-> API
  API --> DB[(PostgreSQL)]
  API --> FS[Persistent image storage]
  API --> O[Outbox event worker]
  O --> API
  C --> P[Browser print dialog]
  P --> T[Thermal printer via OS]
```

Prefer same-origin `/api` and `/socket.io` reverse proxy routes to simplify secure cookies, CORS and CSRF controls. Never expose the database, upload volume, or private administration endpoints directly to the internet. Maintain a single API replica in P0; if scaling later, add an appropriate shared Socket.IO adapter and coordinate outbox delivery.

### 7.1 Suggested repository structure

```text
dineflow/
  apps/
    web/
      app/                   # guest, cashier, kitchen, admin, print routes
      components/            # shared UI and virtual tray
      features/              # feature-specific UI and state
      lib/                   # API client, auth, currency formatting
    api/
      src/
        auth/
        organizations/
        outlets/
        catalog/
        tables/
        sessions/
        orders/
        kitchen/
        billing/
        payments/
        printing/
        reports/
        audit/
        realtime/
        outbox/
        health/
      prisma/
        schema.prisma
        migrations/
        seed.ts
  packages/
    contracts/              # shared API types / validation contracts
  infra/
    nginx/
  tests/
    e2e/
  docs/
    architecture.md
    printer-setup.md
    deployment.md
    testing.md
  compose.yaml
  .env.example
  README.md
  IMPLEMENTATION_PLAN.md
```

Do not introduce duplicated business logic across services or trust prices supplied by the client. Use API DTOs and shared contracts for request/response shapes; avoid exposing ORM models containing internal/sensitive fields directly.

## 8. Data model and integrity

The following entities are required. Names may be adjusted to fit the ORM conventions. Every outlet-bound record must be scoped to its organization/outlet (directly or through a verified relationship). Use composite foreign keys or equivalent transactional integrity checks where needed to prevent cross-outlet associations.

| Entity | Important fields / relationships |
|---|---|
| `Organization` | id, name, createdAt |
| `Outlet` | id, organizationId, slug, name, timezone, currency, branding, tax/service configuration, active |
| `User` | id, login identifier, passwordHash, active, timestamps |
| `Membership` | userId, organizationId, outletId (if scoped), role; unique membership scope |
| `Category` | id, outletId, name, sortOrder, active |
| `MenuItem` | id, outletId, categoryId, name, description, priceMinor, imageKey, available, archivedAt, version |
| `ModifierGroup` | id, outletId, menuItemId, name, minSelect, maxSelect, required |
| `ModifierOption` | id, groupId, name, priceDeltaMinor, available |
| `DiningTable` | id, outletId, label, publicTokenHash, active |
| `DiningSession` | id, outletId, tableId, status, openedBy, openedAt, closedAt, joinCodeHash, expiry |
| `GuestAccess` | id, sessionId, tokenHash, expiry, revokedAt |
| `Order` | id, outletId, sessionId, guestAccessId nullable, orderNumber, source, status, currency, timestamps, acceptedBy, rejectionReason, version |
| `OrderItem` | id, orderId, menuItemId, itemNameSnapshot, unitPriceMinor, quantity, modifierTotalMinor, lineTotalMinor, note, catalogVersion |
| `OrderItemModifier` | id, orderItemId, optionId, groupNameSnapshot, optionNameSnapshot, priceDeltaMinor |
| `KitchenTicket` | id, outletId, orderId, ticketNumber, type, immutable payload snapshot, createdAt |
| `Bill` | id, outletId, sessionId, billNumber, version, status, subtotalMinor, discountMinor, serviceMinor, taxMinor, totalMinor, currency, rate snapshots, issuedBy, issuedAt |
| `BillOrder` / `BillLine` | immutable references and charge snapshots for the issued bill |
| `Payment` | id, outletId, billId, method, status, amountMinor, tenderedMinor, changeMinor, externalReference, verifiedBy, paidAt |
| `Receipt` | id, outletId, paymentId, receiptNumber, immutable payment and bill snapshot |
| `PrintAttempt` | id, outletId, documentType, documentId, requestedBy, status, copyNumber, error, timestamps |
| `IdempotencyRecord` | scope, key, requestHash, resulting resource/response reference, createdAt |
| `AuditEvent` | id, outletId, actorId, action, entityType, entityId, safe metadata, reason, timestamp |
| `OutboxEvent` | id, outletId, eventType, aggregateId, version, payload, publishedAt, attempts |
| `NumberSequence` | outletId, documentType, businessDate, counter |

### 8.1 Database invariants

- Store IDR in integer rupiah using an appropriately bounded integer or bigint type; no floating-point monetary math. If using bigint, serialize safely to API strings or bounded numbers consistently. Validate maximum prices, quantities and totals.
- Use integer basis points or exact decimal for percentage rates. Snapshot rates and charge amounts on bill issuance; historical receipts must not change if settings change.
- Unique table label and public token per appropriate scope; one active session per table, enforced by a partial unique index covering `OPEN` and `BILLING` (including paid sessions still serving if represented by that state). Use SQL migration where Prisma cannot express the index.
- Unique order/bill/ticket/receipt numbers within outlet and document type/date as applicable. Generate sequences atomically, not via count + 1. Use IDs independent from human-readable numbers.
- One active issued/paid bill per session in P0; old void versions may remain. One successful payment per bill and one receipt per successful payment, enforced in DB.
- Validate quantity > 0, valid modifier selection, nonnegative final unit price/total, matching currency and outlet, and active menu at submission.
- Use transactions with row locking or serializable isolation plus bounded retry to protect session creation, order acceptance, billing and payment. Establish a consistent lock ordering (session -> order/bill -> payment) to reduce deadlocks.
- For payment settlement, atomically validate current bill version and outstanding amount, record payment, mark bill paid, create receipt and outbox/audit records, and close or retain session according to fulfillment status. No duplicate successful payments even with simultaneous cashier clicks.
- Archive referenced catalog records rather than cascading delete. Never physically delete paid transaction history through ordinary UI.
- Index queries by outlet, status, createdAt/paidAt, table/session ID and order ID. Paginate staff/history/report endpoints.
- Store timestamps in UTC and convert to outlet timezone for UI and daily reporting. Use half-open intervals for date filters.

### 8.2 Pricing rules (P0)

For each item, line total = quantity × (base unit price + selected modifier price deltas). Sum accepted, nonvoided order lines for subtotal. No discounts in P0 unless explicitly implemented with auditable permissions.

Default tax/service configuration is zero until configured by owner. Default calculation convention: service = rounded subtotal × service rate; tax = rounded (subtotal + service) × tax rate; total = subtotal + service + tax. Round to nearest rupiah using a documented deterministic half-up policy and integer arithmetic. Allow a configuration for whether tax includes service if implemented and tested; this is a product calculation assumption, not a legal determination. Owner is responsible for configuring applicable tax/service treatment. Preserve bill charge snapshots and display the breakdown clearly. No payment rounding/cash adjustment unless separately implemented and auditable.

Example test fixture (rates are illustrative, not statutory): subtotal Rp50.000, service 5% Rp2.500, tax 10% of Rp52.500 = Rp5.250, total Rp57.750, cash Rp60.000, change Rp2.250.

Server recalculates prices from current catalog on submit. If the client's expected price/version differs, return a structured price-change response and require review before submission. Accepted order lines preserve their unit prices. Recompute a preview of the session bill from those snapshots and the current settings until issue-bill freezes the totals.

## 9. API contract (illustrative REST routes)

Use `/api/v1`, validated DTOs, explicit authorization, consistent error envelopes and suitable HTTP status codes. Routes may be adjusted without losing capabilities. Mutation requests use idempotency keys where duplicate side effects are possible.

| Method and route | Purpose |
|---|---|
| `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` | Staff identity |
| `GET /public/outlets/:slug/tables/:token/menu` | Public menu/table context; no writes |
| `POST /public/sessions/join` | Verify table token and active-session join code |
| `POST /public/orders` | Submit cart with guest credential and idempotency key |
| `GET /public/orders/:publicToken` | Scoped status and own order lines |
| `GET /pos/tables`, `POST /pos/tables/:id/sessions` | Staff table overview/open |
| `GET /pos/sessions/:id` | Session orders, charges and current bill |
| `GET /pos/orders` | Live queue snapshot with filters |
| `POST /pos/orders` | Staff manual order |
| `POST /pos/orders/:id/accept` | Accept and create KOT |
| `POST /pos/orders/:id/reject` | Reject with reason |
| `POST /pos/orders/:id/cancel` | Authorized cancellation/correction |
| `POST /pos/orders/:id/status` | Valid fulfillment transition |
| `POST /pos/sessions/:id/bills` | Issue immutable bill |
| `POST /pos/bills/:id/void` | Void/reopen unpaid bill with reason |
| `POST /pos/bills/:id/payments` | Record verified full payment |
| `POST /pos/sessions/:id/close` | Eligible session closure |
| `GET /pos/transactions` | Paginated settlement history |
| `GET /printing/:type/:id` | Authorized immutable printable document |
| `POST /printing/:type/:id/attempts` | Track print/reprint attempts |
| `PATCH /printing/attempts/:id` | Record operator-confirmed outcome |
| `GET /admin/reports/sales` | Date-filtered sales aggregate |
| `/admin/categories`, `/admin/menu`, `/admin/tables`, `/admin/staff`, `/admin/settings` | Protected CRUD/configuration |
| `GET /health/live`, `GET /health/ready` | Liveness/readiness; no secrets |

Example guest order request (`Idempotency-Key` header required, guest credential implicit):

```json
{
  "items": [
    {
      "menuItemId": "menu-item-uuid",
      "quantity": 2,
      "modifierOptionIds": ["option-uuid"],
      "note": "Satu tidak pedas",
      "expectedCatalogVersion": 3,
      "expectedUnitPriceMinor": 25000
    }
  ]
}
```

Expected response contains order ID or scoped status token, public order number, accepted server-calculated amount, currency, status `PENDING`, timestamps and status URL. Never accept a guest-provided role, outlet identity or session ID as authorization. Bind idempotency to caller/session/action and normalized request hash; the same key and body returns the original result, whereas same key with different body returns conflict. Store idempotency and mutation atomically. Define expiry/retention that covers realistic retries; DB uniqueness still protects settlement even after expiry.

### 9.1 Real-time behavior

- Event types: `order.created`, `order.accepted`, `order.rejected`, `order.status_changed`, `table.session_changed`, `bill.issued`, `bill.voided`, `payment.succeeded`, `menu.updated`.
- Staff room scope is verified from authenticated outlet membership. Guest room access is derived from guest credentials; never subscribe by arbitrary client-supplied room names.
- Events contain IDs, versions and minimal fields. Emit only after database commit using a persistent outbox; duplicate delivery is acceptable if consumers deduplicate by event ID/version. Avoid logging sensitive order notes or guest tokens.
- On connect/reconnect, fetch current authorized snapshot and reconcile with events; do not rely on WebSocket delivery for correctness. Poll with backoff when sockets fail. Never replay mutation events from the client as if they were confirmed orders.

## 10. Thermal printing and hardware

### P0 — working browser print

Provide three distinct authenticated print views with CSS `@media print`, configurable 58 mm / 80 mm paper width, appropriate margins/font size, no navigation or decorative UI, and printable HTML. Use `window.print()` only in response to staff action. Document installation of the printer driver, selection of paper size, disabling browser headers/footers and print preview verification. The OS/browser controls the actual printer; do not claim silent printing or successful hardware output from a browser callback.

| Document | Contents |
|---|---|
| Kitchen Order Ticket | Order/ticket number, table, date/time, quantity, item, variants, notes, add-on/correction marker; no prices |
| Customer Bill | Bill number/version, table, items, subtotal, service, tax, total, `BELUM LUNAS` |
| Payment Receipt | Receipt/bill number, settled total, method, tender/change if cash, paid timestamp, cashier identifier, `LUNAS` |

Reprints use the same immutable source snapshot, display `SALINAN` where appropriate, and log copy count. An unpaid bill printed before payment remains a bill, not proof of payment. If reopened, show void status when accessed digitally and do not allow stale bill settlement. Avoid duplicate kitchen instructions on reprint; label copies clearly.

### P1 — optional automatic printing

Document a local print agent that runs on the cashier machine with USB/LAN ESC/POS printer access. Prefer a small, authenticated outbound connection to API for scoped queued jobs, explicit device enrollment, signed/short-lived credentials, bounded job leases, deduplication, retries, and print status. Never expose an unauthenticated LAN or localhost endpoint that accepts arbitrary print commands. Distinguish dispatch, operator confirmation, and hardware acknowledgment. If a crash happens after sending bytes but before acknowledgment, mark outcome unknown and ask staff to verify before retry; avoid blind repeated printing. Keep browser print fallback.

Hardware validation requires an actual printer and compatible driver/device. Until that test is performed, mark physical print output as unverified; test printable content and dimensions in software.

## 11. Security, privacy, and operational resilience

- Staff passwords hashed with a modern password hashing function; no hard-coded production account, no passwords in logs. Provide first-owner bootstrap via command or explicit deployment secret, with rotation instructions. Development seed must be disabled in production.
- Validate all inputs, enforce per-object RBAC, limit JSON/upload size, apply rate limits to login, QR/session join, public order and token lookups. Enforce CSRF protection for cookie-authenticated mutations, safe cookie attributes, and explicit trusted origins.
- Render customer notes as escaped text. Validate uploaded images by actual content, size and allowed MIME formats; re-encode when possible; prevent executable upload, traversal and unsafe remote URL fetches. Use nonpredictable storage keys.
- QR token is a public locator, not a proof of presence. Staff-opened table and join code are the default defense. Explain limitations, allow token/code rotation, expire credentials, and require staff confirmation before sending to kitchen.
- Minimize customer data: no mandatory name, phone number, email or GPS. Never store full card details or sensitive payment credentials. Provide configurable retention for guest tokens and operational logs; preserve transaction records according to business policy.
- Log structured request IDs, safe event metadata, errors and timings. Redact secrets, tokens and private notes. Provide readiness checks, graceful shutdown and a restart policy.
- Use HTTPS, secure environment secrets, least-privilege DB user, persistent volumes, regular encrypted DB/image backups with retention and a documented restore test. Do not expose PostgreSQL or dev ports in production.
- Handle network failures honestly: if API is unavailable, keep unsent draft and show offline/error. A cached menu is not proof of availability. Do not queue new payments offline in P0. Keep a documented paper fallback for internet/printer outage; staff enters transactions once connected with explicit reconciliation, never automatic duplicate replay.
- Document the distinction between recorded/manual noncash payment and verified gateway payment. Future online provider integration must verify webhook signatures, amount/currency, replay protection, reconciliation and provider status before settlement; no fabricated payment callbacks.

## 12. Deployment and performance

Target a single VPS for an initial small outlet. A starting estimate is 2 vCPU / 2–4 GB RAM, depending on traffic and build workload; benchmark actual requirements before committing to production. Build images in CI or a separate environment if the VPS is resource-constrained. No mandatory Kubernetes or separate Redis service in P0.

Deliver Docker Compose for `web`, `api`, `postgres`, and a reverse proxy (may be separate production compose profile). Mount DB and image volumes; run migrations explicitly before rollout, not independently in every replica. Provide health checks, env validation, `.dockerignore`, multi-stage production builds and nonroot application users where supported. Supply development and production examples, with no real secrets in the repo. Document HTTPS/DNS setup, backup/restore, log access, upgrades and rollback limitations when database schema changes.

Suggested `.env.example` fields (adapt to implementation):

```dotenv
NODE_ENV=development
DATABASE_URL=postgresql://dineflow:CHANGE_ME@localhost:5432/dineflow
APP_ORIGIN=http://localhost:3000
API_INTERNAL_URL=http://localhost:3001
SESSION_SECRET=REPLACE_WITH_RANDOM_SECRET
GUEST_TOKEN_SECRET=REPLACE_WITH_RANDOM_SECRET
UPLOAD_DIR=./uploads
DEFAULT_TIMEZONE=Asia/Jakarta
DEFAULT_CURRENCY=IDR
```

Do not treat example credentials as production defaults. Generate secrets and fail startup if insecure values are used in production. Only expose frontend-safe configuration to client bundles.

Initial engineering targets, not claims of achieved performance: typical menu API p95 <= 500 ms, staff order visibility <= 2 s after submit under normal test network, and no duplicate orders or payments under concurrent retries. Test with a representative seeded outlet (e.g., 100 menu items, 20 tables, 30 simultaneous guest clients and 2 cashiers), record environment and observed results, and avoid promising an SLA based on local tests. Optimize images, indexes, pagination and event payloads before adding infrastructure.

## 13. Test plan and acceptance criteria

Implement meaningful unit/integration tests, including real PostgreSQL concurrency tests, and browser E2E tests. Do not substitute mock-only tests for the critical transaction path.

| ID | Acceptance test |
|---|---|
| AC-01 | Owner creates menu/category/modifier and table; valid QR resolves to the correct outlet/table, invalid token fails safely. GET does not create orders/sessions. |
| AC-02 | Cashier opens table, two guests join using allowed credentials, and both can order without seeing each other's order details. Closed/expired guest access cannot create new orders. |
| AC-03 | Guest selects products/variants and quantity; virtual tray/cart remain consistent; invalid required modifiers or sold-out items are rejected. |
| AC-04 | Server rejects manipulated price, stale catalog version, cross-outlet item and invalid quantities; user can review updated price. |
| AC-05 | Submit creates one persisted pending order. Repeated request with same key returns same order; changed body with same key fails; simultaneous retries do not duplicate order. |
| AC-06 | Cashier sees order and correct table/notes, receives scoped real-time update, and recovers missed events on reconnect. Other outlets cannot see it. |
| AC-07 | Accept creates exactly one initial KOT, including correct items/notes and no prices. Reject/cancel records reason. Print failure does not erase order or falsely mark it prepared. |
| AC-08 | Staff sets preparing, ready, served; guest sees valid updates. Illegal transitions fail. Add-on order creates a new KOT in same open session. |
| AC-09 | Issued bill aggregates accepted nonvoid orders with exact integer totals, freezes charges, and displays unpaid status; pending orders prevent billing. |
| AC-10 | Bill reopen requires authorization/reason, prevents payment on void/stale bill, and creates fresh bill version. |
| AC-11 | Cash payment validates tender and correct change; concurrent payments result in one successful settlement/receipt, including requests with different keys. |
| AC-12 | Manual QRIS/noncash requires staff verification, stores no card data, and does not impersonate a gateway. |
| AC-13 | Paid receipt contains immutable correct totals and paid status; menu price changes do not alter history. Reprint logged. |
| AC-14 | Fully paid and served session closes; table becomes available; old guest ordering credentials invalid. Early settlement leaves table unavailable while food is still outstanding. |
| AC-15 | Reports include settled revenue exactly once, exclude unpaid/rejected bills, respect Asia/Jakarta business-day boundaries, and scope outlet access. |
| AC-16 | Guest cannot use staff APIs; cashier cannot manage owner settings without permission; kitchen cannot read financial reports; cross-tenant IDs and socket subscription attempts fail. |
| AC-17 | Concurrent bill issue/order submit, bill reopen/payment, and session open attempts preserve state invariants; test with real database. |
| AC-18 | Network disconnect before/after server commit preserves cart or reconciles confirmation without duplicate order; socket reconnection refreshes state. |
| AC-19 | Customer UI works at 360px and desktop, keyboard and reduced-motion mode; no horizontal overflow blocking controls. |
| AC-20 | Print views render 58/80 mm templates with no unnecessary UI; physical printer smoke test is listed separately and not claimed without hardware. |
| AC-21 | Clean installation from README succeeds: migrations, seed, login, complete flow, lint, typecheck, test, and production build. |

Additionally test XSS in notes, invalid image uploads, rate limiting, CSRF, unauthorized object access, session fixation, and data integrity after restarting services. Use test-only synthetic credentials and isolate test DB from production. Provide a manual checklist for cashier, guest phone and printer trial.

## 14. Implementation milestones

Complete sequentially; keep the project runnable between milestones.

1. **Foundation** — repo, scripts, env validation, Docker/dev setup, schema/migrations, seed, auth/RBAC, outlet scoping, health endpoints. Verify clean startup and role boundaries.
2. **Catalog & tables** — admin CRUD, QR generation, staff-opened sessions, guest join, public menu. Verify correct QR/table/session mapping.
3. **Customer ordering** — mobile-first design, tray/cart, modifiers, prices, notes, order API, idempotency and status page. Verify real persisted order.
4. **Cashier & kitchen** — live queue, table dashboard, accept/reject, manual/add-on orders, printable KOT, prep status, outbox and reconnect recovery. Verify customer-to-cashier flow and print view.
5. **Billing & payment** — frozen bill, reopen, cash/manual QRIS, concurrency safety, receipt, table closure. Verify full end-to-end and payment race conditions.
6. **Admin & hardening** — reporting, branding, staff, audit, security checks, error states, accessibility, performance and deployment docs. Run all acceptance tests.
7. **Optional roadmap** — local print agent, KDS, inventory, split bills, shifts, promos, provider payments and multi-outlet SaaS. Keep outside P0 unless specifically requested after MVP passes.

## 15. Definition of done

- A fresh checkout can be installed and run with documented commands and sample environment configuration.
- A demo owner, cashier and optionally kitchen account can be created using an explicit development seed; at least 6 products, 2 categories, modifiers and 3 tables are available for testing.
- A real mobile guest order reaches the cashier, is accepted, produces a printable KOT, progresses to served, is billed, paid at cashier, produces a paid receipt, and releases the table.
- All P0 state transitions, server pricing, access control, idempotency, database constraints, and real-time recovery are implemented and tested. No placeholders on critical path.
- Owner can edit menu and settings, create printable table QR codes, and see accurate settled sales.
- README, architecture and setup docs, migrations, test scripts, `.env.example`, Docker files, and known limitations are committed/ready for review.
- At handoff, provide a concise summary of files/features implemented, commands actually run, pass/fail results, known blockers, and manual verification still needed (especially physical printer and real cashier hardware). Do not label incomplete features as production-ready.

## 16. Explicitly out of scope / assumptions

- Default is dine-in with postpaid cashier settlement. No customer checkout payment gateway required.
- Bill is issued before settlement, paid receipt after; staff may print an unpaid bill when customer approaches to pay.
- Staff opens table and provides a join code in default production mode. This is an added safeguard, not an original mandatory customer requirement. Provide an opt-in low-friction mode with documented tradeoff.
- One full payment per bill in MVP. Split/partial payments, refunds, void after settlement, and reconciliation are deferred; do not offer a fake refund button. Any real-world correction after settlement requires documented supervisor/accounting process outside P0.
- Manual cash/QRIS recording, browser-based printing and one active outlet in P0. The schema and boundaries are designed for future expansion, but do not claim a complete multi-tenant SaaS product yet.
- No full ingredient inventory, payroll, delivery dispatch, accounting, loyalty, AI assistant or subscription billing in P0.
- No confirmed printer model, gateway provider, actual restaurant branding, tax/service rates, or production domain has been provided. Use configurable defaults and demo branding. DineFlow is a working name; trademark/domain availability has not been verified.

---

## 17. Start implementation now

Use this document to initialize or extend the repository. First inspect the repo, produce a milestone plan and then write the code. Implement milestones 1–6 in order. Prioritize a functioning end-to-end MVP over unnecessary visual effects or optional enterprise features. Continue through implementation, verification and documentation as far as the execution environment allows. At the end of the current execution, report exact progress and remaining tasks. Do not claim to have completed steps that were not actually performed.
