import { ownerFixture } from "../support/accounts";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { testDatabaseUrl } from "../support/database";
const db = new PrismaClient({
  datasources: { db: { url: testDatabaseUrl() } },
});
let server: ChildProcess;
let output = "";
const origin = "http://localhost:3140";
const base = "http://localhost:3141/api/v1";
async function request(
  path: string,
  body?: unknown,
  cookie = "",
  key = randomUUID(),
  method?: string,
) {
  if (path === "/auth/register") {body = await ownerFixture(db,body);path = "/auth/login";}
  const r = await fetch(base + path, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    headers: {
      Origin: origin,
      "Content-Type": "application/json",
      Cookie: cookie,
      "Idempotency-Key": key,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return {
    status: r.status,
    data: await r.json(),
    cookie: r.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; "),
  };
}
before(async () => {
  server = spawn(process.execPath, ["apps/api/dist/apps/api/src/main.js"], {
    env: {
      ...process.env,
      DATABASE_URL: testDatabaseUrl(),
      APP_ORIGIN: origin,
      PORT: "3141",
      NODE_ENV: "test",
      LINK_TOKEN_KEY: "12".repeat(32),
    },
    stdio: "pipe",
  });
  server.stdout?.on("data", (d) => (output += String(d)));
  server.stderr?.on("data", (d) => (output += String(d)));
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + "/health/ready")).ok) return;
    } catch {
      /* Wait for the isolated API to become ready. */
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(output);
});
after(async () => {
  server?.kill();
  await db.$disconnect();
});
async function registerOwner() {
  const tag = randomUUID();
  const email = `${tag}@test.local`;
  const r = await request("/auth/register", {
    email,
    password: "Flowbase-test-password-2026!",
    userName: "Owner",
    name: "Finance test",
    outletName: "Main",
    slug: `fin-${tag}`,
    businessType: "RETAIL",
  });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return { ...r, email };
}
test("protected responses are non-cacheable and security headers and origin checks remain enforced", async () => {
  const owner = await registerOwner();
  for (const path of [
    "/auth/me",
    "/workspaces",
    "/admin/audit",
    "/pos/orders",
  ]) {
    const response = await fetch(base + path, {
      headers: { Cookie: owner.cookie },
    });
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.match(response.headers.get("x-request-id") ?? "", /^[a-f0-9-]{36}$/);
  }
  const response = await fetch(base + "/workspaces/switch", {
    method: "POST",
    headers: {
      Cookie: owner.cookie,
      Origin: "https://attacker.invalid",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ outletId: owner.data.outletId }),
  });
  assert.equal(response.status, 403);
  assert.equal(response.headers.get("cache-control"), "no-store");
});
test("spoofed forwarded client addresses cannot evade the direct API login limiter", async () => {
  let status = 0;
  for (let i = 0; i < 31; i++) {
    const response = await fetch(base + "/auth/login", {
      method: "POST",
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        "X-Forwarded-For": `198.51.100.${i + 1}`,
      },
      body: JSON.stringify({
        email: `limit-${randomUUID()}@test.local`,
        password: "Invalid-test-password-2026!",
      }),
    });
    status = response.status;
    if (status === 429) break;
    assert.equal(status, 401);
  }
  assert.equal(status, 429);
});
