import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { loadEnvFile } from "node:process";
import { hashPassword } from "../../apps/api/src/auth/passwords";
import { sealToken } from "../../apps/api/src/auth/link-tokens";
import { totpCode } from "../../apps/api/src/platform/totp";
test("superadmin provisions an account through the UI and activation never grants platform access", async ({ page, browser }) => {
    loadEnvFile(".env");
    const db = new PrismaClient({ datasources: { db: { url: "postgresql://dineflow:local-development-only@localhost:55439/dineflow" } } });
    const tag = randomUUID(), email = `admin-browser-${tag}@test.local`, userEmail = `user-browser-${tag}@test.local`, password = "Platform-browser-only-2026!", secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    try {
        await db.platformAdmin.create({ data: { name: "Browser Platform Admin", email, passwordHash: await hashPassword(password), encryptedTotpSecret: sealToken(secret) } });
        await page.goto("/superadmin/login");
        await page.getByLabel("Email superadmin", { exact: true }).fill(email);
        await page.getByLabel("Kata sandi", { exact: true }).fill(password);
        await page.getByLabel("Kode authenticator").fill(totpCode(secret, Math.floor(Date.now() / 30000)));
        await page.getByRole("button", { name: "Masuk superadmin", exact: true }).click();
        await expect(page).toHaveURL("/superadmin");
        const staffTab = await page.context().newPage();
        try {
            await staffTab.goto("/staff/login");
            await staffTab.getByLabel("Email", { exact: true }).fill("owner@gengayam.test");
            await staffTab.getByLabel("Kata sandi", { exact: true }).fill("GengAyam-demo-2026!");
            await staffTab.getByRole("button", { name: "Masuk ke workspace", exact: true }).click();
            await expect(staffTab).toHaveURL("/finance");
            await expect(page).toHaveURL("/superadmin");
            await expect(page.getByRole("heading", { name: /Superadmin$/ })).toBeVisible();
        } finally { await staffTab.close(); }
        await page.getByRole("button", { name: "Tambah akun", exact: true }).click();
        await page.getByLabel("Bisnis baru", { exact: true }).check();
        await page.getByLabel("Nama pengguna", { exact: true }).fill("User Platform Browser");
        await page.getByLabel("Email pengguna", { exact: true }).fill(userEmail);
        await page.getByLabel("Nama bisnis", { exact: true }).fill("DATA UJI Platform Browser");
        await page.getByLabel("Nama outlet", { exact: true }).fill("Utama");
        await page.getByLabel("Slug outlet", { exact: true }).fill(`platform-browser-${tag}`);
        await page.getByRole("button", { name: "Buat akun menunggu aktivasi" }).click();
        await expect(page.getByRole("heading", { name: "Detail akun", exact: true })).toBeVisible();
        await expect(page.getByRole("button", {name:"Kirim ulang email aktivasi",exact:true})).toBeDisabled();
        await page.getByRole("button", { name: "Buat / kirim ulang tautan aktivasi" }).click();
        const link = page.getByLabel("Tautan aktivasi", { exact: true });
        await expect(link).toHaveValue(/#token=/);
        const customer = await browser.newContext();
        try {
            const user = await customer.newPage();
            await user.goto(await link.inputValue());
            await expect(user).not.toHaveURL(/#token=/);
            await user.getByLabel("Kata sandi baru", { exact: true }).fill(password);
            await user.getByRole("button", { name: "Aktifkan akun", exact: true }).click();
            await expect(user.getByText("Akun aktif.", { exact: false })).toBeVisible();
            await user.getByRole("link", { name: "Masuk ke workspace", exact: true }).click();
            await user.getByLabel("Email", { exact: true }).fill(userEmail);
            await user.getByLabel("Kata sandi", { exact: true }).fill(password);
            await user.getByRole("button", { name: "Masuk ke workspace", exact: true }).click();
            await expect(user).toHaveURL("/onboarding");
            expect((await user.request.get("/api/v1/platform/accounts")).status()).toBe(401);
            await user.goto("/admin/staff");
            await user.getByLabel("Nama pengguna", { exact: true }).fill("Requested Browser Staff");
            await user.getByLabel("Email pengguna", { exact: true }).fill(`requested-browser-${tag}@test.local`);
            await user.getByRole("button", { name: "Ajukan akun", exact: true }).click();
            await expect(user.getByText("Permintaan tercatat.", { exact: false })).toBeVisible();
            expect(await db.user.count({ where: { email: `requested-browser-${tag}@test.local` } })).toBe(0);
        }
        finally {
            await customer.close();
        }
        await page.getByRole("button", { name: "Permintaan akun", exact: true }).click();
        await expect(page.getByText(`requested-browser-${tag}@test.local`, { exact: false })).toBeVisible();
        await page.getByRole("button", { name: "Keluar superadmin" }).click();
        await expect(page).toHaveURL("/superadmin/login");
        expect((await page.request.get("/api/v1/platform/accounts")).status()).toBe(401);
        await page.goto("/staff/register");
        await expect(page.getByRole("heading", { name: "Pendaftaran dikelola superadmin" })).toBeVisible();
    }
    finally {
        const fixture = await db.platformAdmin.findUnique({ where: { email } });
        if (fixture) {
            await db.platformAdminSession.deleteMany({ where: { adminId: fixture.id } });
            await db.platformAdmin.delete({ where: { id: fixture.id } });
        }
        await db.$disconnect();
    }
});
