// Retired compatibility entry point. Never create tenant identities outside the
// superadmin workflow, even on an empty production installation.
console.error("Owner bootstrap is retired. Run platform-bootstrap.ts to initialize the superadmin, then create owner accounts through /superadmin.");
process.exitCode = 1;
