import {
  quoteSelection,
  type StaffIdentity,
  type FinancialInput,
  evidencePolicy,
} from "@dineflow/contracts";
import { Database } from "../src/core/database";
import { Commands, audit, ensure, token } from "../src/core/commands";
import { hashPassword } from "../src/auth/passwords";
import { FinanceService } from "../src/finance/finance.service";
import { RefundsService } from "../src/finance/refunds.service";
import { TablesService } from "../src/tables/tables.service";
import { OrdersService } from "../src/orders/orders.service";
import { BillingService } from "../src/billing/billing.service";
import { WorkspacesService } from "../src/workspaces/workspaces.service";
import { menuDetails } from "../src/catalog/catalog.queries";
import { requireDemoPassword } from "./demo-policy";
import { gengAyamDemo as config } from "./geng-ayam-config";
import { gengAyamAsset, gengAyamCard } from "./geng-ayam-assets";
import { createHash } from "node:crypto";
import sharp from "sharp";
async function foundation(db: Database, password: string) {
  const passwordHash = await hashPassword(password);
  return db.serial(async (tx) => {
    const main = await tx.outlet.findUnique({
      where: { slug: config.mainSlug },
    });
    if (main) {
      const marker = await tx.audit.findFirst({
        where: {
          outletId: main.id,
          actorId: config.actor,
          action: config.marker,
        },
      });
      ensure(
        marker,
        "Slug Geng Ayam sudah dipakai tanpa penanda dummy; tidak ada data diubah",
      );
      const branch = await tx.outlet.findUnique({
        where: { slug: config.branchSlug },
      });
      ensure(
        branch && branch.organizationId === main.organizationId,
        "Cabang dummy tidak sesuai; periksa data tanpa meresetnya",
      );
      return { main, branch, at: marker.createdAt };
    }
    ensure(
      !(await tx.outlet.findUnique({ where: { slug: config.branchSlug } })),
      "Slug cabang sudah dipakai; tidak ada data diubah",
    );
    ensure(
      !(await tx.user.count({
        where: { email: { in: config.staff.map((s) => s.email) } },
      })),
      "Email dummy sudah dipakai; tidak ada data diubah",
    );
    const organization = await tx.organization.create({
      data: {
        name: config.businessName,
        tagline: config.tagline,
        description: `DATA UJI. Identitas mengacu screenshot pengguna; menu, harga dan transaksi adalah simulasi. Jam pada referensi: ${config.hours}. Cabang kedua bukan lokasi usaha yang diklaim nyata.`,
        primaryColor: "#E11D2E",
        secondaryColor: "#FDE047",
        businessType: "RESTAURANT",
        modules: ["POS", "QR_ORDERING", "TABLES", "KITCHEN"],
      },
    });
    const mainOutlet = await tx.outlet.create({
      data: {
        organizationId: organization.id,
        slug: config.mainSlug,
        name: "Hampton (DATA UJI)",
        receiptName: "Geng Ayam - DATA UJI",
        receiptHeader: config.tagline,
        receiptAddress: config.address,
        receiptPhone: config.phone,
        receiptWebsite: "https://linktr.ee/gengayam",
        footer: "DATA UJI - bukan struk transaksi nyata",
        paymentMethods: ["CASH", "QRIS_MANUAL", "TRANSFER_MANUAL"],
      },
    });
    const branch = await tx.outlet.create({
      data: {
        organizationId: organization.id,
        slug: config.branchSlug,
        name: "Cabang Simulasi (DATA UJI)",
        receiptName: "Geng Ayam - CABANG SIMULASI",
        receiptHeader: config.tagline,
        footer: "DATA UJI - lokasi dan transaksi simulasi",
        paymentMethods: ["CASH", "QRIS_MANUAL", "TRANSFER_MANUAL"],
      },
    });
    for (const staff of config.staff) {
      const home = "branch" in staff && staff.branch ? branch : mainOutlet;
      const user = await tx.user.create({
        data: {
          outletId: home.id,
          name: staff.name,
          email: staff.email,
          role: staff.role,
          passwordHash,
          createdAt: new Date(),
          active: true,
          activationPending: false,
        },
      });
      if (staff.both)
        await tx.membership.create({
          data: { userId: user.id, outletId: branch.id, role: staff.role },
        });
    }
    for (const outlet of [mainOutlet, branch]) {
      const categories = new Map<string, string>();
      for (const item of config.menu) {
        let categoryId = categories.get(item.category);
        if (!categoryId) {
          const category = await tx.category.create({
            data: {
              outletId: outlet.id,
              name: item.category,
              sortOrder: categories.size,
            },
          });
          categoryId = category.id;
          categories.set(item.category, categoryId);
        }
        await tx.menuItem.create({
          data: {
            outletId: outlet.id,
            categoryId,
            name: item.name,
            price: item.price,
            description:
              "DATA UJI: contoh menu dan harga, bukan daftar menu resmi",
            labels: ["DATA UJI"],
          },
        });
      }
      await tx.onboardingState.create({ data: { outletId: outlet.id } });
    }
    for (let i = 1; i <= 3; i++)
      await tx.diningTable.create({
        data: {
          outletId: mainOutlet.id,
          label: String(i).padStart(2, "0"),
          token: token(),
        },
      });
    const marker = await tx.audit.create({
      data: {
        outletId: mainOutlet.id,
        actorId: config.actor,
        action: config.marker,
        entityId: organization.id,
      },
    });
    return { main: mainOutlet, branch, at: marker.createdAt };
  });
}
export async function seedGengAyam(db: Database, password: string) {
  requireDemoPassword(password);
  const f = await foundation(db, password);
  const outletIds = [f.main.id, f.branch.id];
  const summary = async (created: boolean) => ({
    created,
    organizationId: f.main.organizationId,
    outlets: [
      { id: f.main.id, slug: f.main.slug },
      { id: f.branch.id, slug: f.branch.slug },
    ],
    users: await db.user.count({ where: { outletId: { in: outletIds } } }),
    journals: await db.journal.count({
      where: { outletId: { in: outletIds } },
    }),
    refunds: await db.paymentRefund.count({
      where: { outletId: { in: outletIds } },
    }),
    attachments: await db.journalAttachment.count({
      where: { outletId: { in: outletIds } },
    }),
  });
  if (
    await db.audit.findFirst({
      where: {
        outletId: f.main.id,
        actorId: config.actor,
        action: config.marker + ".complete",
      },
    })
  )
    return summary(false);
  const commands = new Commands(db),
    finance = new FinanceService(db, commands),
    tables = new TablesService(db, commands),
    orders = new OrdersService(db, commands, tables),
    billing = new BillingService(db, commands, finance),
    refunds = new RefundsService(db, commands, finance),
    workspaces = new WorkspacesService(db, commands);
  const ownerUser = await db.user.findUniqueOrThrow({
    where: { email: "owner@gengayam.test" },
  });
  const owner = (outletId: string): StaffIdentity => ({
    id: ownerUser.id,
    name: ownerUser.name,
    role: "OWNER",
    outletId,
  });
  const key = (name: string) => `geng-ayam-demo:v1:${name}`;
  const accounts = new Map<
    string,
    { cash: string; bank: string; clearing?: string }
  >();
  for (const [index, outlet] of [f.main, f.branch].entries()) {
    const user = owner(outlet.id),
      prefix = index === 0 ? "main" : "branch";
    const cash = await finance.account(
      user,
      { name: "Kas operasional", type: "CASH" },
      key(`${prefix}:cash`),
    );
    const bank = await finance.account(
      user,
      { name: "Bank operasional (SIMULASI)", type: "BANK" },
      key(`${prefix}:bank`),
    );
    const clearing =
      index === 0
        ? await finance.account(
            user,
            { name: "QRIS tertunda (SIMULASI)", type: "CLEARING" },
            key(`${prefix}:clearing`),
          )
        : null;
    accounts.set(outlet.id, {
      cash: cash.id,
      bank: bank.id,
      clearing: clearing?.id,
    });
    await finance.savePaymentAccount(
      user,
      { method: "CASH", accountId: cash.id },
      key(`${prefix}:mapping-cash`),
    );
    await finance.savePaymentAccount(
      user,
      { method: "TRANSFER_MANUAL", accountId: bank.id },
      key(`${prefix}:mapping-bank`),
    );
    if (clearing)
      await finance.savePaymentAccount(
        user,
        { method: "QRIS_MANUAL", accountId: clearing.id },
        key(`${prefix}:mapping-qris`),
      );
    const logoKey = await gengAyamAsset(
      outlet.organizationId,
      outlet.id,
      gengAyamCard("GENG AYAM"),
    );
    const coverKey = await gengAyamAsset(
      outlet.organizationId,
      outlet.id,
      gengAyamCard("Geng Ayam - DATA UJI", "MENU DAN HARGA SIMULASI"),
    );
    const menu = await db.menuItem.findMany({ where: { outletId: outlet.id } });
    const images = await Promise.all(
      menu.map(async (item) => ({
        id: item.id,
        key: await gengAyamAsset(
          outlet.organizationId,
          outlet.id,
          gengAyamCard(item.name),
        ),
      })),
    );
    await db.serial(async (tx) => {
      for (const image of [logoKey, coverKey, ...images.map((i) => i.key)])
        if (
          !(await tx.audit.findFirst({
            where: {
              outletId: outlet.id,
              action: "image.upload",
              entityId: image,
            },
          }))
        )
          await audit(
            tx,
            outlet.id,
            user.id,
            "image.upload",
            image,
            "DATA UJI: ilustrasi seed Geng Ayam",
          );
      if (index === 0) {
        await tx.organization.updateMany({
          where: { id: outlet.organizationId, logoKey: null },
          data: { logoKey },
        });
        await tx.organization.updateMany({
          where: { id: outlet.organizationId, coverKey: null },
          data: { coverKey },
        });
      }
      for (const image of images)
        await tx.menuItem.updateMany({
          where: { id: image.id, outletId: outlet.id, imageKey: null },
          data: { imageKey: image.key },
        });
    });
    const category = await finance.category(
      user,
      "Bahan dan operasional (DATA UJI)",
      key(`${prefix}:category`),
    );
    const post = (
      suffix: string,
      input: Omit<FinancialInput, "effectiveAt" | "fee" | "reference"> & {
        fee?: number;
        reference?: string;
      },
    ) =>
      finance.transaction(
        user,
        {
          fee: 0,
          reference: "DATA-UJI-GENG-AYAM",
          effectiveAt: f.at.toISOString(),
          ...input,
        },
        key(`${prefix}:${suffix}`),
      );
    await post("opening-cash", {
      classification: "OPENING",
      accountId: cash.id,
      amount: index === 0 ? 5000000 : 2000000,
      description: "DATA UJI: saldo awal kas",
    });
    await post("opening-bank", {
      classification: "OPENING",
      accountId: bank.id,
      amount: index === 0 ? 10000000 : 3000000,
      description: "DATA UJI: saldo awal bank",
    });
    await post("income", {
      classification: "INCOME",
      accountId: cash.id,
      amount: index === 0 ? 350000 : 200000,
      description: "DATA UJI: penerimaan lain",
    });
    const expense = await post("expense", {
      classification: "EXPENSE",
      accountId: cash.id,
      amount: index === 0 ? 450000 : 120000,
      categoryId: category.id,
      description: "DATA UJI: pembelian bahan dan operasional",
    });
    if (index === 0) {
      await post("transfer", {
        classification: "TRANSFER",
        accountId: cash.id,
        targetAccountId: bank.id,
        amount: 1000000,
        description: "DATA UJI: setoran kas ke bank",
      });
      const proof = await sharp(
        Buffer.from(
          gengAyamCard(
            "BUKTI SIMULASI",
            "DATA UJI - PEMBELIAN BAHAN Rp450.000",
          ),
        ),
      )
        .png()
        .toBuffer();
      const digest = createHash("sha256").update(proof).digest("hex");
      await db.serial(async (tx) => {
        if (
          await tx.journalAttachment.findUnique({
            where: { journalId_digest: { journalId: expense.id, digest } },
          })
        )
          return;
        const used = await tx.journalAttachment.aggregate({
          where: { outletId: outlet.id },
          _sum: { bytes: true },
        });
        ensure(
          proof.length <= evidencePolicy.maxStoredBytes &&
            (used._sum.bytes ?? 0) + proof.length <=
              evidencePolicy.maxOutletBytes,
          "Kuota bukti dummy tidak cukup",
        );
        ensure(
          (await tx.journalAttachment.count({
            where: { journalId: expense.id },
          })) < evidencePolicy.maxPerJournal,
          "Jurnal dummy sudah mencapai batas bukti",
        );
        const evidence = await tx.journalAttachment.create({
          data: {
            organizationId: outlet.organizationId,
            outletId: outlet.id,
            journalId: expense.id,
            filename: "bukti-bahan-DATA-UJI.png",
            digest,
            bytes: proof.length,
            content: new Uint8Array(proof),
            createdBy: user.id,
          },
        });
        await audit(
          tx,
          outlet.id,
          user.id,
          "finance.attachment.create",
          evidence.id,
          "DATA UJI: bukti sintetis",
        );
      });
    }
  }
  const mainAccounts = accounts.get(f.main.id)!;
  const cashierUser = await db.user.findUniqueOrThrow({
    where: { email: "cashier@gengayam.test" },
  });
  const cashier: StaffIdentity = {
    id: cashierUser.id,
    outletId: f.main.id,
    name: cashierUser.name,
    role: "CASHIER",
  };
  for (const [index, method] of (["CASH", "QRIS_MANUAL"] as const).entries()) {
    const opened = await tables.openTakeaway(
      cashier,
      key(`pos:${method}:open`),
    );
    const item = await db.menuItem.findFirstOrThrow({
      where: { outletId: f.main.id, name: config.menu[index].name },
      include: menuDetails,
    });
    const quote = quoteSelection(item, []);
    ensure(quote.ok, "Menu dummy tidak dapat dihitung");
    const order = await orders.submit(
      {
        sessionId: opened.session.id,
        items: [
          {
            menuItemId: item.id,
            quantity: 2,
            modifierOptionIds: [],
            note: "DATA UJI Geng Ayam",
            expectedCatalogVersion: item.version,
            expectedUnitPriceMinor: quote.unitPrice,
          },
        ],
      },
      key(`pos:${method}:order`),
      { user: cashier },
    );
    await orders.transition(
      cashier,
      order.id,
      "ACCEPTED",
      key(`pos:${method}:accept`),
    );
    const bill = await billing.issue(
      cashier,
      opened.session.id,
      key(`pos:${method}:bill`),
    );
    const payment = await billing.pay(
      cashier,
      bill.id,
      {
        method,
        verified: method !== "CASH",
        ...(method === "CASH"
          ? { tendered: bill.total }
          : { reference: "DATA-UJI-QRIS" }),
      },
      key(`pos:${method}:pay`),
    );
    await orders.transition(
      cashier,
      order.id,
      "SERVED",
      key(`pos:${method}:serve`),
    );
    if (method === "CASH")
      await refunds.create(
        owner(f.main.id),
        payment.id,
        {
          accountId: mainAccounts.cash,
          amount: 10000,
          reason: "DATA UJI: contoh refund sebagian",
          reference: "DATA-UJI-REFUND",
          verified: true,
        },
        key("refund"),
      );
    else
      await finance.transaction(
        owner(f.main.id),
        {
          classification: "SETTLEMENT",
          accountId: mainAccounts.clearing!,
          targetAccountId: mainAccounts.bank,
          amount: bill.total,
          fee: 600,
          description: "DATA UJI: pencairan QRIS dengan biaya",
          reference: "DATA-UJI-SETTLEMENT",
          effectiveAt:
            typeof payment.createdAt === "string"
              ? payment.createdAt
              : payment.createdAt.toISOString(),
        },
        key("settlement"),
      );
  }
  for (const outlet of [f.main, f.branch]) {
    const viewer = await db.membership.findFirstOrThrow({
      where: { outletId: outlet.id, user: { email: "viewer@gengayam.test" } },
    });
    if (viewer.accessRevision === 0)
      await workspaces.saveAccess(owner(outlet.id), viewer.id, {
        revision: 0,
        customPermissions: false,
        permissions: [],
        accountScope: "SELECTED",
        accountIds: [
          outlet.id === f.main.id
            ? accounts.get(outlet.id)!.cash
            : accounts.get(outlet.id)!.bank,
        ],
      });
  }
  await db.serial(async (tx) => {
    await tx.onboardingState.updateMany({
      where: {
        outletId: { in: outletIds },
        step: 0,
        revision: 0,
        completedAt: null,
      },
      data: { step: 4, completedAt: new Date(), revision: { increment: 1 } },
    });
    if (
      !(await tx.audit.findFirst({
        where: {
          outletId: f.main.id,
          actorId: config.actor,
          action: config.marker + ".complete",
        },
      }))
    )
      await tx.audit.create({
        data: {
          outletId: f.main.id,
          actorId: config.actor,
          action: config.marker + ".complete",
          entityId: f.main.organizationId,
          reason: "Synthetic data only; no real payout, email or print",
        },
      });
  });
  return summary(true);
}
