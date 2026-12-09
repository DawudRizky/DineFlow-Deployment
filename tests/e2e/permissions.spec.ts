import { registerFixture, availableBrowserAccount } from "../support/browser-accounts";
import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
test("owner assigns account access and a member sees only authorized balances and actions", async ({
  page,
  browser,
  baseURL,
}) => {
  if (!baseURL) throw new Error("Playwright baseURL is required");
  const origin = new URL(baseURL).origin,
    password = "Flowbase-permissions-browser-2026!",
    tag = randomUUID();
  const headers = { Origin: origin, "Idempotency-Key": randomUUID() };
  const registered = await registerFixture(page.request, {
    headers,
    data: {
      email: `owner-${tag}@test.local`,
      password,
      userName: "Owner permissions",
      name: "DATA UJI Permissions",
      outletName: "Outlet Uji",
      slug: `permissions-${tag}`,
      businessType: "GENERAL",
    },
  });
  expect(registered.status()).toBe(201);
  const owner = await registered.json();
  async function account(name: string) {
    const r = await page.request.post("/api/v1/finance/accounts", {
      headers: { ...headers, "Idempotency-Key": randomUUID() },
      data: { name, type: "CASH" },
    });
    expect(r.status()).toBe(201);
    return (await r.json()).id as string;
  }
  const visible = await account("Kas ditugaskan");
  await account("Kas rahasia");
  await page.request.post("/api/v1/finance/transactions", {
    headers: { ...headers, "Idempotency-Key": randomUUID() },
    data: {
      classification: "OPENING",
      accountId: visible,
      amount: 250000,
      fee: 0,
      effectiveAt: new Date().toISOString(),
      description: "Saldo uji",
      reference: "",
    },
  });
  const email = `member-${tag}@test.local`;
  await availableBrowserAccount(email,password);
  await page.goto("/business");
  const invitation = page
    .locator("section")
    .filter({
      has: page.getByRole("heading", {
        name: "Undangan anggota tim",
        exact: true,
      }),
    });
  await invitation.getByLabel("Email penerima undangan").fill(email);
  await invitation.getByLabel("Peran undangan").selectOption("FINANCE");
  await invitation.getByLabel("Cakupan akun").selectOption("SELECTED");
  await invitation.getByLabel("Kas ditugaskan", { exact: true }).check();
  await invitation.getByLabel("Sesuaikan izin peran").check();
  await invitation.getByLabel("Ekspor cashflow CSV").uncheck();
  await invitation
    .getByLabel("Catat pemasukan, pengeluaran, dan saldo awal")
    .uncheck();
  await invitation
    .getByRole("button", { name: "Buat undangan", exact: true })
    .click();
  await expect(invitation.getByLabel("Tautan undangan")).toHaveValue(/#token=/);
  const link = await invitation.getByLabel("Tautan undangan").inputValue();
  const memberContext = await browser.newContext();
  try {
    const member = await memberContext.newPage();
    const accepted = await member.request.post(
      origin + "/api/v1/auth/invitations/accept",
      {
        headers: { Origin: origin },
        data: {
          token: new URL(link).hash.slice(7),
          password,
        },
      },
    );
    expect(accepted.status()).toBe(201);
    await member.goto(origin + "/finance/accounts");
    await expect(
      member.getByRole("cell", { name: "Kas ditugaskan", exact: true }),
    ).toBeVisible();
    await expect(
      member.getByRole("cell", { name: "Kas rahasia", exact: true }),
    ).toHaveCount(0);
    await expect(
      member.getByRole("button", { name: "Tambah akun", exact: true }),
    ).toHaveCount(0);
    await member.goto(origin + "/finance/transactions");
    await expect(
      member.getByRole("button", { name: "Tinjau transaksi", exact: true }),
    ).toHaveCount(0);
    await member.goto(origin + "/finance/reports");
    await expect(
      member.getByRole("button", {
        name: "Ekspor CSV periode ini",
        exact: true,
      }),
    ).toHaveCount(0);
    await expect(member.locator(".finance-stats")).toContainText("250.000");
    const denied = await member.request.get(
      origin + "/api/v1/workspaces/access",
    );
    expect(denied.status()).toBe(403);
    await page.reload();
    const access = page
      .locator("section")
      .filter({
        has: page.getByRole("heading", {
          name: "Izin anggota dan akun keuangan",
          exact: true,
        }),
      });
    await access.locator("summary").filter({ hasText: "Pre-provisioned member" }).click();
    const editor = access
      .locator("details")
      .filter({
        has: page.locator("summary").filter({ hasText: "Pre-provisioned member" }),
      });
    await editor.getByLabel("Kas ditugaskan", { exact: true }).uncheck();
    await editor
      .getByRole("button", { name: "Simpan akses Pre-provisioned member", exact: true })
      .click();
    await expect(access.getByRole("status")).toHaveText("Hak akses disimpan.");
    const members = await page.request.get("/api/v1/workspaces/access");
    const policy = (await members.json()).members.find(
      (m: { user: { email: string } }) => m.user.email === email,
    );
    expect(policy.accountIds).toEqual([]);
    expect(
      (await member.request.get(origin + "/api/v1/auth/me")).status(),
    ).toBe(401);
    await access.locator("summary").filter({ hasText: "Pre-provisioned member" }).click();
    await page.setViewportSize({ width: 1440, height: 1000 });
    await access.screenshot({ path: "test-results/permissions-desktop.png" });
    await page.setViewportSize({ width: 390, height: 844 });
    await access.screenshot({ path: "test-results/permissions-mobile.png" });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    expect(owner.outletId).toBeTruthy();
  } finally {
    await memberContext.close();
  }
});
