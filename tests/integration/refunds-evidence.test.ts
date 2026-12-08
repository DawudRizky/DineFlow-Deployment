import { ownerFixture } from "../support/accounts";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import sharp from "../../apps/api/node_modules/sharp";
import { businessDate } from "../../packages/contracts/src";
import { testDatabaseUrl } from "../support/database";
const db = new PrismaClient({
  datasources: { db: { url: testDatabaseUrl() } },
});
let server: ChildProcess;
let output = "";
const origin = "http://localhost:3120";
const base = "http://localhost:3121/api/v1";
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
      PORT: "3121",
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
async function fixture() {
  const owner = await registerOwner(),
    c = owner.cookie,
    outletId = owner.data.outletId;
  await db.organization.update({
    where: { id: owner.data.organizationId },
    data: { modules: ["POS"] },
  });
  const account = async (name: string, type = "CASH") => {
    const r = await request("/finance/accounts", { name, type }, c);
    assert.equal(r.status, 201);
    return r.data.id as string;
  };
  const cash = await account("Till"),
    bank = await account("Payout bank", "BANK"),
    empty = await account("Empty account");
  assert.equal(
    (
      await request(
        "/finance/payment-accounts",
        { method: "CASH", accountId: cash },
        c,
      )
    ).status,
    201,
  );
  const category = await db.category.create({
    data: { outletId, name: "Test" },
  });
  const item = await db.menuItem.create({
    data: { outletId, categoryId: category.id, name: "Test", price: 10000 },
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
          expectedUnitPriceMinor: 10000,
        },
      ],
    },
    c,
  );
  assert.equal(order.status, 201, JSON.stringify(order.data));
  assert.equal(
    (
      await request(
        `/pos/orders/${order.data.id}/status`,
        { status: "ACCEPTED" },
        c,
      )
    ).status,
    201,
  );
  const bill = await request(
    `/pos/sessions/${opened.data.session.id}/bills`,
    {},
    c,
  );
  assert.equal(bill.status, 201);
  const payment = await request(
    `/pos/bills/${bill.data.id}/payments`,
    { method: "CASH", tendered: 10000 },
    c,
  );
  assert.equal(payment.status, 201);
  return {
    owner,
    c,
    outletId,
    cash,
    bank,
    empty,
    bill: bill.data,
    payment: payment.data,
    order: order.data,
  };
}
test("partial and full refunds preserve payment snapshots, reconcile cashflow, reject over-refunds and remain atomic under races", async () => {
  const f = await fixture(),
    foreign = await registerOwner();
  const path = `/finance/payments/${f.payment.id}/refunds`;
  const body = {
    accountId: f.cash,
    amount: 3000,
    reason: "Customer returned item",
    reference: "refund-test",
    verified: true,
  };
  const key = randomUUID();
  const original = await db.bill.findUniqueOrThrow({
    where: { id: f.bill.id },
  });
  const first = await request(path, body, f.c, key);
  assert.equal(first.status, 201, JSON.stringify(first.data));
  assert.equal((await request(path, body, f.c, key)).data.id, first.data.id);
  assert.equal(
    (await request(path, { ...body, amount: 1 }, f.c, key)).status,
    409,
  );
  assert.equal(
    (await request(path, { ...body, amount: 8000 }, f.c)).status,
    409,
  );
  assert.equal(
    (await request(path, { ...body, accountId: f.empty, amount: 1 }, f.c))
      .status,
    409,
  );
  assert.equal(
    (await request(path, { ...body, verified: false }, f.c)).status,
    400,
  );
  assert.equal((await request(path, body, foreign.cookie)).status, 409);
  const r = await request(path, undefined, f.c);
  assert.equal(r.status, 200);
  assert.equal(r.data.refunded, 3000);
  assert.equal(r.data.remaining, 7000);
  const races = await Promise.all([
    request(path, { ...body, amount: 7000 }, f.c),
    request(path, { ...body, amount: 7000 }, f.c),
  ]);
  assert.deepEqual(races.map((r) => r.status).sort(), [201, 409]);
  assert.equal(
    await db.paymentRefund.count({ where: { paymentId: f.payment.id } }),
    2,
  );
  const final = await request(path, undefined, f.c);
  assert.equal(final.data.remaining, 0);
  assert.equal(final.data.refunded, 10000);
  assert.deepEqual(
    await db.bill.findUniqueOrThrow({ where: { id: f.bill.id } }),
    original,
  );
  assert.equal(
    (await db.order.findUniqueOrThrow({ where: { id: f.order.id } })).status,
    "ACCEPTED",
  );
  const q = `from=${businessDate()}&to=${businessDate()}`;
  const summary = (await request(`/finance/summary?${q}`, undefined, f.c)).data;
  assert.equal(summary.closing, 0);
  assert.equal(summary.inflow, 10000);
  assert.equal(summary.outflow, 10000);
  assert.equal(summary.sales, 0);
  assert.equal(summary.net, 0);
  const gross = (await request(`/admin/reports/sales?${q}`, undefined, f.c))
    .data;
  assert.equal(gross.total, 10000);
  assert.equal(gross.refunds, 10000);
  assert.equal(gross.netReceipts, 0);
  const history = (await request("/pos/transactions", undefined, f.c)).data;
  assert.equal(
    history[0].payment.refunds.reduce(
      (s: number, r: { amount: number }) => s + r.amount,
      0,
    ),
    10000,
  );
  assert.equal(
    (
      await request(
        `/finance/transactions/${first.data.journalId}/reverse`,
        { reason: "Not permitted" },
        f.c,
      )
    ).status,
    409,
  );
  await assert.rejects(
    db.paymentRefund.update({
      where: { id: first.data.id },
      data: { amount: 1 },
    }),
  );
  await assert.rejects(
    db.paymentRefund.delete({ where: { id: first.data.id } }),
  );
});

test("refund and evidence access respect current permissions, both account scopes and tenant boundaries", async () => {
  const f = await fixture(),
    member = await registerOwner();
  await request(
    "/workspaces/members",
    { email: member.email, role: "FINANCE", active: true },
    f.c,
  );
  const m = await db.membership.findUniqueOrThrow({
    where: {
      userId_outletId: { userId: member.data.id, outletId: f.outletId },
    },
  });
  let revision = 0;
  const access = async (accountIds: string[], permissions?: string[]) => {
    const r = await request(
      `/workspaces/access/${m.id}`,
      {
        revision: revision++,
        customPermissions: !!permissions,
        permissions: permissions ?? [],
        accountScope: "SELECTED",
        accountIds,
      },
      f.c,
      randomUUID(),
      "PATCH",
    );
    assert.equal(r.status, 200, JSON.stringify(r.data));
  };
  const login = async () => {
    const r = await request("/auth/login", {
      email: member.email,
      password: "Flowbase-test-password-2026!",
    });
    await request("/workspaces/switch", { outletId: f.outletId }, r.cookie);
    return r.cookie;
  };
  const path = `/finance/payments/${f.payment.id}/refunds`,
    body = {
      accountId: f.bank,
      amount: 1000,
      reason: "Settled payout",
      reference: "",
      verified: true,
    };
  await access([f.bank]);
  let c = await login();
  assert.equal(
    (await request(path, undefined, c)).status,
    403,
    "original receiving account is required",
  );
  await access([f.cash]);
  c = await login();
  assert.equal(
    (await request(path, body, c)).status,
    403,
    "payout account is required",
  );
  await access([f.cash, f.bank]);
  c = await login();
  assert.equal(
    (await request(path, body, c)).status,
    409,
    "insufficient funds rolls back refund",
  );
  assert.equal(
    await db.paymentRefund.count({ where: { paymentId: f.payment.id } }),
    0,
  );
  const payFromCash = { ...body, accountId: f.cash };
  const key = randomUUID();
  assert.equal((await request(path, payFromCash, c, key)).status, 201);
  await request(
    "/finance/transactions",
    {
      classification: "INCOME",
      accountId: f.bank,
      amount: 1000,
      fee: 0,
      effectiveAt: new Date().toISOString(),
      description: "Payout funding",
      reference: "",
    },
    f.c,
  );
  const bankRefund = await request(path, body, f.c);
  assert.equal(bankRefund.status, 201);
  const png = await sharp({
    create: { width: 12, height: 12, channels: 3, background: "#345678" },
  })
    .png()
    .toBuffer();
  const proof = await upload(bankRefund.data.journalId, f.c, png);
  assert.equal(proof.status, 201);
  await access([f.bank]);
  c = await login();
  assert.equal(
    (
      await request(
        `/finance/transactions/${bankRefund.data.journalId}/attachments`,
        undefined,
        c,
      )
    ).status,
    403,
    "refund evidence also inherits original payment account scope",
  );
  assert.equal(
    (
      await fetch(base + `/finance/attachments/${proof.data.id}/download`, {
        headers: { Cookie: c },
      })
    ).status,
    403,
  );
  await access([f.cash]);
  c = await login();
  assert.equal(
    (await request(path, undefined, c)).status,
    403,
    "refund totals cannot disclose payouts from hidden accounts",
  );
  assert.equal(
    (await request(path, payFromCash, c, key)).status,
    403,
    "cached refund remains scoped to its payment history",
  );
  await access([f.cash], ["finance.read", "attachment.read"]);
  c = await login();
  assert.equal(
    (await request(path, payFromCash, c, key)).status,
    403,
    "cached result does not bypass revocation",
  );
});

async function upload(
  journalId: string,
  cookie: string,
  buffer: Buffer,
  filename = "proof.png",
  mime = "image/png",
) {
  const form = new FormData();
  form.set(
    "file",
    new Blob([new Uint8Array(buffer)], { type: mime }),
    filename,
  );
  const r = await fetch(
    base + `/finance/transactions/${journalId}/attachments`,
    { method: "POST", headers: { Origin: origin, Cookie: cookie }, body: form },
  );
  return { status: r.status, data: await r.json() };
}
test("private evidence decodes image content, deduplicates retries, enforces quotas and never exposes file content publicly", async () => {
  const f = await fixture(),
    other = await registerOwner();
  const journal = await db.journal.findUniqueOrThrow({
    where: { sourceId: f.payment.id },
  });
  const png = await sharp({
    create: { width: 12, height: 12, channels: 3, background: "#218354" },
  })
    .png()
    .toBuffer();
  const first = await upload(journal.id, f.c, png, "my-proof.png");
  assert.equal(first.status, 201, JSON.stringify(first.data));
  assert.equal("content" in first.data, false);
  assert.equal("digest" in first.data, false);
  assert.equal((await upload(journal.id, f.c, png)).data.id, first.data.id);
  assert.equal(
    (
      await upload(
        journal.id,
        f.c,
        Buffer.from("<script>alert(1)</script>"),
        "fake.png",
      )
    ).status,
    400,
  );
  assert.equal(
    (await upload(journal.id, f.c, Buffer.alloc(5 * 1024 * 1024 + 1))).status,
    413,
  );
  assert.equal((await upload(journal.id, other.cookie, png)).status, 409);
  assert.equal(
    (
      await request(
        `/finance/transactions/${journal.id}/attachments`,
        undefined,
        other.cookie,
      )
    ).status,
    409,
  );
  const url = `/finance/attachments/${first.data.id}/download`;
  assert.equal((await fetch(base + url)).status, 401);
  assert.equal(
    (await fetch(base + url, { headers: { Cookie: other.cookie } })).status,
    409,
  );
  const download = await fetch(base + url, { headers: { Cookie: f.c } });
  assert.equal(download.status, 200);
  assert.equal(download.headers.get("content-type"), "image/png");
  assert.equal(download.headers.get("cache-control"), "no-store");
  assert.match(
    download.headers.get("content-disposition") ?? "",
    /^attachment;/,
  );
  assert.equal(download.headers.get("x-content-type-options"), "nosniff");
  const decoded = await sharp(
    Buffer.from(await download.arrayBuffer()),
  ).metadata();
  assert.equal(decoded.width, 12);
  assert.equal(
    (await fetch(base.replace("/api/v1", "") + `/uploads/${first.data.id}.png`))
      .status,
    404,
  );
  for (let i = 1; i <= 4; i++) {
    const img = await sharp({
      create: {
        width: 12,
        height: 12,
        channels: 3,
        background: { r: i * 30, g: 20, b: 10 },
      },
    })
      .png()
      .toBuffer();
    assert.equal((await upload(journal.id, f.c, img)).status, 201);
  }
  const extra = await sharp({
    create: { width: 14, height: 14, channels: 3, background: "#ff0000" },
  })
    .png()
    .toBuffer();
  assert.equal((await upload(journal.id, f.c, extra)).status, 409);
  assert.equal(
    (
      await request(
        `/finance/transactions/${journal.id}/attachments`,
        undefined,
        f.c,
      )
    ).data.length,
    5,
  );
  await assert.rejects(
    db.journalAttachment.delete({ where: { id: first.data.id } }),
  );
  await assert.rejects(
    db.journalAttachment.update({
      where: { id: first.data.id },
      data: { filename: "changed" },
    }),
  );
  // A partial account view must not reveal evidence for a multi-account movement.
  const transfer = await request(
    "/finance/transactions",
    {
      classification: "TRANSFER",
      accountId: f.cash,
      targetAccountId: f.bank,
      amount: 100,
      fee: 0,
      effectiveAt: new Date().toISOString(),
      description: "Private transfer",
      reference: "",
    },
    f.c,
  );
  assert.equal(transfer.status, 201);
  const attached = await upload(transfer.data.id, f.c, png);
  const viewer = await registerOwner();
  await request(
    "/workspaces/members",
    { email: viewer.email, role: "VIEWER", active: true },
    f.c,
  );
  const m = await db.membership.findUniqueOrThrow({
    where: {
      userId_outletId: { userId: viewer.data.id, outletId: f.outletId },
    },
  });
  await request(
    `/workspaces/access/${m.id}`,
    {
      revision: 0,
      customPermissions: false,
      permissions: [],
      accountScope: "SELECTED",
      accountIds: [f.cash],
    },
    f.c,
    randomUUID(),
    "PATCH",
  );
  const login = await request("/auth/login", {
    email: viewer.email,
    password: "Flowbase-test-password-2026!",
  });
  await request("/workspaces/switch", { outletId: f.outletId }, login.cookie);
  assert.equal(
    (
      await request(
        `/finance/transactions/${transfer.data.id}/attachments`,
        undefined,
        login.cookie,
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await fetch(base + `/finance/attachments/${attached.data.id}/download`, {
        headers: { Cookie: login.cookie },
      })
    ).status,
    409,
  );
  assert.equal((await upload(journal.id, login.cookie, png)).status, 403);
});
