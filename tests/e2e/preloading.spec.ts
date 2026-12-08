import { test, expect, type Page } from "@playwright/test";

async function login(page: Page, email = "owner@gengayam.test") {
  const response = await page.request.post("/api/v1/auth/login", {
    headers: { Origin: "http://localhost:3000" },
    data: { email, password: "GengAyam-demo-2026!" },
  });
  expect(response.ok()).toBeTruthy();
}

for (const viewport of [{ width: 1280, height: 620, axis: "scrollTop" }, { width: 390, height: 844, axis: "scrollLeft" }] as const) {
  test(`sidebar preserves ${viewport.axis} across menu layouts and back navigation`, async ({ page }) => {
    await login(page);
    await page.setViewportSize(viewport);
    await page.goto("/finance");
    await expect(page.getByRole("heading", { name: "Dashboard cashflow", exact: true })).toBeVisible();
    const nav = page.locator(".sidebar nav");
    const position = await nav.evaluate((element, axis) => {
      element[axis] = axis === "scrollTop" ? element.scrollHeight : element.scrollWidth;
      return element[axis];
    }, viewport.axis);
    expect(position).toBeGreaterThan(50);
    await page.waitForTimeout(80);
    await nav.getByRole("link", { name: "Identitas & modul", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Identitas usaha Anda", exact: true })).toBeVisible();
    await expect.poll(() => page.locator(".sidebar nav").evaluate((element, axis) => element[axis], viewport.axis)).toBeCloseTo(position, 0);
    await page.goBack();
    await expect(page.getByRole("heading", { name: "Dashboard cashflow", exact: true })).toBeVisible();
    await expect.poll(() => page.locator(".sidebar nav").evaluate((element, axis) => element[axis], viewport.axis)).toBeCloseTo(position, 0);
  });
}

test("critical reads are deduplicated and unrelated finance data is not preloaded", async ({ page }) => {
  await login(page);
  const paths: string[] = [];
  page.on("request", request => {
    if (request.url().includes("/api/v1/")) paths.push(new URL(request.url()).pathname);
  });
  await page.goto("/finance");
  await expect(page.getByRole("heading", { name: "Riwayat jurnal" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Saldo akun" })).toBeVisible();
  expect(paths.filter(path => path === "/api/v1/auth/me")).toHaveLength(1);
  expect(paths).not.toContain("/api/v1/finance/categories");
  const accounts = page.locator("nav").getByRole("link", { name: "Akun keuangan", exact: true });
  await accounts.focus();
  await page.waitForTimeout(350);
  await accounts.click();
  await expect(page.getByRole("heading", { name: "Akun keuangan", exact: true })).toBeVisible();
  expect(paths.filter(path => path === "/api/v1/finance/summary")).toHaveLength(1);
});

test("switching outlets and logging out remove the previous outlet's account data", async ({ page, context }) => {
  await login(page);
  await page.goto("/finance/accounts");
  await expect(page.getByRole("cell", { name: "Kas operasional", exact: true })).toBeVisible();
  const originalCash = await page.getByRole("cell", { name: "Kas operasional", exact: true }).locator("..").innerText();
  const otherTab = await context.newPage();
  await otherTab.goto("/finance/accounts");
  await expect(otherTab.getByRole("cell", { name: "Kas operasional", exact: true })).toBeVisible();
  const select = page.getByLabel("Workspace aktif");
  const branch = await select.locator("option").filter({ hasText: "Cabang Simulasi" }).getAttribute("value");
  await select.selectOption(branch!);
  await expect(page).toHaveURL("/workspaces");
  await expect(otherTab).toHaveURL("/workspaces");
  await expect(otherTab.getByRole("cell", { name: "Kas operasional", exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Buka workspace aktif" }).click();
  await expect(page.getByRole("heading", { name: "Saldo akun" })).toBeVisible();
  await expect(page.locator(".staff-top")).toContainText("Cabang Simulasi");
  await expect(page.getByRole("cell", { name: "Kas operasional", exact: true }).locator("..")).not.toHaveText(originalCash);
  await page.getByTitle("Keluar", { exact: true }).click();
  await expect(page).toHaveURL("/staff/login");
  await expect(otherTab).toHaveURL("/staff/login");
  await otherTab.close();
  await page.goBack();
  await expect(page).toHaveURL("/staff/login");
});

test("selected-account users never receive all-account prefetched summaries", async ({ page }) => {
  await login(page, "viewer@gengayam.test");
  await page.goto("/finance");
  await expect(page.getByRole("cell", { name: "Kas operasional", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Bank operasional (SIMULASI)", exact: true })).toHaveCount(0);
  await page.locator("nav").getByRole("link", { name: "Akun keuangan", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Saldo akun" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Bank operasional (SIMULASI)", exact: true })).toHaveCount(0);
});
