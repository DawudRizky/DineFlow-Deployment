/* global console, fetch, URL, AbortSignal, performance */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { io } from "socket.io-client";
import { businessDate, quoteSelection } from "../packages/contracts/dist/index.js";

const [target, mode] = process.argv.slice(2);
assert(target && ["--read-only", "--synthetic-orders"].includes(mode),
  "Usage: node scripts/measure-staging.mjs <staging-origin> --read-only|--synthetic-orders");
const origin = new URL(target);
assert.equal(origin.href, origin.origin + "/", "Pass only the staging origin");
assert(origin.protocol === "https:" || (
  origin.protocol === "http:" && ["localhost", "127.0.0.1"].includes(origin.hostname)
), "Use a trusted HTTPS origin or local HTTP");
const password = process.env.DEMO_PASSWORD;
assert(password, "Set DEMO_PASSWORD for the staging fixture in the process environment");

const slugs = ["geng-ayam-hampton-demo", "geng-ayam-cabang-demo"];
const guestCount = mode === "--synthetic-orders" ? 30 : 0;
const percentile95 = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return Math.round(sorted[Math.ceil(sorted.length * 0.95) - 1]);
};

async function request(path, { body, cookie } = {}) {
  const started = performance.now();
  const method = body === undefined ? "GET" : "POST";
  const response = await fetch(new URL("/api/v1" + path, origin), {
    method,
    redirect: "error",
    signal: AbortSignal.timeout(30000),
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(method === "POST" ? {
        Origin: origin.origin,
        "Content-Type": "application/json",
        "Idempotency-Key": randomUUID(),
      } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  assert(response.ok, `${method} ${path.split("?")[0]} returned HTTP ${response.status}`);
  const data = await response.json();
  return {
    data,
    started,
    durationMs: Math.round(performance.now() - started),
    cookie: response.headers.getSetCookie().map((value) => value.split(";", 1)[0]).join("; "),
  };
}

const catalogs = await Promise.all(slugs.map((slug) => request(`/public/outlets/${slug}/menu`)));
for (const { data } of catalogs)
  assert(data.outlet?.description?.includes("DATA UJI"), "Expected the synthetic Geng Ayam catalog");
const [catalog] = catalogs.map((entry) => entry.data);
const selectedItem = catalog.items.find((item) => item.available && quoteSelection(item, []).ok);
assert(selectedItem, "Fixture has no available product without required options");
const login = await request("/auth/login", {
  body: { email: "owner@gengayam.test", password },
});
const cookie = login.cookie;
assert(cookie, "Demo staff session was not issued");

let socket;
try {
  // Active outlet is part of the staff session. Select it before joining realtime.
  const identity = await request("/auth/me", { cookie });
  if (identity.data.outletId !== catalog.outlet.id)
    await request("/workspaces/switch", { cookie, body: { outletId: catalog.outlet.id } });

  const seen = new Map();
  let guests = [];
  if (guestCount) {
    socket = io(origin.origin, {
      autoConnect: false,
      reconnection: false,
      timeout: 5000,
      transports: ["websocket"],
      extraHeaders: { Origin: origin.origin, Cookie: cookie },
    });
    socket.on("change", (event) => {
      if (event.type === "order.created") seen.set(event.entityId, performance.now());
    });
    await new Promise((resolve, reject) => {
      socket.once("connect", resolve);
      socket.once("connect_error", () => reject(new Error("Staging websocket connection failed")));
      socket.connect();
    });
    const visitPath = `/public/outlets/${slugs[0]}/visit`;
    for (let offset = 0; offset < guestCount; offset += 5) {
      const batch = await Promise.all(Array.from({ length: 5 }, () => request(visitPath, { body: {} })));
      guests = guests.concat(batch);
    }
  }

  const date = businessDate();
  const period = `from=${date.slice(0, 7)}-01&to=${date}`;
  const finance = [
    ["summary", `/finance/summary?${period}`],
    ["consolidated", `/finance/consolidated?${period}&outlets=${catalogs.map(({ data }) => data.outlet.id).join(",")}`],
    ...Array.from({ length: 3 }, () => ["export", `/finance/export?${period}`]),
  ];
  const work = await Promise.allSettled([
    ...finance.map(async ([name, path]) => {
      const { data, durationMs } = await request(path, { cookie });
      return { name, durationMs, ...(name === "export" ? { journals: data.count } : {}) };
    }),
    ...guests.map((guest) => request("/public/orders", {
      cookie: guest.cookie,
      body: {
        sessionId: guest.data.sessionId,
        items: [{
          menuItemId: selectedItem.id,
          quantity: 1,
          modifierOptionIds: [],
          note: "DATA UJI staging performance",
          expectedCatalogVersion: selectedItem.version,
          expectedUnitPriceMinor: selectedItem.price,
        }],
      },
    })),
  ]);
  const failures = work.filter((result) => result.status === "rejected");
  const financeResults = work.slice(0, finance.length).filter((result) => result.status === "fulfilled").map((result) => result.value);
  const orders = work.slice(finance.length).filter((result) => result.status === "fulfilled").map((result) => result.value);
  const deadline = performance.now() + 6000;
  while (orders.some(({ data }) => !seen.has(data.id)) && performance.now() < deadline) {
    await delay(50);
  }
  const allVisible = orders.every(({ data }) => seen.has(data.id));
  const distinctOrders = new Set(orders.map(({ data }) => data.id)).size;
  const visibilityP95Ms = orders.length && allVisible
    ? percentile95(orders.map(({ data, started }) => seen.get(data.id) - started)) : null;
  console.log(JSON.stringify({
    mode,
    guests: guestCount,
    successfulOrders: orders.length,
    duplicateOrders: orders.length - distinctOrders,
    submitP95Ms: orders.length ? percentile95(orders.map(({ durationMs }) => durationMs)) : null,
    visibilityP95Ms,
    posTargetMet: visibilityP95Ms === null ? null : visibilityP95Ms <= 2000,
    finance: financeResults,
    failures: failures.map(({ reason }) => reason.message),
  }, null, 2));
  assert.equal(failures.length, 0, "Some workload requests failed");
  assert(allVisible, "Some submitted orders were not visible within the observation window");
  assert.equal(distinctOrders, guestCount, "Each guest must create one distinct order");
} finally {
  socket?.disconnect();
  await request("/auth/logout", { cookie, body: {} }).catch(() => {});
}
