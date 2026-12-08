import { readdir, readFile, mkdir, writeFile, lstat } from "node:fs/promises";
import { resolve, join } from "node:path";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3";
import {
  PublicAssetStorage,
  publicAssetLimit,
  validPublicAssetKey,
} from "../src/core/asset-storage";

const sha = (content: Buffer) =>
  createHash("sha256").update(content).digest("hex");
function fileKey(objectKey: string) {
  if (objectKey.startsWith("legacy/")) return objectKey.slice(7);
  const parts =
    /^organizations\/([a-f0-9-]{36})\/outlets\/([a-f0-9-]{36})\/([a-f0-9-]{36}\.webp)$/.exec(
      objectKey,
    );
  return parts ? `${parts[1]}_${parts[2]}_${parts[3]}` : "";
}
async function buffer(storage: PublicAssetStorage, key: string) {
  const result = await storage.read(key, false),
    chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of result.stream) {
    length += chunk.length;
    if (length > publicAssetLimit) {
      result.stream.destroy();
      throw new Error("Asset exceeds export limit");
    }
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}
async function localFiles(directory: string) {
  try {
    return (await readdir(directory, { withFileTypes: true }))
      .filter((f) => f.isFile() && validPublicAssetKey(f.name))
      .map((f) => f.name);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}
async function verifiedWrite(path: string, content: Buffer) {
  try {
    await writeFile(path, content, { flag: "wx" });
  } catch (error) {
    if (
      (error as NodeJS.ErrnoException).code !== "EEXIST" ||
      sha(await readFile(path)) !== sha(content)
    )
      throw new Error("Existing export differs; no overwrite performed");
  }
}
async function main() {
  const command = process.argv[2],
    storage = new PublicAssetStorage();
  try {
    const source = resolve(storage.config.directory);
    if (command === "migrate") {
      if (storage.config.provider !== "s3")
        throw new Error("Migration requires ASSET_STORAGE_PROVIDER=s3");
      await storage.ready();
      const files = await localFiles(source);
      let count = 0,
        bytes = 0;
      for (const key of files) {
        const info = await lstat(join(source, key));
        if (info.size > publicAssetLimit)
          throw new Error("Local asset exceeds migration limit");
        bytes += info.size;
        if (process.argv.includes("--apply")) {
          const content = await readFile(join(source, key));
          await storage.put(key, content);
          if (sha(await buffer(storage, key)) !== sha(content))
            throw new Error("Migration checksum mismatch");
        }
        count++;
      }
      console.log(
        JSON.stringify({
          mode: process.argv.includes("--apply")
            ? "copied-and-verified"
            : "dry-run",
          files: count,
          bytes,
          localCopiesRetained: true,
        }),
      );
      return;
    }
    if (command !== "export")
      throw new Error(
        "Use migrate [--apply] or export --directory PATH [--tar]",
      );
    const position = process.argv.indexOf("--directory");
    if (position < 0 || !process.argv[position + 1])
      throw new Error("Export directory required");
    const destination = resolve(process.argv[position + 1]);
    if (destination === source)
      throw new Error("Export to a separate backup directory");
    await mkdir(destination, { recursive: true, mode: 0o700 });
    let count = 0;
    for (const key of await localFiles(source)) {
      const info = await lstat(join(source, key));
      if (info.size > publicAssetLimit)
        throw new Error("Local asset exceeds export limit");
      await verifiedWrite(
        join(destination, key),
        await readFile(join(source, key)),
      );
      count++;
    }
    if (storage.config.provider === "s3") {
      const config = storage.config;
      const s3 = new S3Client({
        endpoint: config.endpoint,
        region: config.region,
        forcePathStyle: true,
        credentials: {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey,
        },
        maxAttempts: 2,
      });
      try {
        let next: string | undefined;
        do {
          const page = await s3.send(
            new ListObjectsV2Command({
              Bucket: config.bucket,
              ContinuationToken: next,
            }),
            { abortSignal: AbortSignal.timeout(15000) },
          );
          for (const object of page.Contents ?? []) {
            const key = fileKey(object.Key ?? "");
            if (!validPublicAssetKey(key))
              throw new Error(
                "Bucket contains an unsupported object; export aborted",
              );
            await verifiedWrite(
              join(destination, key),
              await buffer(storage, key),
            );
            count++;
          }
          next = page.IsTruncated ? page.NextContinuationToken : undefined;
        } while (next);
      } finally {
        s3.destroy();
      }
    }
    if (process.argv.includes("--tar")) {
      await new Promise<void>((done, reject) => {
        const child = spawn("tar", ["-cf", "-", "-C", destination, "."], {
          stdio: ["ignore", "inherit", "inherit"],
          windowsHide: true,
        });
        child.on("error", reject);
        child.on("exit", (code) =>
          code === 0 ? done() : reject(new Error("Asset archive failed")),
        );
      });
    } else console.log(JSON.stringify({ mode: "exported", operations: count }));
  } finally {
    storage.close();
  }
}
void main().catch(() => {
  console.error(
    "Asset operation failed; check storage configuration, availability, capacity and checksums. No source files were deleted.",
  );
  process.exitCode = 1;
});
