# MASTER DEVELOPMENT INSTRUCTION
## Current account provisioning policy

The user superseded public registration with superadmin-only login-account
creation. Follow [the platform administration guide](docs/superadmin-implementation.md).
Do not reopen `/auth/register`, owner staff creation or new-user creation through
invitation acceptance. Owners manage authorized tenant memberships and submit
account requests; only platform administrators provision new login identities.
Keep platform identity, MFA, sessions and audit separate from tenant authorization;
platform access must not imply financial or private-file access. Financial accounts
(cash/bank) and guest QR sessions are unaffected. Preserve this policy when updating
legacy onboarding/registration guidance below; use explicit synthetic fixtures in
tests instead of runtime registration bypasses. Never commit bootstrap passwords,
authenticator secrets, enrollment QR images or activation/session tokens.

## Transform DineFlow into a Multi-Tenant Business Financial Management Platform

Act as a Senior Software Architect, Senior Full-Stack Engineer, Database Architect, UI/UX Designer, Security Engineer, and SaaS Product Engineer.

Your responsibility is to analyze, refactor, extend, and transform the existing DineFlow application into a production-oriented, modular, multi-tenant business financial management platform.

The working product name is **Flowbase**. Keep the platform name configurable rather than hardcoding it throughout the codebase.

---

# 1. PRODUCT VISION

Build a modern, customizable business financial operating platform that allows different businesses to manage their cashflow, monitor financial activities, manage employees, and optionally operate a Point of Sale system from a centralized workspace.

**Product positioning:**

One platform. Multiple businesses. Full financial visibility.

The platform must not be limited to restaurants.

Supported business types should include:

- Restaurants
- Coffee shops
- Retail stores
- Bakeries
- Barbershops
- Laundry businesses
- Service businesses
- Online shops
- Clinics for non-clinical financial operations
- General small and medium enterprises
- Multi-branch businesses

Cashflow management must become the primary product functionality.

The existing restaurant management, QR ordering, cashier, table management, and kitchen functionalities must become optional operational modules.

The platform must support businesses that do not need a POS system.

---

# 2. NON-NEGOTIABLE DEVELOPMENT RULES

Before implementing anything:

1. Inspect the entire existing repository.
2. Identify the current technology stack.
3. Understand the frontend and backend architecture.
4. Inspect the existing database schema and migrations.
5. Identify authentication and authorization mechanisms.
6. Inspect organization, outlet, and user management.
7. Inspect existing POS, payment, ordering, and printing workflows.
8. Identify reusable components, services, utilities, and business logic.
9. Identify security vulnerabilities and architectural limitations.
10. Document existing functionality and dependencies.

Do not blindly rewrite the application.

Follow these principles:

- Reuse existing code whenever appropriate.
- Preserve working functionality.
- Refactor incrementally.
- Follow separation of concerns.
- Avoid duplicate business logic.
- Avoid unnecessary dependencies.
- Avoid premature abstraction.
- Avoid unnecessary microservices.
- Avoid hardcoded business-specific configuration.
- Avoid destructive database migrations.
- Preserve historical data.
- Never use floating-point arithmetic for monetary values.
- Never rely solely on frontend authorization.
- Never expose secrets or credentials.
- Do not create fake implementations merely to demonstrate functionality.
- Do not leave critical financial or security functionality as placeholders.
- Do not claim a feature is complete without verification.

Use the existing technology stack unless there is a strong technical justification for changing it.

Every architectural decision must be documented with its reasoning and trade-offs.

---

# 3. PRODUCT ARCHITECTURE

Design the platform around the following hierarchy:

    Platform
    ├── Organization A
    │   ├── Branding & Configuration
    │   ├── Members & Permissions
    │   ├── Financial Accounts
    │   ├── Financial Ledger
    │   ├── Enabled Modules
    │   ├── Outlet A1
    │   └── Outlet A2
    │
    ├── Organization B
    │   ├── Branding & Configuration
    │   ├── Members & Permissions
    │   ├── Financial Accounts
    │   ├── Financial Ledger
    │   ├── Enabled Modules
    │   └── Outlet B1
    │
    └── Platform Administration

## Architecture principles

- One shared application codebase.
- One centralized platform.
- Multiple isolated business workspaces.
- Multiple outlets per organization.
- Multiple memberships per user.
- Configurable roles and permissions.
- Configurable business branding.
- Configurable business modules.
- Organization-level and outlet-level reporting.
- Strong tenant isolation.

Prefer a modular monolith architecture suitable for deployment on a resource-constrained VPS.

Suggested domain boundaries:

    Application
    ├── Authentication
    ├── Tenant Management
    ├── Membership & Authorization
    ├── Business Configuration
    ├── Branding
    ├── Financial Accounts
    ├── Financial Ledger
    ├── Transactions
    ├── Reporting
    ├── Point of Sale
    ├── QR Ordering
    ├── Kitchen Management
    ├── Payment Settlement
    ├── Notifications
    ├── Audit Logging
    ├── File Management
    └── Platform Administration

Adapt this structure to the conventions of the existing repository.

Do not introduce separate network services unless they solve a demonstrated problem.

---

# 4. MULTI-TENANT SYSTEM

Implement or improve a secure multi-tenant architecture.

An organization represents an independent business.

An outlet represents a physical or operational branch belonging to an organization.

A user may belong to multiple organizations and multiple outlets.

## Example

User A owns:

- Kedai Senja
  - Jakarta Outlet
  - Depok Outlet
- Roti Jaya
  - Bekasi Outlet

User B is a cashier assigned only to Kedai Senja's Jakarta Outlet.

User B must never be able to access:

- Roti Jaya data.
- Kedai Senja's Depok Outlet data.
- Unauthorized financial accounts.
- Organization-level financial reports without permission.

## Tenant isolation requirements

All protected resources must be scoped to an authorized organization and, where applicable, outlet.

Apply tenant authorization to:

- API endpoints
- Database queries
- Reports
- Export functionality
- File attachments
- Search functionality
- Notifications
- Realtime connections
- Background jobs
- Cached data
- Financial transactions
- POS transactions

Changing organization_id or outlet_id in a URL, API request, request body, or websocket subscription must never bypass authorization.

Validate resource relationships on the server.

Do not trust client-provided tenant identifiers without membership validation.

Use appropriate foreign keys, composite constraints, indexes, and database-level isolation protections where supported by the existing stack.

---

# 5. COMPLETE USER ONBOARDING FLOW

Implement a simple guided onboarding process.

    Landing Page
        ↓
    Register / Login
        ↓
    Existing Membership?
        ├── Yes → Select Workspace → Dashboard
        └── No
             ↓
        Create Business / Accept Invitation
             ↓
        Select Business Type
             ↓
        Configure Business Identity
             ↓
        Create First Outlet
             ↓
        Configure Financial Accounts
             ↓
        Configure Opening Balances
             ↓
        Select Optional Modules
             ↓
        Review Configuration
             ↓
        Business Dashboard

## Step 1: Authentication

Support the existing authentication mechanism and improve it where necessary.

Required functionality:

- Registration
- Login
- Logout
- Password recovery
- Secure session management
- Invitation acceptance

## Step 2: Create business

Required fields:

- Business name
- Business type
- Business slug
- Business timezone
- Default currency

Default values for Indonesian businesses:

- Currency: IDR
- Timezone: Asia/Jakarta, with configurable alternatives
- Locale: id-ID

## Step 3: Business identity

Allow users to configure:

- Business name
- Tagline
- Logo
- Cover image
- Primary brand color
- Secondary brand color
- Business description
- Address
- Phone number
- Email
- Website
- Receipt branding

Allow non-essential configuration to be skipped and completed later.

## Step 4: Outlet setup

Create at least one outlet.

Allow the owner to:

- Create additional outlets.
- Assign staff to outlets.
- Configure outlet-specific addresses.
- Configure outlet-specific operating settings.
- View consolidated business reports.

## Step 5: Financial accounts

Provide suggested financial accounts:

- Cash register
- Cash on hand
- Bank account
- Digital wallet
- Payment settlement account

Allow users to customize, rename, create, and archive accounts.

## Step 6: Module selection

Required modules:

- Cashflow
- Financial accounts
- Financial reporting
- Business settings
- Access management

Optional modules:

- Point of Sale
- QR Ordering
- Table Management
- Kitchen Management
- Inventory
- Customer Management

Onboarding must be resumable and must not create duplicate organizations, outlets, or accounts when a request is retried.

---

# 6. BUSINESS WORKSPACE FLOW

A single user account may manage multiple business workspaces.

    Login
      ↓
    Workspace Selector
      ├── Business A
      │   ├── All Outlets
      │   ├── Outlet 1
      │   └── Outlet 2
      │
      ├── Business B
      │   └── Outlet 1
      │
      └── Create New Business

When switching workspaces:

- Reload the authorized business context.
- Apply the correct business branding.
- Apply the correct module configuration.
- Load the correct permissions.
- Clear or isolate previous tenant cache.
- Reconnect authorized realtime subscriptions.
- Never display stale data from the previous business.

The interface must clearly show the active organization and outlet.

Organization-wide views must only be available to authorized users.

---

# 7. DYNAMIC MODULE SYSTEM

Create a centralized module registry.

Each organization must have its own module configuration.

Core modules cannot be disabled if they are required for financial integrity or authorization.

Optional modules can be enabled or disabled by authorized users.

Example configuration:

    Kedai Senja
    ├── Cashflow: Enabled
    ├── POS: Enabled
    ├── QR Ordering: Enabled
    ├── Table Management: Enabled
    ├── Kitchen: Enabled
    └── Inventory: Disabled

    North Cut Barbershop
    ├── Cashflow: Enabled
    ├── POS: Disabled
    ├── QR Ordering: Disabled
    ├── Table Management: Disabled
    ├── Kitchen: Disabled
    └── Inventory: Disabled

Module activation must affect:

- Navigation
- Routes
- API access
- Dashboard widgets
- Available settings
- Available permissions
- Operational workflows

Disabling a module must not automatically delete its historical data.

Validate module dependencies. For example, QR Ordering and Kitchen Management must require their supporting ordering functionality.

Module configuration must be enforced by the backend, not only hidden from the frontend.

---

# 8. CASHFLOW CORE ENGINE

Cashflow management is the core of the platform.

Implement a reliable, traceable financial ledger that acts as the single source of truth for all financial calculations.

## Financial processing flow

    Manual Transaction ───────┐
    POS Payment ──────────────┤
    Payment Settlement ───────┤
    Refund ───────────────────┤
    Internal Transfer ────────┤
    Future Integration ───────┘
                 ↓
        Authentication
                 ↓
        Tenant Validation
                 ↓
        Permission Validation
                 ↓
        Business Rule Validation
                 ↓
        Idempotency Validation
                 ↓
        Atomic Financial Posting
                 ↓
        Financial Ledger
                 ↓
        Account Balance Projection
                 ↓
        Audit Logging
                 ↓
        Dashboard & Reports

Do not calculate financial truth independently inside multiple modules.

All financial summaries must be derived from the same authoritative ledger.

## Transaction classifications

Support:

- Opening balance
- Sales receipt
- Other income
- Operating expense
- Capital injection
- Owner withdrawal
- Loan disbursement
- Loan repayment
- Internal transfer
- Refund
- Payment processing fee
- Settlement
- Financial adjustment
- Reversal

Separate transaction classifications from user-configurable categories.

Distinguish clearly between:

- Cash inflow
- Cash outflow
- Sales revenue
- Operating expenses
- Financing activities
- Internal transfers
- Available cash
- Pending settlement
- Net cashflow
- Profit

Never present cashflow as net profit.

Do not implement misleading profit-and-loss reports without the necessary accounting information.

## Monetary accuracy

- Use integer minor units or fixed-precision decimal values.
- Explicitly define currency precision.
- Apply consistent rounding rules.
- Store monetary values without floating-point calculation errors.
- Use database transactions for atomic writes.
- Ensure concurrent requests cannot corrupt balances.
- Prevent duplicate financial postings.

Prefer a balanced journal-entry model where compatible with the existing architecture.

If using a double-entry ledger, create appropriate internal counterpart accounts and ensure each posted journal balances.

---

# 9. MANUAL TRANSACTION FLOW

## A. Cash inflow

    Transactions
        ↓
    Add Transaction
        ↓
    Select Income
        ↓
    Select Outlet
        ↓
    Select Financial Account
        ↓
    Select Category
        ↓
    Enter Amount
        ↓
    Enter Transaction Date
        ↓
    Add Notes / Attachment
        ↓
    Review
        ↓
    Validate & Post
        ↓
    Ledger Updated
        ↓
    Dashboard Updated

## B. Cash outflow

    Add Transaction
        ↓
    Select Expense
        ↓
    Select Outlet
        ↓
    Select Expense Category
        ↓
    Select Source Account
        ↓
    Enter Amount
        ↓
    Add Supporting Evidence
        ↓
    Review / Submit
        ↓
    Validate & Post
        ↓
    Account Balance Updated

Required transaction fields:

- Organization
- Outlet, when applicable
- Transaction type
- Transaction classification
- Category
- Financial account
- Amount
- Currency
- Effective transaction date
- Description
- Reference number
- Created by
- Created timestamp
- Source module
- Transaction status
- Supporting attachment, optional
- Idempotency reference

Support configurable transaction categories per organization.

Provide default categories based on business type.

If an account would become negative, follow a documented organization policy and display an appropriate warning or validation error.

---

# 10. INTERNAL TRANSFER FLOW

Internal transfers must not be classified as new income or expenses.

    Select Source Account
        ↓
    Select Destination Account
        ↓
    Enter Transfer Amount
        ↓
    Enter Date & Reference
        ↓
    Validate Permissions
        ↓
    Validate Account Relationships
        ↓
    Atomic Transfer
        ├── Debit Source Balance
        └── Credit Destination Balance
        ↓
    Record Linked Ledger Entries
        ↓
    Update Account Balances

Example:

Before transfer:

- Cash register: Rp5,000,000
- Bank account: Rp10,000,000
- Total cash: Rp15,000,000

Transfer Rp2,000,000 from cash register to bank account.

After transfer:

- Cash register: Rp3,000,000
- Bank account: Rp12,000,000
- Total cash: Rp15,000,000

The total business cash balance must remain unchanged, excluding separately recorded transfer fees.

Both sides of the transfer must succeed or fail together.

Prevent transfers to the same account.

Do not allow ordinary internal transfers between separate organizations.

For transfers between outlets of the same organization, validate access to both sides and ensure consolidated reports do not double-count the transfer.

---

# 11. TRANSACTION CORRECTION AND AUDIT FLOW

Financial transactions must have a controlled lifecycle.

    Draft
      ↓
    Validated
      ↓
    Posted
      ↓
    Reversed, if correction is required

Rules:

- Draft transactions may be edited.
- Posted transactions must not be silently overwritten.
- Posted transactions must not be hard-deleted through normal application operations.
- Corrections require a reversal and, when necessary, a replacement transaction.
- Reversals must reference the original transaction.
- Reversal reasons and actors must be recorded.
- Prevent unauthorized or duplicate reversals.
- Financial balances and reports must reflect the effective reversal date according to a documented policy.

Audit logs must record:

- Organization
- Outlet
- User
- Action
- Resource
- Previous state, when appropriate
- New state, when appropriate
- Timestamp
- Request or correlation identifier

Audit logs must not expose credentials, authentication tokens, or unnecessary sensitive information.

---

# 12. EXISTING POS INTEGRATION

Preserve the existing POS and restaurant workflows.

The POS becomes an optional source of financial transactions.

## Restaurant ordering flow

    Customer Scans QR Code
        ↓
    Opens Public Menu
        ↓
    Selects Menu Items
        ↓
    Submits Order
        ↓
    Cashier Receives Order
        ↓
    Kitchen Ticket Printed / Displayed
        ↓
    Kitchen Prepares Order
        ↓
    Order Served
        ↓
    Customer Requests Payment
        ↓
    Cashier Generates Bill
        ↓
    Customer Pays
        ↓
    Payment Confirmed
        ↓
    Financial Posting
        ↓
    Receipt Generated
        ↓
    Cashflow Dashboard Updated

Support a simplified retail workflow without tables, kitchen tickets, or restaurant-specific steps.

## Separate operational and financial states

Order status:

- Pending
- Accepted
- Preparing
- Ready
- Served or completed
- Cancelled

Payment status:

- Unpaid
- Partially paid
- Paid
- Failed
- Refunded
- Partially refunded

Settlement status:

- Not applicable
- Pending
- Settled
- Failed

Do not combine these into a single ambiguous status field.

An order being created, completed, or printed must not automatically mean that cash has been received.

Only confirmed payment events may generate the corresponding financial posting.

## Payment integration requirements

- Cash payment
- Bank transfer
- QRIS
- Digital wallet
- Other configurable payment methods
- Payment account mapping
- Partial and split payments if supported by the existing system
- Refunds
- Duplicate payment prevention

Every POS financial posting must reference the original payment and order where applicable.

Use unique event identifiers and idempotency protection to prevent multiple postings from repeated requests, retries, or concurrent events.

---

# 13. QRIS AND PAYMENT SETTLEMENT

Handle pending digital payments separately from available bank balances.

## QRIS flow

    Customer Payment
        ↓
    Payment Confirmation
        ↓
    Record Sale Receipt Reference
        ↓
    Pending Settlement Account
        ↓
    Settlement Verification
        ↓
    Match Payment Records
        ↓
    Record Processing Fees
        ↓
    Move Net Funds to Bank
        ↓
    Settlement Completed

Example:

- Confirmed payment: Rp100,000
- Processing fee: Rp700
- Bank settlement: Rp99,300

After settlement:

- Pending settlement decreases by Rp100,000.
- Available bank balance increases by Rp99,300.
- Processing fees are recorded as Rp700.

Do not count settlement as additional sales revenue.

Clearly distinguish confirmed customer payments, pending funds, and available cash.

Define how each metric appears in financial reports and avoid double-counting settlement movements.

Support manual settlement confirmation if no payment gateway integration exists.

Do not claim automatic QRIS verification unless a real authorized payment provider integration is available.

If using webhooks, verify signatures, handle retries, and enforce idempotency.

---

# 14. FINANCIAL ACCOUNT MANAGEMENT

Allow businesses to create multiple financial accounts.

Account types:

- Cash
- Bank
- Digital wallet
- Payment clearing
- Other financial account

Account configuration:

- Account name
- Account type
- Currency
- Opening balance
- Opening balance date
- Organization or outlet scope
- Assigned users or permissions
- Account status
- Account description

Account detail page must show:

- Current balance
- Available balance, where applicable
- Opening balance
- Total inflows
- Total outflows
- Transfer history
- Transaction history
- Pending settlement
- Reconciliation history, if implemented

Accounts with historical transactions must be archived rather than destructively deleted.

Opening balances must not be counted as current-period sales revenue.

---

# 15. DASHBOARD AND FINANCIAL MONITORING

The dashboard must be the main landing page after login.

Design a useful dashboard for business owners, not a decorative analytics interface.

## Primary dashboard components

- Total available cash
- Pending settlement balance
- Period opening balance
- Period closing balance
- Total cash inflow
- Total cash outflow
- Net cashflow
- Sales receipts
- Financial account balances
- Recent transactions
- Cashflow trend
- Expense breakdown
- Income breakdown
- Outlet comparison
- Financial alerts

## Dashboard data flow

    Select Business
        ↓
    Select Authorized Outlet Scope
        ↓
    Select Reporting Period
        ↓
    Request Financial Summary
        ↓
    Backend Permission Validation
        ↓
    Scoped Ledger Aggregation
        ↓
    Return Consistent Financial Metrics
        ↓
    Render Dashboard

## Filters

- Today
- Yesterday
- This week
- This month
- Previous month
- This year
- Custom date range
- Outlet
- Account
- Category
- Transaction classification
- Transaction source

Dashboard filters must affect relevant summaries consistently.

Use organization-local reporting dates while storing timestamps safely and consistently.

Explicitly define metric formulas and whether pending settlement accounts are included.

Example cash reconciliation:

Closing available cash = Opening available cash + External inflows − External outflows + Net movements from excluded accounts.

Internal transfers within the selected account scope must not change the total balance.

A dashboard must reconcile with the detailed ledger and corresponding reports under the same filters.

---

# 16. REPORTING SYSTEM

Implement or prepare the following reports:

## Core reports

- Cashflow report
- Cash movement report
- Income and expense summary
- Financial account statement
- Transaction history
- Category breakdown
- Outlet comparison
- Payment method breakdown
- Settlement report

## Report flow

    Select Report Type
        ↓
    Configure Filters
        ↓
    Validate User Access
        ↓
    Generate Ledger-Based Report
        ↓
    Display Summary
        ↓
    Display Transaction Breakdown
        ↓
    Export Authorized Data

Support CSV export in the initial version.

Add XLSX and PDF exports when appropriate.

Report exports must respect the same authorization and tenant filters as the application.

Use pagination or streaming for large datasets.

Do not load an entire organization's transaction history into memory unnecessarily.

Clearly label cash-based reports and do not misrepresent them as complete accrual accounting reports.

---

# 17. ROLE-BASED ACCESS CONTROL

Implement granular permission-based authorization.

Default business roles:

## Owner

- Full authorized organization access
- Business configuration
- Financial management
- Outlet management
- Team management
- Module management
- Reports

## Manager

- Assigned outlet management
- Authorized operational transactions
- Authorized financial monitoring
- Limited team management

## Finance

- Financial accounts
- Income and expenses
- Transfers
- Financial corrections
- Reconciliation
- Financial reports

## Cashier

- POS operations
- Order management
- Payment processing
- Assigned account operations
- Limited transaction visibility

## Viewer

- Read-only access to explicitly authorized resources

## Platform Administrator

A separate platform-level role responsible for:

- Tenant management
- Service status
- Application health
- Subscription administration
- System configuration
- Technical support

Platform administrators must not automatically receive unrestricted access to tenant financial data.

If exceptional support access is implemented, require explicit authorization, limited duration, clear purpose, and audit logging.

## Example permissions

    business.read
    business.update
    outlet.create
    outlet.read
    outlet.update
    member.invite
    member.manage
    branding.update
    module.manage
    account.read
    account.create
    account.update
    transaction.read
    transaction.create
    transaction.post
    transaction.reverse
    transaction.transfer
    report.read
    report.export
    pos.access
    pos.manage
    pos.refund
    settlement.manage
    audit.read

Every sensitive backend operation must validate the required permission and resource scope.

Default to deny when authorization is missing.

---

# 18. TEAM INVITATION FLOW

    Owner / Authorized Manager
        ↓
    Invite Team Member
        ↓
    Enter Email
        ↓
    Assign Role
        ↓
    Assign Outlet Access
        ↓
    Assign Account Access if Required
        ↓
    Generate Secure Invitation
        ↓
    User Accepts Invitation
        ↓
    Validate Token & Expiration
        ↓
    Create Membership
        ↓
    User Accesses Authorized Workspace

Invitations must be expirable, revocable, and protected against unauthorized reuse.

Revoking membership must also revoke access to APIs, protected files, cached data, and realtime subscriptions.

---

# 19. CUSTOMIZATION AND WHITE-LABEL EXPERIENCE

Current implementation boundaries: follow [product simplification and homepage design](docs/product-simplification.md). Finance is core; Sales and Storefront are optional. Reuse shared module toggles, section schemas/renderer, branding, products and storage. Public storefronts may read only published configuration; draft/publish/reset/restore require current owner authorization, tenant-safe references, optimistic concurrency and atomic audit. Do not add arbitrary HTML/CSS/JavaScript, duplicate branding/product stores, or advanced dashboard/website-builder engines.

The platform must support business-specific branding without maintaining separate codebases.

Allow each business to configure:

- Business display name
- Tagline
- Logo
- Favicon, where supported
- Cover image
- Primary color
- Secondary color
- Light or dark appearance preferences
- Business contact information
- Public ordering page appearance
- Receipt identity
- Transaction categories
- Financial accounts
- Enabled modules

Store branding configuration in the database.

Use reusable design tokens and CSS variables where applicable.

Validate uploaded files and branding values.

Maintain accessible contrast and readable interfaces regardless of brand color.

## Branding flow

    Open Business Settings
        ↓
    Select Branding
        ↓
    Modify Business Identity
        ↓
    Live Preview
        ↓
    Validate Configuration
        ↓
    Save Changes
        ↓
    Refresh Organization Branding

Prepare architecture for optional custom subdomains in a future release.

Do not require a separate deployment for each business.

---

# 20. UI/UX DESIGN SYSTEM

Design the interface as a modern, professional B2B SaaS product.

Design direction:

- Minimalist
- Information-driven
- Professional
- Consistent
- Responsive
- Accessible
- Fast
- Easy to understand for non-technical users

Avoid:

- Excessive gradients
- Excessive glassmorphism
- Unnecessary animations
- Oversized cards
- Excessive rounded corners
- Decorative charts without useful information
- Generic AI-generated-looking interfaces
- Inconsistent spacing
- Unnecessary visual clutter

Use consistent typography, spacing, colors, icons, form behavior, and data visualization.

## Desktop navigation

    Workspace Selector

    OVERVIEW
    ├── Dashboard
    └── Activity

    FINANCE
    ├── Transactions
    ├── Financial Accounts
    ├── Categories
    ├── Transfers
    ├── Settlements
    └── Reports

    OPERATIONS
    ├── Point of Sale
    ├── Orders
    ├── Products / Menu
    ├── Tables
    ├── Kitchen
    └── Customers

    MANAGEMENT
    ├── Outlets
    ├── Team & Permissions
    ├── Branding
    ├── Modules
    ├── Audit Logs
    └── Settings

Navigation must dynamically respect module activation and user permissions.

## Mobile navigation

Prioritize:

- Dashboard
- Transactions
- Add Transaction
- Financial Accounts
- More

Provide a fast transaction entry experience for mobile users.

## Required UI states

Every major feature must support:

- Loading states
- Empty states
- Error states
- Success feedback
- Validation feedback
- Unauthorized states
- Disabled states
- Pagination
- Search
- Filtering

Use skeleton loading where appropriate.

Provide confirmation dialogs for sensitive financial actions.

Do not use optimistic financial balance updates unless correctness and rollback are guaranteed.

---

# 21. DATABASE DESIGN

Inspect the existing schema before introducing new entities.

Suggested conceptual entities:

    users
    sessions

    organizations
    organization_settings
    branding_settings

    outlets
    memberships
    membership_outlets
    membership_accounts

    roles
    permissions
    role_permissions

    modules
    organization_modules

    financial_accounts
    transaction_categories
    financial_transactions
    ledger_entries

    products
    orders
    order_items
    payments

    settlements
    settlement_items

    attachments
    invitations
    audit_logs

    subscriptions
    subscription_plans

These names are suggestions, not instructions to duplicate existing tables.

For each proposed table, document:

- Purpose
- Primary key
- Foreign keys
- Tenant ownership
- Relationships
- Constraints
- Indexes
- Lifecycle
- Retention considerations
- Migration impact

## Database requirements

- Enforce referential integrity.
- Prevent cross-tenant relationships.
- Prevent duplicate payment postings.
- Prevent invalid monetary values.
- Protect historical financial records.
- Use appropriate indexes for organization, outlet, dates, status, and transaction references.
- Avoid unnecessary JSON fields for core financial relationships.
- Avoid unsafe cascading deletion of posted financial records.
- Use consistent UTC timestamps and organization-local business dates.

Use schema-level constraints wherever practical instead of relying exclusively on application logic.

---

# 22. LEGACY DATA MIGRATION

The existing DineFlow application may contain historical orders, payments, organizations, outlets, and users.

Preserve and migrate them safely.

## Migration flow

    Inspect Existing Schema
        ↓
    Identify Legacy Financial Sources
        ↓
    Validate Historical Data
        ↓
    Create Database Backup
        ↓
    Apply Additive Schema Changes
        ↓
    Dry-Run Data Migration
        ↓
    Backfill Required Relationships
        ↓
    Reconcile Financial Totals
        ↓
    Validate Existing Functionality
        ↓
    Enable New Financial Integration

Never classify unpaid historical orders as received cash.

Define an explicit historical migration strategy.

Choose between:

- Reconstructing historical ledger entries from verified transactions.
- Establishing a financial cutover date and importing validated opening balances.

Do not combine both approaches in a way that double-counts historical receipts.

Migration scripts must be repeatable or safely idempotent.

Produce reconciliation reports showing original totals, migrated totals, skipped records, and unresolved inconsistencies.

Do not execute destructive operations or production migrations without explicit authorization.

Provide a rollback and recovery procedure.

---

# 23. BACKEND AND API DESIGN

Follow the existing application's API conventions.

Potential resource structure:

    /auth
    /organizations
    /organizations/:id/outlets
    /organizations/:id/members
    /organizations/:id/settings
    /organizations/:id/branding
    /organizations/:id/modules
    /organizations/:id/accounts
    /organizations/:id/transactions
    /organizations/:id/transfers
    /organizations/:id/categories
    /organizations/:id/dashboard
    /organizations/:id/reports
    /organizations/:id/settlements
    /organizations/:id/audit-logs

Preserve existing compatible API contracts where practical.

API requirements:

- Input validation
- Authentication
- Tenant validation
- Permission validation
- Consistent error responses
- Pagination
- Filtering
- Sorting
- Idempotency for financial writes
- Rate limiting
- Structured logging
- API documentation
- Transactional consistency

Controllers must not contain complex financial business logic.

Centralize financial rules in dedicated domain services.

Do not expose internal exceptions, SQL errors, or confidential data to clients.

---

# 24. SERVER EFFICIENCY AND PERFORMANCE

The application should be suitable for deployment on a single VPS during its initial stages.

Optimize for practical infrastructure efficiency.

Prefer:

- Modular monolith
- Existing database infrastructure
- Connection pooling
- Efficient SQL aggregation
- Proper database indexes
- Pagination
- Lazy loading
- Asset compression
- Image optimization
- HTTP caching for appropriate public resources
- Tenant-scoped caching for protected data
- Lightweight background processing
- Resource-conscious container deployment

Avoid introducing Redis, Kubernetes, Kafka, Elasticsearch, or additional distributed infrastructure without a demonstrated requirement.

Follow the [agreed asset-storage direction](docs/assets.md#agreed-storage-direction-2026-12-08) and [Silo guide](docs/silo-storage.md): the user selected self-hosted PGSTY Silo via configurable standard S3 access for public images. Reuse PublicAssetStorage; preserve compression, scoped ownership, immutable keys, compatible URLs and checksum-verified migration. Private financial evidence remains in PostgreSQL behind authorization. Keep root credentials out of the API, buckets private, ports restricted and encrypted backups offsite. Never remove source copies before recovery verification.

Do not create persistent realtime connections for features that do not require them.

Use realtime updates selectively for:

- Incoming POS orders
- Kitchen updates
- Payment status changes
- Relevant dashboard invalidation events

Measure performance before introducing complex optimization.

## Selective preloading and protected cache policy

Follow [the loading architecture](docs/selective-preloading.md) for implementation details, current budgets, security trade-offs and reproducible measurements.

- Inspect existing navigation, transport, hooks, loading states and request patterns before optimizing. Reuse `apps/web/lib/api.ts`, `useResource`, the shared live-resource coordinator and intent links; do not create parallel fetch/cache/polling implementations or add dependencies without a measured need. Apply DRY, KISS and separation of concerns.
- Load identity and essential visible data first. Fetch only data the current screen needs. Prefetch only a small, authorized set of frequent routes and matching data on deliberate navigation intent; never preload every route, report, export or outlet.
- Keep speculation bounded by delay, cooldown and concurrency limits. Skip speculative work on hidden, offline, slow or Save-Data connections. Share realtime connections and fallback polling, coalesce updates and pause hidden-tab refreshes; avoid overlapping background cycles.
- Keep protected caches in bounded document memory with explicit expiration and request deduplication. Preserve protected HTTP `no-store`; never persist sensitive response caches in browser storage. Do not retain evidence, exports, invitation links or tokens in the response cache.
- Isolate cached data by authenticated user, organization, outlet, effective permissions and assigned account scope. Clear cached data and visible sensitive snapshots on context changes, logout and session invalidation, including other tabs. Reject late responses from previous scopes; client caching must never replace server authorization.
- Invalidate affected reads after writes. Preserve unsaved forms, open dialogs and existing business logic during ordinary refreshes; superseded reads must not surface as failures or erase newer state. Unattached asset uploads must not reset business drafts.
- Lazy-load non-critical components and substantial modules where useful; retain eager loading for essential small controls. Use accessible skeletons and local loading boundaries so unrelated interface regions remain usable.
- Compare before/after LCP, interaction timing/INP, network/API request counts and API response times under comparable conditions. Record sample size, build mode, workloads and limitations. Do not claim optimal efficiency, reduced server load or improved field INP from insufficient local samples; missing timing entries are not zero latency.
- Verify cache isolation, expiry, deduplication, late-response rejection, outlet switching, logout and permission restrictions alongside affected business workflows. Run relevant quality checks and document measured results and remaining risks in the linked architecture document.

Provide:

- Health endpoints
- Structured application logs
- Database backup procedures
- Log rotation configuration
- Environment configuration documentation
- Deployment documentation
- Recovery procedures

Never expose the database directly to the public internet.

---

# 25. SECURITY REQUIREMENTS

Implement security as part of the architecture.

Required protections:

- Broken access control prevention
- Cross-tenant access prevention
- SQL injection prevention
- XSS prevention
- CSRF protection where applicable
- Secure session handling
- Secure password storage
- Rate limiting
- Secure file uploads
- File size and type validation
- Safe public QR ordering endpoints
- Secure invitation tokens
- Secret management
- Secure error handling
- Audit logging
- HTTPS-ready deployment

Protected transaction attachments must not be publicly accessible through predictable URLs.

Public ordering pages must expose only necessary public business and menu information.

Do not expose financial data, internal identifiers unnecessarily, or employee information through public APIs.

Financial and authorization-sensitive logs must be appropriately protected.

---

# 26. TESTING AND ACCEPTANCE CRITERIA

Write meaningful automated tests for critical functionality.

## Multi-tenancy tests

- Organization A cannot read Organization B data.
- Organization A cannot modify Organization B data.
- Unauthorized outlet access is rejected.
- Cross-tenant resource relationships are rejected.
- Switching workspaces does not leak previous tenant data.
- File access respects tenant permissions.
- Reports and exports respect tenant permissions.
- Realtime subscriptions respect tenant permissions.

## Financial tests

- Income increases the correct balance.
- Expenses decrease the correct balance.
- Opening balances are excluded from current sales revenue.
- Transfers do not increase consolidated income or expenses.
- Both sides of a transfer are atomic.
- Failed transactions do not leave partial ledger entries.
- Duplicate payment events generate only one posting.
- Concurrent requests preserve financial consistency.
- Refunds correctly affect the original payment relationship.
- QRIS settlement does not double-count revenue.
- Settlement fees are recorded correctly.
- Reversals preserve audit history.
- Dashboard metrics reconcile with detailed transactions.
- Reporting date boundaries follow the configured timezone.

## Operational tests

- Existing POS functionality remains operational.
- Existing order workflows remain operational.
- Existing receipt printing remains operational.
- Kitchen tickets remain functional when enabled.
- Disabled modules cannot be accessed through direct API requests.
- User permissions are enforced.
- Branding is isolated per organization.

## Migration tests

- Existing data remains accessible.
- Re-running migration scripts does not duplicate financial records.
- Historical payment totals reconcile.
- Unpaid historical orders are not treated as received cash.
- Rollback and recovery procedures are documented.

Use the existing test framework wherever possible.

Run linting, type checking, automated tests, and production builds.

Report actual results, not assumed results.

---

# 27. DEVELOPMENT ROADMAP

Implement the transformation incrementally.

## Phase 0 — Repository Audit

Deliver:

- Existing architecture analysis
- Database analysis
- Existing functionality inventory
- Reusable component inventory
- Security findings
- Migration risks
- Technical implementation plan

## Phase 1 — Multi-Tenant Foundation

Implement:

- Organizations
- Workspace selector
- Outlet management
- Memberships
- Tenant isolation
- Permission enforcement

## Phase 2 — Business Configuration

Implement:

- Business onboarding
- Business settings
- Branding
- Dynamic module registry
- Organization-specific navigation

## Phase 3 — Financial Core

Implement:

- Financial accounts
- Opening balances
- Transaction categories
- Income and expenses
- Internal transfers
- Financial ledger
- Financial reversals
- Financial audit trails

## Phase 4 — Dashboard and Reports

Implement:

- Cashflow dashboard
- Account summaries
- Transaction history
- Filtering
- Financial charts
- Outlet comparison
- CSV exports

## Phase 5 — POS Integration

Implement:

- Existing POS module adaptation
- Financial payment posting
- Payment account mapping
- Refund integration
- Settlement handling
- Duplicate prevention
- Historical data migration

## Phase 6 — Production Hardening

Implement:

- Security improvements
- Automated tests
- Performance optimization
- Deployment configuration
- Backup and recovery procedures
- Application monitoring
- Technical documentation

## Phase 7 — Future Expansion

Prepare extension points for:

- Inventory management
- Recurring transactions
- Expense approvals
- Budget management
- Cashflow forecasting
- Bank reconciliation
- Custom dashboard widgets
- Subscription billing
- Custom domains
- AI-powered financial assistant

Do not implement all future features during the MVP.

Prioritize correctness, stability, usability, and financial integrity.

---

# 28. FUTURE AI FINANCIAL ASSISTANT

Prepare the architecture for an optional AI business assistant.

Potential capabilities:

- Summarize financial activity.
- Explain changes in cashflow.
- Identify unusual spending patterns.
- Compare outlet performance.
- Generate weekly financial summaries.
- Explain financial dashboard metrics.
- Provide clearly labeled forecasts and assumptions.

AI requirements:

- AI must use validated backend financial data.
- AI must respect tenant permissions.
- AI must not retrieve unauthorized records.
- AI must not invent transaction values.
- Financial calculations must be performed by deterministic services.
- AI must not autonomously modify posted financial records.
- Sensitive financial data must not be sent to external providers without an appropriate authorization and privacy policy.

Do not implement this module until the financial core is stable.

---

# 29. REQUIRED PROJECT DOCUMENTATION

Create and maintain documentation adapted to the existing repository structure.

Suggested files:

    docs/
    ├── PRODUCT_VISION.md
    ├── CURRENT_ARCHITECTURE.md
    ├── TARGET_ARCHITECTURE.md
    ├── BUSINESS_FLOW.md
    ├── DATABASE_DESIGN.md
    ├── FINANCIAL_RULES.md
    ├── TENANT_ISOLATION.md
    ├── PERMISSION_MATRIX.md
    ├── API_DOCUMENTATION.md
    ├── MIGRATION_PLAN.md
    ├── TESTING_STRATEGY.md
    ├── DEPLOYMENT_GUIDE.md
    ├── BACKUP_RECOVERY.md
    ├── IMPLEMENTATION_PLAN.md
    └── DEVELOPMENT_PROGRESS.md

Documentation must reflect the actual implementation.

Include Mermaid diagrams for:

- System architecture
- Entity relationships
- Business onboarding
- Workspace switching
- Manual transaction processing
- Internal transfers
- POS payment integration
- QRIS settlement
- Transaction reversal
- Authorization flow
- Database migration

Do not document unimplemented features as completed.

---

# 30. EXECUTION INSTRUCTIONS

Start by auditing the repository.

Do not immediately generate a completely new application.

First, produce:

1. Current system assessment.
2. Existing functionality and reusable components.
3. Identified architectural problems.
4. Proposed target architecture.
5. Database migration strategy.
6. Complete business flow.
7. Implementation roadmap.
8. Risk assessment.
9. Acceptance criteria.

Save the findings into project documentation.

After completing the audit, begin incremental implementation of the approved non-destructive MVP scope.

For each implementation phase:

1. Identify relevant existing files.
2. Describe intended changes.
3. Implement the changes.
4. Integrate with existing functionality.
5. Create or update tests.
6. Run relevant verification.
7. Document the results.
8. Update development progress.
9. Identify remaining limitations.

Do not overwrite unrelated user changes.

Do not deploy to production, execute destructive migrations, modify production credentials, or remove historical data without explicit authorization.

If a critical decision depends on information that is unavailable, document the assumption and its consequences. Continue with reversible, safe work where possible.

At the end of each phase, provide:

- Completed functionality
- Modified files
- Database changes
- Test results
- Build results
- Security considerations
- Known issues
- Remaining work
- Recommended next phase

The final result must be a maintainable, secure, functional, and commercially extensible multi-tenant business financial management platform.

**Primary objective: Build a reliable financial platform, not merely a beautiful dashboard.**

Start with the repository audit and implementation plan. Then proceed incrementally with the highest-priority MVP functionality.



# 2A. MANDATORY CODE QUALITY, DRY, AND ENGINEERING PRINCIPLES

All newly implemented and refactored code must follow professional software engineering principles, emphasizing maintainability, reusability, simplicity, consistency, security, and performance.

## 1. DRY — Don't Repeat Yourself

Every piece of business knowledge and business logic must have a single authoritative implementation within the appropriate domain.

Before writing any new code:

1. Search the existing codebase for similar functionality.
2. Identify reusable functions, components, hooks, services, repositories, middleware, schemas, and utilities.
3. Determine whether existing implementations can be extended safely.
4. Reuse existing implementations whenever appropriate.
5. Extract genuinely shared logic into reusable abstractions.
6. Only create new implementations when no suitable abstraction exists.

Never duplicate functionality simply because it is used by different pages, modules, endpoints, or business types.

### Prohibited practices

- Copy-pasting business logic across multiple files.
- Duplicating API request implementations.
- Duplicating authentication and authorization logic.
- Duplicating financial calculations.
- Duplicating validation schemas without justification.
- Duplicating UI components with minor cosmetic differences.
- Duplicating database queries that represent the same business rule.
- Creating separate implementations for each organization or business type.
- Hardcoding identical configuration in multiple files.
- Maintaining multiple incompatible representations of the same domain concept.
- Creating new utility functions without checking existing utilities.
- Creating parallel services that bypass established domain services.

If duplication is discovered, consolidate it safely when it belongs to the same domain and represents the same business responsibility.

Do not modify unrelated code merely to eliminate superficial duplication.

## 2. Single Source of Truth (SSOT)

Every important domain concept must have a clearly defined authoritative source.

| Domain | Authoritative source |
|---|---|
| Financial balances | Financial ledger |
| Financial calculations | Finance domain services |
| Transaction classifications | Central domain definitions |
| Authentication | Authentication module |
| Authorization | Permission and policy system |
| Tenant context | Tenant resolution layer |
| Business branding | Organization branding configuration |
| Module availability | Module registry |
| API contracts | Shared schemas or generated contracts |
| UI styling | Design tokens and component library |
| Application configuration | Central validated configuration |
| Payment processing | Payment domain services |
| Audit events | Audit logging system |

Frontend components, API controllers, dashboards, and reports must consume authoritative data rather than independently reimplementing business rules.

Derived data may be cached or materialized for performance, but must remain reconcilable with its authoritative source.

## 3. Centralized Financial Business Logic

Financial integrity must never depend on duplicated implementations.

All financial write operations must use the same authorized financial posting mechanism.

    Manual Income ──────────┐
    Manual Expense ─────────┤
    POS Payment ────────────┤
    Internal Transfer ──────┤
    Refund ─────────────────┤
    QRIS Settlement ────────┤
    Opening Balance ────────┤
    Reversal ───────────────┘
                ↓
       Financial Domain Services
                ↓
       Validation & Authorization
                ↓
       Idempotency Enforcement
                ↓
       Atomic Ledger Posting
                ↓
           Financial Ledger
                ↓
       Balance & Reporting Services
                ↓
       Dashboard / Reports / Exports

Do not allow individual modules to directly manipulate financial balances outside the approved financial domain.

Suggested financial responsibilities:

    Finance
    ├── Ledger Posting
    ├── Transaction Management
    ├── Account Management
    ├── Transfer Management
    ├── Reversal Management
    ├── Settlement Management
    ├── Balance Calculation
    ├── Financial Reporting
    └── Financial Validation

These are logical responsibilities, not mandatory separate classes or files.

Adapt their implementation to the existing architecture.

The financial posting mechanism must enforce:

- Tenant isolation.
- Account ownership validation.
- Permission validation.
- Monetary precision.
- Transaction consistency.
- Idempotency.
- Atomic database operations.
- Financial classification rules.
- Audit logging.
- Ledger integrity.

Never duplicate financial formulas between frontend and backend.

Never calculate financial summaries differently across dashboard, reports, account statements, or exports.

Centralize metric definitions and verify that equivalent reporting scopes produce consistent results.

## 4. Reusable Frontend Architecture

Build a consistent component-based frontend.

Before creating a component, inspect existing components and determine whether one can be reused or extended.

Suggested reusable component categories:

    components/
    ├── ui/
    │   ├── Button
    │   ├── Input
    │   ├── Select
    │   ├── Dialog
    │   ├── DataTable
    │   ├── Pagination
    │   └── DateRangePicker
    │
    ├── shared/
    │   ├── PageHeader
    │   ├── SearchBar
    │   ├── FilterBar
    │   ├── EmptyState
    │   ├── ErrorState
    │   ├── LoadingState
    │   ├── ConfirmDialog
    │   └── PermissionGuard
    │
    ├── finance/
    │   ├── MoneyDisplay
    │   ├── AccountSelector
    │   ├── CategorySelector
    │   ├── TransactionForm
    │   ├── TransactionTable
    │   ├── BalanceCard
    │   └── CashflowChart
    │
    └── business/
        ├── WorkspaceSelector
        ├── OutletSelector
        ├── BrandProvider
        └── ModuleGuard

This structure is illustrative. Do not duplicate components already available in the repository.

Use composition rather than creating oversized components containing many unrelated conditional branches.

### Frontend reuse requirements

- One consistent currency formatter.
- One consistent date and timezone formatting mechanism.
- Shared API client configuration.
- Shared authentication state.
- Shared tenant context.
- Shared design tokens.
- Shared form validation infrastructure.
- Reusable loading, empty, and error states.
- Reusable table filtering and pagination.
- Reusable permission-aware UI components.
- Reusable financial account and category selectors.

Do not create separate dashboards for every business type.

Use configuration, enabled modules, authorized data, and component composition to adapt the interface.

Frontend permission guards are only a presentation-layer convenience. Backend authorization remains mandatory.

## 5. Reusable Backend Architecture

Use clear domain boundaries and dependency direction.

    Request
      ↓
    Middleware / Request Context
      ↓
    Controller
      ↓
    Application / Use Case Service
      ↓
    Domain Logic
      ↓
    Repository / Data Access
      ↓
    Database

Each layer must have a clearly defined responsibility.

### Controllers

- Accept and validate requests.
- Resolve authenticated context.
- Invoke appropriate application services.
- Return consistent responses.

Controllers must not contain complex financial or business logic.

### Services

- Implement business use cases.
- Coordinate domain operations.
- Enforce business invariants.
- Manage transactional boundaries.

### Repositories / Data Access

- Encapsulate persistence concerns where appropriate.
- Enforce tenant-scoped queries.
- Support efficient database operations.
- Preserve transactional consistency.

Do not introduce repository wrappers that merely duplicate existing ORM functionality without providing meaningful value.

### Shared infrastructure

Centralize genuinely reusable infrastructure:

- Authentication middleware.
- Authorization policies.
- Tenant context resolution.
- Error handling.
- Request validation.
- Pagination.
- Idempotency handling.
- Logging.
- File storage.
- Configuration management.

Never use a generic shared service as a dumping ground for unrelated business logic.

## 6. Configuration Over Duplication

Different organizations must use the same codebase.

Business-specific behavior must be controlled through validated configuration, module settings, permissions, and business data.

Avoid hardcoded conditions such as:

    if businessName == "Kedai Senja":
        useRestaurantDashboard()
    else if businessName == "Roti Jaya":
        useRetailDashboard()

Prefer configuration-driven behavior:

    businessContext = resolveAuthorizedBusiness()

    modules = getEnabledModules(businessContext)

    branding = getBusinessBranding(businessContext)

    permissions = getUserPermissions(businessContext)

    renderWorkspace(modules, branding, permissions)

Support different businesses without creating:

- Separate frontend codebases.
- Separate backend implementations.
- Duplicate database schemas per business type.
- Business-specific deployments.
- Hardcoded customer exceptions.
- Separate copies of financial services.

Use module configuration for functionality and design tokens for visual customization.

Avoid turning configuration into an unnecessarily complex programming language.

## 7. SOLID Principles

Apply SOLID principles pragmatically.

### Single Responsibility Principle

Each module, service, component, or function should have one coherent responsibility and reason to change.

Avoid God objects, oversized components, and monolithic services containing unrelated functionality.

### Open/Closed Principle

Design stable extension points for introducing:

- New business modules.
- New payment methods.
- New report types.
- New transaction sources.
- New integrations.
- New storage providers.

Extend stable behavior without unnecessarily modifying unrelated existing code.

### Liskov Substitution Principle

Alternative implementations of the same contract must preserve expected behavior and business invariants.

### Interface Segregation Principle

Prefer small, focused interfaces instead of forcing modules to depend on unrelated functionality.

### Dependency Inversion Principle

Business logic should not become unnecessarily coupled to infrastructure implementation details.

Introduce dependency abstractions where they improve testability, maintainability, or replaceability.

Do not create interfaces for every class without a practical reason.

## 8. KISS — Keep It Simple, Stupid

Prefer the simplest implementation that correctly satisfies the requirements.

- Use readable and predictable code.
- Use meaningful variable and function names.
- Prefer straightforward control flow.
- Avoid excessive nesting.
- Prefer early returns where appropriate.
- Avoid unnecessary design patterns.
- Avoid unnecessary inheritance.
- Avoid unnecessary wrapper functions.
- Avoid complicated generic types without measurable benefit.
- Avoid excessive indirection.
- Avoid overengineered architecture.

A developer unfamiliar with the project should be able to understand the purpose of a module without tracing through excessive layers of abstraction.

Readability and correctness take precedence over cleverness.

## 9. YAGNI — You Aren't Gonna Need It

Do not implement functionality solely because it might be useful in the future.

Do not prematurely introduce:

- Microservices.
- Kubernetes.
- Distributed message brokers.
- Complex plugin runtimes.
- Generic workflow engines.
- Event sourcing.
- CQRS.
- Custom ORM frameworks.
- Custom authentication frameworks.
- Unnecessary caching infrastructure.
- Unrequested third-party integrations.

Prepare reasonable extension points for future functionality without building speculative systems.

Prefer incremental development based on actual requirements.

## 10. WET Prevention and Rule of Three

Avoid WET — Write Everything Twice.

When similar code appears:

1. First occurrence: implement the functionality clearly.
2. Second occurrence: evaluate whether an existing implementation can be reused.
3. Third occurrence: strongly consider extracting a shared abstraction.

The Rule of Three is a guideline, not a mandatory threshold.

Critical financial calculations, authorization policies, and security-sensitive rules must be centralized immediately.

Do not merge unrelated code merely because it looks similar.

Two implementations that currently resemble each other but represent different business concepts may need to remain separate.

Prefer intentional duplication over the wrong abstraction.

## 11. AHA — Avoid Hasty Abstractions

Do not sacrifice clarity to achieve artificial DRY compliance.

Before extracting shared functionality, determine whether:

- The implementations represent the same responsibility.
- Their business rules are expected to evolve together.
- The abstraction reduces overall complexity.
- The abstraction has clear ownership.
- The abstraction improves testing or maintenance.
- The abstraction does not introduce unnecessary coupling.

Avoid:

- Universal components with dozens of unrelated configuration properties.
- Generic CRUD engines that bypass business invariants.
- Shared utilities containing domain-specific logic.
- Premature framework-like abstractions.
- Excessive inheritance hierarchies.
- Circular dependencies.
- Abstracting code solely to reduce line count.

Shared code must be cohesive, meaningful, and maintainable.

## 12. Composition Over Inheritance

Prefer composition when building reusable behavior.

Use focused components, services, policies, and domain functions that can work together.

Avoid deeply nested inheritance hierarchies.

Use inheritance only when there is a genuine and stable substitution relationship.

## 13. Centralized Types and Validation

Maintain consistent domain definitions across the application.

Centralize or generate shared contracts for:

- Transaction classifications.
- Transaction statuses.
- Payment statuses.
- Settlement statuses.
- Account types.
- Business module identifiers.
- Permissions.
- API request and response contracts.
- Pagination contracts.
- Monetary values.
- Business configuration.

Use the existing language and framework's type-safety mechanisms.

For TypeScript projects:

- Prefer strict type checking.
- Avoid unnecessary `any`.
- Avoid unsafe type assertions.
- Use explicit domain types.
- Validate external input at runtime.
- Reuse schemas or generate contracts where practical.
- Avoid duplicating interface definitions unnecessarily.

Frontend validation may reuse safe shared schemas, but server-side validation remains authoritative.

Never expose database internals or sensitive server-only definitions merely to share types with the frontend.

## 14. Centralized Design System

Maintain one consistent visual foundation.

Centralize:

- Typography.
- Spacing.
- Border radius.
- Color tokens.
- Semantic status colors.
- Shadows.
- Breakpoints.
- Form styles.
- Button variants.
- Chart conventions.
- Accessibility rules.

Business branding must override supported design tokens rather than duplicate stylesheets or components.

Use semantic tokens such as:

    --color-primary
    --color-background
    --color-surface
    --color-text
    --color-muted
    --color-border
    --color-success
    --color-warning
    --color-danger

Do not hardcode the same colors, spacing values, and component styles across many files.

Financial status colors must remain distinguishable and accessible regardless of business branding.

## 15. Centralized Error Handling

Implement consistent error handling across the application.

Use shared error conventions for:

- Validation errors.
- Authentication failures.
- Permission denied.
- Resource not found.
- Tenant access violations.
- Insufficient funds.
- Duplicate transactions.
- Transaction conflicts.
- Module unavailable.
- Unexpected server errors.

Do not expose stack traces, SQL errors, secrets, or internal implementation details to users.

Preserve actionable diagnostics in protected application logs.

Avoid empty catch blocks and silently ignored errors.

## 16. Naming and Code Organization

Use consistent naming conventions across the repository.

Requirements:

- Meaningful function names.
- Descriptive variables.
- Consistent file names.
- Consistent domain terminology.
- Explicit module ownership.
- Predictable import paths.
- Clear public module interfaces.

Avoid:

- Ambiguous names such as `data`, `temp`, `helper`, `manager`, or `process` when more specific names are available.
- Files named `new`, `new2`, `final`, `final_v2`, or `backup` as permanent implementation files.
- Multiple competing implementations of the same feature.
- Dead code.
- Unused imports.
- Unused dependencies.
- Obsolete components.
- Commented-out legacy implementations.
- Circular dependencies.

Follow the existing repository's conventions unless a documented improvement is necessary.

## 17. Function and Module Complexity

Keep functions focused and modules cohesive.

Refactor when:

- A function handles multiple unrelated responsibilities.
- Control flow becomes difficult to understand.
- Business rules are repeated.
- A module has too many unrelated dependencies.
- A component becomes difficult to test or modify.
- A file contains unrelated domain responsibilities.

Use code complexity and file length as review signals, not arbitrary hard limits.

Do not split code into unnecessary files solely to reduce line count.

## 18. Testing Reusable Logic

Write tests at the appropriate abstraction level.

- Unit-test shared domain logic.
- Integration-test database and financial transactions.
- Test authorization policies independently.
- Test tenant isolation across module boundaries.
- Test reusable UI components.
- Test complete critical business workflows end to end.

Reuse test factories, fixtures, and setup utilities where appropriate.

Avoid duplicating large test setup blocks.

However, keep test scenarios explicit and readable.

Financial tests must use independently defined expected results rather than calculating expected values using the same implementation being tested.

Do not remove meaningful tests merely to reduce duplication.

## 19. Performance-Aware Reusability

Reusable code must remain efficient.

Avoid abstractions that introduce:

- Unnecessary database requests.
- N+1 query patterns.
- Repeated authorization lookups within the same safe request context.
- Unnecessary object transformations.
- Excessive frontend rerendering.
- Duplicate network requests.
- Unbounded in-memory caches.
- Large unnecessary dependencies.
- Excessive bundle sizes.

Measure performance before adding complex optimizations.

Never cache authorization or tenant-sensitive data without appropriate scope and invalidation.

Apply the selective preloading and protected cache policy in section 24; keep detailed implementation budgets and measurement evidence in the linked architecture document rather than duplicating them here.

Prioritize efficient operation on the existing VPS infrastructure.

## 20. Mandatory Code Reuse Workflow

Before every implementation task, follow this process:

    New Requirement
          ↓
    Search Existing Codebase
          ↓
    Identify Existing Functionality
          ↓
    Evaluate Semantic Compatibility
          ↓
    Can Existing Code Be Reused?
       ├── Yes → Reuse
       ├── Partially → Extend or Refactor
       └── No → Implement New Functionality
          ↓
    Check Domain Boundaries
          ↓
    Implement Tests
          ↓
    Review Duplication
          ↓
    Run Verification
          ↓
    Document Changes

Do not skip repository inspection.

Do not introduce new shared abstractions without evaluating their actual usefulness.

Do not rewrite working code merely to satisfy stylistic preferences.

## 21. Mandatory Post-Implementation Quality Gate

Before marking a task as complete, verify:

- [ ] Existing functionality was inspected before implementation.
- [ ] Existing reusable code was reused where appropriate.
- [ ] Business logic is not unnecessarily duplicated.
- [ ] Financial calculations use authoritative domain services.
- [ ] Authentication and authorization logic are centralized.
- [ ] Tenant isolation is preserved.
- [ ] UI components follow the shared design system.
- [ ] Types and validation contracts are consistent.
- [ ] No unnecessary dependencies were introduced.
- [ ] No unnecessary infrastructure was introduced.
- [ ] No dead code or unused imports were introduced.
- [ ] No unnecessary abstraction was introduced.
- [ ] No sensitive financial rules were moved exclusively to the frontend.
- [ ] Critical business logic has meaningful automated tests.
- [ ] Existing functionality remains operational.
- [ ] Linting has been executed.
- [ ] Type checking has been executed where applicable.
- [ ] Relevant automated tests have been executed.
- [ ] Production build has been verified where applicable.
- [ ] Known limitations are documented.

If verification cannot be performed, report the exact reason and do not claim that it passed.

## 22. Code Quality Tooling

Inspect and reuse the existing quality tooling.

Where appropriate, configure or improve:

- ESLint or the existing language-specific linter.
- Prettier or the existing formatter.
- Type checking.
- Duplicate-code detection, such as jscpd for compatible projects.
- Dependency analysis.
- Circular dependency detection.
- Automated testing.
- CI quality checks.

Do not introduce multiple tools that perform the same responsibility without justification.

Duplication metrics are diagnostic indicators, not absolute targets.

Never reduce code duplication metrics by introducing worse abstractions or removing necessary tests.

## 23. Refactoring Safety

Refactoring must preserve existing behavior unless a behavior change is explicitly required.

Follow this process:

    Identify Problem
          ↓
    Establish Existing Behavior
          ↓
    Add or Verify Regression Tests
          ↓
    Perform Small Refactoring
          ↓
    Run Tests
          ↓
    Verify Integration
          ↓
    Remove Obsolete Implementation Safely

Do not perform repository-wide rewrites without necessity.

Do not delete legacy implementations until their references and migration requirements have been verified.

Do not overwrite unrelated user changes.

Do not introduce breaking changes without documenting their impact.

## 24. Required Implementation Report

At the end of every implementation phase, provide:

### Code Reuse

- Existing components reused.
- Existing services reused.
- Existing utilities reused.
- Existing schemas reused.
- New reusable functionality introduced.

### Refactoring

- Duplicate implementations identified.
- Duplicate implementations consolidated.
- Architectural improvements.
- Obsolete code removed.
- Remaining intentional duplication and justification.

### Verification

- Modified files.
- Lint results.
- Type-checking results.
- Test results.
- Build results.
- Performance considerations.
- Security considerations.
- Remaining technical debt.

Clearly differentiate verified results from assumptions.

## 25. Persistent Repository Instructions

Store concise, repository-wide engineering rules in the existing root `AGENTS.md` file, or create it if one does not exist.

Preserve existing instructions and integrate the new rules without overwriting unrelated content.

The repository instructions must require:

- DRY.
- Single Source of Truth.
- SOLID.
- KISS.
- YAGNI.
- Separation of Concerns.
- Composition over Inheritance.
- Avoid Hasty Abstractions.
- Code reuse before new implementation.
- Financial integrity.
- Tenant isolation.
- Secure authorization.
- Regression testing.
- Incremental refactoring.
- Resource-efficient architecture.

Store detailed architecture and financial rules in the project documentation and reference them from `AGENTS.md`.

Keep permanent instructions concise enough to remain useful for future development tasks.

## FINAL ENGINEERING DIRECTIVE

Do not optimize for the number of files created, lines of code written, or features generated.

Optimize for:

- Correctness.
- Maintainability.
- Reusability.
- Readability.
- Security.
- Testability.
- Performance.
- Financial integrity.
- Long-term extensibility.
- Low operational complexity.

Every new feature should integrate with and strengthen the existing architecture rather than create a parallel implementation.

**Search before writing. Reuse before creating. Refactor before duplicating. Validate before posting. Test before claiming completion.**

Build software that a small engineering team can realistically maintain and operate.
