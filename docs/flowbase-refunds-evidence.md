# Step 4: refunds and private evidence

The existing payment command, balanced immutable ledger, account policy, audit, idempotency and financial presenter are reused. Refunds are append-only records tied to an original successful, ledger-backed POS payment. Partial and full refunds are supported up to the paid total; concurrent attempts cannot over-refund. Original payment, receipt, tax snapshot, bill and fulfillment states remain intact. Refund status is derived separately from cumulative refund records. A refund never reopens an order or releases a table.

Refunds record money already returned manually: the operator must confirm the payout, enter a reason and select an active authorized CASH/BANK/WALLET account. This is not a bank or gateway transfer. A settled payment may be refunded from an available bank/cash account rather than its original clearing account. All original financial legs, the payout account, and accounts used by earlier refunds must be authorized before returning refund totals/history. Refund evidence additionally inherits the original payment account scope. Legacy receipts without a ledger posting require a separately reviewed migration/reconciliation and cannot be refunded through this endpoint. Fees are not automatically refunded.

Refund journal classification is REFUND, source POS_REFUND, with a unique refund event ID and original payment relationship. It reduces cash and net sales on the refund date. Gross POS sales remain historical; the POS history exposes cumulative refund and remaining refundable amounts separately. Refunds cannot be manually reversed or edited in this phase; mistakes require a documented new financial adjustment by an authorized operator.

Private evidence attaches to a fully authorized journal, including refund journals. This phase accepts single-frame PNG/JPEG/WebP images up to 5 MiB/20 megapixels, re-encodes losslessly to PNG without metadata (maximum stored 8 MiB), with five files per journal and a 100 MiB outlet quota. PDF/office/archive files are not accepted. Bounded binary storage in PostgreSQL keeps file content and metadata atomic, makes existing database backups include evidence, and avoids public static storage and orphan files. At larger scale this should migrate to private object storage with the same authorization rules.

Evidence is append-only and downloadable through authenticated, no-store endpoints; no storage key or public URL exists. Metadata and binary reads require attachment.read plus all journal accounts; writes additionally require attachment.create. A hash supports retry deduplication. Download filenames are generated, content is forced to image/png with attachment disposition and nosniff. Original filename is display metadata only. Financial CSV never embeds evidence or file URLs. General public branding uploads remain separate.

Owner/Manager/Finance receive refund and evidence capabilities by default; Viewer receives evidence read only; Cashier has no refund permission. These remain configurable subsets of role capabilities. Refund commands reauthorize before idempotency replay, and evidence reads recheck current outlet/account permission. Verification must cover cross-tenant and partial-account denial, payment limits/races, insufficient funds rollback, effective-date reports, malformed/oversized files, retry deduplication, immutable records and browser flows. No external money is moved or production deployment performed.

## Usage and APIs

Open **Refund pembayaran** from POS history or an authorized POS receipt journal. Choose the payout account, enter the amount/reason/reference, confirm that the customer has received the money and review before recording. The form clears after success so each subsequent refund requires a fresh confirmation. Refund timestamps match the ledger effective time to keep Jakarta period boundaries consistent. View evidence from **Bukti transaksi** on a journal or refund; selecting a file uploads it through the shared image field using the private transport.

- `GET /finance/payments/:id/refunds`: authorized original payment, cumulative refund/remaining amounts, refund history and payout account balances.
- `POST /finance/payments/:id/refunds`: strict amount/account/reason/reference/verified body and required Idempotency-Key.
- `GET /finance/transactions/:id/attachments`: metadata only, after checking all related account permissions.
- `POST /finance/transactions/:id/attachments`: multipart `file`, image validation and atomic checksum deduplication.
- `GET /finance/attachments/:id/download`: authenticated generated PNG attachment, no-store, audited download.

The cashflow sales metric includes SALES and REFUND financial legs. POS reporting retains original gross item/tax/service totals and adds refund outflows plus net receipts separately. Refund status in POS history derives from cumulative refunds while the original bill remains PAID.


## Verification (2026-12-07)

Lint, typecheck and the contracts/API/Next.js production build passed. Unit: 22; PostgreSQL integration: 34; Chrome browser: 13. The original six POS browser regressions remain green. Desktop 1440px and mobile 390px refund screenshots were visually inspected (`test-results/refund-desktop.png`, `test-results/refund-mobile.png`); the mobile global overflow assertion passed.

Integration coverage includes partial/full refunds, idempotent retry/body mismatch, over-refund races, original bill/fulfillment preservation, insufficient payout balance rollback, gross versus net refund reporting, immutable refund/evidence rows, permission revocation on cached retries, both original/payout account scope, tenant boundaries, forged/oversized images, upload deduplication, per-journal limits, authenticated PNG download/no-store/nosniff and rejection of public download paths. Browser coverage records two partial refunds that total a full refund, uploads/downloads private evidence and checks operational refund status. Only synthetic local records are used; no real money is moved.

The additive migration was applied only to local development and dedicated test databases after backup (`backups/refunds-before-20261207.dump`). No runtime dependency or external storage service was added. Database backups now contain sensitive evidence and must follow the existing protected backup procedures. Production rollout and restore testing remain in the final roadmap stage.

Step 5 now provides [consolidated reporting across authorized outlets](flowbase-consolidated-reports.md). The remaining stage is production hardening. SMTP provider credentials remain unconfigured; recovery delivery is not activated by this phase.
