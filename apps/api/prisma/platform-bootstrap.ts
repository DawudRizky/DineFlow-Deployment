import { Database } from "../src/core/database";
import { provisionPlatformAdmin } from "./platform-provision";
const db = new Database();
void provisionPlatformAdmin(db).then(() => {
    console.log("Platform administrator created. Remove bootstrap credentials from the environment.");
}).catch(() => {
    console.error("Platform bootstrap failed; verify configuration, database availability and whether bootstrap already completed.");
    process.exitCode = 1;
}).finally(() => db.$disconnect());
