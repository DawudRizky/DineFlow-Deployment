/* global console */
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
const files = readdirSync("tests/integration")
  .filter((file) => file.endsWith(".test.ts"))
  .map((file) => `tests/integration/${file}`);
// A developer's selected live S3 bucket must never receive isolated DB fixtures.
const result = spawnSync(
  process.execPath,
  ["node_modules/tsx/dist/cli.mjs", "--test", "--test-concurrency=1", ...files],
  {
    env: { ...process.env, ASSET_STORAGE_PROVIDER: "local" },
    stdio: "inherit",
    windowsHide: true,
  },
);
if (result.error) console.error("Integration runner failed to start");
process.exitCode = result.status ?? 1;
