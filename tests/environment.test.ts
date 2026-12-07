import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { runtimeConfiguration } from "../apps/api/src/core/environment";
test("production configuration rejects weak secrets, malformed origins and unbounded proxy trust without exposing values", () => {
  const env = {
    NODE_ENV: "production",
    DATABASE_URL: `postgresql://user:${randomBytes(24).toString("hex")}@postgres/db`,
    APP_ORIGIN: "https://localhost:8443",
    LINK_TOKEN_KEY: randomBytes(32).toString("hex"),
    TRUST_PROXY_HOPS: "1",
  };
  assert.deepEqual(runtimeConfiguration(env), { port: 3001, trustProxy: 1 });
  for (const bad of [
    { APP_ORIGIN: "http://localhost:8443" },
    { APP_ORIGIN: "https://localhost/path" },
    { LINK_TOKEN_KEY: "" },
    { LINK_TOKEN_KEY: "0".repeat(64) },
    { TRUST_PROXY_HOPS: "true" },
    { TRUST_PROXY_HOPS: "2" },
    { DATABASE_URL: "postgresql://user:local-development-only@db/db" },
    { PORT: "70000" },
  ])
    assert.throws(() => runtimeConfiguration({ ...env, ...bad }));
  assert.throws(
    () =>
      runtimeConfiguration({ ...env, DATABASE_URL: "secret-invalid-value" }),
    (error) =>
      error instanceof Error && !error.message.includes("secret-invalid-value"),
  );
});
