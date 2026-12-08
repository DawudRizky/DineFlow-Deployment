import { test, expect } from "@playwright/test";

for (const expired of [false, true]) {
  test(`customer orders exits loading when guest access is ${expired ? "invalid" : "missing"}`, async ({ page, context }) => {
    if (expired) await context.addCookies([{
      name: "guest", value: "invalid-guest-session",
      url: "http://localhost:3000", httpOnly: true,
    }]);
    const response = page.waitForResponse(response =>
      response.url().endsWith("/api/v1/public/orders") && response.request().method() === "GET");
    await page.goto("/m/geng-ayam-hampton-demo");
    await page.getByRole("link", { name: "Pesananku", exact: true }).click();
    expect((await response).status()).toBe(401);
    await expect(page.getByRole("heading", { name: "Sesi pesanan belum aktif" })).toBeVisible();
    await expect(page.getByText("Masukkan kode meja terlebih dahulu")).toHaveCount(0);
    await expect(page.getByRole("status", { name: "Memuat data" })).toHaveCount(0);
    await expect(page).toHaveURL("/m/geng-ayam-hampton-demo/orders");
    if (!expired) await page.screenshot({ path: "test-results/orders-no-session.png", fullPage: true });
    await page.getByRole("link", { name: "Kembali ke menu", exact: true }).click();
    await expect(page).toHaveURL("/m/geng-ayam-hampton-demo");
  });
}

test("customer orders retains genuine server errors", async ({ page }) => {
  await page.route("**/api/v1/public/orders", route => route.fulfill({
    status: 503, contentType: "application/json",
    body: JSON.stringify({ error: { detail: "Layanan sementara tidak tersedia" } }),
  }));
  await page.goto("/m/geng-ayam-hampton-demo/orders");
  await expect(page.getByRole("alert").filter({ hasText: "Layanan sementara tidak tersedia" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sesi pesanan belum aktif" })).toHaveCount(0);
});
