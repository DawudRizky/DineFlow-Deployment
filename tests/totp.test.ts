import { test } from "node:test";
import assert from "node:assert/strict";
import { totpCode, verifyTotp } from "../apps/api/src/platform/totp";
test("TOTP matches RFC vectors, validates fixed-width codes and bounds clock drift", () => {
    const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    assert.equal(totpCode(secret, 1), "287082");
    assert.equal(totpCode(secret, 37037036), "081804");
    assert.equal(verifyTotp(secret, "287082", 59000), 1);
    assert.equal(verifyTotp(secret, "287082", 120000), null);
    assert.equal(verifyTotp(secret, "12345", 59000), null);
});
