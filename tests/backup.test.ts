import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  readFile,
  writeFile,
  rm,
  access,
  mkdir,
} from "node:fs/promises";
import { join, resolve, relative } from "node:path";
import { randomBytes } from "node:crypto";
// The CLI is intentionally plain Node.js so recovery does not depend on pnpm.
// @ts-expect-error Native operational module has no separate type declaration.
import { encryptBackup, decryptBackup } from "../scripts/backup-crypto.mjs";
test("encrypted backups round-trip and reject wrong keys/tampering without overwriting existing files", async () => {
  await mkdir(resolve("tmp"), { recursive: true });
  const dir = await mkdtemp(join(resolve("tmp"), "crypto-test-")),
    key = randomBytes(32),
    source = join(dir, "plain"),
    encrypted = join(dir, "encrypted");
  try {
    const content = randomBytes(1024 * 1024);
    await writeFile(source, content);
    await encryptBackup(source, encrypted, key);
    await decryptBackup(encrypted, join(dir, "restored"), key);
    assert.deepEqual(await readFile(join(dir, "restored")), content);
    await assert.rejects(
      decryptBackup(encrypted, join(dir, "wrong"), randomBytes(32)),
    );
    await assert.rejects(access(join(dir, "wrong")));
    const bytes = await readFile(encrypted);
    bytes[bytes.length - 20] ^= 1;
    await writeFile(join(dir, "tampered"), bytes);
    await assert.rejects(
      decryptBackup(join(dir, "tampered"), join(dir, "bad"), key),
    );
    await assert.rejects(access(join(dir, "bad")));
    await writeFile(join(dir, "existing"), "keep");
    await assert.rejects(decryptBackup(encrypted, join(dir, "existing"), key));
    assert.equal(await readFile(join(dir, "existing"), "utf8"), "keep");
  } finally {
    assert.equal(relative(resolve("tmp"), dir).startsWith(".."), false);
    await rm(dir, { recursive: true, force: true });
  }
});
