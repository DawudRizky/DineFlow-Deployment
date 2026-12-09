import { Database } from "../src/core/database";
import { provisionPlatformAdmin } from "./platform-provision";

const db = new Database();
void provisionPlatformAdmin(db, true).then((created) => {
  console.log(created
    ? "Superadmin created. Sign in at /staff/login using email and password."
    : "Superadmin already exists; credentials and sessions were preserved.");
}).catch(() => {
  console.error("Superadmin seed failed; check private configuration and database. Existing different administrators require explicit host recovery.");
  process.exitCode = 1;
}).finally(() => db.$disconnect());
