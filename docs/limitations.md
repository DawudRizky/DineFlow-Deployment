# Current limitations / readiness gates

- Physical 58/80 mm printer, driver, paper cut and cashier hardware have not been tested.
- Manual QRIS/card/transfer verification is a cashier attestation, not gateway settlement verification.
- No actual public production deployment, real payment transfer, public DNS/trusted-certificate validation, off-site recovery test or representative production load test has been performed. Local production-mode HTTPS and encrypted database/image restore were verified in a separate synthetic environment; see [readiness evidence](flowbase-production-readiness.md).
- A session selects one active outlet from explicit multi-business memberships. See [Flowbase MVP scope and remaining work](flowbase-progress.md); subscription SaaS remains deferred. Consolidated reporting covers explicitly authorized outlets/accounts in the active organization (maximum 20 outlets, IDR/WIB), without implicit access to unassigned branches.
- Queue displays the latest 200 orders. Pagination for large operational queues is still a scaling improvement; transaction history has page-based pagination.
- Partial/full POS refunds and private image evidence are available; refunds record manual payouts rather than sending money. Legacy payments without a ledger posting, paid voids, automated bank/gateway refunds, PDF evidence and evidence deletion are not supported. See [refund scope](flowbase-refunds-evidence.md).
- No stock ingredients, split/partial bill, shift, discounts, promotion engine, loyalty or automatic print agent.
- Typography uses Google Fonts with local system/Georgia fallback. Seed illustrations are original SVG placeholders, not licensed food photographs. Outlet should upload actual product photos.
- P0 deployment templates are supplied; container build and restore validation results must be read in testing.md. No production-ready claim is made solely from local tests.
- Public locator QR is stored so owner can reprint it. Guest/staff secrets and join codes are hashed. Static QR cannot establish physical presence.
- Catalog archives instead of deleting historical references. Existing transaction snapshots remain unchanged.
- Local simultaneous 30-guest benchmark: all submissions persisted without duplicates; p95 socket visibility 2.842 seconds exceeded the 2-second engineering target. Further tuning/hardware validation is needed.
