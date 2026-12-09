import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { Database } from "../../apps/api/src/core/database";
import { AccountMailWorker } from "../../apps/api/src/auth/account-mail.worker";
import { hashPassword } from "../../apps/api/src/auth/passwords";
import { sealToken, openToken } from "../../apps/api/src/auth/link-tokens";
import { totpCode } from "../../apps/api/src/platform/totp";
import { testDatabaseUrl } from "../support/database";
import { smtpReceiver, resetTokenFromMail } from "../support/smtp";
const db = new Database({ datasources: { db: { url: testDatabaseUrl() } } });
const origin = "http://localhost:3136", base = "http://localhost:3137/api/v1", password = "Activation-email-test-2026!", secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
let server: ChildProcess, smtp: Awaited<ReturnType<typeof smtpReceiver>>, cookie: string;
async function call(path: string, body?: unknown, auth = cookie) { const r = await fetch(base + path, { method: body === undefined ? "GET" : "POST", headers: { Origin: origin, "Content-Type": "application/json", Cookie: auth ?? "", "Idempotency-Key": randomUUID() }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }); return { status: r.status, data: await r.json(), cookie: r.headers.getSetCookie().map(c => c.split(';')[0]).join('; ') }; }
async function until(check: () => Promise<boolean>) { for (let i = 0; i < 150; i++) {
    if (await check())
        return;
    await new Promise(r => setTimeout(r, 100));
} throw Error("Email verification timed out"); }
async function account() { const tag = randomUUID(); const r = await call("/platform/accounts", { email: `activation-${tag}@test.local`, name: "Activation fixture", role: "OWNER", business: { name: "DATA UJI Mail", outletName: "Utama", slug: `mail-${tag}` } }); assert.equal(r.status, 201, JSON.stringify(r.data)); return r.data.id as string; }
before(async () => {
    smtp = await smtpReceiver();
    Object.assign(process.env, { NODE_ENV: "test", APP_ORIGIN: origin, LINK_TOKEN_KEY: randomBytes(32).toString("hex"), SMTP_HOST: "127.0.0.1", SMTP_PORT: String(smtp.port), SMTP_FROM: "activation@test.local", SMTP_SECURE: "false", SMTP_REQUIRE_TLS: "false", SMTP_USER: "", SMTP_PASSWORD: "" });
    const email = `mail-admin-${randomUUID()}@test.local`;
    await db.platformAdmin.create({ data: { email, name: "Mail tester", passwordHash: await hashPassword(password), encryptedTotpSecret: sealToken(secret) } });
    server = spawn(process.execPath, ["apps/api/dist/apps/api/src/main.js"], { env: { ...process.env, DATABASE_URL: testDatabaseUrl(), ASSET_STORAGE_PROVIDER: "local", PORT: "3137" }, stdio: "ignore", windowsHide: true });
    await until(async () => { try {
        return (await fetch(base + "/health/ready")).ok;
    }
    catch {
        return false;
    } });
    const login = await call("/platform/login", { email, password, code: totpCode(secret, Math.floor(Date.now() / 30000)) }, "");
    assert.equal(login.status, 201);
    cookie = login.cookie;
});
after(async () => { server?.kill(); await smtp?.close(); await db.$disconnect(); });
test("account creation auto-queues encrypted activation; shared worker claims prevent concurrent duplicate delivery", async () => {
    smtp.reject(true);
    const count = smtp.messages.length;
    const id = await account();
    await until(async () => !!await db.accountActivation.findFirst({ where: { userId: id, attempts: 1, lastErrorCode: "DELIVERY_FAILED", deliveryLeaseUntil: null } }));
    const queued = await db.accountActivation.findFirstOrThrow({ where: { userId: id } });
    assert.ok(queued.encryptedToken);
    assert.ok(queued.emailRequestedAt);
    assert.equal(queued.deliveredAt, null);
    assert.notEqual(queued.encryptedToken, openToken(queued.encryptedToken));
    await call(`/platform/accounts/${id}/activation/email`, {});
    assert.equal(await db.accountActivation.count({ where: { userId: id } }), 1);
    smtp.reject(false);
    await db.accountActivation.update({ where: { id: queued.id }, data: { nextAttemptAt: new Date() } });
    const firstWorker = new AccountMailWorker(db), secondWorker = new AccountMailWorker(db);
    await Promise.all([firstWorker.deliver(), secondWorker.deliver()]);
    await until(async () => !!(await db.accountActivation.findUniqueOrThrow({ where: { id: queued.id } })).deliveredAt);
    assert.equal(smtp.messages.length, count + 1);
    assert.ok(smtp.messages[count].replace(/=\r?\n/g, "").includes("/staff/activate"));
    const raw = resetTokenFromMail(smtp.messages[count]);
    const detail = await call(`/platform/accounts/${id}`);
    assert.equal(detail.status, 200);
    assert.ok(detail.data.activationDelivery.deliveredAt);
    assert.equal(JSON.stringify(detail.data).includes("encryptedToken"), false);
    assert.equal(JSON.stringify(detail.data).includes(raw), false);
    assert.equal((await call("/auth/activate", { token: raw, password }, "")).status, 201);
    assert.equal((await call("/auth/activate", { token: raw, password }, "")).status, 403);
    assert.equal((await db.accountActivation.findUniqueOrThrow({ where: { id: queued.id } })).encryptedToken, null);
    const owner = await call("/auth/login", { email: (await db.user.findUniqueOrThrow({ where: { id } })).email, password }, "");
    const request = await call("/workspaces/account-requests", { email: `approved-mail-${randomUUID()}@test.local`, name: "Approved email user", role: "VIEWER" }, owner.cookie);
    assert.equal(request.status, 201);
    const approved = await call(`/platform/requests/${request.data.id}/review`, { approved: true, reason: "Approve email activation fixture" });
    assert.equal(approved.status, 201);
    await until(async () => !!(await db.accountActivation.findFirst({ where: { userId: approved.data.accountId, deliveredAt: { not: null } } })));
});
test("delivery rejection stops after three attempts; manual fallback revokes queued tokens and recovery still delivers", async () => {
    smtp.reject(true);
    const id = await account();
    for (const attempt of [1, 2, 3]) {
        if (attempt > 1)
            await db.accountActivation.updateMany({ where: { userId: id }, data: { nextAttemptAt: new Date() } });
        await until(async () => !!await db.accountActivation.findFirst({ where: { userId: id, attempts: attempt, lastErrorCode: "DELIVERY_FAILED", deliveryLeaseUntil: null } }));
    }
    const failed = await db.accountActivation.findFirstOrThrow({ where: { userId: id } });
    assert.equal(failed.deliveredAt, null);
    assert.equal(failed.encryptedToken, null);
    assert.ok(failed.revokedAt);
    const manual = await call(`/platform/accounts/${id}/activation`, {});
    assert.equal(manual.status, 201);
    const raw = new URL(manual.data.url).hash.slice(7);
    smtp.reject(false);
    assert.equal((await call("/auth/activate", { token: raw, password }, "")).status, 201);
    const user = await db.user.findUniqueOrThrow({ where: { id } });
    const count = smtp.messages.length;
    assert.equal((await call("/auth/password/forgot", { email: user.email }, "")).status, 201);
    await until(async () => smtp.messages.length > count);
    assert.ok(smtp.messages[count].replace(/=\r?\n/g, "").includes("/staff/reset-password"));
});
test("manual reissue cancels pending delivery and rejects the previous token", async () => {
    smtp.reject(true);
    const id = await account();
    const pending = await db.accountActivation.findFirstOrThrow({ where: { userId: id } });
    const oldToken = openToken(pending.encryptedToken!);
    const manual = await call(`/platform/accounts/${id}/activation`, {});
    assert.equal(manual.status, 201);
    assert.equal((await call("/auth/activate", { token: oldToken, password }, "")).status, 403);
    const invalidated = await db.accountActivation.findUniqueOrThrow({ where: { id: pending.id } });
    assert.ok(invalidated.revokedAt);
    assert.equal(invalidated.encryptedToken, null);
    smtp.reject(false);
});
