import { test, expect } from "@playwright/test";

test("generates and downloads scoped table QR codes without extra API reads", async ({ page }) => {
  const login = await page.request.post("/api/v1/auth/login", {
    headers: { Origin: "http://localhost:3000" },
    data: { email: "owner@dineflow.test", password: process.env.DEMO_PASSWORD ?? "DineFlow-local-demo-2026!" },
  });
  expect(login.ok()).toBeTruthy();
  const initialRequests: string[] = [];
  page.on("request", request => { initialRequests.push(new URL(request.url()).pathname); });
  await page.goto("/admin/tables");
  const generate = page.getByRole("button", { name: "Generate QR semua meja" });
  await expect(generate).toBeEnabled();
  expect(initialRequests.filter(path => path === "/api/v1/pos/catalog")).toHaveLength(0);
  const tables = await (await page.request.get("/api/v1/pos/tables")).json();
  const catalog = await (await page.request.get("/api/v1/pos/catalog")).json();
  let requests = 0;
  page.on("request", request => { if (request.url().includes("/api/v1/")) requests++; });
  await generate.click();
  const result = page.getByRole("region", { name: "Hasil generate QR" });
  await expect(result.locator(".qr-card")).toHaveCount(tables.length);
  for (const table of tables) {
    const card = result.locator(".qr-card").filter({ has: page.getByRole("heading", { name: `Meja ${table.label}`, exact: false }) });
    await expect(card.getByRole("link", { name: "Buka menu meja" })).toHaveAttribute("href", `${new URL(page.url()).origin}/m/${catalog.outlet.slug}/t/${table.token}#catalog`);
    await expect(card.locator("img")).toHaveAttribute("src", /^blob:/);
    await expect.poll(() => card.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(600);
  }
  const download = page.waitForEvent("download");
  await result.getByRole("link", { name: /Unduh QR meja/ }).first().click();
  expect((await download).suggestedFilename()).toContain(catalog.outlet.slug);
  expect(requests).toBe(0);
  const menuUrl = await result.getByRole("link", { name: "Buka menu meja" }).first().getAttribute("href");
  const customer = await page.context().newPage();
  await customer.goto(menuUrl!);
  await expect(customer.locator("#catalog")).toBeInViewport();
  await expect.poll(() => customer.locator("#catalog").evaluate(el => Math.abs(el.getBoundingClientRect().top))).toBeLessThan(10);
  await customer.close();
  await page.emulateMedia({ media: "print" });
  await expect(result.getByRole("button", { name: "Cetak semua QR" })).toBeHidden();
  await expect(result.locator(".qr-card").first()).toBeVisible();
  await page.emulateMedia({ media: "screen" });
  const imageUrl = await result.locator("img").first().getAttribute("src");
  await result.getByRole("button", { name: "Tutup" }).click();
  await expect(result).toHaveCount(0);
  expect(await page.evaluate(async (url) => {
    try { await fetch(url!); return true; } catch { return false; }
  }, imageUrl)).toBe(false);
});
