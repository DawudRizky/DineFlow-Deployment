import { registerFixture } from "../support/browser-accounts";
import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
test("partial refund, private proof download and full refund remain visible without changing original receipt", async ({
  page,
}) => {
  const origin = "http://localhost:3000",
    tag = randomUUID();
  async function post(path: string, data: unknown) {
    const r = await (path === "/auth/register" ? registerFixture(page.request, {data}) : page.request.post(`/api/v1${path}`, {
      headers: { Origin: origin, "Idempotency-Key": randomUUID() },
      data,
    }));
    expect(r.status(), await r.text()).toBe(201);
    return r.json();
  }
  const owner = await post("/auth/register", {
    email: `refund-browser-${tag}@test.local`,
    password: "Flowbase-refund-browser-2026!",
    userName: "Owner Uji Refund",
    name: "DATA UJI Refund",
    outletName: "Outlet Refund",
    slug: `refund-${tag}`,
    businessType: "GENERAL",
  });
  const db = new PrismaClient({
    datasources: {
      db: {
        url: "postgresql://dineflow:local-development-only@localhost:55439/dineflow",
      },
    },
  });
  let itemId: string;
  try {
    const user = await db.user.findUniqueOrThrow({ where: { id: owner.id } });
    expect(user.email).toBe(`refund-browser-${tag}@test.local`);
    await db.organization.update({
      where: { id: owner.organizationId },
      data: { modules: ["POS"] },
    });
    const category = await db.category.create({
      data: { outletId: owner.outletId, name: "DATA UJI" },
    });
    const item = await db.menuItem.create({
      data: {
        outletId: owner.outletId,
        categoryId: category.id,
        name: "Produk refund uji",
        price: 25000,
      },
    });
    itemId = item.id;
  } finally {
    await db.$disconnect();
  }
  const account = await post("/finance/accounts", {
    name: "Kas Refund Uji",
    type: "CASH",
  });
  await post("/finance/payment-accounts", {
    method: "CASH",
    accountId: account.id,
  });
  const opened = await post("/pos/sessions/takeaway", {});
  const order = await post("/pos/orders", {
    sessionId: opened.session.id,
    items: [
      {
        menuItemId: itemId!,
        quantity: 1,
        modifierOptionIds: [],
        note: "",
        expectedCatalogVersion: 1,
        expectedUnitPriceMinor: 25000,
      },
    ],
  });
  await post(`/pos/orders/${order.id}/status`, { status: "ACCEPTED" });
  const bill = await post(`/pos/sessions/${opened.session.id}/bills`, {});
  const payment = await post(`/pos/bills/${bill.id}/payments`, {
    method: "CASH",
    tendered: 25000,
  });
  await page.goto(`/finance/refunds/${payment.id}`);
  await expect(
    page.getByRole("heading", { name: "Refund pembayaran", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Akun pengembalian dana").selectOption(account.id);
  await page.getByLabel("Nominal refund (Rp)").fill("10000");
  await page.getByLabel("Alasan refund").fill("DATA UJI pengembalian sebagian");
  await page
    .getByLabel(
      "Dana sudah dikembalikan kepada pelanggan dari akun yang dipilih.",
    )
    .check();
  await page
    .getByRole("button", { name: "Tinjau refund", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Konfirmasi & catat refund", exact: true })
    .click();
  await expect(page.getByRole("status")).toHaveText(
    "Refund berhasil dicatat di ledger.",
  );
  await expect(page.locator(".stats")).toContainText("15.000");
  const buffer = await page.screenshot({
    clip: { x: 0, y: 0, width: 16, height: 16 },
  });
  await page
    .getByRole("button", { name: "Bukti transaksi", exact: true })
    .click();
  await page.getByLabel("Unggah bukti privat (PNG, JPEG, WebP)").setInputFiles({
    name: "Bukti refund uji.png",
    mimeType: "image/png",
    buffer,
  });
  const downloadLink = page.getByRole("link", {
    name: "Bukti refund uji.png",
    exact: true,
  });
  await expect(downloadLink).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    downloadLink.click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^bukti-.*\.png$/);
  const downloadResponse = await page.request.get(
    (await downloadLink.getAttribute("href"))!,
  );
  expect(downloadResponse.headers()["cache-control"]).toBe("no-store");
  await page.getByRole("button", { name: "Tutup dialog", exact: true }).click();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: "test-results/refund-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/refund-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByLabel("Nominal refund (Rp)").fill("15000");
  await page.getByLabel("Akun pengembalian dana").selectOption(account.id);
  await page
    .getByLabel(
      "Dana sudah dikembalikan kepada pelanggan dari akun yang dipilih.",
    )
    .check();
  await page.getByLabel("Alasan refund").fill("DATA UJI sisa pengembalian");
  await page
    .getByRole("button", { name: "Tinjau refund", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Konfirmasi & catat refund", exact: true })
    .click();
  await expect(
    page.getByText("Seluruh pembayaran telah direfund.", { exact: true }),
  ).toBeVisible();
  await page.goto("/pos/transactions");
  await expect(page.getByText("Refund penuh:", { exact: false })).toBeVisible();
  await page.goto("/finance");
  await expect(page.locator(".finance-stats")).toContainText("0");
});
