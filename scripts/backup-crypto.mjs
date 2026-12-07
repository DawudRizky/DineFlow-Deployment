import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  createHash,
} from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, open, stat, unlink } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { Buffer } from "node:buffer";
const magic = Buffer.from("FLOWBASE-BACKUP-1\n");
export async function backupKey(file) {
  const value = (await readFile(file, "utf8")).trim();
  if (!/^[a-f0-9]{64}$/i.test(value))
    throw new Error("Backup key must contain 64 hex characters");
  return Buffer.from(value, "hex");
}
export async function checksum(file) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}
export async function encryptBackup(source, target, key) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key, iv);
  const handle = await open(target, "wx", 0o600);
  await handle.write(Buffer.concat([magic, iv]));
  try {
    await pipeline(
      createReadStream(source),
      cipher,
      handle.createWriteStream({ start: magic.length + 12 }),
    );
    const tail = await open(target, "a");
    try {
      await tail.write(cipher.getAuthTag());
    } finally {
      await tail.close();
    }
  } catch (error) {
    await handle.close().catch(() => {});
    await unlink(target).catch(() => {});
    throw error;
  }
}
export async function decryptBackup(source, target, key) {
  const size = (await stat(source)).size,
    headerLength = magic.length + 12;
  if (size < headerLength + 16) throw new Error("Invalid backup format");
  const handle = await open(source, "r");
  const header = Buffer.alloc(headerLength),
    tag = Buffer.alloc(16);
  try {
    await handle.read(header, 0, header.length, 0);
    await handle.read(tag, 0, 16, size - 16);
  } finally {
    await handle.close();
  }
  if (!header.subarray(0, magic.length).equals(magic))
    throw new Error("Invalid backup format");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    header.subarray(magic.length),
  );
  decipher.setAuthTag(tag);
  const output = await open(target, "wx", 0o600);
  try {
    await pipeline(
      createReadStream(source, { start: headerLength, end: size - 17 }),
      decipher,
      output.createWriteStream(),
    );
  } catch (error) {
    await output.close().catch(() => {});
    await unlink(target).catch(() => {});
    throw error;
  }
}
