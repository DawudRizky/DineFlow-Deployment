import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { sealToken, openToken } from "../apps/api/src/auth/link-tokens";
test("encrypted link material authenticates ciphertext and never stores the raw token", () => {
  const previous = process.env.LINK_TOKEN_KEY;
  try {
    process.env.LINK_TOKEN_KEY = randomBytes(32).toString("hex");
    const raw = randomBytes(32).toString("base64url");
    const encrypted = sealToken(raw);
    assert.notEqual(encrypted, raw);
    assert.equal(openToken(encrypted), raw);
    const tampered = Buffer.from(encrypted, "base64url");
    tampered[28] ^= 1;
    assert.throws(() => openToken(tampered.toString("base64url")));
    process.env.LINK_TOKEN_KEY = "";
    assert.throws(() => sealToken(raw));
  } finally {
    if (previous === undefined) delete process.env.LINK_TOKEN_KEY;
    else process.env.LINK_TOKEN_KEY = previous;
  }
});
