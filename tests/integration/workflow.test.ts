import { connectSocket, waitUntil } from "../support/socket";
import { businessDate } from "../../packages/contracts/src";
import { testDatabaseUrl } from "../support/database";
import { io } from "socket.io-client";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, ChildProcess } from "node:child_process";
import { createInterface } from "node:readline";
import { randomUUID, createHash } from "node:crypto";
import { Database } from "../../apps/api/src/core/database";
import argon2 from "argon2";
const databaseUrl = testDatabaseUrl();
const db = new Database(databaseUrl);
const origin = "http://localhost:3100";
const base = "http://localhost:3101/api/v1";
let server: ChildProcess;
let staffCookie = "";
let kitchenCookie = "";
let outletId = "";
let tableId = "";
let tableToken = "";
let menuId = "";
let categoryId = "";
let otherItemId = "";
let foreignSessionId = "";
let guestA = "";
let guestB = "";
let sessionId = "";
const email = `owner-${randomUUID()}@test.local`;
const password = randomUUID() + randomUUID();
async function request(
  path: string,
  body?: unknown,
  cookie = "",
  key?: string,
  method?: string,
) {
  const response = await fetch(base + path, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    headers: {
      Origin: origin,
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  return {
    status: response.status,
    data,
    cookie: response.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; "),
  };
}
const command = (
  path: string,
  body: unknown = {},
  cookie = staffCookie,
  key = randomUUID(),
) => request(path, body, cookie, key);
const input = () => ({
  items: [
    {
      menuItemId: menuId,
      quantity: 2,
      modifierOptionIds: [],
      note: "Tanpa saus <script>alert(1)</script>",
      expectedCatalogVersion: 1,
      expectedUnitPriceMinor: 25000,
    },
  ],
});
before(async () => {
  const organization = await db.organization.create({
    data: { name: "Integration test" },
  });
  const outlet = await db.outlet.create({
    data: {
      organizationId: organization.id,
      slug: `test-${randomUUID()}`,
      name: "Test Cafe",
      convenienceMode: false,
      serviceBps: 500,
      taxBps: 1000,
    },
  });
  outletId = outlet.id;
  const hash = await argon2.hash(password);
  await db.user.create({
    data: {
      outletId,
      email,
      passwordHash: hash,
      name: "Test Owner",
      role: "OWNER",
    },
  });
  await db.user.create({
    data: {
      outletId,
      email: `k-${email}`,
      passwordHash: hash,
      name: "Test Kitchen",
      role: "KITCHEN",
    },
  });
  const category = await db.category.create({
    data: { outletId, name: "Test" },
  });
  categoryId = category.id;
  menuId = (
    await db.menuItem.create({
      data: { outletId, categoryId, name: "Test Croissant", price: 25000 },
    })
  ).id;
  const table = await db.diningTable.create({
    data: { outletId, label: "01", token: randomUUID() + randomUUID() },
  });
  tableId = table.id;
  tableToken = table.token;
  const foreign = await db.outlet.create({
    data: {
      organizationId: organization.id,
      slug: `other-${randomUUID()}`,
      name: "Other",
    },
  });
  const fc = await db.category.create({
    data: { outletId: foreign.id, name: "Other" },
  });
  otherItemId = (
    await db.menuItem.create({
      data: {
        outletId: foreign.id,
        categoryId: fc.id,
        name: "Other",
        price: 25000,
      },
    })
  ).id;
  const ft = await db.diningTable.create({
    data: { outletId: foreign.id, label: "01", token: randomUUID() },
  });
  foreignSessionId = (
    await db.diningSession.create({
      data: {
        outletId: foreign.id,
        tableId: ft.id,
        openedBy: randomUUID(),
        joinCodeHash: "not-joinable",
        joinExpiresAt: new Date(Date.now() + 3600000),
      },
    })
  ).id;
  server = spawn(process.execPath, ["apps/api/dist/apps/api/src/main.js"], {
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
      APP_ORIGIN: origin,
      PORT: "3101",
      NODE_ENV: "test",
    },
    stdio: "pipe",
  });
  let output = "";
  server.stdout?.on("data", (c) => {
    output += String(c);
  });
  if (server.stdout && Number(process.env.API_PERFORMANCE_SAMPLE_RATE) > 0) {
    createInterface({ input: server.stdout }).on("line", (line) => {
      if (/^\{"event":"(?:api|outbox)\.performance",/.test(line)) console.info(line);
    });
  }
  server.stderr?.on("data", (c) => {
    output += String(c);
  });
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + "/health/ready")).ok) break;
    } catch {
      /* wait for API readiness */
    }
    await new Promise((r) => setTimeout(r, 100));
    if (i === 99) throw new Error(output);
  }
  const login = await command("/auth/login", { email, password }, "");
  assert.equal(login.status, 201);
  staffCookie = login.cookie;
  kitchenCookie = (
    await command("/auth/login", { email: `k-${email}`, password }, "")
  ).cookie;
});
after(async () => {
  server?.kill();
  await db.$disconnect();
});
test("HTTP + PostgreSQL complete workflow, authorization and transaction races", async (t) => {
  await t.test(
    "public GET does not create sessions; invalid QR fails",
    async () => {
      const outlet = await db.outlet.findUniqueOrThrow({
        where: { id: outletId },
      });
      const before = await db.diningSession.count({ where: { tableId } });
      assert.equal(
        (
          await request(
            `/public/outlets/${outlet.slug}/tables/${tableToken}/menu`,
          )
        ).status,
        200,
      );
      assert.equal(
        await db.diningSession.count({ where: { tableId } }),
        before,
      );
      assert.equal(
        (await request(`/public/outlets/${outlet.slug}/tables/notvalid/menu`))
          .status,
        404,
      );
    },
  );
  await t.test(
    "concurrent table open creates only one active session",
    async () => {
      const results = await Promise.all([
        command(`/pos/tables/${tableId}/sessions`),
        command(`/pos/tables/${tableId}/sessions`),
      ]);
      const opened = results.find((r) => r.status === 201)!;
      assert.ok(opened);
      assert.equal(results.filter((r) => r.status === 201).length, 1);
      sessionId = opened.data.session.id;
      guestA = (
        await command(
          "/public/sessions/join",
          { tableToken, code: opened.data.code },
          "",
        )
      ).cookie;
      guestB = (
        await command(
          "/public/sessions/join",
          { tableToken, code: opened.data.code },
          "",
        )
      ).cookie;
      assert.ok(guestA && guestB && guestA !== guestB);
    },
  );
  await t.test("RBAC and CSRF reject unauthorized access", async () => {
    assert.equal((await request("/pos/orders", undefined, guestA)).status, 401);
    assert.equal(
      (
        await request(
          "/admin/reports/sales?from=2026-01-01&to=2027-01-01",
          undefined,
          kitchenCookie,
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await request(
          `/pos/sessions/${foreignSessionId}`,
          undefined,
          staffCookie,
        )
      ).status,
      404,
    );
    const res = await fetch(base + "/auth/logout", {
      method: "POST",
      headers: { Cookie: staffCookie },
    });
    assert.equal(res.status, 403);
  });
  await t.test(
    "server rejects manipulated and cross-outlet prices",
    async () => {
      const bad = input();
      bad.items[0].expectedUnitPriceMinor = 1;
      assert.equal((await command("/public/orders", bad, guestA)).status, 409);
      bad.items[0].menuItemId = otherItemId;
      assert.equal((await command("/public/orders", bad, guestA)).status, 409);
    },
  );
  let orderId = "",
    orderToken = "",
    ticketId = "";
  await t.test(
    "simultaneous order retries create exactly one order; guests isolated",
    async () => {
      const key = randomUUID();
      const body = input();
      const replies = await Promise.all(
        Array.from({ length: 8 }, () =>
          command("/public/orders", body, guestA, key),
        ),
      );
      assert.ok(
        replies.every((r) => r.status === 201),
        JSON.stringify(replies),
      );
      assert.equal(new Set(replies.map((r) => r.data.id)).size, 1);
      orderId = replies[0].data.id;
      orderToken = replies[0].data.publicToken;
      assert.equal(
        (await request(`/public/orders/${orderToken}`, undefined, guestB))
          .status,
        404,
      );
      assert.deepEqual(
        (await request("/public/orders", undefined, guestB)).data,
        [],
      );
      const changed = input();
      changed.items[0].quantity = 1;
      assert.equal(
        (await command("/public/orders", changed, guestA, key)).status,
        409,
      );
    },
  );
  await t.test(
    "pending order blocks bill; accepted order creates exactly one KOT",
    async () => {
      assert.equal(
        (await command(`/pos/sessions/${sessionId}/bills`)).status,
        409,
      );
      const key = randomUUID();
      const accepted = await Promise.all([
        command(
          `/pos/orders/${orderId}/status`,
          { status: "ACCEPTED" },
          staffCookie,
          key,
        ),
        command(
          `/pos/orders/${orderId}/status`,
          { status: "ACCEPTED" },
          staffCookie,
          key,
        ),
      ]);
      assert.ok(accepted.every((r) => r.status === 201));
      ticketId = accepted[0].data.ticket.id;
      assert.equal(await db.ticket.count({ where: { orderId } }), 1);
      const document = await request(
        `/printing/kot/${ticketId}`,
        undefined,
        staffCookie,
      );
      assert.equal(document.status, 200);
      assert.ok(!JSON.stringify(document.data).includes("unitPrice"));
      assert.ok(
        !JSON.stringify(
          (await request("/kitchen", undefined, kitchenCookie)).data,
        ).includes("subtotal"),
      );
      assert.equal(
        (await command(`/pos/orders/${orderId}/status`, { status: "SERVED" }))
          .status,
        409,
      );
    },
  );
  let billId = "";
  await t.test(
    "bill snapshot freezes charges and void invalidates old bill",
    async () => {
      const first = await command(`/pos/sessions/${sessionId}/bills`);
      assert.equal(first.status, 201);
      assert.equal(first.data.total, 57750);
      assert.equal(
        (await command("/public/orders", input(), guestA)).status,
        409,
      );
      assert.equal(
        (
          await command(`/pos/bills/${first.data.id}/void`, {
            reason: "Add order review",
          })
        ).status,
        201,
      );
      assert.equal(
        (
          await command(`/pos/bills/${first.data.id}/payments`, {
            method: "CASH",
            tendered: 60000,
          })
        ).status,
        409,
      );
      const second = await command(`/pos/sessions/${sessionId}/bills`);
      assert.equal(second.data.version, 2);
      billId = second.data.id;
    },
  );
  await t.test(
    "manual noncash requires verification; cash rejects insufficient tender",
    async () => {
      assert.equal(
        (
          await command(`/pos/bills/${billId}/payments`, {
            method: "QRIS_MANUAL",
            verified: false,
          })
        ).status,
        409,
      );
      assert.equal(
        (
          await command(`/pos/bills/${billId}/payments`, {
            method: "CASH",
            tendered: 100,
          })
        ).status,
        409,
      );
    },
  );
  await t.test(
    "concurrent payments with distinct keys settle only once",
    async () => {
      const payments = await Promise.all(
        Array.from({ length: 8 }, () =>
          command(`/pos/bills/${billId}/payments`, {
            method: "CASH",
            tendered: 60000,
          }),
        ),
      );
      assert.equal(payments.filter((p) => p.status === 201).length, 1);
      assert.equal(await db.payment.count({ where: { billId } }), 1);
      assert.equal(payments.find((p) => p.status === 201)!.data.change, 2250);
    },
  );
  await t.test(
    "early payment preserves fulfillment; normal closure blocked until served",
    async () => {
      assert.equal(
        (await command(`/pos/sessions/${sessionId}/close`)).status,
        409,
      );
      for (const status of ["PREPARING", "READY", "SERVED"])
        assert.equal(
          (
            await command(
              `/kitchen/${orderId}/status`,
              { status },
              kitchenCookie,
            )
          ).status,
          201,
        );
      assert.equal(
        (await command(`/pos/sessions/${sessionId}/close`)).status,
        201,
      );
      assert.equal(
        (await command("/public/orders", input(), guestA)).status,
        409,
      );
      assert.equal(
        (await request(`/public/orders/${orderToken}`, undefined, guestA))
          .status,
        200,
      );
    },
  );
  await t.test(
    "historical prices immutable; print outcomes audited; settled report once",
    async () => {
      await db.menuItem.update({
        where: { id: menuId },
        data: { price: 99999, version: 2 },
      });
      const receipt = await request(
        `/printing/receipt/${billId}`,
        undefined,
        staffCookie,
      );
      assert.equal(receipt.data.total, 57750);
      assert.equal(receipt.data.lines[0].unitPrice, 25000);
      const attempt = await command(`/printing/receipt/${billId}/attempts`);
      assert.equal(attempt.data.status, "REQUESTED");
      assert.equal(
        (
          await request(
            `/printing/attempts/${attempt.data.id}`,
            { status: "CONFIRMED" },
            staffCookie,
            undefined,
            "PATCH",
          )
        ).status,
        200,
      );
      const date = businessDate();
      const report = await request(
        `/admin/reports/sales?from=${date}&to=${date}`,
        undefined,
        staffCookie,
      );
      assert.equal(report.data.total, 57750);
      assert.equal(report.data.transactions, 1);
      assert.ok(
        await db.audit.count({
          where: { outletId, action: "payment.succeeded" },
        }),
      );
    },
  );
  async function fresh() {
    const table = await command("/admin/tables", {
      label: "T-" + randomUUID().slice(0, 8),
    });
    assert.equal(table.status, 201);
    const opened = await command("/pos/tables/" + table.data.id + "/sessions");
    const join = await command(
      "/public/sessions/join",
      { tableToken: table.data.token, code: opened.data.code },
      "",
    );
    return {
      session: opened.data.session.id,
      token: table.data.token,
      cookie: join.cookie,
    };
  }
  function currentInput() {
    const body = input();
    body.items[0].expectedCatalogVersion = 2;
    body.items[0].expectedUnitPriceMinor = 99999;
    return body;
  }
  await t.test(
    "add-on and cancellation tickets keep immutable kitchen snapshots",
    async () => {
      const f = await fresh();
      const initial = await command("/public/orders", currentInput(), f.cookie);
      const accepted = await command(
        "/pos/orders/" + initial.data.id + "/status",
        { status: "ACCEPTED" },
      );
      assert.equal(accepted.status, 201);
      const addon = await command("/pos/orders", {
        ...currentInput(),
        sessionId: f.session,
      });
      const addonAccepted = await command(
        "/pos/orders/" + addon.data.id + "/status",
        { status: "ACCEPTED" },
      );
      assert.equal(addonAccepted.data.ticket.kind, "ADD_ON");
      await db.outlet.update({
        where: { id: outletId },
        data: { name: "Changed name" },
      });
      const original = await request(
        "/printing/kot/" + accepted.data.ticket.id,
        undefined,
        staffCookie,
      );
      assert.equal(original.data.outlet.name, "Test Cafe");
      await db.outlet.update({
        where: { id: outletId },
        data: { name: "Test Cafe" },
      });
      const cancelled = await command(
        "/pos/orders/" + addon.data.id + "/status",
        { status: "CANCELLED", reason: "Kitchen correction" },
      );
      assert.equal(cancelled.status, 201);
      assert.ok(cancelled.data.correctionTicket);
      const correction = await request(
        "/printing/kot/" + cancelled.data.correctionTicket.id,
        undefined,
        staffCookie,
      );
      assert.equal(correction.data.kind, "CANCELLATION");
      assert.equal(correction.data.reason, "Kitchen correction");
      assert.ok(!JSON.stringify(correction.data).includes("unitPrice"));
    },
  );
  await t.test(
    "bill issue versus new order and void versus payment preserve invariants",
    async () => {
      const f = await fresh();
      const first = await command("/public/orders", currentInput(), f.cookie);
      await command("/pos/orders/" + first.data.id + "/status", {
        status: "ACCEPTED",
      });
      const [bill, order] = await Promise.all([
        command("/pos/sessions/" + f.session + "/bills"),
        command("/public/orders", currentInput(), f.cookie),
      ]);
      assert.equal([bill, order].filter((r) => r.status === 201).length, 1);
      let active = bill;
      if (order.status === 201) {
        await command("/pos/orders/" + order.data.id + "/status", {
          status: "ACCEPTED",
        });
        active = await command("/pos/sessions/" + f.session + "/bills");
      }
      const [voided, paid] = await Promise.all([
        command("/pos/bills/" + active.data.id + "/void", {
          reason: "Concurrent review",
        }),
        command("/pos/bills/" + active.data.id + "/payments", {
          method: "QRIS_MANUAL",
          verified: true,
          reference: "test-only",
        }),
      ]);
      assert.equal([voided, paid].filter((r) => r.status === 201).length, 1);
      const stored = await db.bill.findUniqueOrThrow({
        where: { id: active.data.id },
        include: { payment: true },
      });
      assert.equal(!!stored.payment, stored.status === "PAID");
    },
  );
  await t.test(
    "last owner and invalid image content are protected",
    async () => {
      const owner = await db.user.findUniqueOrThrow({ where: { email } });
      assert.equal(
        (
          await request(
            "/admin/staff/" + owner.id,
            {},
            staffCookie,
            undefined,
            "DELETE",
          )
        ).status,
        409,
      );
      const form = new FormData();
      form.set(
        "image",
        new Blob(['<svg onload="alert(1)"></svg>'], { type: "image/png" }),
        "fake.png",
      );
      const res = await fetch(base + "/admin/uploads", {
        method: "POST",
        headers: { Cookie: staffCookie, Origin: origin },
        body: form,
      });
      assert.equal(res.status, 400);
    },
  );
  await t.test(
    "one store entry selects only active local tables without exposing tokens",
    async () => {
      const outlet = await db.outlet.findUniqueOrThrow({
        where: { id: outletId },
      });
      const created = await command("/admin/tables", {
        label: "PICK-" + randomUUID().slice(0, 8),
      });
      const table = created.data;
      const archived = await db.diningTable.create({
        data: {
          outletId,
          label: "ARCH-" + randomUUID(),
          token: randomUUID(),
          active: false,
        },
      });
      const catalog = await request(`/public/outlets/${outlet.slug}/menu`);
      assert.ok(
        catalog.data.tables.some(
          (option: { id: string }) => option.id === table.id,
        ),
      );
      assert.ok(
        !catalog.data.tables.some(
          (option: { id: string }) => option.id === archived.id,
        ),
      );
      for (const option of catalog.data.tables)
        assert.deepEqual(Object.keys(option).sort(), ["id", "label"]);
      const selectedPath = `/public/outlets/${outlet.slug}/menu?table=${encodeURIComponent(table.label)}`;
      const selected = await request(selectedPath);
      assert.equal(selected.data.table.id, table.id);
      assert.equal(
        await db.diningSession.count({ where: { tableId: table.id } }),
        0,
      );
      assert.equal(
        (await request(`/public/outlets/${outlet.slug}/menu?table=not-a-table`))
          .status,
        404,
      );
      const foreign = await db.diningSession.findUniqueOrThrow({
        where: { id: foreignSessionId },
      });
      assert.equal(
        (
          await command(
            `/public/outlets/${outlet.slug}/tables/${foreign.tableId}/join`,
            {},
            "",
          )
        ).status,
        404,
      );
      assert.equal(
        (
          await command(
            `/public/outlets/${outlet.slug}/tables/${archived.id}/join`,
            {},
            "",
          )
        ).status,
        404,
      );
      const joinPath = `/public/outlets/${outlet.slug}/tables/${table.id}/join`;
      assert.equal((await command(joinPath, {}, "")).status, 401);
      const opening = await command(`/pos/tables/${table.id}/sessions`);
      const joined = await command(joinPath, { code: opening.data.code }, "");
      assert.equal(joined.status, 201);
      assert.equal(
        (await request(selectedPath, undefined, joined.cookie)).data.joined,
        true,
      );
      assert.equal(
        (
          await request(
            `/public/outlets/${outlet.slug}/menu`,
            undefined,
            joined.cookie,
          )
        ).data.joined,
        false,
      );
      const legacy = await command(
        "/public/sessions/join",
        { tableToken: table.token, code: opening.data.code },
        joined.cookie,
      );
      assert.equal(legacy.data.sessionId, joined.data.sessionId);
      await command(`/pos/sessions/${opening.data.session.id}/close`, {
        reason: "Selesai uji pilihan meja",
      });
      await request(
        `/admin/tables/${table.id}`,
        {},
        staffCookie,
        undefined,
        "DELETE",
      );
    },
  );
  await t.test(
    "convenience mode is explicit and GET never opens a session",
    async () => {
      const outlet = await db.outlet.findUniqueOrThrow({
        where: { id: outletId },
      });
      const table = await command("/admin/tables", {
        label: "AUTO-" + randomUUID().slice(0, 8),
      });
      assert.equal(
        (
          await command(
            `/public/outlets/${outlet.slug}/tables/${table.data.id}/join`,
            {},
            "",
          )
        ).status,
        401,
      );
      await db.outlet.update({
        where: { id: outletId },
        data: { convenienceMode: true },
      });
      await request(
        "/public/outlets/" +
          outlet.slug +
          "/tables/" +
          table.data.token +
          "/menu",
      );
      assert.equal(
        await db.diningSession.count({ where: { tableId: table.data.id } }),
        0,
      );
      assert.equal(
        (
          await command(
            `/public/outlets/${outlet.slug}/tables/${table.data.id}/join`,
            {},
            "",
          )
        ).status,
        201,
      );
      assert.equal(
        await db.diningSession.count({ where: { tableId: table.data.id } }),
        1,
      );
      await db.outlet.update({
        where: { id: outletId },
        data: { convenienceMode: false },
      });
    },
  );

  await t.test(
    "tableless shop supports isolated takeaway, payment and direct handover",
    async () => {
      const parent = await db.outlet.findUniqueOrThrow({
        where: { id: outletId },
      });
      const owner = await db.user.findUniqueOrThrow({ where: { email } });
      const shop = await db.outlet.create({
        data: {
          organizationId: parent.organizationId,
          name: "No tables bakery",
          slug: "bakery-" + randomUUID(),
        },
      });
      const address = "takeaway-" + email;
      await db.user.create({
        data: {
          outletId: shop.id,
          email: address,
          name: "Cashier",
          role: "CASHIER",
          passwordHash: owner.passwordHash,
        },
      });
      const category = await db.category.create({
        data: { outletId: shop.id, name: "Bread" },
      });
      const item = await db.menuItem.create({
        data: {
          outletId: shop.id,
          categoryId: category.id,
          name: "Bread",
          price: 9000,
        },
      });
      assert.equal(shop.convenienceMode, true);
      const catalog = await request(`/public/outlets/${shop.slug}/menu`);
      assert.equal(catalog.status, 200);
      assert.equal(
        await db.diningSession.count({ where: { outletId: shop.id } }),
        0,
      );
      const visitorA = await command(
        `/public/outlets/${shop.slug}/visit`,
        {},
        "",
      );
      const visitorB = await command(
        `/public/outlets/${shop.slug}/visit`,
        {},
        "",
      );
      assert.equal(visitorA.status, 201);
      assert.notEqual(visitorA.data.sessionId, visitorB.data.sessionId);
      assert.notEqual(visitorA.cookie, visitorB.cookie);
      const reused = await command(
        `/public/outlets/${shop.slug}/visit`,
        {},
        visitorA.cookie,
      );
      assert.equal(reused.data.sessionId, visitorA.data.sessionId);
      const body = {
        items: [
          {
            menuItemId: item.id,
            quantity: 1,
            modifierOptionIds: [],
            note: "",
            expectedCatalogVersion: 1,
            expectedUnitPriceMinor: 9000,
          },
        ],
      };
      const key = randomUUID();
      assert.equal(
        (
          await command(
            "/public/orders",
            { ...body, sessionId: visitorB.data.sessionId },
            visitorA.cookie,
          )
        ).status,
        409,
      );
      const order = await command("/public/orders", body, visitorA.cookie, key);
      assert.equal(order.status, 201);
      assert.equal(
        (await command("/public/orders", body, visitorA.cookie, key)).data.id,
        order.data.id,
      );
      assert.equal(
        (
          await request(
            `/public/orders/${order.data.publicToken}`,
            undefined,
            visitorB.cookie,
          )
        ).status,
        404,
      );
      assert.equal(
        (
          await request(
            `/pos/sessions/${order.data.sessionId}`,
            undefined,
            staffCookie,
          )
        ).status,
        404,
      );
      const cashier = (
        await command("/auth/login", { email: address, password }, "")
      ).cookie;
      const change = (status: string, retryKey = randomUUID()) =>
        command(
          `/pos/orders/${order.data.id}/status`,
          { status },
          cashier,
          retryKey,
        );
      assert.equal((await change("SERVED")).status, 409);
      assert.equal((await change("ACCEPTED")).status, 201);
      assert.equal((await change("SERVED")).status, 409);
      const bill = await command(
        `/pos/sessions/${order.data.sessionId}/bills`,
        {},
        cashier,
      );
      assert.equal(bill.status, 201);
      assert.equal(bill.data.outletSnapshot.table, null);
      assert.equal(
        (
          await command(
            `/pos/bills/${bill.data.id}/payments`,
            { method: "CASH", tendered: 9000 },
            cashier,
          )
        ).status,
        201,
      );
      const handedKey = randomUUID();
      const kitchenEmail = "kitchen-" + address;
      await db.user.create({
        data: {
          outletId: shop.id,
          email: kitchenEmail,
          name: "Kitchen",
          role: "KITCHEN",
          passwordHash: owner.passwordHash,
        },
      });
      const shopKitchen = (
        await command("/auth/login", { email: kitchenEmail, password }, "")
      ).cookie;
      assert.equal(
        (
          await command(
            `/kitchen/${order.data.id}/status`,
            { status: "SERVED" },
            shopKitchen,
          )
        ).status,
        409,
      );
      assert.equal((await change("SERVED", handedKey)).status, 201);
      assert.equal((await change("SERVED", handedKey)).status, 201);
      const sale = (
        await request(
          `/pos/sessions/${order.data.sessionId}`,
          undefined,
          cashier,
        )
      ).data;
      assert.equal(sale.tableId, null);
      assert.equal(sale.table, null);
      assert.equal(sale.status, "CLOSED");
      const receipt = await request(
        `/printing/receipt/${bill.data.id}`,
        undefined,
        cashier,
      );
      assert.equal(receipt.data.outlet.table, null);
      const saleKey = randomUUID();
      const manual = await command(
        "/pos/sessions/takeaway",
        {},
        cashier,
        saleKey,
      );
      assert.equal(manual.status, 201);
      assert.equal(manual.data.session.tableId, null);
      assert.equal(
        (await command("/pos/sessions/takeaway", {}, cashier, saleKey)).data
          .session.id,
        manual.data.session.id,
      );
      assert.equal(
        await db.diningTable.count({ where: { outletId: shop.id } }),
        0,
      );
    },
  );
  await t.test(
    "outbox sends scoped socket events and ignores arbitrary room subscriptions",
    async () => {
      const f = await fresh();
      const messages: { entityId: string; eventId: string }[][] = [[], [], []];
      const sockets = [staffCookie, f.cookie, guestB].map((cookie, i) => {
        const socket = io("http://localhost:3101", {
          autoConnect: false,
          transports: ["websocket"],
          extraHeaders: { Cookie: cookie, Origin: origin },
        });
        socket.on("change", (m) => messages[i].push(m));
        return socket;
      });
      try {
        await Promise.all(sockets.map((socket) => connectSocket(socket)));
        sockets[2].emit("subscribe", { room: "outlet:" + outletId });
        const order = await command("/public/orders", currentInput(), f.cookie);
        assert.equal(order.status, 201);
        await waitUntil(
          () => messages[1].some((m) => m.entityId === order.data.id),
          3000,
        );
        assert.ok(messages[0].some((m) => m.entityId === order.data.id));
        assert.ok(messages[1].some((m) => m.entityId === order.data.id));
        assert.ok(!messages[2].some((m) => m.entityId === order.data.id));
        assert.ok(messages[1].every((m) => m.eventId));
      } finally {
        for (const socket of sockets) socket.disconnect();
      }
    },
  );

  await t.test(
    "representative local benchmark: 100 menu additions, 20 tables, 30 guests, 2 cashiers",
    async () => {
      const menus = Array.from({ length: 100 }, (_, i) => ({
        id: randomUUID(),
        outletId,
        categoryId,
        name: "Benchmark " + i,
        price: 1000,
      }));
      await db.menuItem.createMany({ data: menus });
      const owner = await db.user.findUniqueOrThrow({ where: { email } });
      const sessions = [];
      for (let i = 0; i < 20; i++) {
        const table = await db.diningTable.create({
          data: {
            outletId,
            label: "BENCH-" + randomUUID().slice(0, 8),
            token: randomUUID() + randomUUID(),
          },
        });
        const session = await db.diningSession.create({
          data: {
            outletId,
            tableId: table.id,
            openedBy: owner.id,
            joinCodeHash: "test-fixture",
            joinExpiresAt: new Date(Date.now() + 3600000),
          },
        });
        sessions.push({ session, table });
      }
      const credentials = [];
      for (let i = 0; i < 30; i++) {
        const raw = randomUUID() + randomUUID();
        await db.guest.create({
          data: {
            sessionId: sessions[i % 20].session.id,
            tokenHash: createHash("sha256").update(raw).digest("hex"),
            expiresAt: new Date(Date.now() + 3600000),
          },
        });
        credentials.push("guest=" + raw);
      }
      const cashierCookies = [];
      for (let i = 0; i < 2; i++) {
        const address = "bench-" + randomUUID() + "@test.local";
        await db.user.create({
          data: {
            outletId,
            email: address,
            name: "Benchmark cashier",
            passwordHash: owner.passwordHash,
            role: "CASHIER",
          },
        });
        cashierCookies.push(
          (await command("/auth/login", { email: address, password }, ""))
            .cookie,
        );
      }
      const outlet = await db.outlet.findUniqueOrThrow({
        where: { id: outletId },
      });
      const menuLatencies = [];
      for (let i = 0; i < 30; i++) {
        const start = performance.now();
        assert.equal(
          (
            await request(
              "/public/outlets/" +
                outlet.slug +
                "/tables/" +
                sessions[0].table.token +
                "/menu",
            )
          ).status,
          200,
        );
        menuLatencies.push(performance.now() - start);
      }
      const visible = new Map<string, number>();
      const socket = io("http://localhost:3101", {
        autoConnect: false,
        transports: ["websocket"],
        extraHeaders: { Cookie: cashierCookies[0], Origin: origin },
      });
      socket.on("change", (event: { entityId: string }) =>
        visible.set(event.entityId, performance.now()),
      );
      await connectSocket(socket);
      try {
        const responses = await Promise.all(
          credentials.map(async (cookie, i) => {
            const start = performance.now();
            const result = await command(
              "/public/orders",
              {
                items: [
                  {
                    menuItemId: menus[i].id,
                    quantity: 1,
                    modifierOptionIds: [],
                    note: "benchmark",
                    expectedCatalogVersion: 1,
                    expectedUnitPriceMinor: 1000,
                  },
                ],
              },
              cookie,
            );
            assert.equal(result.status, 201, JSON.stringify(result));
            return {
              id: result.data.id as string,
              start,
              latency: performance.now() - start,
            };
          }),
        );
        await waitUntil(() => responses.every((r) => visible.has(r.id)), 6000);
        assert.equal(new Set(responses.map((r) => r.id)).size, 30);
        assert.ok(responses.every((r) => visible.has(r.id)));
        for (const cookie of cashierCookies) {
          const queue = await request("/pos/orders", undefined, cookie);
          assert.equal(queue.status, 200);
          assert.ok(
            responses.every((r) =>
              queue.data.some((o: { id: string }) => o.id === r.id),
            ),
          );
        }
        const p95 = (values: number[]) =>
          Math.round(
            [...values].sort((a, b) => a - b)[
              Math.ceil(values.length * 0.95) - 1
            ],
          );
        t.diagnostic(
          "BENCHMARK " +
            JSON.stringify({
              node: process.version,
              platform: process.platform,
              arch: process.arch,
              catalogItems: await db.menuItem.count({ where: { outletId } }),
              simulatedTables: 20,
              concurrentGuests: 30,
              cashiers: 2,
              menuP95Ms: p95(menuLatencies),
              submitP95Ms: p95(responses.map((r) => r.latency)),
              visibilityP95Ms: p95(
                responses.map((r) => visible.get(r.id)! - r.start),
              ),
              duplicateOrders: 0,
            }),
        );
      } finally {
        socket.disconnect();
      }
    },
  );
});
