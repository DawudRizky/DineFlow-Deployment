# Current limitations / readiness gates

- Physical 58/80 mm printer, driver, paper cut and cashier hardware have not been tested.
- Manual QRIS/card/transfer verification is a cashier attestation, not gateway settlement verification.
- No production deployment, real payments, DNS/HTTPS validation, encrypted backup/restore drill or representative production load test has been performed.
- One outlet per staff identity; organization scoping exists, full multi-outlet membership/SaaS is deferred.
- Queue displays the latest 200 orders. Pagination for large operational queues is still a scaling improvement; transaction history has page-based pagination.
- No stock ingredients, split/partial bill, refund/paid void, shift, discounts, promotion engine, loyalty or automatic print agent.
- Typography uses Google Fonts with local system/Georgia fallback. Seed illustrations are original SVG placeholders, not licensed food photographs. Outlet should upload actual product photos.
- P0 deployment templates are supplied; container build and restore validation results must be read in testing.md. No production-ready claim is made solely from local tests.
- Public locator QR is stored so owner can reprint it. Guest/staff secrets and join codes are hashed. Static QR cannot establish physical presence.
- Catalog archives instead of deleting historical references. Existing transaction snapshots remain unchanged.
- Local simultaneous 30-guest benchmark: all submissions persisted without duplicates; p95 socket visibility 2.842 seconds exceeded the 2-second engineering target. Further tuning/hardware validation is needed.
