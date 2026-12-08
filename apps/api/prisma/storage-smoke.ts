import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import {
  S3Client,
  DeleteObjectCommand,
  CreateBucketCommand,
} from "@aws-sdk/client-s3";
import {
  PublicAssetStorage,
  scopedPublicAssetKey,
  publicObjectKey,
} from "../src/core/asset-storage";

let phase = "configuration";
async function main() {
  const storage = new PublicAssetStorage(),
    config = storage.config;
  if (config.provider !== "s3") throw new Error("S3 configuration required");
  const key = scopedPublicAssetKey(randomUUID(), randomUUID());
  const client = new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
  let created = false;
  try {
    phase = "readiness";
    await storage.ready();
    const content = await sharp({
      create: { width: 2, height: 2, channels: 3, background: "#245c48" },
    })
      .webp()
      .toBuffer();
    phase = "write";
    await storage.put(key, content);
    created = true;
    phase = "identical retry";
    await storage.put(key, content);
    phase = "read";
    const read = await storage.read(key, false),
      parts: Buffer[] = [];
    for await (const part of read.stream) parts.push(Buffer.from(part));
    assert.deepEqual(Buffer.concat(parts), content);
    phase = "overwrite rejection";
    await assert.rejects(
      storage.put(key, Buffer.from("different content")),
      /Existing asset differs/,
    );
    phase = "anonymous denial";
    const anonymous = await fetch(
      `${config.endpoint}/${config.bucket}/${publicObjectKey(key)}`,
    );
    assert.equal(anonymous.status, 403);
    phase = "delete denial";
    await assert.rejects(
      client.send(
        new DeleteObjectCommand({
          Bucket: config.bucket,
          Key: publicObjectKey(key),
        }),
      ),
      (error) =>
        (error as { $metadata?: { httpStatusCode: number } }).$metadata
          ?.httpStatusCode === 403,
    );
    phase = "admin denial";
    await assert.rejects(
      client.send(
        new CreateBucketCommand({ Bucket: `flowbase-denied-${randomUUID()}` }),
      ),
      (error) =>
        (error as { $metadata?: { httpStatusCode: number } }).$metadata
          ?.httpStatusCode === 403,
    );
    console.log(
      JSON.stringify({
        readiness: "passed",
        signedReadWrite: "passed",
        immutableRetry: "passed",
        anonymousDenied: true,
        appDeleteDenied: true,
        appAdminDenied: true,
      }),
    );
  } finally {
    client.destroy();
    storage.close();
    if (
      created &&
      process.env.SILO_ROOT_USER &&
      process.env.SILO_ROOT_PASSWORD
    ) {
      const admin = new S3Client({
        endpoint: config.endpoint,
        region: config.region,
        forcePathStyle: true,
        credentials: {
          accessKeyId: process.env.SILO_ROOT_USER,
          secretAccessKey: process.env.SILO_ROOT_PASSWORD,
        },
      });
      try {
        await admin.send(
          new DeleteObjectCommand({
            Bucket: config.bucket,
            Key: publicObjectKey(key),
          }),
        );
      } finally {
        admin.destroy();
      }
    }
  }
}
void main().catch((error: Error) => {
  console.error(
    JSON.stringify({
      result: "Silo smoke failed",
      phase,
      errorType: error.name,
      location: error.stack
        ?.split("\n")
        .find((line) => line.includes("storage-smoke.js:")),
    }),
  );
  process.exitCode = 1;
});
