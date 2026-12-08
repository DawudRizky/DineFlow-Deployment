import { registerFixture } from "../support/browser-accounts";
import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { brandingSchema } from "../../packages/contracts/src";

async function storefrontOwner(page: Page) {
  const tag = randomUUID();
  const headers = { Origin: "http://localhost:3000" };
  const response = await registerFixture(page.request, {
    headers,
    data: {
      email: `homepage-${tag}@test.local`,
      password: "Flowbase-homepage-tests-2026!",
      userName: "Owner homepage",
      name: "DATA UJI Homepage",
      outletName: "Utama",
      slug: `homepage-${tag}`,
      businessType: "RETAIL",
    },
  });
  expect(response.status()).toBe(201);
  const identity = await response.json();
  const branding = brandingSchema.strip().parse(identity.organization);
  branding.modules = ["STOREFRONT"];
  expect(
    (
      await page.request.patch("/api/v1/workspaces/settings", {
        headers,
        data: branding,
      })
    ).status(),
  ).toBe(200);
  return { slug: `homepage-${tag}` };
}

test("owner edits a private draft, publishes, restores and resets with shared desktop/mobile preview", async ({
  page,
  browser,
}) => {
  const { slug } = await storefrontOwner(page);
  await page.goto("/storefront");
  await page.locator("summary").filter({ hasText: "Banner utama" }).click();
  await page
    .getByLabel("Judul Banner utama", { exact: true })
    .fill("Homepage versi pertama");
  await page.locator("summary").filter({ hasText: "Tentang bisnis" }).click();
  await page.getByLabel("Tampilkan Tentang bisnis", { exact: true }).check();
  await page.getByLabel("Judul Tentang bisnis", { exact: true }).fill("Cerita usaha kami");
  await page.getByRole("button", { name: "Naikkan Tentang bisnis", exact: true }).click();
  await page.getByRole("button", { name: "Mobile", exact: true }).click();
  await expect(
    page
      .frameLocator('iframe[title="Preview homepage"]')
      .getByRole("heading", { name: "Homepage versi pertama" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Simpan draft", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Draft tersimpan");
  const publicContext = await browser.newContext();
  try {
    const publicPage = await publicContext.newPage();
    await publicPage.goto(`/m/${slug}`);
    await expect(
      publicPage.getByRole("heading", {
        name: "DATA UJI Homepage",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      publicPage.getByRole("link", { name: "Pesananku", exact: true }),
    ).toHaveCount(0);
    await page
      .getByRole("button", { name: "Publikasikan", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Konfirmasi perubahan", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await publicPage.reload();
    await expect(
      publicPage.getByRole("heading", { name: "Homepage versi pertama" }),
    ).toBeVisible();
    await page
      .getByLabel("Judul Banner utama", { exact: true })
      .fill("Homepage versi kedua");
    await page
      .getByRole("button", { name: "Publikasikan", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Konfirmasi perubahan", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await publicPage.reload();
    await expect(
      publicPage.getByRole("heading", { name: "Homepage versi kedua" }),
    ).toBeVisible();
    await page
      .getByRole("button", {
        name: "Pulihkan publikasi sebelumnya",
        exact: true,
      })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Konfirmasi perubahan", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await publicPage.reload();
    await expect(
      publicPage.getByRole("heading", { name: "Homepage versi pertama" }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Reset draft", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Konfirmasi perubahan", exact: true })
      .click();
    await expect(
      page.getByLabel("Judul Banner utama", { exact: true }),
    ).toHaveValue("");
    await publicPage.reload();
    await expect(
      publicPage.getByRole("heading", { name: "Homepage versi pertama" }),
    ).toBeVisible();
    await page.screenshot({
      path: "test-results/homepage-editor.png",
      fullPage: true,
    });
    await publicPage.setViewportSize({ width: 390, height: 844 });
    expect(
      await publicPage.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await publicPage.screenshot({
      path: "test-results/homepage-public-mobile.png",
      fullPage: true,
    });
  } finally {
    await publicContext.close();
  }
});

test("dashboard card preferences persist while disabled Sales stays out of navigation", async ({
  page,
}) => {
  await storefrontOwner(page);
  const paths: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/v1/"))
      paths.push(new URL(request.url()).pathname);
  });
  await page.goto("/finance");
  await expect(
    page.locator("nav").getByRole("link", { name: "Ruang kasir", exact: true }),
  ).toHaveCount(0);
  await expect(
    page
      .locator("nav")
      .getByRole("link", { name: "Homepage toko", exact: true }),
  ).toBeVisible();
  expect(paths.some((path) => path.startsWith("/api/v1/pos"))).toBe(false);
  await page.getByRole("button", { name: "Atur kartu", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Kas tersedia", { exact: true }).uncheck();
  await dialog
    .getByRole("button", { name: "Naikkan Dana tertunda", exact: true })
    .click();
  await dialog
    .getByRole("button", { name: "Simpan tampilan", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(
    page.locator(".finance-stats").getByText("Kas tersedia", { exact: true }),
  ).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".finance-stats > div").first()).toContainText(
    "Dana tertunda",
  );
  await expect(
    page.locator(".finance-stats").getByText("Kas tersedia", { exact: true }),
  ).toHaveCount(0);
});
