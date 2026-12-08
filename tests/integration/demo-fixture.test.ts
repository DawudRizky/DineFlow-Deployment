import assert from "node:assert/strict";
import test from "node:test";
import { Database } from "../../apps/api/src/core/database";
import { seedDemoData } from "../../apps/api/prisma/demo-data";
import { testDatabaseUrl } from "../support/database";
import { seedDemoShop } from "../../apps/api/prisma/demo-shop";
import { basicDemo } from "../../apps/api/prisma/demo-config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "../../apps/api/src/auth/passwords";

test("dummy outlet contains operational scenarios and reruns preserve records", async () => {
  const db = new Database({ datasources: { db: { url: testDatabaseUrl() } } });
  try {
    const first = await seedDemoData(db, "DineFlow-test-fixtures-2026!");
    assert.deepEqual([first.menu, first.categories, first.tables, first.orders, first.bills, first.payments], [9, 3, 5, 10, 4, 2]);
    const before = await db.user.findMany({ where: { outletId: first.outletId }, orderBy: { id: "asc" } });
    const again = await seedDemoData(db, "Different-password-do-not-reset!");
    assert.equal(again.created, false);
    assert.equal(again.orders, first.orders);
    assert.deepEqual(await db.user.findMany({ where: { outletId: first.outletId }, orderBy: { id: "asc" } }), before);
    const orders = await db.order.findMany({ where: { outletId: first.outletId } });
    assert.deepEqual(new Set(orders.map(order => order.status)), new Set(["PENDING", "ACCEPTED", "PREPARING", "READY", "SERVED", "REJECTED", "CANCELLED"]));
    const bills = await db.bill.findMany({ where: { outletId: first.outletId }, include: { payment: true, session: true } });
    assert.deepEqual(new Set(bills.map(bill => bill.status)), new Set(["PAID", "ISSUED", "VOID"]));
    assert.deepEqual(new Set(bills.flatMap(bill => bill.payment ? [bill.payment.method] : [])), new Set(["CASH", "QRIS_MANUAL"]));
    assert.ok(bills.some(bill => bill.status === "PAID" && bill.session.tableId === null && bill.session.status === "CLOSED"));
  } finally {
    await db.$disconnect();
  }
});

test("basic seed refuses unmarked slugs and foreign emails without changing existing records",async()=>{
  const db=new Database({datasources:{db:{url:testDatabaseUrl()}}});
  try {
    const slug=`foreign-seed-${randomUUID()}`;
    const organization=await db.organization.create({data:{name:"DATA UJI foreign seed collision"}});
    const outlet=await db.outlet.create({data:{organizationId:organization.id,slug,name:"Existing unrelated outlet"}});
    const category=await db.category.create({data:{outletId:outlet.id,name:"Existing category"}});
    const item=await db.menuItem.create({data:{outletId:outlet.id,categoryId:category.id,name:"Butter Croissant",price:12345,imageKey:null}});
    await assert.rejects(seedDemoShop(db,"Seed-safety-test-2026!",{...basicDemo,slug}),/marker/);
    assert.deepEqual(await db.menuItem.findUniqueOrThrow({where:{id:item.id}}),item);
    assert.equal(await db.user.count({where:{outletId:outlet.id}}),0);
    const email=`foreign-seed-${randomUUID()}@test.local`;
    const user=await db.user.create({data:{email,name:"Existing account",role:"OWNER",outletId:outlet.id,passwordHash:await hashPassword("Existing-password-preserved-2026!")}});
    const unusedSlug=`unused-seed-${randomUUID()}`;
    await assert.rejects(seedDemoShop(db,"Seed-safety-test-2026!",{...basicDemo,slug:unusedSlug,staff:[{email,name:"Would overwrite",role:"OWNER"}]}),/email/);
    assert.equal(await db.outlet.count({where:{slug:unusedSlug}}),0);
    assert.deepEqual(await db.user.findUniqueOrThrow({where:{id:user.id}}),user);
  }finally{await db.$disconnect();}
});

test("basic seed is concurrent-safe, preserves credentials on rerun and rejects production",async()=>{
  const db=new Database({datasources:{db:{url:testDatabaseUrl()}}});
  const tag=randomUUID();
  const config={...basicDemo,slug:`basic-seed-${tag}`,staff:[{name:"Synthetic owner",email:`basic-seed-${tag}@test.local`,role:"OWNER" as const}]};
  try{
    const seeded=await Promise.all([seedDemoShop(db,"Seed-concurrency-test-2026!",config),seedDemoShop(db,"Seed-concurrency-test-2026!",config)]);
    assert.deepEqual(seeded.map(r=>r.created).sort(),[false,true]);
    assert.equal(seeded[0].outlet.id,seeded[1].outlet.id);
    const user=await db.user.findUniqueOrThrow({where:{email:config.staff[0].email}});
    assert.ok(user.createdAt);assert.equal(user.activationPending,false);assert.equal(user.active,true);
    assert.equal(await db.membership.count({where:{userId:user.id,active:true,role:"OWNER"}}),1);
    await seedDemoShop(db,"Different-password-must-not-reset!",config);
    assert.deepEqual(await db.user.findUniqueOrThrow({where:{id:user.id}}),user);
    assert.equal(await db.menuItem.count({where:{outletId:seeded[0].outlet.id}}),6);
    const previous=process.env.NODE_ENV;
    try{process.env.NODE_ENV="production";await assert.rejects(seedDemoShop(db,"Seed-concurrency-test-2026!",config),/production/);}
    finally{if(previous===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=previous;}
  }finally{await db.$disconnect();}
});
