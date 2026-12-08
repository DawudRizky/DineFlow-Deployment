import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join, resolve, relative } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import {
  PublicAssetStorage,
  publicObjectKey,
  scopedPublicAssetKey,
} from "../apps/api/src/core/asset-storage";
import { storageConfiguration } from "../apps/api/src/core/environment";

test("public object keys are flat at the URL and scoped in storage; unsafe/private paths are rejected", () => {
  const org = randomUUID(),
    outlet = randomUUID(),
    key = scopedPublicAssetKey(org, outlet);
  assert.ok(
    publicObjectKey(key).startsWith(`organizations/${org}/outlets/${outlet}/`),
  );
  assert.equal(publicObjectKey("demo-1.webp"), "legacy/demo-1.webp");
  for (const invalid of [
    "../secret.png",
    ".env",
    "finance/proof.png",
    "x.svg",
    "x.html",
    "x\\image.png",
  ])
    assert.throws(() => publicObjectKey(invalid));
});

test("storage configuration rejects unsafe endpoints and does not expose secrets", () => {
  const env = {
    ASSET_STORAGE_PROVIDER: "s3",
    S3_ENDPOINT: "http://127.0.0.1:19000",
    S3_PUBLIC_BUCKET: "flowbase-public",
    S3_ACCESS_KEY_ID: "app-user",
    S3_SECRET_ACCESS_KEY: "test-only-storage-password-123456789",
  };
  assert.equal(storageConfiguration(env).provider, "s3");
  for (const bad of [
    { S3_ENDPOINT: "http://remote.example" },
    { S3_ENDPOINT: "https://user:secret@localhost" },
    { S3_PUBLIC_BUCKET: "../private" },
    { S3_SECRET_ACCESS_KEY: "secret" },
    { ASSET_STORAGE_PROVIDER: "invalid" },
  ])
    assert.throws(
      () => storageConfiguration({ ...env, ...bad }),
      (error) =>
        error instanceof Error &&
        !error.message.includes(env.S3_SECRET_ACCESS_KEY),
    );
});

test("local adapter preserves bytes, supports identical retries and never overwrites existing assets", async () => {
  const directory = await mkdtemp(join(tmpdir(), "flowbase-storage-test-"));
  const store = new PublicAssetStorage({ provider: "local", directory });
  try {
    await store.ready();
    const body = Buffer.from("synthetic image bytes");
    await store.put("test.webp", body);
    await store.put("test.webp", body);
    await assert.rejects(
      store.put("test.webp", Buffer.from("changed")),
      /no overwrite/,
    );
    assert.deepEqual(await readFile(join(directory, "test.webp")), body);
    const file = await store.read("test.webp");
    assert.equal(file.type, "image/webp");
    assert.equal(file.bytes, body.length);
    file.stream.destroy();
    await assert.rejects(store.read("missing.webp"));
    await assert.rejects(store.read("../outside.png"));
  } finally {
    store.close();
    const child = relative(resolve(tmpdir()), resolve(directory));
    if (child.startsWith("flowbase-storage-test-") && !child.includes(".."))
      await rm(directory, { recursive: true, force: true });
  }
});
