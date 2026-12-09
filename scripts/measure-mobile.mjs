/* global console, fetch, performance, PerformanceObserver, URL */
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const [target, slug = "geng-ayam-hampton-demo"] = process.argv.slice(2);
assert(target, "Usage: node scripts/measure-mobile.mjs <origin> [catalog-slug]");
const origin = new URL(target);
assert.equal(origin.href, origin.origin + "/", "Pass only the origin");
assert(["http:", "https:"].includes(origin.protocol), "Expected an HTTP(S) origin");
assert(/^[a-z0-9-]+$/.test(slug), "Invalid catalog slug");
const cdpEndpoint = process.env.FLOWBASE_MOBILE_CDP;
const browser = cdpEndpoint
  ? await chromium.connectOverCDP(cdpEndpoint)
  : await chromium.launch({ channel: "chrome" });
let context;
let page;
let openedDemoSession = false;
let dedicatedContext = true;
try {
  const options = {
    baseURL: origin.origin,
    ...(cdpEndpoint ? { viewport: null } : {
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    }),
  };
  try {
    context = await browser.newContext(options);
  } catch (error) {
    if (!cdpEndpoint || !browser.contexts()[0]) throw error;
    // Some Android Chromium targets do not expose an isolated CDP context.
    context = browser.contexts()[0];
    dedicatedContext = false;
  }
  page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  if (!cdpEndpoint) await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.addInitScript(() => {
    const samples = [];
    new PerformanceObserver((list) => samples.push(...list.getEntries().map((entry) => entry.startTime)))
      .observe({ type: "largest-contentful-paint", buffered: true });
    globalThis.flowbaseLcpSamples = samples;
  });
  const bytes = { script: 0, image: 0, json: 0 };
  const pending = [];
  let menuReads = 0;
  let unsizedResponses = 0;
  const onRequest = (request) => {
    const path = new URL(request.url()).pathname;
    const kind = path.startsWith("/api/v1/") ? "json" : request.resourceType();
    if (path.endsWith("/menu")) menuReads++;
    if (Object.hasOwn(bytes, kind)) {
      pending.push(request.sizes().then(({ responseBodySize }) => {
        if (responseBodySize < 0) unsizedResponses++;
        else bytes[kind] += responseBodySize;
      }).catch(() => { unsizedResponses++; }));
    }
  };
  page.on("requestfinished", onRequest);
  const started = performance.now();
  await page.goto(new URL(`/m/${slug}#catalog`, origin).href);
  await page.locator(".product").first().waitFor({ timeout: 20000 });
  const timeToProductMs = Math.round(performance.now() - started);
  await page.waitForTimeout(2000);
  await Promise.all(pending);
  const catalog = {
    visibleProductCards: await page.locator(".product").count(),
    initialResponseBodyBytes: { ...bytes },
    unsizedInitialResponses: unsizedResponses,
    initialMenuReads: menuReads,
    timeToProductMs,
    lcpMs: await page.evaluate(() => Math.round(globalThis.flowbaseLcpSamples.at(-1) ?? 0) || null),
  };
  await page.waitForTimeout(17000);
  catalog.followUpMenuReads = menuReads - catalog.initialMenuReads;
  page.off("requestfinished", onRequest);
  console.log(JSON.stringify({
    device: cdpEndpoint ? "connected-chromium" : "desktop-emulation",
    dedicatedContext,
    catalog,
  }, null, 2));

  // The QR preview workload uses fictional table rows delivered only to this tab.
  const password = process.env.DEMO_PASSWORD;
  if (password) {
    const login = await context.request.post(new URL("/api/v1/auth/login", origin).href, {
      headers: { Origin: origin.origin },
      data: { email: "owner@gengayam.test", password },
    });
    assert(login.ok(), `Synthetic owner login returned HTTP ${login.status()}`);
    openedDemoSession = true;
    const count = 150;
    await page.route("**/api/v1/pos/tables", (route) => route.fulfill({
      json: Array.from({ length: count }, (_, i) => ({
        id: `performance-${i}`,
        token: `performance-${i}`,
        label: `Data uji ${i + 1}`,
        active: true,
        sessions: [],
      })),
    }));
    await page.goto(new URL("/admin/tables", origin).href);
    const generate = page.getByRole("button", { name: "Generate QR semua meja" });
    await generate.waitFor();
    const heap = async () => {
      await cdp.send("HeapProfiler.collectGarbage");
      return (await cdp.send("Runtime.getHeapUsage")).usedSize;
    };
    const before = await heap();
    const begin = performance.now();
    await generate.click();
    const images = page.locator(".qr-card img");
    await images.nth(count - 1).waitFor({ timeout: 60000 });
    const durationMs = Math.round(performance.now() - begin);
    const open = await heap();
    const imageUrl = await images.first().getAttribute("src");
    assert(imageUrl?.startsWith("blob:"), "Expected an object URL for the QR preview");
    await page.getByRole("button", { name: "Tutup", exact: true }).click();
    await images.first().waitFor({ state: "detached" });
    const released = await page.evaluate(async (url) => {
      try { await fetch(url); return false; } catch { return true; }
    }, imageUrl);
    assert(released, "QR object URL was not released");
    console.log(JSON.stringify({
      qr: { count, durationMs, jsHeapBytes: { before, open, closed: await heap() }, released },
    }, null, 2));
  }
} finally {
  if (openedDemoSession) {
    await context.request.post(new URL("/api/v1/auth/logout", origin).href, {
      headers: { Origin: origin.origin },
      data: {},
    }).catch(() => {});
  }
  if (dedicatedContext) await context?.close();
  else await page?.close();
  await browser.close();
}
