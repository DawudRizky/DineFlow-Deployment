import { ownerFixture, availableAccountFixture } from "../support/accounts";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { businessDate } from "../../packages/contracts/src";
import { testDatabaseUrl } from "../support/database";
const db = new PrismaClient({
  datasources: { db: { url: testDatabaseUrl() } },
});
let server: ChildProcess;
let output = "";
const origin = "http://localhost:3114";
const base = "http://localhost:3115/api/v1";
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
      PORT: "3115",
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
const password = "Flowbase-test-password-2026!";
test("member permissions restrict balances, partial journal metadata, CSV, writes, retries and initial invitation access", async () => {
  const owner = await registerOwner(),
    foreign = await registerOwner(),
    member = await registerOwner();
  const c = owner.cookie;
  const create = async (name: string, type = "CASH", cookie = c) =>
    (await request("/finance/accounts", { name, type }, cookie)).data
      .id as string;
  const cash = await create("Assigned cash"),
    bank = await create("HIDDEN BANK", "BANK"),
    clearing = await create("HIDDEN CLEARING", "CLEARING"),
    outside = await create("Foreign", "BANK", foreign.cookie);
  const input = (
    classification: string,
    accountId: string,
    amount: number,
    extra: object = {},
  ) => ({
    classification,
    accountId,
    amount,
    fee: 0,
    effectiveAt: new Date().toISOString(),
    description: "Visible movement",
    reference: "",
    ...extra,
  });
  const post = async (body: unknown, cookie = c, key = randomUUID()) =>
    request("/finance/transactions", body, cookie, key);
  assert.equal((await post(input("OPENING", cash, 100000))).status, 201);
  assert.equal(
    (
      await post(
        input("INCOME", bank, 400000, { description: "HIDDEN INCOME" }),
      )
    ).status,
    201,
  );
  const partial = await post(
    input("TRANSFER", bank, 20000, {
      targetAccountId: cash,
      description: "SECRET TRANSFER",
      reference: "SECRET REF",
    }),
  );
  assert.equal(partial.status, 201);
  assert.equal((await post(input("SALES", clearing, 50000))).status, 201);
  const settlement = await post(
    input("SETTLEMENT", clearing, 50000, {
      targetAccountId: cash,
      fee: 500,
      description: "SECRET SETTLEMENT",
    }),
  );
  assert.equal(settlement.status, 201);
  assert.equal(
    (
      await request(
        "/workspaces/members",
        { email: member.email, role: "FINANCE", active: true },
        c,
      )
    ).status,
    201,
  );
  const m = await db.membership.findUniqueOrThrow({
    where: {
      userId_outletId: {
        userId: member.data.id,
        outletId: owner.data.outletId,
      },
    },
  });
  const base = {
    revision: 0,
    customPermissions: false,
    permissions: [],
    accountScope: "SELECTED",
    accountIds: [cash],
  };
  const patch = (body: unknown, id = m.id) =>
    request(`/workspaces/access/${id}`, body, c, randomUUID(), "PATCH");
  assert.equal((await patch({ ...base, accountIds: [outside] })).status, 409);
  await assert.rejects(
    db.membership.update({
      where: { id: m.id },
      data: { accountIds: [outside], accountScope: "SELECTED" },
    }),
  );
  assert.equal((await patch(base)).status, 200);
  assert.equal((await patch(base)).status, 409);
  const ownerM = await db.membership.findUniqueOrThrow({
    where: {
      userId_outletId: { userId: owner.data.id, outletId: owner.data.outletId },
    },
  });
  assert.equal((await patch(base, ownerM.id)).status, 409);
  const login = async () => {
    const r = await request("/auth/login", { email: member.email, password });
    assert.equal(r.status, 201);
    assert.equal(
      (
        await request(
          "/workspaces/switch",
          { outletId: owner.data.outletId },
          r.cookie,
        )
      ).status,
      201,
    );
    return r.cookie;
  };
  let mc = await login();
  const q = `from=${businessDate()}&to=${businessDate()}`;
  const summary = (await request(`/finance/summary?${q}`, undefined, mc)).data;
  assert.deepEqual(
    summary.accounts.map((a: { id: string }) => a.id),
    [cash],
  );
  assert.equal(summary.closing, 169500);
  assert.equal(summary.inflow, 0);
  assert.equal(summary.outflow, 0);
  assert.equal(summary.scopeMovements, 69500);
  assert.equal(
    summary.closing,
    summary.opening +
      summary.openingPosted +
      summary.net +
      summary.scopeMovements,
  );
  const history = (await request(`/finance/transactions?${q}`, undefined, mc))
    .data;
  assert.equal(history.items.length, 3);
  const movement = history.items.find(
    (j: { id: string }) => j.id === partial.data.id,
  );
  assert.equal(movement.source, "INTERNAL");
  assert.equal(movement.reference, "");
  assert.equal(movement.category, null);
  assert.equal(movement.entries.length, 1);
  for (const secret of [
    bank,
    clearing,
    "SECRET",
    "HIDDEN",
    "createdBy",
    "sourceId",
  ])
    assert.equal(JSON.stringify(history).includes(secret), false, secret);
  assert.equal(
    (await request(`/finance/transactions?${q}&search=SECRET`, undefined, mc))
      .data.items.length,
    0,
  );
  const csv = (await request(`/finance/export?${q}`, undefined, mc)).data.csv;
  for (const secret of ["SECRET", "HIDDEN", bank, clearing])
    assert.equal(csv.includes(secret), false);
  assert.equal(
    (await request("/finance/payment-accounts", undefined, mc)).status,
    403,
  );
  assert.equal(
    (await request("/finance/accounts", { name: "Denied", type: "BANK" }, mc))
      .status,
    403,
  );
  assert.equal(
    (
      await request(
        `/finance/accounts/${bank}`,
        { name: "Denied" },
        mc,
        randomUUID(),
        "PATCH",
      )
    ).status,
    403,
  );
  assert.equal(
    (await post(input("TRANSFER", cash, 10, { targetAccountId: bank }), mc))
      .status,
    403,
  );
  assert.equal(
    (
      await request(
        `/finance/transactions/${partial.data.id}/reverse`,
        { reason: "Denied reversal" },
        mc,
      )
    ).status,
    409,
  );
  const allowedBody = input("INCOME", cash, 1000),
    key = randomUUID();
  const permitted = await post(allowedBody, mc, key);
  assert.equal(permitted.status, 201);
  assert.equal((await post(allowedBody, mc, key)).data.id, permitted.data.id);
  const otherCookie = (
    await request("/auth/login", { email: member.email, password })
  ).cookie;
  assert.equal(
    (
      await patch({
        ...base,
        revision: 1,
        customPermissions: true,
        permissions: ["finance.read"],
      })
    ).status,
    200,
  );
  assert.equal((await request("/auth/me", undefined, mc)).status, 401);
  assert.equal(
    (await request("/auth/me", undefined, otherCookie)).status,
    200,
    "other outlet session survives",
  );
  mc = await login();
  assert.equal(
    (await post(allowedBody, mc, key)).status,
    403,
    "cached retries must reauthorize",
  );
  assert.equal(
    (await request(`/finance/export?${q}`, undefined, mc)).status,
    403,
  );
  assert.equal(
    (await request("/workspaces/access", undefined, mc)).status,
    403,
  );
  assert.equal(
    (await patch({ ...base, revision: 2, accountIds: [] })).status,
    200,
  );
  mc = await login();
  assert.equal(
    (await request(`/finance/summary?${q}`, undefined, mc)).data.closing,
    0,
  );
  assert.equal(
    (await request(`/finance/transactions?${q}`, undefined, mc)).data.items
      .length,
    0,
  );
  // Snapshot restrictions are applied in the same transaction that accepts an invitation.
  const invitedEmail = `restricted-${randomUUID()}@test.local`;
  await availableAccountFixture(db,invitedEmail,password);
  const invite = await request(
    "/workspaces/invitations",
    {
      email: invitedEmail,
      role: "VIEWER",
      access: {
        customPermissions: true,
        permissions: ["finance.read"],
        accountScope: "SELECTED",
        accountIds: [cash],
      },
    },
    c,
  );
  assert.equal(invite.status, 201, JSON.stringify(invite.data));
  const token = new URL(invite.data.url).hash.slice(7);
  const accepted = await request("/auth/invitations/accept", {
    token,
    password,
  });
  assert.equal(accepted.status, 201, JSON.stringify(accepted.data));
  assert.deepEqual(accepted.data.accountIds, [cash]);
  assert.equal(
    (await request(`/finance/summary?${q}`, undefined, accepted.cookie)).data
      .accounts.length,
    1,
  );
  assert.equal(
    (await request(`/finance/export?${q}`, undefined, accepted.cookie)).status,
    403,
  );
});

test("POS payments require assigned receiving accounts and revoked permissions reject cached retries atomically", async () => {
  const owner = await registerOwner(),
    cashier = await registerOwner(),
    c = owner.cookie;
  const outletId = owner.data.outletId;
  await db.organization.update({
    where: { id: owner.data.organizationId },
    data: { modules: ["POS"] },
  });
  const account = (
    await request("/finance/accounts", { name: "Till", type: "CASH" }, c)
  ).data.id;
  assert.equal(
    (
      await request(
        "/finance/payment-accounts",
        { method: "CASH", accountId: account },
        c,
      )
    ).status,
    201,
  );
  await request(
    "/workspaces/members",
    { email: cashier.email, role: "CASHIER", active: true },
    c,
  );
  const membership = await db.membership.findUniqueOrThrow({
    where: { userId_outletId: { userId: cashier.data.id, outletId } },
  });
  const policy = {
    revision: 0,
    customPermissions: false,
    permissions: [],
    accountScope: "SELECTED",
    accountIds: [],
  };
  const patch = (body: unknown) =>
    request(
      `/workspaces/access/${membership.id}`,
      body,
      c,
      randomUUID(),
      "PATCH",
    );
  assert.equal((await patch(policy)).status, 200);
  async function login() {
    const r = await request("/auth/login", { email: cashier.email, password });
    await request("/workspaces/switch", { outletId }, r.cookie);
    return r.cookie;
  }
  let cc = await login();
  const category = await db.category.create({
    data: { outletId, name: "Test" },
  });
  const item = await db.menuItem.create({
    data: { outletId, categoryId: category.id, name: "Test", price: 100 },
  });
  const opened = await request("/pos/sessions/takeaway", {}, c);
  const order = await request(
    "/pos/orders",
    {
      sessionId: opened.data.session.id,
      items: [
        {
          menuItemId: item.id,
          quantity: 1,
          modifierOptionIds: [],
          note: "",
          expectedCatalogVersion: 1,
          expectedUnitPriceMinor: 100,
        },
      ],
    },
    c,
  );
  assert.equal(order.status, 201, JSON.stringify(order.data));
  await request(
    `/pos/orders/${order.data.id}/status`,
    { status: "ACCEPTED" },
    c,
  );
  const bill = await request(
    `/pos/sessions/${opened.data.session.id}/bills`,
    {},
    c,
  );
  assert.equal(bill.status, 201, JSON.stringify(bill.data));
  const path = `/pos/bills/${bill.data.id}/payments`,
    body = { method: "CASH", tendered: 1000 },
    key = randomUUID();
  assert.equal((await request(path, body, cc, key)).status, 403);
  assert.equal(await db.payment.count({ where: { billId: bill.data.id } }), 0);
  assert.equal(
    (await db.bill.findUniqueOrThrow({ where: { id: bill.data.id } })).status,
    "ISSUED",
  );
  assert.equal(
    (await patch({ ...policy, revision: 1, accountIds: [account] })).status,
    200,
  );
  cc = await login();
  assert.equal((await request(path, body, cc, key)).status, 201);
  assert.equal((await request(path, body, cc, key)).status, 201);
  assert.equal(
    (
      await patch({
        ...policy,
        revision: 2,
        accountIds: [account],
        customPermissions: true,
        permissions: [],
      })
    ).status,
    200,
  );
  cc = await login();
  assert.equal((await request(path, body, cc, key)).status, 403);
  assert.equal(await db.payment.count({ where: { billId: bill.data.id } }), 1);
});
