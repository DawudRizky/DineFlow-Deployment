import { demoMenu, type DemoMenuKey } from "./demo-menu";
import { requireDemoPassword } from "./demo-policy";
import { demoMarkers, type DemoShopConfig } from "./demo-config";
import { PrismaClient } from "../src/generated/prisma/client";
import { token } from "../src/core/commands";
import { hashPassword } from "../src/auth/passwords";
import { seedAssets } from "./demo-assets";
async function requireOwnedDemo(db: Pick<PrismaClient, "audit">, outletId: string, slug: string) {
  if (!await db.audit.findFirst({where:{outletId,actorId:demoMarkers.actor,action:demoMarkers.catalog,entityId:slug}}))
    throw new Error("Demo slug belongs to data without the expected seed marker; nothing was changed.");
}
export async function seedDemoShop(db: PrismaClient, password: string, config: DemoShopConfig) {
  requireDemoPassword(password);
  const existing = await db.outlet.findUnique({
    where: { slug: config.slug },
  });
  if (existing) await requireOwnedDemo(db, existing.id, config.slug);
  else if (await db.user.count({where:{email:{in:config.staff.map(s=>s.email)}}})) {
    // Another seed may have committed between the slug and email reads.
    const concurrent = await db.outlet.findUnique({where:{slug:config.slug}});
    if (!concurrent) throw new Error("Demo email already exists; no user or outlet was changed.");
    await requireOwnedDemo(db, concurrent.id, config.slug);
  }
  const images = await seedAssets();
  const passwordHash = await hashPassword(password);
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`demo:${config.slug}`}))`;
    const current = await tx.outlet.findUnique({where:{slug:config.slug}});
    if (current) {
      await requireOwnedDemo(tx, current.id, config.slug);
    for (const [name, imageKey] of Object.entries(images))
      await db.menuItem.updateMany({
        where: {
          outletId: current.id,
          name: demoMenu[name as DemoMenuKey].name,
          imageKey: null,
        },
        data: { imageKey },
      });
    console.log(
      "Demo outlet exists; missing demo images refreshed, other data unchanged.",
    );
    return { outlet: current, created: false };
  }
    if (await tx.user.count({where:{email:{in:config.staff.map(s=>s.email)}}}))
      throw new Error("Demo email already exists; no user or outlet was changed.");
    const organization = await tx.organization.create({
      data: { name: config.organizationName },
    });
    const outlet = await tx.outlet.create({
      data: {
        organizationId: organization.id,
        slug: config.slug,
        name: config.name,
        serviceBps: 500,
        taxBps: 1000,
      },
    });
    for (const { name, email, role } of config.staff)
      await tx.user.create({
        data: { name, email, role, passwordHash, outletId: outlet.id, createdAt: new Date(), active:true, activationPending:false },
      });
    const bakery = await tx.category.create({
      data: { outletId: outlet.id, name: "Dari oven", sortOrder: 0 },
    });
    const drinks = await tx.category.create({
      data: { outletId: outlet.id, name: "Teman bersantai", sortOrder: 1 },
    });
    for (const [key, { name, description, price, category }] of Object.entries(
      demoMenu,
    )) {
      const categoryId = category === "drinks" ? drinks.id : bakery.id;
      await tx.menuItem.create({
        data: {
          outletId: outlet.id,
          categoryId,
          name,
          description,
          price,
          imageKey: images[key as DemoMenuKey],
          ...(categoryId === drinks.id
            ? {
                groups: {
                  create: [
                    {
                      name: "Suhu",
                      min: 1,
                      max: 1,
                      options: {
                        create: [
                          { name: "Dingin", price: 0 },
                          { name: "Hangat", price: 0 },
                        ],
                      },
                    },
                    {
                      name: "Tambahan",
                      min: 0,
                      max: 1,
                      options: {
                        create: [{ name: "Extra shot", price: 5000 }],
                      },
                    },
                  ],
                },
              }
            : {}),
        },
      });
    }
    for (let i = 1; i <= config.tableCount; i++)
      await tx.diningTable.create({
        data: {
          outletId: outlet.id,
          label: String(i).padStart(2, "0"),
          token: token(),
        },
      });
    if (config.extraCatalog) {
      const hidden = await tx.category.create({ data: { outletId: outlet.id, name: "Kategori uji tersembunyi", active: false } });
      for (const item of [
        { name: "Roti Uji Habis", description: "DATA UJI: produk sedang habis", price: 18000, categoryId: bakery.id, available: false },
        { name: "Roti Uji Arsip", description: "DATA UJI: produk diarsipkan", price: 20000, categoryId: bakery.id, archived: true },
        { name: "Roti Uji Tersembunyi", description: "DATA UJI: kategori nonaktif", price: 17000, categoryId: hidden.id },
      ]) await tx.menuItem.create({ data: { outletId: outlet.id, imageKey: images.butter, ...item } });
    }
    await tx.audit.create({ data: { outletId: outlet.id, actorId: demoMarkers.actor, action: demoMarkers.catalog, entityId: config.slug } });
    return {outlet,created:true};
  }, {maxWait:10000,timeout:15000});
}
