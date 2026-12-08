import { registerFixture } from "../support/browser-accounts";
import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
test("consolidated report filters branches, reconciles totals, exports authorized CSV and preserves active workspace", async ({
  page,
}) => {
  const tag = randomUUID(),
    origin = "http://localhost:3000";
  async function post(path: string, data: unknown) {
    const response = await (path === "/auth/register" ? registerFixture(page.request, {data}) : page.request.post(`/api/v1${path}`, {
      headers: { Origin: origin, "Idempotency-Key": randomUUID() },
      data,
    }));
    expect(response.status(), await response.text()).toBe(201);
    return response.json();
  }
  const owner = await post("/auth/register", {
    email: `reports-browser-${tag}@test.local`,
    password: "Flowbase-reports-browser-2026!",
    userName: "Owner Uji Laporan",
    name: "DATA UJI Laporan Gabungan",
    outletName: "Cabang A",
    slug: `report-a-${tag}`,
    businessType: "GENERAL",
  });
  const a = owner.outletId;
  const accountA = await post("/finance/accounts", {
    name: "Kas Cabang A",
    type: "CASH",
  });
  async function entry(
    classification: string,
    accountId: string,
    amount: number,
  ) {
    await post("/finance/transactions", {
      classification,
      accountId,
      amount,
      fee: 0,
      description: "DATA UJI Laporan",
      reference: "",
      effectiveAt: new Date().toISOString(),
    });
  }
  await entry("OPENING", accountA.id, 100000);
  await entry("INCOME", accountA.id, 20000);
  const b = await post("/workspaces/outlets", {
    name: "Cabang B",
    slug: `report-b-${tag}`,
  });
  await post("/workspaces/switch", { outletId: b.id });
  const accountB = await post("/finance/accounts", {
    name: "Kas Cabang B",
    type: "CASH",
  });
  await entry("OPENING", accountB.id, 50000);
  await entry("INCOME", accountB.id, 30000);
  await post("/workspaces/switch", { outletId: a });
  await page.goto("/finance/consolidated");
  await expect(
    page.getByRole("heading", { name: "Laporan gabungan outlet", exact: true }),
  ).toBeVisible();
  const stats = page.locator(".finance-stats");
  await expect(stats).toContainText("200.000");
  await expect(
    page.getByRole("heading", { name: "Perbandingan outlet", exact: true }),
  ).toBeVisible();
  const branchA = page.getByRole("checkbox", { name: /^Cabang A / }),
    branchB = page.getByRole("checkbox", { name: /^Cabang B / });
  await branchB.uncheck();
  await expect(stats).toContainText("120.000");
  await branchB.check();
  await expect(stats).toContainText("200.000");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page
      .getByRole("button", { name: "Ekspor CSV gabungan", exact: true })
      .click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^cashflow-gabungan-/);
  const csv = await readFile((await download.path())!, "utf8");
  expect(csv).toContain("Cabang A");
  expect(csv).toContain("Cabang B");
  expect(csv).toContain("200000");
  expect(csv).toContain("TOTAL CAKUPAN TERPILIH");
  expect(
    (await (await page.request.get("/api/v1/auth/me")).json()).outletId,
  ).toBe(a);
  await page.getByLabel("Dari tanggal", { exact: true }).fill("2020-01-01");
  await page.getByLabel("Sampai tanggal", { exact: true }).fill("2020-01-01");
  await expect(stats).not.toContainText("200.000");
  await expect(stats).toContainText("Rp 0");
  await page.getByRole("button", { name: "Hari ini", exact: true }).click();
  await expect(stats).toContainText("200.000");
  await branchA.uncheck();
  await branchB.uncheck();
  await expect(
    page.getByText("Pilih setidaknya satu outlet untuk melihat laporan.", {
      exact: true,
    }),
  ).toBeVisible();
  await expect(stats).toHaveCount(0);
  await branchA.check();
  await branchB.check();
  await expect(stats).toContainText("200.000");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: "test-results/consolidated-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/consolidated-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
