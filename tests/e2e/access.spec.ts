import { registerFixture, availableBrowserAccount } from "../support/browser-accounts";
import { test, expect } from "@playwright/test";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";
const password = "Flowbase-browser-access-2026!";
const origin = "http://localhost:3000";
async function register(request: import("@playwright/test").APIRequestContext) {
  const tag = randomUUID();
  const email = `access-browser-${tag}@test.local`;
  const response = await registerFixture(request, {
    headers: { Origin: origin },
    data: {
      email,
      password,
      userName: "Owner uji browser",
      name: "DATA UJI Onboarding",
      outletName: "Outlet Uji",
      slug: `browser-${tag}`,
      businessType: "GENERAL",
    },
  });
  expect(response.status()).toBe(201);
  return { email, ...(await response.json()) };
}
test("guided onboarding persists a draft and finishes with ledger-backed opening balances", async ({
  page,
}) => {
  await register(page.request);
  await page.goto("/onboarding");
  await page
    .getByLabel("Nama bisnis", { exact: true })
    .fill("Usaha Uji Terpandu");
  await page.getByLabel("Slogan", { exact: true }).fill("Keuangan lebih jelas");
  await page
    .getByRole("button", { name: "Simpan identitas & lanjutkan" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Akun keuangan dan saldo awal" }),
  ).toBeVisible();
  await page.getByLabel("Nama akun 1", { exact: true }).fill("Kas onboarding");
  await page
    .getByLabel("Saldo awal akun 1 (Rp)", { exact: true })
    .fill("250000");
  await page.getByRole("button", { name: "Simpan draf akun" }).click();
  await expect(page.getByRole("status")).toHaveText("Draf akun tersimpan.");
  await page.reload();
  await expect(page.getByLabel("Nama akun 1", { exact: true })).toHaveValue(
    "Kas onboarding",
  );
  await expect(
    page.getByLabel("Saldo awal akun 1 (Rp)", { exact: true }),
  ).toHaveValue("250000");
  await page.getByRole("button", { name: "Tinjau & buat akun" }).click();
  await page
    .getByRole("button", { name: "Konfirmasi pengaturan akun" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Pilih modul operasional" }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Simpan modul & lanjutkan" }).click();
  await expect(
    page.getByRole("heading", { name: "Tinjau pengaturan" }),
  ).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: "test-results/onboarding-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/onboarding-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Selesaikan pengaturan" }).click();
  await expect(page).toHaveURL("/finance");
  await expect(page.locator(".finance-stats")).toContainText("250.000");
  await page.goto("/onboarding");
  await expect(
    page.getByRole("heading", { name: "Pengaturan sudah selesai" }),
  ).toBeVisible();
});
test("owner shares a one-time invitation and a new member accepts only the assigned outlet", async ({
  page,
  browser,
}) => {
  await register(page.request);
  await page.goto("/business");
  const email = `member-browser-${randomUUID()}@test.local`;
  await availableBrowserAccount(email,password);
  await page.getByLabel("Email penerima undangan", { exact: true }).fill(email);
  await page
    .getByRole("combobox", { name: "Peran undangan", exact: true })
    .selectOption("FINANCE");
  await page
    .getByRole("button", { name: "Buat undangan", exact: true })
    .click();
  await expect(page.getByLabel("Tautan undangan", { exact: true })).toHaveValue(
    /#token=/,
  );
  const link = await page
    .getByLabel("Tautan undangan", { exact: true })
    .inputValue();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  try {
    const recipient = await context.newPage();
    await recipient.goto(link);
    await expect(recipient.getByText(email, { exact: true })).toBeVisible();
    await expect(recipient).not.toHaveURL(/#token=/);
    await recipient
      .getByLabel("Kata sandi akun", { exact: true })
      .fill(password);
    await recipient.screenshot({
      path: "test-results/invitation-mobile.png",
      fullPage: true,
    });
    await recipient
      .getByRole("button", { name: "Masuk & terima undangan", exact: true })
      .click();
    await expect(recipient).toHaveURL(/\/finance$/);
    await expect(recipient.locator(".staff-top")).toContainText(
      "DATA UJI Onboarding",
    );
    const workspaces = await (
      await recipient.request.get(origin + "/api/v1/workspaces")
    ).json();
    expect(workspaces.length).toBe(1);
    expect(workspaces[0].role).toBe("FINANCE");
    const revoked = await page.request.post("/api/v1/workspaces/members", {
      headers: { Origin: origin },
      data: { email, role: "FINANCE", active: false },
    });
    expect(revoked.status()).toBe(201);
    expect(
      (await recipient.request.get(origin + "/api/v1/auth/me")).status(),
    ).toBe(401);
    const reinvite = await page.request.post("/api/v1/workspaces/invitations", {
      headers: { Origin: origin, "Idempotency-Key": randomUUID() },
      data: { email, role: "VIEWER" },
    });
    expect(reinvite.status()).toBe(201);
    await recipient.goto((await reinvite.json()).url);
    await recipient
      .getByLabel("Kata sandi akun", { exact: true })
      .fill(password);
    await recipient
      .getByRole("button", { name: "Masuk & terima undangan", exact: true })
      .click();
    await expect(recipient).toHaveURL(/\/finance$/);
    expect(
      (await (await recipient.request.get(origin + "/api/v1/auth/me")).json())
        .role,
    ).toBe("VIEWER");
    await recipient.goto(link);
    await expect(recipient.locator(".error")).toContainText("sudah dipakai");
  } finally {
    await context.close();
  }
});
test("password recovery explains unavailable SMTP and the reset form consumes a real one-time fixture token", async ({
  page,
}) => {
  const owner = await register(page.request);
  await page.goto("/staff/forgot-password");
  const status = await (
    await page.request.get("/api/v1/auth/password/status")
  ).json();
  if (!status.available) {
    await expect(
      page.getByText(
        "Email pemulihan belum diaktifkan. Hubungi owner atau administrator aplikasi.",
        { exact: true },
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Minta tautan pemulihan" }),
    ).toHaveCount(0);
  }
  // Only a synthetic, just-registered user in the explicit local demo database is touched.
  // SMTP delivery is verified separately against a real local SMTP receiver in integration tests.
  const db = new PrismaClient({
    datasources: {
      db: {
        url: "postgresql://dineflow:local-development-only@localhost:55439/dineflow",
      },
    },
  });
  const raw = randomBytes(32).toString("base64url");
  try {
    const fixture = await db.user.findUniqueOrThrow({
      where: { id: owner.id },
    });
    expect(fixture.email).toBe(owner.email);
    expect(fixture.email.startsWith("access-browser-")).toBe(true);
    await db.passwordReset.create({
      data: {
        userId: fixture.id,
        credentialVersion: fixture.credentialVersion,
        tokenHash: createHash("sha256").update(raw).digest("hex"),
        expiresAt: new Date(Date.now() + 1800000),
      },
    });
  } finally {
    await db.$disconnect();
  }
  await page.goto(`/staff/reset-password#token=${raw}`);
  await expect(
    page.getByLabel("Kata sandi baru", { exact: true }),
  ).toBeVisible();
  await expect(page).not.toHaveURL(/#token=/);
  const nextPassword = "Flowbase-browser-new-password-2026!";
  await page.getByLabel("Kata sandi baru", { exact: true }).fill(nextPassword);
  await page
    .getByRole("button", { name: "Simpan kata sandi baru", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Kata sandi diperbarui");
  expect((await page.request.get("/api/v1/auth/me")).status()).toBe(401);
  await page.goto("/staff/login");
  await page.getByLabel("Email", { exact: true }).fill(owner.email);
  await page.getByLabel("Kata sandi", { exact: true }).fill(nextPassword);
  await page
    .getByRole("button", { name: "Masuk ke workspace", exact: true })
    .click();
  await expect(page).toHaveURL("/onboarding");
});
