import { ownerFixture } from "../support/accounts";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { Database } from "../../apps/api/src/core/database";
import {
  businessDate,
  settingsSchema,
  receiptSettingsSchema,
} from "../../packages/contracts/src";
import { testDatabaseUrl } from "../support/database";
const db = new Database(testDatabaseUrl());
let server: ChildProcess;
let output = "";
const origin = "http://localhost:3104";
const base = "http://localhost:3105/api/v1";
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
      PORT: "3105",
      NODE_ENV: "test",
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

test("cashflow HTTP isolation, balanced ledger, retries, concurrency, settlement, reversal and membership lifecycle", async () => {
  const owner = await registerOwner();
  const other = await registerOwner();
  const cookie = owner.cookie;
  const outletId = owner.data.outletId;
  assert.equal((await request("/pos/orders", undefined, cookie)).status, 403);
  assert.equal(
    (
      await request(
        `/public/outlets/${(await db.outlet.findUniqueOrThrow({ where: { id: outletId } })).slug}/menu`,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await request(
        "/workspaces/switch",
        { outletId: other.data.outletId },
        cookie,
      )
    ).status,
    403,
  );
  const account = async (name: string, type: string, c = cookie) => {
    const r = await request("/finance/accounts", { name, type }, c);
    assert.equal(r.status, 201, JSON.stringify(r.data));
    return r.data.id as string;
  };
  const cash = await account("Kas", "CASH"),
    bank = await account("Bank", "BANK"),
    clearing = await account("QRIS", "CLEARING"),
    foreign = await account("Private", "BANK", other.cookie);
  const category = await request(
    "/finance/categories",
    { name: "Bahan baku" },
    cookie,
  );
  assert.equal(category.status, 201);
  const foreignCategory = await request(
    "/finance/categories",
    { name: "Private" },
    other.cookie,
  );
  const input = (
    classification: string,
    accountId: string,
    amount: number,
    extra: Record<string, unknown> = {},
  ) => ({
    classification,
    accountId,
    amount,
    fee: 0,
    effectiveAt: new Date().toISOString(),
    description: "Financial integration test",
    reference: "",
    ...extra,
  });
  const post = async (body: unknown, key = randomUUID()) =>
    request("/finance/transactions", body, cookie, key);
  assert.equal((await post(input("OPENING", cash, 100000))).status, 201);
  assert.equal((await post(input("OPENING", cash, 100))).status, 409);
  const receipt = input("INCOME", cash, 50000);
  const retryKey = randomUUID();
  const receipt1 = await post(receipt, retryKey);
  assert.equal(receipt1.status, 201);
  assert.equal((await post(receipt, retryKey)).data.id, receipt1.data.id);
  assert.equal((await post({ ...receipt, amount: 1 }, retryKey)).status, 409);
  const expense = await post(
    input("EXPENSE", cash, 10000, { categoryId: category.data.id }),
  );
  assert.equal(expense.status, 201);
  assert.equal(
    (await post(input("TRANSFER", cash, 20000, { targetAccountId: bank })))
      .status,
    201,
  );
  assert.equal(
    (await post(input("TRANSFER", cash, 1, { targetAccountId: foreign })))
      .status,
    409,
  );
  assert.equal(
    (
      await post(
        input("INCOME", cash, 1, { categoryId: foreignCategory.data.id }),
      )
    ).status,
    409,
  );
  assert.equal((await post(input("SALES", clearing, 100000))).status, 201);
  assert.equal(
    (
      await post(
        input("SETTLEMENT", clearing, 100000, {
          targetAccountId: bank,
          fee: 700,
        }),
      )
    ).status,
    201,
  );
  const q = `from=${businessDate()}&to=${businessDate()}`;
  let s = (await request(`/finance/summary?${q}`, undefined, cookie)).data;
  assert.equal(s.available, 239300);
  assert.equal(s.pending, 0);
  assert.equal(s.inflow, 150000);
  assert.equal(s.outflow, 10700);
  assert.equal(s.sales, 100000);
  assert.equal(s.openingPosted, 100000);
  assert.equal(s.closing, s.opening + s.openingPosted + s.net);
  assert.equal(
    s.accounts.some((a: { id: string }) => a.id === foreign),
    false,
  );
  assert.equal(
    (
      await request(
        `/finance/transactions/${expense.data.id}/reverse`,
        { reason: "Koreksi pencatatan" },
        cookie,
      )
    ).status,
    201,
  );
  assert.equal(
    (
      await request(
        `/finance/transactions/${expense.data.id}/reverse`,
        { reason: "Koreksi ulang" },
        cookie,
      )
    ).status,
    409,
  );
  const before = await db.journal.count({ where: { outletId } });
  const races = await Promise.all([
    post(input("EXPENSE", cash, 100000)),
    post(input("EXPENSE", cash, 100000)),
  ]);
  assert.deepEqual(races.map((r) => r.status).sort(), [201, 409]);
  assert.equal(await db.journal.count({ where: { outletId } }), before + 1);
  const all = await db.ledgerEntry.groupBy({
    by: ["journalId"],
    where: { outletId },
    _sum: { amount: true },
  });
  assert.ok(all.every((e) => e._sum.amount === 0n));
  await assert.rejects(
    db.journal.update({
      where: { id: expense.data.id },
      data: { description: "tamper" },
    }),
  );
  await assert.rejects(
    db.journal.create({
      data: {
        outletId,
        organizationId: owner.data.organizationId,
        classification: "INCOME",
        description: "unbalanced",
        effectiveAt: new Date(),
        createdBy: owner.data.id,
      },
    }),
  );
  await assert.rejects(
    db.ledgerEntry.create({
      data: {
        outletId,
        organizationId: owner.data.organizationId,
        journalId: expense.data.id,
        accountId: cash,
        amount: 1n,
      },
    }),
  );
  const csv = await request(`/finance/export?${q}`, undefined, cookie);
  assert.equal(csv.status, 200);
  assert.ok(csv.data.csv.includes("Kas"));
  assert.equal(csv.data.csv.includes("Private"), false);
  // Exercise the export cursor across multiple batches sharing one timestamp.
  await db.$executeRaw`
    WITH fixture AS (
      INSERT INTO "Journal" (id,"organizationId","outletId",classification,description,reference,"effectiveAt","createdBy")
      SELECT gen_random_uuid(),j."organizationId",j."outletId",j.classification,
        'Synthetic CSV fixture','batch-export-check',j."effectiveAt",j."createdBy"
      FROM "Journal" j CROSS JOIN generate_series(1,501)
      WHERE j.id = ${expense.data.id}::uuid
      RETURNING id,"organizationId","outletId"
    )
    INSERT INTO "LedgerEntry" (id,"organizationId","outletId","journalId","accountId",amount)
    SELECT gen_random_uuid(),f."organizationId",f."outletId",f.id,e."accountId",e.amount
    FROM fixture f CROSS JOIN "LedgerEntry" e WHERE e."journalId" = ${expense.data.id}::uuid`;
  const batchedCsv = await request(`/finance/export?${q}`, undefined, cookie);
  assert.equal(batchedCsv.status, 200);
  assert.equal(batchedCsv.data.count, csv.data.count + 501);
  const exportedIds = (batchedCsv.data.csv as string).split("\r\n")
    .filter((line) => line.includes('"batch-export-check"'))
    .map((line) => line.split(",")[1]);
  assert.equal(exportedIds.length, 501);
  assert.equal(new Set(exportedIds).size, 501);
  assert.deepEqual(exportedIds, [...exportedIds].sort());
  assert.equal(
    (
      await request(
        "/workspaces/members",
        { email: other.email, role: "VIEWER", active: true },
        cookie,
      )
    ).status,
    201,
  );
  assert.equal(
    (await request("/workspaces/switch", { outletId }, other.cookie)).status,
    201,
  );
  assert.equal(
    (await request(`/finance/summary?${q}`, undefined, other.cookie)).status,
    200,
  );
  assert.equal(
    (
      await request(
        "/finance/accounts",
        { name: "Forbidden", type: "CASH" },
        other.cookie,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await request(
        "/workspaces/members",
        { email: other.email, role: "VIEWER", active: false },
        cookie,
      )
    ).status,
    201,
  );
  assert.equal(
    (await request(`/finance/summary?${q}`, undefined, other.cookie)).status,
    401,
  );
  const createBody = {
    name: "Second business",
    outletName: "Second outlet",
    slug: `second-${randomUUID()}`,
    businessType: "SERVICE",
  };
  const workspaceKey = randomUUID();
  const created = await request(
    "/workspaces",
    createBody,
    cookie,
    workspaceKey,
  );
  assert.equal(created.status, 201);
  assert.equal(
    (await request("/workspaces", createBody, cookie, workspaceKey)).data.id,
    created.data.id,
  );
  assert.equal(
    (await request("/workspaces/switch", { outletId: created.data.id }, cookie))
      .status,
    201,
  );
  s = (await request(`/finance/summary?${q}`, undefined, cookie)).data;
  assert.equal(s.accounts.length, 0);
  assert.equal(s.closing, 0);
});

test("finance customization preserves posted history, enforces mapping policy and snapshots receipt identity", async () => {
  const owner = await registerOwner();
  const other = await registerOwner();
  const cookie = owner.cookie;
  const outletId = owner.data.outletId;
  const organizationId = owner.data.organizationId;
  const account = async (name: string, type: string, c = cookie) => {
    const r = await request("/finance/accounts", { name, type }, c);
    assert.equal(r.status, 201, JSON.stringify(r.data));
    return r.data.id as string;
  };
  const patch = (path: string, body: unknown, c = cookie) =>
    request(path, body, c, randomUUID(), "PATCH");
  const cash = await account("Kas utama", "CASH"),
    cash2 = await account("Kas kedua", "CASH"),
    bank = await account("Rekening", "BANK"),
    clearing = await account("Dana QRIS", "CLEARING"),
    spare = await account("Akun kosong", "CASH"),
    foreign = await account("Privat", "CASH", other.cookie);
  assert.equal(
    (
      await patch(`/finance/accounts/${spare}`, {
        name: "Rekening cadangan",
        type: "BANK",
      })
    ).status,
    200,
  );
  assert.equal(
    (await patch(`/finance/accounts/${spare}/status`, { active: false }))
      .status,
    200,
  );
  assert.equal(
    (await patch(`/finance/accounts/${spare}/status`, { active: true })).status,
    200,
  );
  assert.equal(
    (await patch(`/finance/accounts/${foreign}`, { name: "Unauthorized" }))
      .status,
    409,
  );
  const category = await request(
    "/finance/categories",
    { name: "Operasional" },
    cookie,
  );
  assert.equal(category.status, 201);
  const posted = await request(
    "/finance/transactions",
    {
      classification: "OPENING",
      accountId: cash,
      categoryId: category.data.id,
      amount: 1000,
      fee: 0,
      effectiveAt: new Date().toISOString(),
      description: "Saldo awal untuk uji customization",
      reference: "",
    },
    cookie,
  );
  assert.equal(posted.status, 201);
  const entriesBefore = await db.ledgerEntry.findMany({
    where: { journalId: posted.data.id },
    orderBy: { id: "asc" },
  });
  assert.equal(
    (
      await patch(`/finance/accounts/${cash}`, {
        name: "Kas operasional",
        type: "BANK",
      })
    ).status,
    409,
  );
  assert.equal(
    (await patch(`/finance/accounts/${cash}`, { name: "Kas operasional" }))
      .status,
    200,
  );
  assert.equal(
    (
      await patch(`/finance/categories/${category.data.id}`, {
        name: "Biaya usaha",
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await patch(`/finance/categories/${category.data.id}/status`, {
        active: false,
      })
    ).status,
    200,
  );
  assert.equal(
    (await request("/finance/categories", undefined, cookie)).data.length,
    0,
  );
  assert.equal(
    (
      await request(
        "/finance/categories?includeArchived=true",
        undefined,
        cookie,
      )
    ).data[0].active,
    false,
  );
  assert.equal(
    (
      await request(
        "/finance/transactions",
        {
          classification: "INCOME",
          accountId: cash,
          categoryId: category.data.id,
          amount: 1,
          fee: 0,
          effectiveAt: new Date().toISOString(),
          description: "Kategori sudah diarsipkan",
          reference: "",
        },
        cookie,
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await patch(`/finance/categories/${category.data.id}/status`, {
        active: true,
      })
    ).status,
    200,
  );
  assert.deepEqual(
    await db.ledgerEntry.findMany({
      where: { journalId: posted.data.id },
      orderBy: { id: "asc" },
    }),
    entriesBefore,
  );
  const spend = await request(
    "/finance/transactions",
    {
      classification: "EXPENSE",
      accountId: cash,
      amount: 1000,
      fee: 0,
      effectiveAt: new Date().toISOString(),
      description: "Uji koreksi akun arsip",
      reference: "",
    },
    cookie,
  );
  assert.equal(spend.status, 201);
  assert.equal(
    (await patch(`/finance/accounts/${cash}/status`, { active: false })).status,
    200,
  );
  assert.equal(
    (
      await request(
        `/finance/transactions/${spend.data.id}/reverse`,
        { reason: "Koreksi saat akun arsip" },
        cookie,
      )
    ).status,
    409,
  );
  assert.equal(
    (await patch(`/finance/accounts/${cash}/status`, { active: true })).status,
    200,
  );
  assert.equal(
    (
      await request(
        `/finance/transactions/${spend.data.id}/reverse`,
        { reason: "Koreksi setelah aktivasi" },
        cookie,
      )
    ).status,
    201,
  );
  const mapping = (
    method: string,
    accountId: string | null,
    key = randomUUID(),
  ) => request("/finance/payment-accounts", { method, accountId }, cookie, key);
  assert.equal((await mapping("CASH", foreign)).status, 409);
  assert.equal((await mapping("QRIS_MANUAL", bank)).status, 409);
  assert.equal((await mapping("CASH", bank)).status, 409);
  assert.equal((await mapping("TRANSFER_MANUAL", spare)).status, 201);
  assert.equal(
    (await patch(`/finance/accounts/${spare}/status`, { active: false }))
      .status,
    409,
  );
  assert.equal(
    (
      await patch(`/finance/accounts/${spare}`, {
        name: "Cadangan",
        type: "CASH",
      })
    ).status,
    409,
  );
  assert.equal((await mapping("TRANSFER_MANUAL", null)).status, 201);
  assert.equal(
    (await patch(`/finance/accounts/${spare}/status`, { active: false }))
      .status,
    200,
  );
  assert.equal((await mapping("TRANSFER_MANUAL", spare)).status, 409);
  assert.equal(
    (await patch(`/finance/accounts/${spare}/status`, { active: true })).status,
    200,
  );
  const mappingKey = randomUUID();
  assert.equal((await mapping("CASH", cash, mappingKey)).status, 201);
  assert.equal((await mapping("CASH", cash, mappingKey)).status, 201);
  assert.equal(
    await db.audit.count({
      where: {
        outletId,
        action: "finance.payment-account.update",
        reason: { contains: `"after":"${cash}"` },
      },
    }),
    1,
  );
  assert.equal((await mapping("QRIS_MANUAL", clearing)).status, 201);
  assert.equal((await mapping("TRANSFER_MANUAL", bank)).status, 201);
  await assert.rejects(
    db.paymentAccountMapping.create({
      data: {
        organizationId,
        outletId,
        method: "CARD_MANUAL",
        accountId: foreign,
      },
    }),
    { code: "P2003" },
  );
  assert.equal((await mapping("CARD_MANUAL", clearing)).status, 201);
  await db.organization.update({
    where: { id: organizationId },
    data: { modules: ["POS"] },
  });
  await db.outlet.update({
    where: { id: outletId },
    data: {
      paymentMethods: ["CASH", "QRIS_MANUAL", "CARD_MANUAL", "TRANSFER_MANUAL"],
    },
  });
  const catalog = await request("/pos/catalog", undefined, cookie);
  const base = settingsSchema.strip().parse(catalog.data.outlet);
  const receiptSettings = {
    ...base,
    receiptName: "Nama struk pertama",
    receiptHeader: "Cabang utama",
    receiptAddress: "Jalan Uji 123",
    receiptPhone: "021123456",
    receiptEmail: "kasir@example.test",
    receiptWebsite: "https://example.test",
    receiptShowLogo: false,
    paperWidth: "58",
    footer: "Footer pertama",
  };
  assert.equal((await patch("/admin/settings", receiptSettings)).status, 200);
  assert.equal(
    (
      await patch("/admin/settings", {
        ...receiptSettings,
        receiptWebsite: "javascript:alert(1)",
      })
    ).status,
    400,
  );
  const menuCategory = await db.category.create({
    data: { outletId, name: "Produk uji" },
  });
  const item = await db.menuItem.create({
    data: {
      outletId,
      categoryId: menuCategory.id,
      name: "Produk uji",
      price: 100,
    },
  });
  const sale = async (method: string) => {
    const opened = await request("/pos/sessions/takeaway", {}, cookie);
    assert.equal(opened.status, 201);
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
      cookie,
    );
    assert.equal(order.status, 201);
    assert.equal(
      (
        await request(
          `/pos/orders/${order.data.id}/status`,
          { status: "ACCEPTED" },
          cookie,
        )
      ).status,
      201,
    );
    const bill = await request(
      `/pos/sessions/${opened.data.session.id}/bills`,
      {},
      cookie,
    );
    assert.equal(bill.status, 201);
    const paid = await request(
      `/pos/bills/${bill.data.id}/payments`,
      {
        method,
        tendered: method === "CASH" ? 200 : undefined,
        verified: method !== "CASH",
      },
      cookie,
    );
    assert.equal(paid.status, 201, JSON.stringify(paid.data));
    const journal = await db.journal.findUniqueOrThrow({
      where: { sourceId: paid.data.id },
      include: { entries: true },
    });
    return { bill: bill.data, journal };
  };
  const first = await sale("CASH");
  assert.ok(
    first.journal.entries.some(
      (e) => e.accountId === cash && e.amount === 100n,
    ),
  );
  assert.equal(first.bill.outletSnapshot.name, "Nama struk pertama");
  assert.equal(first.bill.outletSnapshot.logoKey, null);
  assert.equal((await mapping("CASH", cash2)).status, 201);
  assert.equal(
    (
      await patch("/admin/settings", {
        ...receiptSettings,
        receiptName: "Nama struk kedua",
        receiptAddress: "Alamat baru",
        footer: "Footer kedua",
        paperWidth: "80",
      })
    ).status,
    200,
  );
  const legacySettings = settingsSchema
    .strip()
    .parse((await request("/pos/catalog", undefined, cookie)).data.outlet);
  for (const key of Object.keys(receiptSettingsSchema.shape))
    Reflect.deleteProperty(legacySettings, key);
  assert.equal((await patch("/admin/settings", legacySettings)).status, 200);
  assert.equal(
    (await request("/pos/catalog", undefined, cookie)).data.outlet.receiptName,
    "Nama struk kedua",
  );
  const second = await sale("CASH");
  assert.ok(
    second.journal.entries.some(
      (e) => e.accountId === cash2 && e.amount === 100n,
    ),
  );
  assert.equal(second.bill.outletSnapshot.name, "Nama struk kedua");
  const qr = await sale("QRIS_MANUAL");
  assert.ok(
    qr.journal.entries.some(
      (e) => e.accountId === clearing && e.amount === 100n,
    ),
  );
  const card = await sale("CARD_MANUAL");
  assert.ok(
    card.journal.entries.some(
      (e) => e.accountId === clearing && e.amount === 100n,
    ),
  );
  const transfer = await sale("TRANSFER_MANUAL");
  assert.ok(
    transfer.journal.entries.some(
      (e) => e.accountId === bank && e.amount === 100n,
    ),
  );
  const printed = await request(
    `/printing/receipt/${first.bill.id}`,
    undefined,
    cookie,
  );
  assert.equal(printed.data.outlet.name, "Nama struk pertama");
  assert.equal(printed.data.outlet.address, "Jalan Uji 123");
  assert.equal(printed.data.outlet.phone, "021123456");
  assert.equal(printed.data.outlet.paperWidth, "58");
  assert.ok(printed.data.outlet.footer.includes("Footer pertama"));
  assert.equal(
    (
      await db.journal.findUniqueOrThrow({
        where: { id: first.journal.id },
        include: { entries: true },
      })
    ).entries.find((e) => e.accountId === cash)?.amount,
    100n,
  );
  const q = `from=${businessDate()}&to=${businessDate()}`;
  const summary = (await request(`/finance/summary?${q}`, undefined, cookie))
    .data;
  assert.equal(summary.available, 1300);
  assert.equal(summary.pending, 200);
  await db.organization.update({
    where: { id: organizationId },
    data: { modules: ["POS", "QR_ORDERING"] },
  });
  const publicCatalog = await request(
    `/public/outlets/${(await db.outlet.findUniqueOrThrow({ where: { id: outletId } })).slug}/menu`,
  );
  assert.equal(publicCatalog.status, 200);
  for (const key of [
    ...Object.keys(receiptSettingsSchema.shape),
    "organizationId",
  ])
    assert.equal(key in publicCatalog.data.outlet, false);
  assert.equal((await mapping("CASH", null)).status, 201);
  const fallback = await sale("CASH");
  const systemCash = await db.financialAccount.findUniqueOrThrow({
    where: { outletId_systemKey: { outletId, systemKey: "POS_CASH" } },
  });
  assert.ok(
    fallback.journal.entries.some(
      (e) => e.accountId === systemCash.id && e.amount === 100n,
    ),
  );
  const raceAccount = await account("Kas race", "CASH");
  const raced = await Promise.all([
    mapping("CASH", raceAccount),
    patch(`/finance/accounts/${raceAccount}/status`, { active: false }),
  ]);
  assert.equal(
    raced.filter((r) => r.status === 200 || r.status === 201).length,
    1,
  );
  const activeMapping = await db.paymentAccountMapping.findUnique({
    where: { outletId_method: { outletId, method: "CASH" } },
    include: { account: true },
  });
  if (activeMapping) assert.equal(activeMapping.account.active, true);
  else {
    assert.equal(raced[0].status, 409);
    assert.equal(
      (
        await db.financialAccount.findUniqueOrThrow({
          where: { id: raceAccount },
        })
      ).active,
      false,
    );
  }
  assert.equal(
    (
      await request(
        "/workspaces/members",
        { email: other.email, role: "VIEWER", active: true },
        cookie,
      )
    ).status,
    201,
  );
  assert.equal(
    (await request("/workspaces/switch", { outletId }, other.cookie)).status,
    201,
  );
  assert.equal(
    (await patch(`/finance/accounts/${cash}`, { name: "Denied" }, other.cookie))
      .status,
    403,
  );
  assert.equal(
    (
      await patch(
        `/finance/categories/${category.data.id}/status`,
        { active: false },
        other.cookie,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await request(
        "/finance/payment-accounts",
        { method: "CASH", accountId: cash },
        other.cookie,
      )
    ).status,
    403,
  );
  assert.equal(
    (await patch("/admin/settings", receiptSettings, other.cookie)).status,
    403,
  );
});
