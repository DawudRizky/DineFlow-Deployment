import { ownerFixture, availableAccountFixture } from "../support/accounts";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { businessDate } from "../../packages/contracts/src";
import { testDatabaseUrl } from "../support/database";
import { smtpReceiver, resetTokenFromMail } from "../support/smtp";
const db = new PrismaClient({
  datasources: { db: { url: testDatabaseUrl() } },
});
const origin = "http://localhost:3110";
const base = "http://localhost:3111/api/v1";
const password = "Flowbase-access-test-2026!";
let server: ChildProcess;
let smtp: Awaited<ReturnType<typeof smtpReceiver>>;
async function request(
  path: string,
  body?: unknown,
  cookie = "",
  key = randomUUID(),
  method?: string,
) {
  if (path === "/auth/register") {body = await ownerFixture(db,body);path = "/auth/login";}
  // Legacy invitation regression fixtures now use pre-provisioned accounts.
  if(path === "/workspaces/invitations" && body && (body as {email?:string}).email) await availableAccountFixture(db,(body as {email:string}).email,password);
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
    cache: r.headers.get("cache-control"),
  };
}
async function until(check: () => boolean | Promise<boolean>) {
  for (let i = 0; i < 100; i++) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("Timed out waiting for local SMTP or API");
}
async function owner() {
  const tag = randomUUID();
  const email = `${tag}@test.local`;
  const result = await request("/auth/register", {
    email,
    password,
    userName: "Owner uji",
    name: "DATA UJI Access",
    outletName: "Utama",
    slug: `access-${tag}`,
    businessType: "GENERAL",
  });
  assert.equal(result.status, 201, JSON.stringify(result.data));
  return { ...result, email };
}
before(async () => {
  smtp = await smtpReceiver();
  server = spawn(process.execPath, ["apps/api/dist/apps/api/src/main.js"], {
    env: {
      ...process.env,
      DATABASE_URL: testDatabaseUrl(),
      APP_ORIGIN: origin,
      PORT: "3111",
      NODE_ENV: "test",
      LINK_TOKEN_KEY: randomBytes(32).toString("hex"),
      SMTP_HOST: "127.0.0.1",
      SMTP_PORT: String(smtp.port),
      SMTP_SECURE: "false",
      SMTP_REQUIRE_TLS: "false",
      SMTP_USER: "",
      SMTP_PASSWORD: "",
      SMTP_FROM: "recovery@test.local",
    },
    stdio: "pipe",
  });
  let output = "";
  server.stderr?.on("data", (c) => (output += String(c)));
  server.stdout?.on("data", () => {
    /* Drain startup logs. */
  });
  try {
    await until(async () => {
      try {
        return (await fetch(base + "/health/ready")).ok;
      } catch {
        return false;
      }
    });
  } catch {
    throw new Error(output);
  }
});
after(async () => {
  server?.kill();
  await smtp?.close();
  await db.$disconnect();
});
test("onboarding resumes across sessions, rejects stale saves and atomically provisions opening balances once", async () => {
  const user = await owner();
  let state = (await request("/onboarding", undefined, user.cookie)).data;
  assert.equal(state.step, 0);
  assert.equal(
    (
      await request(
        "/onboarding/identity",
        {
          revision: state.revision,
          name: "Bisnis tersimpan",
          outletName: "Outlet tersimpan",
          businessType: "RETAIL",
          tagline: "Slogan",
          description: "Uji resume",
        },
        user.cookie,
      )
    ).status,
    201,
  );
  state = (await request("/onboarding", undefined, user.cookie)).data;
  assert.equal(state.step, 1);
  const draft = [
    {
      name: "Kas awal",
      type: "CASH",
      openingBalance: 50000,
      openingDate: businessDate(),
    },
    {
      name: "Bank awal",
      type: "BANK",
      openingBalance: 100000,
      openingDate: businessDate(),
    },
  ];
  const stale = state.revision;
  assert.equal(
    (
      await request(
        "/onboarding/draft",
        { revision: stale, accounts: draft },
        user.cookie,
        randomUUID(),
        "PATCH",
      )
    ).status,
    200,
  );
  const second = await request("/auth/login", { email: user.email, password });
  state = (await request("/onboarding", undefined, second.cookie)).data;
  assert.deepEqual(state.draft.accounts, draft);
  assert.equal(
    (
      await request(
        "/onboarding/draft",
        { revision: stale, accounts: [] },
        user.cookie,
        randomUUID(),
        "PATCH",
      )
    ).status,
    409,
  );
  const invalid = [draft[0], { ...draft[1], openingDate: "2026-02-30" }];
  assert.equal(
    (
      await request(
        "/onboarding/accounts",
        { revision: state.revision, mode: "CREATE", accounts: invalid },
        user.cookie,
      )
    ).status,
    409,
  );
  assert.equal(
    await db.financialAccount.count({
      where: { outletId: user.data.outletId },
    }),
    0,
  );
  const key = randomUUID();
  const body = { revision: state.revision, mode: "CREATE", accounts: draft };
  const first = await request("/onboarding/accounts", body, user.cookie, key);
  assert.equal(first.status, 201, JSON.stringify(first.data));
  assert.equal(
    (await request("/onboarding/accounts", body, user.cookie, key)).status,
    201,
  );
  assert.equal(
    (await request("/onboarding/accounts", body, user.cookie)).status,
    409,
  );
  assert.equal(
    await db.financialAccount.count({
      where: { outletId: user.data.outletId, type: { not: "COUNTERPART" } },
    }),
    2,
  );
  assert.equal(
    await db.journal.count({
      where: { outletId: user.data.outletId, classification: "OPENING" },
    }),
    2,
  );
  state = (await request("/onboarding", undefined, user.cookie)).data;
  assert.equal(
    (
      await request(
        "/onboarding/modules",
        { revision: state.revision, modules: ["KITCHEN"] },
        user.cookie,
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await request(
        "/onboarding/modules",
        { revision: state.revision, modules: [] },
        user.cookie,
      )
    ).status,
    201,
  );
  state = (await request("/onboarding", undefined, user.cookie)).data;
  assert.equal(state.step, 3);
  assert.equal(
    (
      await request(
        "/onboarding/complete",
        { revision: state.revision },
        user.cookie,
      )
    ).status,
    201,
  );
  state = (await request("/onboarding", undefined, user.cookie)).data;
  assert.equal(state.step, 4);
  assert.ok(state.completedAt);
  const summary = await request(
    `/finance/summary?from=${businessDate()}&to=${businessDate()}`,
    undefined,
    user.cookie,
  );
  assert.equal(summary.data.available, 150000);
  assert.equal(summary.data.sales, 0);
});
test("invitations preserve tenant scope, require recipient authentication, expire/revoke and accept only once", async () => {
  const creator = await owner();
  const other = await owner();
  const email = `invited-${randomUUID()}@test.local`;
  const key = randomUUID();
  const issued = await request(
    "/workspaces/invitations",
    { email, role: "FINANCE" },
    creator.cookie,
    key,
  );
  assert.equal(issued.status, 201, JSON.stringify(issued.data));
  assert.equal(issued.cache, "no-store");
  const raw = new URL(issued.data.url).hash.slice(7);
  assert.equal(raw.length, 43);
  const again = await request(
    "/workspaces/invitations",
    { email, role: "FINANCE" },
    creator.cookie,
    key,
  );
  assert.equal(again.data.url, issued.data.url);
  const stored = await db.idempotency.findFirstOrThrow({
    where: { key, scope: { contains: ":invite" } },
  });
  assert.equal(JSON.stringify(stored.result).includes(raw), false);
  const list = await request(
    "/workspaces/invitations",
    undefined,
    creator.cookie,
  );
  assert.equal(JSON.stringify(list.data).includes(raw), false);
  assert.equal(JSON.stringify(list.data).includes("tokenHash"), false);
  assert.equal(
    (
      await request(
        `/workspaces/invitations/${issued.data.id}/link`,
        {},
        other.cookie,
      )
    ).status,
    409,
  );
  assert.equal(
    (await request("/auth/invitations/inspect", { token: raw })).data
      .existingAccount,
    true,
  );
  const accepted = await Promise.all([
    request("/auth/invitations/accept", {
      token: raw,
      password,
    }),
    request("/auth/invitations/accept", {
      token: raw,
      password,
    }),
  ]);
  assert.deepEqual(accepted.map((r) => r.status).sort(), [201, 409]);
  const member = accepted.find((r) => r.status === 201)!;
  assert.equal(member.data.role, "FINANCE");
  assert.equal(member.data.outletId, creator.data.outletId);
  assert.equal(await db.user.count({ where: { email } }), 1);
  assert.equal(
    (
      await request(
        "/workspaces/invitations",
        { email: "another@test.local", role: "OWNER" },
        member.cookie,
      )
    ).status,
    403,
  );
  assert.equal(
    (await request("/onboarding", undefined, member.cookie)).status,
    403,
  );
  assert.equal(
    (
      await request("/auth/invitations/accept", {
        token: raw,
        name: "Again",
        password,
      })
    ).status,
    409,
  );
  const existing = await request(
    "/workspaces/invitations",
    { email: other.email, role: "VIEWER" },
    creator.cookie,
  );
  const existingRaw = new URL(existing.data.url).hash.slice(7);
  assert.equal(
    (
      await request(
        "/auth/invitations/accept",
        { token: existingRaw },
        creator.cookie,
      )
    ).status,
    401,
  );
  assert.equal(
    (
      await request("/auth/invitations/accept", {
        token: existingRaw,
        password: "wrong-password",
      })
    ).status,
    401,
  );
  const existingAccepted = await request("/auth/invitations/accept", {
    token: existingRaw,
    password,
  });
  assert.equal(existingAccepted.status, 201);
  assert.equal(existingAccepted.data.outletId, creator.data.outletId);
  assert.equal(
    (await request("/auth/me", undefined, existingAccepted.cookie)).data.role,
    "VIEWER",
  );
  // Removing the last membership must not make a later consent-based reinvitation impossible.
  assert.equal(
    (
      await request(
        "/workspaces/members",
        { email, role: "FINANCE", active: false },
        creator.cookie,
      )
    ).status,
    201,
  );
  assert.equal((await request("/auth/login", { email, password })).status, 401);
  const reissued = await request(
    "/workspaces/invitations",
    { email, role: "VIEWER" },
    creator.cookie,
  );
  assert.equal(reissued.status, 201);
  const rejoined = await request("/auth/invitations/accept", {
    token: new URL(reissued.data.url).hash.slice(7),
    password,
  });
  assert.equal(rejoined.status, 201);
  assert.equal(rejoined.data.role, "VIEWER");
  assert.equal(
    (await request("/auth/me", undefined, member.cookie)).status,
    401,
  );
  assert.equal(
    (await request("/auth/me", undefined, rejoined.cookie)).status,
    200,
  );
  assert.equal(await db.user.count({ where: { email } }), 1);
  const sessionUser = await owner();
  const sessionInvite = await request(
    "/workspaces/invitations",
    { email: sessionUser.email, role: "VIEWER" },
    creator.cookie,
  );
  assert.equal(
    (
      await request(
        "/auth/invitations/accept",
        { token: new URL(sessionInvite.data.url).hash.slice(7) },
        sessionUser.cookie,
      )
    ).status,
    201,
  );
  const revoked = await request(
    "/workspaces/invitations",
    { email: `revoke-${randomUUID()}@test.local`, role: "VIEWER" },
    creator.cookie,
  );
  const revokedRaw = new URL(revoked.data.url).hash.slice(7);
  assert.equal(
    (
      await request(
        `/workspaces/invitations/${revoked.data.id}/revoke`,
        {},
        creator.cookie,
      )
    ).status,
    201,
  );
  assert.equal(
    (await request("/auth/invitations/inspect", { token: revokedRaw })).status,
    409,
  );
  const expired = await request(
    "/workspaces/invitations",
    { email: `expired-${randomUUID()}@test.local`, role: "VIEWER" },
    creator.cookie,
  );
  await db.invitation.update({
    where: { id: expired.data.id },
    data: { expiresAt: new Date(Date.now() - 1) },
  });
  assert.equal(
    (
      await request("/auth/invitations/inspect", {
        token: new URL(expired.data.url).hash.slice(7),
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await request(
        "/workspaces/members",
        { email: sessionUser.email, role: "OWNER", active: true },
        creator.cookie,
      )
    ).status,
    201,
  );
  const stale = await request(
    "/workspaces/invitations",
    { email: `stale-${randomUUID()}@test.local`, role: "VIEWER" },
    creator.cookie,
  );
  assert.equal(
    (
      await request(
        "/workspaces/members",
        { email: creator.email, role: "FINANCE", active: true },
        sessionUser.cookie,
      )
    ).status,
    201,
  );
  assert.ok(
    (await db.invitation.findUniqueOrThrow({ where: { id: stale.data.id } }))
      .revokedAt,
  );
  assert.equal(
    (
      await request("/auth/invitations/inspect", {
        token: new URL(stale.data.url).hash.slice(7),
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await request(
        "/workspaces/members",
        { email: creator.email, role: "OWNER", active: true },
        sessionUser.cookie,
      )
    ).status,
    201,
  );
  assert.equal(
    (
      await request("/auth/invitations/inspect", {
        token: new URL(stale.data.url).hash.slice(7),
      })
    ).status,
    409,
  );
  // A former home-outlet admin must not reset a shared account after its home membership is revoked.
  assert.equal(
    (
      await request(
        "/workspaces/members",
        { email, role: "FINANCE", active: true },
        other.cookie,
      )
    ).status,
    201,
  );
  assert.equal(
    (
      await request(
        "/workspaces/members",
        { email, role: "VIEWER", active: false },
        creator.cookie,
      )
    ).status,
    201,
  );
  const before = await db.user.findUniqueOrThrow({ where: { email } });
  assert.equal(
    (
      await request(
        `/admin/staff/${before.id}`,
        {
          email,
          name: "Unauthorized reset",
          password: "Different-owner-password-2026!",
          role: "CASHIER",
        },
        creator.cookie,
        randomUUID(),
        "PATCH",
      )
    ).status,
    409,
  );
  assert.ok(
    (await db.user.findUniqueOrThrow({ where: { email } })).passwordHash ===
      before.passwordHash,
  );
  assert.equal((await request("/auth/login", { email, password })).status, 201);
});
test("password recovery delivers through real local SMTP and revokes every old session without exposing account existence", async () => {
  const user = await owner();
  const second = await request("/auth/login", { email: user.email, password });
  assert.equal((await request("/auth/password/status")).data.available, true);
  const count = smtp.messages.length;
  const requested = await request("/auth/password/forgot", {
    email: user.email,
  });
  assert.equal(requested.status, 201);
  const unknown = await request("/auth/password/forgot", {
    email: `missing-${randomUUID()}@test.local`,
  });
  assert.deepEqual(unknown.data, requested.data);
  await request("/auth/password/forgot", { email: user.email });
  assert.equal(
    await db.passwordReset.count({ where: { userId: user.data.id } }),
    1,
  );
  await until(() => smtp.messages.length > count);
  const raw = resetTokenFromMail(smtp.messages[count]);
  const reset = await db.passwordReset.findUniqueOrThrow({
    where: { tokenHash: createHash("sha256").update(raw).digest("hex") },
  });
  assert.notEqual(reset.tokenHash, raw);
  await until(
    async () =>
      !!(await db.passwordReset.findUniqueOrThrow({ where: { id: reset.id } }))
        .deliveredAt,
  );
  const newer = "Flowbase-new-password-2026!";
  const raced = await Promise.all([
    request("/auth/password/reset", { token: raw, password: newer }),
    request("/auth/password/reset", { token: raw, password: newer }),
    request("/auth/login", { email: user.email, password }),
  ]);
  assert.deepEqual(
    raced
      .slice(0, 2)
      .map((r) => r.status)
      .sort(),
    [201, 409],
  );
  assert.ok([201, 401].includes(raced[2].status));
  if (raced[2].status === 201)
    assert.equal(
      (await request("/auth/me", undefined, raced[2].cookie)).status,
      401,
    );
  assert.equal((await request("/auth/me", undefined, user.cookie)).status, 401);
  assert.equal(
    (await request("/auth/me", undefined, second.cookie)).status,
    401,
  );
  assert.equal(
    (await request("/auth/login", { email: user.email, password })).status,
    401,
  );
  assert.equal(
    (await request("/auth/login", { email: user.email, password: newer }))
      .status,
    201,
  );
  const expiredRaw = randomBytes(32).toString("base64url");
  await db.passwordReset.create({
    data: {
      userId: user.data.id,
      credentialVersion: 1,
      tokenHash: createHash("sha256").update(expiredRaw).digest("hex"),
      expiresAt: new Date(Date.now() - 1),
    },
  });
  assert.equal(
    (
      await request("/auth/password/reset", {
        token: expiredRaw,
        password: newer,
      })
    ).status,
    409,
  );
});

test("SMTP failures stay in the bounded retry queue and never masquerade as delivered mail", async () => {
  const user = await owner();
  smtp.reject(true);
  try {
    assert.equal(
      (await request("/auth/password/forgot", { email: user.email })).status,
      201,
    );
    await until(
      async () =>
        !!(await db.passwordReset.findFirst({
          where: { userId: user.data.id, attempts: 1, lastErrorCode: "DELIVERY_FAILED", deliveryLeaseUntil: null },
        })),
    );
    for (const expected of [2, 3]) {
      await db.passwordReset.updateMany({
        where: { userId: user.data.id },
        data: { nextAttemptAt: new Date() },
      });
      await until(
        async () =>
          !!(await db.passwordReset.findFirst({
            where: { userId: user.data.id, attempts: expected, lastErrorCode: "DELIVERY_FAILED", deliveryLeaseUntil: null },
          })),
      );
    }
    const failed = await db.passwordReset.findFirstOrThrow({
      where: { userId: user.data.id },
    });
    assert.equal(failed.deliveredAt, null);
    assert.equal(failed.lastErrorCode, "DELIVERY_FAILED");
    assert.equal(failed.encryptedToken, null);
    assert.ok(failed.revokedAt);
  } finally {
    smtp.reject(false);
  }
});
