import { PrismaClient } from "@prisma/client";
import { seedDemoShop } from "./demo-shop";
import { basicDemo } from "./demo-config";
import { requireDemoPassword } from "./demo-policy";
const db = new PrismaClient();
async function main() {
  const result = await seedDemoShop(db, requireDemoPassword(), basicDemo);
  console.log(result.created ? "Synthetic demo created." : "Demo exists; only missing demo images refreshed.");
  console.log(basicDemo.staff.map(user => user.email).join(", "));
}
void main().catch(error => { console.error(error instanceof Error ? error.message : "Seed failed"); process.exitCode = 1; }).finally(() => db.$disconnect());
