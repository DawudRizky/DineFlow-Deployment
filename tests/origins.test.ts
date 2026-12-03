import { test } from "node:test";
import assert from "node:assert/strict";
import { isTrustedOrigin } from "../apps/api/src/core/origins";

test("explicit LAN origins work without permitting arbitrary origins", () => {
  const previous = {
    APP_ORIGIN: process.env.APP_ORIGIN,
    TRUSTED_ORIGINS: process.env.TRUSTED_ORIGINS,
    NODE_ENV: process.env.NODE_ENV,
  };
  try {
    process.env.NODE_ENV = "test";
    process.env.APP_ORIGIN = "http://localhost:3000";
    process.env.TRUSTED_ORIGINS = "http://192.168.68.66:3000";
    assert.equal(isTrustedOrigin("http://localhost:3000"), true);
    assert.equal(isTrustedOrigin("http://192.168.68.66:3000"), true);
    assert.equal(isTrustedOrigin("https://attacker.example"), false);
    assert.equal(isTrustedOrigin(undefined), false);
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
