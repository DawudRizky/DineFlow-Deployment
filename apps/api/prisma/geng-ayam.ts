import { Database } from "../src/core/database";
import { seedGengAyam } from "./geng-ayam-data";
import { gengAyamDemo } from "./geng-ayam-config";
import { requireDemoPassword } from "./demo-policy";
const db = new Database();
async function main() {
  const result = await seedGengAyam(db, requireDemoPassword());
  console.log(JSON.stringify(result, null, 2));
  console.log(
    result.created
      ? "Dummy Geng Ayam ready; all amounts and menu prices are simulated."
      : "Existing dummy preserved; no credentials or transactions reset.",
  );
  console.log(
    "Login accounts:",
    gengAyamDemo.staff.map((s) => `${s.role}: ${s.email}`).join(", "),
  );
}
void main()
  .catch((error) => {
    console.error(
      error instanceof Error ? error.message : "Geng Ayam seed failed",
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
