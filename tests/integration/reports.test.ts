import { ownerFixture } from "../support/accounts";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { Database } from "../../apps/api/src/core/database";
import { businessDate, brandingSchema, defaultHomepage, defaultDashboardLayout } from "../../packages/contracts/src";
import { testDatabaseUrl } from "../support/database";
const db = new Database(testDatabaseUrl());
let server: ChildProcess;
let output = "";
const origin = "http://localhost:3130";
const base = "http://localhost:3131/api/v1";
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
    cacheControl: r.headers.get("cache-control"),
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
      PORT: "3131",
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
test("consolidated cashflow reconciles every selected outlet using one organization and leaves the session unchanged", async () => {
  const owner = await registerOwner(),
    c = owner.cookie,
    a = owner.data.outletId,
    organizationId = owner.data.organizationId;
  const branch = await request(
    "/workspaces/outlets",
    { name: "Branch B", slug: `report-b-${randomUUID()}` },
    c,
  );
  assert.equal(branch.status, 201);
  const b = branch.data.id;
  const hidden = await db.outlet.create({
    data: {
      organizationId,
      name: "SECRET BRANCH",
      slug: `report-hidden-${randomUUID()}`,
    },
  });
  const other = await registerOwner();
  const select = async (id: string) =>
    assert.equal(
      (await request("/workspaces/switch", { outletId: id }, c)).status,
      201,
    );
  const account = async (name: string, type = "CASH") => {
    const r = await request("/finance/accounts", { name, type }, c);
    assert.equal(r.status, 201);
    return r.data.id as string;
  };
  const post = async (
    classification: string,
    accountId: string,
    amount: number,
    extra: object = {},
  ) => {
    const r = await request(
      "/finance/transactions",
      {
        classification,
        accountId,
        amount,
        fee: 0,
        description: "Report fixture",
        reference: "",
        effectiveAt: new Date().toISOString(),
        ...extra,
      },
      c,
    );
    assert.equal(r.status, 201, JSON.stringify(r.data));
  };
  const cashA = await account("Cash A"),
    bankA = await account("HIDDEN BANK A", "BANK");
  await post("OPENING", cashA, 100000);
  await post("INCOME", cashA, 20000);
  await post("EXPENSE", cashA, 5000);
  await post("TRANSFER", cashA, 20000, { targetAccountId: bankA });
  await select(b);
  const cashB = await account("HIDDEN CASH B"),
    bankB = await account("Bank B", "BANK"),
    clearing = await account("HIDDEN CLEARING B", "CLEARING");
  await post("OPENING", cashB, 50000);
  await post("SALES", cashB, 10000);
  await post("SALES", clearing, 100000);
  await post("SETTLEMENT", clearing, 100000, {
    targetAccountId: bankB,
    fee: 500,
  });
  await select(a);
  const q = `from=${businessDate()}&to=${businessDate()}`;
  const options = await request("/finance/consolidated/options", undefined, c);
  assert.equal(options.status, 200);
  assert.deepEqual(
    new Set(options.data.outlets.map((o: { id: string }) => o.id)),
    new Set([a, b]),
  );
  assert.equal(JSON.stringify(options.data).includes("SECRET BRANCH"), false);
  const report = await request(
    `/finance/consolidated?${q}&outlets=${a},${b}`,
    undefined,
    c,
  );
  assert.equal(report.status, 200, JSON.stringify(report.data));
  const t = report.data.totals;
  assert.equal(t.opening, 0);
  assert.equal(t.openingPosted, 150000);
  assert.equal(t.closing, 274500);
  assert.equal(t.inflow, 130000);
  assert.equal(t.outflow, 5500);
  assert.equal(t.net, 124500);
  assert.equal(t.sales, 110000);
  assert.equal(t.scopeMovements, 0);
  assert.equal(
    t.closing,
    t.opening + t.openingPosted + t.net + t.scopeMovements,
  );
  assert.equal(
    report.data.trend.reduce(
      (s: number, d: { inflow: number }) => s + d.inflow,
      0,
    ),
    t.inflow,
  );
  assert.equal(
    report.data.trend.reduce(
      (s: number, d: { outflow: number }) => s + d.outflow,
      0,
    ),
    t.outflow,
  );
  for (const o of report.data.outlets) {
    await select(o.id);
    const single = (await request(`/finance/summary?${q}`, undefined, c)).data;
    for (const key of Object.keys(t)) assert.equal(o.metrics[key], single[key]);
  }
  await select(a);
  assert.equal(
    (
      await request(
        `/finance/consolidated/export?${q}&outlets=${a},${b}`,
        undefined,
        c,
      )
    ).status,
    200,
  );
  assert.equal((await request("/auth/me", undefined, c)).data.outletId, a);
  for (const denied of [hidden.id, other.data.outletId, randomUUID()])
    assert.equal(
      (
        await request(
          `/finance/consolidated?${q}&outlets=${a},${denied}`,
          undefined,
          c,
        )
      ).status,
      403,
    );
  assert.equal(
    (
      await request(
        `/finance/consolidated?${q}&outlets=${a},${a}`,
        undefined,
        c,
      )
    ).status,
    400,
  );
  assert.equal(
    (await request(`/finance/consolidated?${q}&outlets=`, undefined, c)).status,
    400,
  );
  assert.equal(
    (
      await request(
        `/finance/consolidated?from=2025-01-01&to=2026-12-07&outlets=${a}`,
        undefined,
        c,
      )
    ).status,
    409,
  );
  // A second user has different account assignments and export rights in each branch.
  const actor = await registerOwner();
  for (const [outletId, accountId] of [
    [a, cashA],
    [b, bankB],
  ]) {
    await select(outletId);
    await request(
      "/workspaces/members",
      { email: actor.email, role: "VIEWER", active: true },
      c,
    );
    const member = await db.membership.findUniqueOrThrow({
      where: { userId_outletId: { userId: actor.data.id, outletId } },
    });
    const policy = await request(
      `/workspaces/access/${member.id}`,
      {
        revision: 0,
        customPermissions: false,
        permissions: [],
        accountScope: "SELECTED",
        accountIds: [accountId],
      },
      c,
      randomUUID(),
      "PATCH",
    );
    assert.equal(policy.status, 200);
  }
  const login = await request("/auth/login", {
    email: actor.email,
    password: "Flowbase-test-password-2026!",
  });
  const ac = login.cookie;
  await request("/workspaces/switch", { outletId: a }, ac);
  const restricted = await request(
    `/finance/consolidated?${q}&outlets=${a},${b}`,
    undefined,
    ac,
  );
  assert.equal(restricted.status, 200);
  assert.equal(restricted.data.totals.closing, 194500);
  assert.equal(restricted.data.totals.scopeMovements, 79500);
  assert.equal(restricted.data.totals.sales, 0);
  assert.equal(restricted.data.totals.outflow, 5000);
  assert.equal(
    restricted.data.outlets.every(
      (o: { accountScope: string; accountCount: number }) =>
        o.accountScope === "SELECTED" && o.accountCount === 1,
    ),
    true,
  );
  for (const secret of [
    hidden.id,
    actor.data.outletId,
    "HIDDEN",
    bankA,
    cashB,
    clearing,
  ])
    assert.equal(JSON.stringify(restricted.data).includes(secret), false);
  const csv = (
    await request(
      `/finance/consolidated/export?${q}&outlets=${a},${b}`,
      undefined,
      ac,
    )
  ).data.csv;
  assert.match(csv, /Hanya akun ditugaskan/);
  assert.match(csv, /194500/);
  assert.equal(csv.includes("HIDDEN"), false);
  const membership = await db.membership.findUniqueOrThrow({
    where: { userId_outletId: { userId: actor.data.id, outletId: b } },
  });
  assert.equal(
    (
      await request(
        `/workspaces/access/${membership.id}`,
        {
          revision: membership.accessRevision,
          customPermissions: true,
          permissions: ["finance.read"],
          accountScope: "SELECTED",
          accountIds: [bankB],
        },
        c,
        randomUUID(),
        "PATCH",
      )
    ).status,
    200,
  );
  const noExport = await request(
    `/finance/consolidated?${q}&outlets=${a},${b}`,
    undefined,
    ac,
  );
  assert.equal(noExport.status, 200);
  assert.equal(noExport.data.canExport, false);
  assert.equal(
    (
      await request(
        `/finance/consolidated/export?${q}&outlets=${a},${b}`,
        undefined,
        ac,
      )
    ).status,
    403,
  );
  await request(
    "/workspaces/members",
    { email: actor.email, role: "VIEWER", active: false },
    c,
  );
  assert.equal(
    (
      await request(
        `/finance/consolidated?${q}&outlets=${a},${b}`,
        undefined,
        ac,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await request(
        `/finance/consolidated/export?${q}&outlets=${a},${b}`,
        undefined,
        ac,
      )
    ).status,
    403,
  );
  assert.deepEqual(
    (
      await request("/finance/consolidated/options", undefined, ac)
    ).data.outlets.map((o: { id: string }) => o.id),
    [a],
  );
  assert.equal((await request("/auth/me", undefined, ac)).data.outletId, a);
  if (process.env.FINANCE_LOAD_PROBE === "1") {
    for (const outletId of [a, b]) {
      const journal = await db.journal.findFirstOrThrow({
        where: { outletId, classification: outletId === b ? "SALES" : "INCOME" },
        select: { id: true },
      });
      await db.$executeRaw`
        WITH fixture AS (
          INSERT INTO "Journal" (id,"organizationId","outletId",classification,description,"effectiveAt","createdBy")
          SELECT gen_random_uuid(),j."organizationId",j."outletId",j.classification,
            'Load probe',j."effectiveAt",j."createdBy"
          FROM "Journal" j CROSS JOIN generate_series(1,9500)
          WHERE j.id = ${journal.id}::uuid
          RETURNING id,"organizationId","outletId"
        )
        INSERT INTO "LedgerEntry" (id,"organizationId","outletId","journalId","accountId",amount)
        SELECT gen_random_uuid(),f."organizationId",f."outletId",f.id,e."accountId",e.amount
        FROM fixture f CROSS JOIN "LedgerEntry" e WHERE e."journalId" = ${journal.id}::uuid`;
    }
    await select(a);
    const outputStart = output.length;
    const baseline = await request(`/finance/summary?${q}`, undefined, c);
    assert.equal(baseline.status, 200);
    const paths = [
      `/finance/transactions?${q}&page=180`,
      `/finance/consolidated?${q}&outlets=${a},${b}`,
      ...Array<string>(3).fill(`/finance/export?${q}`),
    ];
    const results = await Promise.all(paths.map(async (path) => {
      const started = performance.now();
      const result = await request(path, undefined, c);
      return { path: path.split("?")[0], status: result.status, durationMs: Math.round(performance.now() - started), data: result.data };
    }));
    console.info("FINANCE_LOAD_PROBE", JSON.stringify({
      requests: results.map(({ path, status, durationMs }) => ({ path, status, durationMs })),
      samples: output.slice(outputStart).split(/\r?\n/)
        .filter((line) => line.startsWith('{"event":"api.performance",'))
        .map((line) => { const { route, rssMiB } = JSON.parse(line); return { route, rssMiB }; }),
    }));
    for (const { path, status } of results) {
      assert.equal(status, 200, path + "\n" + output.slice(outputStart));
    }
    assert.equal(results[0].data.items.length, 50);
    const firstOutlet = results[1].data.outlets.find((outlet: { id: string }) => outlet.id === a);
    assert.equal(firstOutlet.metrics.closing, baseline.data.closing);
    for (const row of results.slice(2)) assert.ok(row.data.count >= 9500);
  }
});


test("storefront drafts, atomic publications and restore remain tenant scoped and reject stale/foreign references", async () => {
  const owner = await registerOwner(), other = await registerOwner();
  const c = owner.cookie;
  const business = brandingSchema.strip().parse(owner.data.organization);
  business.modules = ["STOREFRONT"];
  assert.equal((await request("/workspaces/settings", business, c, randomUUID(), "PATCH")).status, 200);
  const outlet = await db.outlet.findUniqueOrThrow({ where: { id: owner.data.outletId } });
  const publicPath = `/public/outlets/${outlet.slug}/menu`;
  const original = await request(publicPath);
  assert.equal(original.status, 200);
  assert.equal(original.cacheControl, "no-store");
  assert.equal(original.data.orderingEnabled, false);
  assert.equal((await request("/pos/orders", undefined, c)).status, 403);
  assert.equal((await request(`/public/outlets/${outlet.slug}/visit`, {})).status, 403);
  assert.equal((await request("/storefront", undefined, other.cookie)).status, 403);
  const config = defaultHomepage();
  config.sections.find(s => s.type === "hero")!.title = "DRAFT PRIVATE TITLE";
  assert.equal((await request("/storefront", { action: "save", revision: 0, config }, c)).status, 201);
  assert.equal((await request(publicPath)).data.homepage.sections.find((s: { type: string }) => s.type === "hero").title, "");
  const concurrent = await Promise.all([1, 2].map(() => request("/storefront", { action: "publish", revision: 1 }, c)));
  assert.deepEqual(concurrent.map(r => r.status).sort(), [201, 409]);
  const published = await request(publicPath);
  assert.equal(published.data.homepage.sections.find((s: { type: string }) => s.type === "hero").title, "DRAFT PRIVATE TITLE");
  assert.equal(JSON.stringify(published.data).includes('"draft"'), false);
  assert.equal((await request("/storefront", undefined, c)).data.canRestore, true);
  assert.equal((await request("/storefront", { action: "reset", revision: 2 }, c)).status, 201);
  assert.equal((await request(publicPath)).data.homepage.sections.find((s: { type: string }) => s.type === "hero").title, "DRAFT PRIVATE TITLE");
  assert.equal((await request("/storefront", { action: "restore", revision: 3 }, c)).status, 201);
  assert.equal((await request(publicPath)).data.homepage.sections.find((s: { type: string }) => s.type === "hero").title, "");
  config.sections.find(s => s.type === "hero")!.imageKey = "foreign.webp";
  await db.audit.create({ data: { outletId: other.data.outletId, actorId: other.data.id, action: "image.upload", entityId: "foreign.webp" } });
  assert.equal((await request("/storefront", { action: "save", revision: 4, config }, c)).status, 409);
  config.sections.find(s => s.type === "hero")!.imageKey = null;
  const foreignCategory = await db.category.create({ data: { outletId: other.data.outletId, name: "Foreign" } });
  const foreign = await db.menuItem.create({ data: { outletId: other.data.outletId, categoryId: foreignCategory.id, name: "Foreign product", price: 100 } });
  config.sections.find(s => s.type === "featured")!.productIds = [foreign.id];
  assert.equal((await request("/storefront", { action: "save", revision: 4, config }, c)).status, 409);
  assert.equal(await db.homepage.count({ where: { organizationId: other.data.organizationId } }), 0);
  const ownCategory = await db.category.create({ data: { outletId: owner.data.outletId, name: "Own" } });
  const ownProduct = await db.menuItem.create({ data: { outletId: owner.data.outletId, categoryId: ownCategory.id, name: "Main outlet only", price: 100 } });
  config.sections.find(s => s.type === "featured")!.productIds = [ownProduct.id];
  assert.equal((await request("/storefront", { action: "publish", revision: 4, config }, c)).status, 201);
  const branch = await db.outlet.create({ data: { organizationId: owner.data.organizationId, name: "Branch", slug: `homepage-branch-${randomUUID()}` } });
  const branchPage = await request(`/public/outlets/${branch.slug}/menu`);
  assert.equal(branchPage.status, 200);
  assert.deepEqual(branchPage.data.homepage.sections.find((s: { type: string }) => s.type === "featured").productIds, []);
  assert.equal(JSON.stringify(branchPage.data).includes(ownProduct.id), false);
  const layout = defaultDashboardLayout().reverse(); layout[0].visible = false;
  assert.equal((await request("/workspaces/dashboard", layout, c, randomUUID(), "PATCH")).status, 200);
  assert.deepEqual((await request("/auth/me", undefined, c)).data.dashboardLayout, layout);
  assert.deepEqual((await request("/auth/me", undefined, other.cookie)).data.dashboardLayout, defaultDashboardLayout());
  await db.membership.update({ where: { userId_outletId: { userId: owner.data.id, outletId: owner.data.outletId } }, data: { role: "VIEWER" } });
  assert.equal((await request("/storefront", { action: "publish", revision: 4 }, c)).status, 403);
});

test("active cashier queue includes old pending orders ahead of newer completed orders and supports bounded pages", async () => {
  const owner = await registerOwner();
  const business = brandingSchema.strip().parse(owner.data.organization); business.modules = ["POS"];
  await request("/workspaces/settings", business, owner.cookie, randomUUID(), "PATCH");
  const session = await request("/pos/sessions/takeaway", {}, owner.cookie);
  assert.equal(session.status, 201);
  const old = await db.order.create({ data: { outletId: owner.data.outletId, sessionId: session.data.session.id, number: randomUUID(), publicToken: randomUUID(), subtotal: 0, createdAt: new Date("2026-01-01T00:00:00Z") } });
  await db.order.createMany({ data: Array.from({ length: 201 }, () => ({ outletId: owner.data.outletId, sessionId: session.data.session.id, number: randomUUID(), publicToken: randomUUID(), subtotal: 0, status: "SERVED" })) });
  const active = await request("/pos/orders?filter=active&page=1", undefined, owner.cookie);
  assert.equal(active.status, 200); assert.deepEqual(active.data.map((o: { id: string }) => o.id), [old.id]);
  assert.equal((await request("/pos/orders?filter=all&page=1", undefined, owner.cookie)).data.length, 200);
  assert.equal((await request("/pos/orders?filter=all&page=2", undefined, owner.cookie)).data.length, 2);
  assert.equal((await request("/pos/orders?filter=active&page=0", undefined, owner.cookie)).status, 400);
});
