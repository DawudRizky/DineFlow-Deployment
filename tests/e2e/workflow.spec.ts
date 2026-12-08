import { test, expect, type Page, type Response } from "@playwright/test";
import {
  menuDraftFromItem,
  settingsSchema,
} from "../../packages/contracts/src";
const uploadImageBuffer = (page: Page) =>
  page.screenshot({ clip: { x: 0, y: 0, width: 16, height: 16 } });
const isUploadResponse = (response: Response) =>
  response.url().endsWith("/api/v1/admin/uploads") &&
  response.request().method() === "POST";
async function loginOwner(page: Page) {
  await page.goto("/staff/login");
  await page.getByLabel("Email", { exact: true }).fill("owner@dineflow.test");
  await page
    .getByLabel("Kata sandi", { exact: true })
    .fill(process.env.DEMO_PASSWORD ?? "DineFlow-local-demo-2026!");
  await page.getByRole("button", { name: "Masuk ke workspace" }).click();
  await expect(page).toHaveURL("/finance");
  await page.goto("/pos");
}

async function addBreadAndSubmit(page: Page) {
  await page
    .getByRole("button", { name: "Tambah Butter Croissant", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Tambahkan ke nampan", exact: true })
    .click();
  const tray = page.getByRole("button", { name: /Lihat nampan/ });
  if (await tray.isVisible()) await tray.click();
  await page
    .getByRole("button", { name: "Kirim pesanan ke kasir", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Ya, kirim pesanan", exact: true })
    .click();
}

async function finishTakeaway(page: Page, sessionId: string) {
  await page.goto(`/pos/tables/${sessionId}`);
  await expect(
    page.getByRole("heading", { name: "Bawa pulang", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Buat kode masuk baru" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Terima", exact: true }).click();
  await page
    .getByRole("button", { name: "Terbitkan tagihan", exact: true })
    .click();
  await page.getByLabel("Uang diterima (Rp)", { exact: true }).fill("100000");
  await page
    .getByRole("button", { name: "Konfirmasi pembayaran", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Serahkan pesanan", exact: true })
    .click();
  await expect(
    page.locator(".page-heading").getByText("Selesai", { exact: true }),
  ).toBeVisible();
  const response = await page.request.get(`/api/v1/pos/sessions/${sessionId}`);
  const sale = await response.json();
  expect(sale.tableId).toBeNull();
  expect(sale.status).toBe("CLOSED");
  return sale;
}

test("store QR orders without a table or code and closes on paid handover", async ({
  browser,
  page,
}) => {
  await loginOwner(page);
  const catalog = await (await page.request.get("/api/v1/pos/catalog")).json();
  const before = await (await page.request.get("/api/v1/pos/tables")).json();
  const customer = await browser.newContext({
    viewport: { width: 360, height: 800 },
  });
  try {
    const guest = await customer.newPage();
    await guest.goto(`/m/${catalog.outlet.slug}`);
    await expect(guest.getByLabel("Kode meja", { exact: true })).toHaveCount(0);
    await expect(
      guest.getByRole("button", { name: "Mulai pesan", exact: true }),
    ).toHaveCount(0);
    type CreatedOrder = { id: string; sessionId: string; status: string; number: string };
    let committed!: (order: CreatedOrder) => void;
    const committedOrder = new Promise<CreatedOrder>((resolve) => {
      committed = resolve;
    });
    let drop = true;
    await guest.route("**/api/v1/public/orders", async (route) => {
      if (drop && route.request().method() === "POST") {
        drop = false;
        const response = await route.fetch();
        const order = await response.json();
        await route.abort("failed");
        committed(order);
      } else await route.continue();
    });
    await addBreadAndSubmit(guest);
    const order = await committedOrder;
    expect(order.status).toBe("PENDING");
    await expect(guest.locator(".error[role=alert]")).toContainText(
      "Failed to fetch",
    );
    const sale = await finishTakeaway(page, order.sessionId);
    const retried = guest.waitForResponse(
      (response) =>
        response.url().endsWith("/api/v1/public/orders") &&
        response.request().method() === "POST",
    );
    await guest
      .getByRole("button", { name: "Ya, kirim pesanan", exact: true })
      .click();
    expect((await (await retried).json()).id).toBe(order.id);
    const own = await (await guest.request.get("/api/v1/public/orders")).json();
    expect(own).toHaveLength(1);
    await guest.getByRole("link", { name: "Pesananku", exact: true }).click();
    await expect(guest.getByRole("heading", { name: order.number, exact: true })).toBeVisible();
    await expect(guest.getByRole("status", { name: "Memuat data" })).toHaveCount(0);
    await guest.goto(`/m/${catalog.outlet.slug}`);
    const after = await (await page.request.get("/api/v1/pos/tables")).json();
    expect(after.map((table: { id: string }) => table.id).sort()).toEqual(
      before.map((table: { id: string }) => table.id).sort(),
    );
    const receipt = await page.context().newPage();
    await receipt.goto(`/print/receipt/${sale.bills[0].id}`);
    await expect(receipt.locator(".thermal")).toContainText("Bawa pulang");
    await expect(receipt.locator(".thermal")).not.toContainText("Meja ");
    await receipt.close();
    await guest.screenshot({
      path: "test-results/takeaway-360.png",
      fullPage: true,
    });
  } finally {
    await customer.close();
  }
});

test("one shop link switches takeaway and numbered tables with isolated drafts", async ({
  browser,
  page,
}) => {
  await loginOwner(page);
  const headers = { Origin: new URL(page.url()).origin };
  const catalog = await (await page.request.get("/api/v1/pos/catalog")).json();
  const created = await page.request.post("/api/v1/admin/tables", {
    headers,
    data: { label: `PICK-${Date.now()}` },
  });
  const table = await created.json();
  const customer = await browser.newContext({
    viewport: { width: 360, height: 800 },
  });
  let ordered: { id: string; sessionId: string } | undefined;
  try {
    const guest = await customer.newPage();
    await guest.goto(`/m/${catalog.outlet.slug}`);
    const choice = guest.getByRole("combobox", {
      name: "Cara menerima pesanan",
      exact: true,
    });
    await expect(choice).toHaveValue("");
    expect((await choice.boundingBox())?.width ?? 0).toBeGreaterThan(200);
    await choice.selectOption({ label: `Meja ${table.label}` });
    await expect(guest).toHaveURL(new RegExp(`table=${table.label}`));
    await guest
      .getByRole("button", { name: "Tambah Butter Croissant", exact: true })
      .click();
    await guest
      .getByRole("button", { name: "Tambahkan ke nampan", exact: true })
      .click();
    await expect(guest.locator(".mobile-cart")).toContainText("1 item");
    await choice.selectOption("");
    await expect(guest.locator(".mobile-cart")).toContainText("0 item");
    await choice.selectOption(table.label);
    await expect(guest.locator(".mobile-cart")).toContainText("1 item");
    await guest.reload();
    await expect(
      guest.getByRole("combobox", {
        name: "Cara menerima pesanan",
        exact: true,
      }),
    ).toHaveValue(table.label);
    await expect(guest.locator(".mobile-cart")).toContainText("1 item");
    await guest.getByRole("button", { name: /Lihat nampan/ }).click();
    await expect(
      guest.getByLabel("Tujuan pesanan", { exact: true }),
    ).toHaveText(`Meja ${table.label}`);
    const response = guest.waitForResponse(
      (result) =>
        result.url().endsWith("/api/v1/public/orders") &&
        result.request().method() === "POST",
    );
    await guest
      .getByRole("button", { name: "Kirim pesanan ke kasir", exact: true })
      .click();
    await guest
      .getByRole("button", { name: "Ya, kirim pesanan", exact: true })
      .click();
    ordered = await (await response).json();
    const sale = await (
      await page.request.get(`/api/v1/pos/sessions/${ordered!.sessionId}`)
    ).json();
    expect(sale.tableId).toBe(table.id);
    await guest.screenshot({
      path: "test-results/store-table-picker-360.png",
      fullPage: true,
    });
  } finally {
    if (ordered) {
      await page.request.post(`/api/v1/pos/orders/${ordered.id}/status`, {
        headers: { ...headers, "Idempotency-Key": crypto.randomUUID() },
        data: { status: "REJECTED", reason: "Selesai uji pilihan meja" },
      });
      await page.request.post(
        `/api/v1/pos/sessions/${ordered.sessionId}/close`,
        {
          headers: { ...headers, "Idempotency-Key": crypto.randomUUID() },
          data: { reason: "Selesai uji pilihan meja" },
        },
      );
    }
    await page.request.delete(`/api/v1/admin/tables/${table.id}`, { headers });
    await customer.close();
  }
});

test("cashier starts a sale directly without selecting any table", async ({
  page,
}) => {
  await loginOwner(page);
  await page
    .getByRole("button", { name: "Penjualan baru", exact: true })
    .click();
  await expect(page).toHaveURL(/\/pos\/tables\/[^/]+$/);
  await expect(
    page.getByRole("heading", { name: "Bawa pulang", exact: true }),
  ).toBeVisible();
  const ordered = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/v1/pos/orders") &&
      response.request().method() === "POST",
  );
  await addBreadAndSubmit(page);
  const order = await (await ordered).json();
  expect(order.status).toBe("PENDING");
  await finishTakeaway(page, order.sessionId);
});

test("owner may opt into a table code while the shop link remains code free", async ({
  browser,
  page,
}) => {
  await loginOwner(page);
  const catalog = await (await page.request.get("/api/v1/pos/catalog")).json();
  const original = settingsSchema.strip().parse(catalog.outlet);
  const headers = { Origin: new URL(page.url()).origin };
  const created = await page.request.post("/api/v1/admin/tables", {
    headers,
    data: { label: `STRICT-${Date.now()}` },
  });
  expect(created.ok()).toBeTruthy();
  const table = await created.json();
  let sessionId = "";
  const customer = await browser.newContext();
  try {
    const configured = await page.request.patch("/api/v1/admin/settings", {
      headers,
      data: { ...original, convenienceMode: false },
    });
    expect(configured.ok()).toBeTruthy();
    const opened = await page.request.post(
      `/api/v1/pos/tables/${table.id}/sessions`,
      {
        headers: { ...headers, "Idempotency-Key": crypto.randomUUID() },
        data: {},
      },
    );
    const opening = await opened.json();
    sessionId = opening.session.id;
    const guest = await customer.newPage();
    await guest.goto(
      `/m/${catalog.outlet.slug}?table=${encodeURIComponent(table.label)}`,
    );
    await expect(guest.getByLabel("Kode meja", { exact: true })).toBeVisible();
    await guest.getByLabel("Kode meja", { exact: true }).fill(opening.code);
    await guest
      .getByRole("button", { name: "Mulai pesan", exact: true })
      .click();
    await expect(guest.getByLabel("Kode meja", { exact: true })).toHaveCount(0);
    await guest.goto(`/m/${catalog.outlet.slug}`);
    await expect(guest.getByLabel("Kode meja", { exact: true })).toHaveCount(0);
  } finally {
    await page.request.patch("/api/v1/admin/settings", {
      headers,
      data: original,
    });
    if (sessionId)
      await page.request.post(`/api/v1/pos/sessions/${sessionId}/close`, {
        headers: { ...headers, "Idempotency-Key": crypto.randomUUID() },
        data: { reason: "Selesai uji kode opsional" },
      });
    await page.request.delete(`/api/v1/admin/tables/${table.id}`, { headers });
    await customer.close();
  }
});
test("customer mobile tray → cashier → KOT → served → paid → released table", async ({
  browser,
  page,
}) => {
  await loginOwner(page);
  const label = `E2E-${Date.now()}`;
  await page.goto("/admin/tables");
  await page.getByLabel("Label / nomor meja").fill(label);
  await page.getByRole("button", { name: "Tambah meja", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: `Meja ${label}`, exact: true }),
  ).toBeVisible();
  const tables = await page.request.get("/api/v1/pos/tables");
  const allTables = await tables.json();
  const table = allTables.find((t: { label: string }) => t.label === label);
  const catalog = await (await page.request.get("/api/v1/pos/catalog")).json();
  await page.goto("/pos/tables");
  const card = page.locator("article").filter({
    has: page.getByRole("heading", { name: `Meja ${label}`, exact: true }),
  });
  const opened = page.waitForResponse(
    (r) =>
      r.url().includes(`/tables/${table.id}/sessions`) &&
      r.request().method() === "POST",
  );
  await card.getByRole("button", { name: "Buka meja" }).click();
  const opening = await (await opened).json();
  await expect(
    page.getByText("Meja siap digunakan.", { exact: false }),
  ).toBeVisible();
  const customer = await browser.newContext({
    viewport: { width: 360, height: 800 },
    reducedMotion: "reduce",
  });
  const guest = await customer.newPage();
  await guest.goto(`/m/${catalog.outlet.slug}/t/${table.token}`);
  await expect(guest.getByLabel("Kode meja", { exact: true })).toHaveCount(0);
  await guest.screenshot({
    path: "test-results/customer-360.png",
    fullPage: true,
  });
  expect(
    await guest.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await guest
    .getByRole("button", { name: "Tambah Butter Croissant", exact: true })
    .click();
  await guest
    .getByLabel("Catatan untuk dapur")
    .fill("<script>alert(1)</script> tanpa saus");
  await guest.getByRole("button", { name: "Tambahkan ke nampan" }).click();
  await guest.getByRole("button", { name: /Lihat nampan/ }).click();
  await expect(
    guest.getByText("Butter Croissant", { exact: true }).last(),
  ).toBeVisible();
  const otherTable = allTables.find(
    (candidate: { id: string }) => candidate.id !== table.id,
  );
  await guest.goto(`/m/${catalog.outlet.slug}/t/${otherTable.token}`);
  await expect(guest.locator(".mobile-cart")).toContainText("0 item");
  await guest.goto(`/m/${catalog.outlet.slug}/t/${table.token}`);
  await guest.reload();
  await guest.getByRole("button", { name: /Lihat nampan/ }).click();
  await expect(
    guest.locator(".cart-list").getByText("Butter Croissant", { exact: true }),
  ).toBeVisible();
  await guest
    .getByRole("button", { name: "Kirim pesanan ke kasir", exact: true })
    .click();
  let dropResponse = true;
  await guest.route("**/api/v1/public/orders", async (route) => {
    if (route.request().method() === "POST" && dropResponse) {
      dropResponse = false;
      await route.fetch();
      await route.abort("failed");
    } else await route.continue();
  });
  const ordered = guest.waitForResponse(
    (r) =>
      r.url().endsWith("/api/v1/public/orders") &&
      r.request().method() === "POST",
  );
  await guest
    .getByRole("button", { name: "Ya, kirim pesanan", exact: true })
    .click();
  await expect(guest.locator(".error[role=alert]")).toContainText(
    "Failed to fetch",
  );
  await expect(
    guest.locator(".cart-list").getByText("Butter Croissant", { exact: true }),
  ).toBeVisible();
  await guest
    .getByRole("button", { name: "Ya, kirim pesanan", exact: true })
    .click();
  const order = await (await ordered).json();
  expect(order.status).toBe("PENDING");
  const ownOrders = await (
    await guest.request.get("/api/v1/public/orders")
  ).json();
  expect(ownOrders).toHaveLength(1);
  await expect(
    guest.getByRole("button", { name: "Tutup nampan", exact: true }),
  ).not.toBeVisible();
  await guest.getByRole("link", { name: "Lihat status pesanan" }).click();
  await expect(
    guest.getByText("Menunggu kasir", { exact: true }).first(),
  ).toBeVisible();
  await page.goto(`/pos/tables/${opening.session.id}`);
  await expect(page.getByText(order.number, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Terima", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Cetak tiket dapur", exact: true }),
  ).toBeVisible();
  const printLink = await page
    .getByRole("link", { name: "Cetak tiket dapur", exact: true })
    .getAttribute("href");
  const print = await page.context().newPage();
  await print.goto(printLink!);
  await expect(
    print.getByRole("heading", { name: "TIKET DAPUR", exact: true }),
  ).toBeVisible();
  await expect(print.locator(".thermal")).not.toContainText("Rp");
  await print.emulateMedia({ media: "print" });
  await print.screenshot({ path: "test-results/kot-80mm.png", fullPage: true });
  await print.close();
  await page
    .getByRole("button", { name: "Mulai siapkan", exact: true })
    .click();
  await page.getByRole("button", { name: "Tandai siap", exact: true }).click();
  await page
    .getByRole("button", { name: "Sudah disajikan", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Terbitkan tagihan", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Terima pembayaran", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Uang diterima (Rp)", { exact: true }).fill("100000");
  await page
    .getByRole("button", { name: "Konfirmasi pembayaran", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: "Cetak struk lunas", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Tutup sesi meja", exact: true })
    .click();
  await expect(
    page.locator(".page-heading").getByText("Selesai", { exact: true }),
  ).toBeVisible();
  await page.goto("/admin/menu");
  const productRow = page
    .getByRole("row")
    .filter({ has: page.getByText("Butter Croissant", { exact: true }) });
  await productRow.getByRole("button", { name: "Edit", exact: true }).click();
  const photoResponse = page.waitForResponse(isUploadResponse);
  const imageBuffer = await uploadImageBuffer(page);
  await page.getByLabel("Foto produk (maks 5 MB)").setInputFiles({
    name: "photo-smoke.png",
    mimeType: "image/png",
    buffer: imageBuffer,
  });
  const uploadedPhoto = await (await photoResponse).json();
  await expect(
    page.getByRole("button", { name: "Simpan menu", exact: true }),
  ).toBeEnabled();
  await page.getByLabel("Urutan tampilan (angka kecil lebih dulu)").fill("1");
  await page
    .getByLabel("Label diet / alergen (pisahkan koma)")
    .fill("Demo: mengandung susu");
  await page.getByRole("button", { name: "Simpan menu", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const updatedCatalog = await (
    await page.request.get("/api/v1/pos/catalog")
  ).json();
  const updated = updatedCatalog.items.find(
    (i: { id: string }) =>
      i.id ===
      catalog.items.find((v: { name: string }) => v.name === "Butter Croissant")
        .id,
  );
  expect(updated.labels).toEqual(["Demo: mengandung susu"]);
  expect(updated.sortOrder).toBe(1);
  expect(updated.imageKey).toBe(uploadedPhoto.key);
  const originalPhoto = catalog.items.find(
    (entry: { id: string }) => entry.id === updated.id,
  ).imageKey;
  const restorePhoto = await page.request.patch(
    `/api/v1/admin/menu/${updated.id}`,
    {
      headers: { Origin: new URL(page.url()).origin },
      data: { ...menuDraftFromItem(updated), imageKey: originalPhoto },
    },
  );
  expect(restorePhoto.ok()).toBeTruthy();
  await page.screenshot({
    path: "test-results/admin-menu.png",
    fullPage: true,
  });
  await page.request.delete(`/api/v1/admin/tables/${table.id}`, {
    headers: { Origin: "http://localhost:3000" },
  });
  await customer.close();
});

test("shared logo upload preserves concurrent form edits and saves its key", async ({
  page,
}) => {
  await loginOwner(page);
  const catalog = await (await page.request.get("/api/v1/pos/catalog")).json();
  const original = settingsSchema.strip().parse(catalog.outlet);
  let releaseUpload = () => {};
  const gate = new Promise<void>((resolve) => {
    releaseUpload = resolve;
  });
  try {
    await page.goto("/admin/settings");
    const imageBuffer = await uploadImageBuffer(page);
    await page.route("**/api/v1/admin/uploads", async (route) => {
      const response = await route.fetch();
      await gate;
      await route.fulfill({ response });
    });
    const response = page.waitForResponse(isUploadResponse);
    await page.getByLabel("Logo outlet (PNG, JPEG, WebP)").setInputFiles({
      name: "logo-smoke.png",
      mimeType: "image/png",
      buffer: imageBuffer,
    });
    const editedName = `${original.name} uji`;
    await page.getByLabel("Nama outlet", { exact: true }).fill(editedName);
    releaseUpload();
    const uploaded = await (await response).json();
    const save = page.getByRole("button", {
      name: "Simpan pengaturan",
      exact: true,
    });
    await expect(save).toBeEnabled();
    await expect(page.getByLabel("Nama outlet", { exact: true })).toHaveValue(
      editedName,
    );
    await save.click();
    await expect(
      page.getByText("Pengaturan disimpan.", { exact: true }),
    ).toBeVisible();
    const saved = await (await page.request.get("/api/v1/pos/catalog")).json();
    expect(saved.outlet.logoKey).toBe(uploaded.key);
    expect(saved.outlet.name).toBe(editedName);
  } finally {
    releaseUpload();
    await page.unroute("**/api/v1/admin/uploads");
    const restored = await page.request.patch("/api/v1/admin/settings", {
      headers: { Origin: "http://localhost:3000" },
      data: original,
    });
    expect(restored.ok()).toBeTruthy();
  }
});
