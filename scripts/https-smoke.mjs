/* global console */
// Local rehearsal only. Never disables certificate checking for production traffic.
import { chromium } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { writeFile, mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import contracts from "../packages/contracts/dist/index.js";
const port = Number(process.argv[2] ?? 8446);
if (!Number.isInteger(port) || port < 1024 || port > 65535)
  throw new Error("Use a local rehearsal port");
const origin = `https://localhost:${port}`;
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  ignoreHTTPSErrors: true,
  baseURL: origin,
});
try {
  const request = context.request;
  async function post(path, body) {
    const response = await request.post(`/api/v1${path}`, {
      headers: { Origin: origin, "Idempotency-Key": randomUUID() },
      data: body,
    });
    assert.equal(response.status(), 201, `${path}: ${response.status()}`);
    return { response, data: await response.json() };
  }
  assert.equal((await request.get("/api/v1/health/ready")).status(), 200);
  const tag = randomUUID();
  const owner = await post("/auth/register", {
    email: `https-smoke-${tag}@test.local`,
    password: `Smoke-password-${tag}!`,
    userName: "Owner Uji HTTPS",
    name: "DATA UJI Production Rehearsal",
    outletName: "Local rehearsal",
    slug: `https-${tag}`,
    businessType: "GENERAL",
  });
  const cookie = owner.response.headers()["set-cookie"] ?? "";
  assert.match(cookie, /Secure/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/i);
  assert.equal((await request.get("/api/v1/auth/me")).status(), 200);
  const page = await context.newPage();
  await page.goto("/finance");
  await page
    .getByRole("heading", { name: "Dashboard cashflow", exact: true })
    .waitFor();
  const screenshot = await page.screenshot({
    clip: { x: 0, y: 0, width: 16, height: 16 },
  });
  const publicImage = await request.post("/api/v1/admin/uploads", {
    headers: { Origin: origin },
    multipart: {
      [contracts.imageUploadPolicy.field]: {
        name: "https-smoke.png",
        mimeType: "image/png",
        buffer: screenshot,
      },
    },
  });
  assert.equal(publicImage.status(), 201);
  const publicKey = (await publicImage.json()).key;
  assert.equal((await request.get(`/uploads/${publicKey}`)).status(), 200);
  const account = await post("/finance/accounts", {
    name: "Kas uji pemulihan",
    type: "CASH",
  });
  const journal = await post("/finance/transactions", {
    classification: "OPENING",
    accountId: account.data.id,
    amount: 100000,
    fee: 0,
    description: "DATA UJI Backup",
    reference: "",
    effectiveAt: new Date().toISOString(),
  });
  const proof = await request.post(
    `/api/v1/finance/transactions/${journal.data.id}/attachments`,
    {
      headers: { Origin: origin },
      multipart: {
        file: {
          name: "private-proof.png",
          mimeType: "image/png",
          buffer: screenshot,
        },
      },
    },
  );
  assert.equal(proof.status(), 201);
  const evidence = (await proof.json()).id;
  const download = await request.get(
    `/api/v1/finance/attachments/${evidence}/download`,
  );
  assert.equal(download.status(), 200);
  assert.equal(download.headers()["cache-control"], "no-store");
  assert.equal(download.headers()["x-content-type-options"], "nosniff");
  assert.equal((await request.get(`/uploads/${evidence}.png`)).status(), 404);
  assert.equal((await request.get("/api/docs")).status(), 404);
  assert.equal(
    (
      await request.post("/api/v1/workspaces/switch", {
        headers: { Origin: "https://attacker.invalid" },
        data: { outletId: owner.data.outletId },
      })
    ).status(),
    403,
  );
  let limited = false;
  for (let i = 0; i < 31; i++) {
    const response = await request.post("/api/v1/auth/login", {
      headers: { Origin: origin, "X-Forwarded-For": `198.51.100.${i + 1}` },
      data: {
        email: `no-user-${tag}@test.local`,
        password: "Invalid-password!",
      },
    });
    if (response.status() === 429) {
      limited = true;
      break;
    }
    assert.equal(response.status(), 401);
  }
  assert.equal(limited, true, "Forged forwarded IP bypassed limiter");
  assert.equal((await request.get("/api/v1/auth/me")).status(), 200);
  await mkdir("tmp", { recursive: true });
  await writeFile(
    "tmp/https-smoke.json",
    JSON.stringify(
      {
        origin,
        checkedAt: new Date().toISOString(),
        secureCookie: true,
        csrf: true,
        rateLimit: true,
        privateEvidence: true,
        publicKey,
      },
      null,
      2,
    ),
    { mode: 0o600 },
  );
  console.log(
    "Local HTTPS, Secure/HttpOnly/SameSite cookie, private evidence, CSRF and forwarded-IP rate limit checks passed",
  );
} finally {
  await context.close();
  await browser.close();
}
