import { test } from "node:test";
import assert from "node:assert/strict";
import { ResourceCache } from "../apps/web/lib/resource-cache";

test("deduplicates concurrent reads; forced refresh and expiry reach the server", async () => {
  const cache = new ResourceCache();
  let calls = 0;
  const load = async () => ++calls;
  assert.deepEqual(await Promise.all([cache.read("a", 1000, load), cache.read("a", 1000, load)]), [1, 1]);
  assert.equal(await cache.read("a", 1000, load), 1);
  assert.equal(await cache.read("a", 1000, load, true), 2);
  await cache.read("expired", 0, load);
  await cache.read("expired", 0, load);
  assert.equal(calls, 4);
});

test("scope changes and logout discard cached and late responses", async () => {
  const cache = new ResourceCache();
  cache.setScope("user-a:tenant-a:outlet-a:all");
  await cache.read("summary", 30000, async () => "private-a");
  let resolve!: (value: string) => void;
  const late = cache.read("pending", 30000, () => new Promise<string>(done => { resolve = done; }));
  cache.setScope("user-a:tenant-a:outlet-b:selected");
  resolve("private-a");
  await assert.rejects(late, /Workspace/);
  assert.equal(await cache.read("summary", 30000, async () => "private-b"), "private-b");
  cache.clear();
  assert.equal(await cache.read("summary", 30000, async () => "logged-out"), "logged-out");
});

test("expired values reload and the cache has a bounded working set", async () => {
  const cache = new ResourceCache();
  await cache.read("short", 1, async () => "old");
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(await cache.read("short", 1000, async () => "fresh"), "fresh");
  for (let i = 0; i < 101; i++) await cache.read(`key-${i}`, 30000, async () => i);
  assert.equal(await cache.read("key-0", 30000, async () => "evicted"), "evicted");
});

test("failed requests are not cached and old completions cannot remove newer requests", async () => {
  const cache = new ResourceCache();
  await assert.rejects(cache.read("a", 1000, async () => { throw new Error("offline"); }));
  assert.equal(await cache.read("a", 1000, async () => "online"), "online");
  let resolve!: (value: string) => void;
  const old = cache.read("b", 1000, () => new Promise<string>(done => { resolve = done; }));
  cache.clear();
  const current = cache.read("b", 1000, async () => "new");
  resolve("old");
  await assert.rejects(old);
  assert.equal(await current, "new");
  assert.equal(await cache.read("b", 1000, async () => "wrong"), "new");
});
