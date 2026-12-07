import { test, expect } from "@playwright/test";
import { businessDate } from "../../packages/contracts/src";
import { randomUUID } from "node:crypto";
test("business onboarding, cashflow posting, branding and clean workspace switching", async ({
  page,
}) => {
  const slug = `e2e-fin-${randomUUID()}`;
  await page.goto("/staff/register");
  await page
    .getByLabel("Nama Anda", { exact: true })
    .fill("Owner Uji Cashflow");
  await page.getByLabel("Email", { exact: true }).fill(`${slug}@test.local`);
  await page
    .getByLabel("Kata sandi (minimal 12 karakter)")
    .fill("Flowbase-e2e-password-2026!");
  await page
    .getByLabel("Nama bisnis", { exact: true })
    .fill("DATA UJI Flowbase");
  await page.getByLabel("Nama outlet pertama").fill("Cabang Utama");
  await page.getByLabel("Slug outlet (unik)").fill(slug);
  await page.getByRole("button", { name: "Buat akun & lanjutkan" }).click();
  await expect(page).toHaveURL("/onboarding");
  await page.goto("/finance/accounts");
  await page.getByLabel("Nama akun", { exact: true }).fill("Kas Uji Cashflow");
  await page.getByRole("button", { name: "Tambah akun", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "Kas Uji Cashflow", exact: true }),
  ).toBeVisible();
  await page.goto("/finance/transactions");
  await page
    .getByRole("combobox", { name: "Jenis transaksi", exact: true })
    .selectOption("OPENING");
  {
    const options = await page
      .getByRole("combobox", { name: "Akun keuangan", exact: true })
      .locator("option")
      .allTextContents();
    await page
      .getByRole("combobox", { name: "Akun keuangan", exact: true })
      .selectOption({
        label: options.find((v) => v.includes("Kas Uji Cashflow"))!,
      });
  }
  await page.getByLabel("Nominal (Rp)", { exact: true }).fill("500000");
  await page
    .getByLabel("Keterangan", { exact: true })
    .fill("DATA UJI saldo awal");
  await page.getByRole("button", { name: "Tinjau transaksi" }).click();
  await page.getByRole("button", { name: "Konfirmasi & bukukan" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Transaksi berhasil dibukukan.",
  );
  for (const entry of [
    {
      classification: "INCOME",
      amount: "125000",
      description: "DATA UJI penerimaan",
    },
    {
      classification: "EXPENSE",
      amount: "45000",
      description: "DATA UJI biaya operasional",
    },
  ]) {
    await page
      .getByRole("combobox", { name: "Jenis transaksi", exact: true })
      .selectOption(entry.classification);
    await page.getByLabel("Nominal (Rp)", { exact: true }).fill(entry.amount);
    await page
      .getByLabel("Keterangan", { exact: true })
      .fill(entry.description);
    await page.getByRole("button", { name: "Tinjau transaksi" }).click();
    await page.getByRole("button", { name: "Konfirmasi & bukukan" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("status")).toHaveText(
      "Transaksi berhasil dibukukan.",
    );
  }
  await page.goto("/finance");
  await expect(page.locator(".finance-stats")).toContainText("580.000");
  await expect(
    page.getByRole("heading", { name: "Dashboard cashflow", exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({
    path: "test-results/flowbase-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/flowbase-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/business");
  await page
    .getByLabel("Nama bisnis", { exact: true })
    .fill("Toko Uji Flowbase");
  await page
    .getByLabel("Slogan", { exact: true })
    .fill("Arus kas jelas, usaha terarah");
  const image = await page.screenshot({
    clip: { x: 0, y: 0, width: 32, height: 32 },
  });
  await page
    .getByLabel("Unggah logo bisnis")
    .setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: image });
  await expect(page.getByAltText("Logo bisnis", { exact: true })).toBeVisible();
  await page
    .getByLabel("Unggah gambar sampul")
    .setInputFiles({ name: "cover.png", mimeType: "image/png", buffer: image });
  await expect(
    page.getByAltText("Pratinjau sampul", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Pemesanan QR", { exact: true }).check();
  await page.getByRole("button", { name: "Simpan identitas & modul" }).click();
  await expect(page.getByLabel("Nama bisnis", { exact: true })).toHaveValue(
    "Toko Uji Flowbase",
  );
  await expect(page.locator(".staff-top")).toContainText("Toko Uji Flowbase");
  await page.goto(`/m/${slug}`);
  await expect(
    page.getByRole("heading", { name: "Toko Uji Flowbase", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Arus kas jelas, usaha terarah").first(),
  ).toBeVisible();
  await expect(
    page.getByAltText("Toko Uji Flowbase", { exact: true }),
  ).toBeVisible();
  await page.goto("/workspaces");
  const form = page
    .getByRole("heading", { name: "Buat bisnis baru", exact: true })
    .locator("..")
    .locator("form");
  await form
    .getByLabel("Nama bisnis", { exact: true })
    .fill("Bisnis Kedua Uji");
  await form.getByLabel("Nama outlet pertama").fill("Outlet Kedua");
  await form.getByLabel("Slug outlet (unik)").fill(`second-${randomUUID()}`);
  await form.getByRole("button", { name: "Buat & atur akun keuangan" }).click();
  await expect(page).toHaveURL("/onboarding");
  await page.goto("/finance/accounts");
  await expect(page.locator(".staff-top")).toContainText("Bisnis Kedua Uji");
  await expect(
    page.getByRole("cell", { name: "Kas Uji Cashflow", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText("Mulai dengan menambahkan akun kas atau rekening bank."),
  ).toBeVisible();
});

test("account/category customization, payment mapping and receipt settings work through the UI", async ({
  page,
}) => {
  const slug = `custom-${randomUUID()}`;
  const registered = await page.request.post("/api/v1/auth/register", {
    headers: { Origin: "http://localhost:3000" },
    data: {
      email: `${slug}@test.local`,
      password: "Flowbase-custom-e2e-2026!",
      userName: "Owner Uji",
      name: "DATA UJI Customization",
      outletName: "Cabang Uji",
      slug,
      businessType: "GENERAL",
    },
  });
  expect(registered.status()).toBe(201);
  await page.goto("/finance/accounts");
  await page.getByLabel("Nama akun", { exact: true }).fill("Kas sebelum edit");
  await page.getByRole("button", { name: "Tambah akun", exact: true }).click();
  let row = page
    .getByRole("cell", { name: "Kas sebelum edit", exact: true })
    .locator("..");
  await row.getByRole("button", { name: "Edit akun", exact: true }).click();
  let dialog = page.getByRole("dialog");
  await dialog
    .getByLabel("Nama akun", { exact: true })
    .fill("Kas setelah edit");
  await dialog
    .getByRole("button", { name: "Simpan perubahan", exact: true })
    .click();
  row = page
    .getByRole("cell", { name: "Kas setelah edit", exact: true })
    .locator("..");
  await expect(row).toBeVisible();
  const summary = await (
    await page.request.get(
      `/api/v1/finance/summary?from=${businessDate()}&to=${businessDate()}`,
    )
  ).json();
  const accountId = summary.accounts.find(
    (a: { name: string }) => a.name === "Kas setelah edit",
  ).id;
  const cashSelect = page.getByRole("combobox", {
    name: "Akun Tunai",
    exact: true,
  });
  await cashSelect.selectOption(accountId);
  await cashSelect
    .locator("..")
    .locator("..")
    .getByRole("button", { name: "Tinjau pemetaan", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Konfirmasi pemetaan", exact: true })
    .click();
  await expect(
    page.getByText("Pemetaan pembayaran disimpan.", { exact: true }),
  ).toBeVisible();
  await row.getByRole("button", { name: "Arsipkan", exact: true }).click();
  dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Konfirmasi", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("pemetaan pembayaran");
  await dialog.getByRole("button", { name: "Batal", exact: true }).click();
  await cashSelect.selectOption("");
  await cashSelect
    .locator("..")
    .locator("..")
    .getByRole("button", { name: "Tinjau pemetaan", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Konfirmasi pemetaan", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await row.getByRole("button", { name: "Arsipkan", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Konfirmasi", exact: true })
    .click();
  await expect(row).toContainText("Diarsipkan");
  await row
    .getByRole("button", { name: "Aktifkan kembali", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Konfirmasi", exact: true })
    .click();
  await expect(row).toContainText("Aktif");
  await page.goto("/finance/categories");
  await page.getByLabel("Nama kategori", { exact: true }).fill("Sewa");
  await page
    .getByRole("button", { name: "Tambah kategori", exact: true })
    .click();
  row = page.getByRole("cell", { name: "Sewa", exact: true }).locator("..");
  await row.getByRole("button", { name: "Edit kategori", exact: true }).click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nama kategori", { exact: true }).fill("Biaya sewa");
  await dialog
    .getByRole("button", { name: "Simpan perubahan", exact: true })
    .click();
  row = page
    .getByRole("cell", { name: "Biaya sewa", exact: true })
    .locator("..");
  await row.getByRole("button", { name: "Arsipkan", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Konfirmasi", exact: true })
    .click();
  await expect(row).toContainText("Diarsipkan");
  expect(
    (await (await page.request.get("/api/v1/finance/categories")).json()).some(
      (c: { name: string }) => c.name === "Biaya sewa",
    ),
  ).toBe(false);
  await row
    .getByRole("button", { name: "Aktifkan kembali", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Konfirmasi", exact: true })
    .click();
  await expect(row).toContainText("Aktif");
  await page.goto("/admin/settings");
  await page
    .getByLabel("Nama pada struk", { exact: true })
    .fill("Nama struk kustom");
  await page
    .getByLabel("Judul tambahan struk", { exact: true })
    .fill("Cabang Utama");
  await page
    .getByLabel("Alamat pada struk", { exact: true })
    .fill("Jalan Uji No. 1");
  await page
    .getByLabel("Telepon pada struk", { exact: true })
    .fill("021123456");
  await page
    .getByLabel("Email pada struk", { exact: true })
    .fill("toko@example.test");
  await page
    .getByLabel("Website pada struk", { exact: true })
    .fill("https://example.test");
  await page
    .getByLabel("Pesan pada struk", { exact: true })
    .fill("Terima kasih dari toko kami");
  await page
    .getByRole("combobox", { name: "Lebar kertas printer", exact: true })
    .selectOption("58");
  const preview = page.locator(".receipt-settings-preview");
  await expect(preview).toContainText("Nama struk kustom");
  await expect(preview).toContainText("Jalan Uji No. 1");
  await expect(preview).toContainText("toko@example.test");
  await page
    .getByRole("button", { name: "Simpan pengaturan", exact: true })
    .click();
  await expect(
    page.getByText("Pengaturan disimpan.", { exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await preview.screenshot({ path: "test-results/receipt-identity-58.png" });
  await page
    .getByRole("combobox", { name: "Lebar kertas printer", exact: true })
    .selectOption("80");
  await preview.screenshot({ path: "test-results/receipt-identity-80.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(preview).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.reload();
  await expect(page.getByLabel("Nama pada struk", { exact: true })).toHaveValue(
    "Nama struk kustom",
  );
  const saved = await (await page.request.get("/api/v1/pos/catalog")).json();
  expect(saved.outlet.receiptAddress).toBe("Jalan Uji No. 1");
  expect(saved.outlet.paperWidth).toBe("58");
});
