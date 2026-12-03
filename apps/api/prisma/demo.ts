import { Database } from "../src/core/database";
import { testingDemo } from "./demo-config";
import { seedDemoData } from "./demo-data";
import { requireDemoPassword } from "./demo-policy";

const db = new Database();
async function main() {
  const result = await seedDemoData(db, requireDemoPassword());
  console.log(result.created ? "Dummy fixtures ready." : "Dummy fixtures already exist; data and passwords were not reset.");
  console.log(JSON.stringify(result, null, 2));
  console.log("Login accounts:", testingDemo.staff.map(user => user.email).join(", "));
  console.log("Menu: /m/" + testingDemo.slug);
}
void main().catch(error => { console.error(error instanceof Error ? error.message : "Dummy seed failed"); process.exitCode = 1; }).finally(() => db.$disconnect());
