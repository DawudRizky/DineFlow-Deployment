import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { Database } from "../../apps/api/src/core/database";
import { Commands } from "../../apps/api/src/core/commands";
import { AccountMailWorker } from "../../apps/api/src/auth/account-mail.worker";
import { CaptchaService } from "../../apps/api/src/feedback/captcha.service";
import { FeedbackService } from "../../apps/api/src/feedback/feedback.service";
import { testDatabaseUrl } from "../support/database";
import { smtpReceiver } from "../support/smtp";
const db = new Database({ datasources: { db: { url: testDatabaseUrl() } } });
const origin = "http://localhost:3138", base = "http://localhost:3139/api/v1/public/feedback";
let server: ChildProcess, smtp: Awaited<ReturnType<typeof smtpReceiver>>;
const created = new Set<string>();
const payload = { name: "Feedback visitor", email: "visitor@test.local", category: "BUG" as const, subject: "DATA UJI feedback", message: "DATA UJI: tombol menu perlu diperiksa.", website: "" };
async function call(body: unknown, key = randomUUID(), status = false) {
    const r = await fetch(base + (status ? "/status" : ""), { method: "POST", headers: { Origin: origin, "Content-Type": "application/json", "Idempotency-Key": key }, body: JSON.stringify(status?body:{captchaToken:`fixture-valid-${key}`,...(body as object)}) });
    const data=await r.json();
    if(!status&&r.ok&&typeof data.id==="string")created.add(data.id);
    return {status:r.status,data,cache:r.headers.get("cache-control")};
}
async function until(check: () => Promise<boolean>) { for (let i = 0; i < 150; i++) {
    if (await check())
        return;
    await new Promise(r => setTimeout(r, 100));
} throw Error("Feedback mail verification timed out"); }
before(async () => {
    smtp = await smtpReceiver();
    Object.assign(process.env, { NODE_ENV: "test", APP_ORIGIN: origin, LINK_TOKEN_KEY: randomBytes(32).toString("hex"), SMTP_HOST: "127.0.0.1", SMTP_PORT: String(smtp.port), SMTP_FROM: "feedback@test.local", SMTP_REQUIRE_TLS: "false", SMTP_SECURE: "false", SMTP_USER: "", SMTP_PASSWORD: "", TURNSTILE_SITE_KEY:"0x4AAAAAAAtestfixtureonly",TURNSTILE_SECRET_KEY:"fixture-secret-not-realxxxxxxxxxxxxxxxx",FEEDBACK_TO_EMAIL: "jovanku1@gmail.com" });
    server = spawn(process.execPath, ["--import","./tests/support/turnstile-fixture.mjs","apps/api/dist/apps/api/src/main.js"], { env: { ...process.env, DATABASE_URL: testDatabaseUrl(), ASSET_STORAGE_PROVIDER: "local", PORT: "3139" }, stdio: "ignore", windowsHide: true });
    await until(async () => { try {
        return (await fetch("http://localhost:3139/api/v1/health/ready")).ok;
    }
    catch {
        return false;
    } });
});
after(async () => {
    server?.kill();await smtp?.close();
    // Only this file's synthetic jobs: do not leak pending mail into another
    // test receiver when the shared isolated database is reused.
    await db.feedback.updateMany({where:{id:{in:[...created]},deliveredAt:null},data:{failedAt:new Date(),deliveryLeaseUntil:null,lastErrorCode:"TEST_COMPLETED"}});
    await db.$disconnect();
});
test("visitors can submit once on concurrent retries; SMTP target and receipt scope cannot be overridden", async () => {
    smtp.reject(true);
    const key = randomUUID();
    const results = await Promise.all([call(payload, key), call(payload, key)]);
    for (const r of results)
        assert.equal(r.status, 201, JSON.stringify(r.data));
    assert.equal(results[0].data.id, results[1].data.id);
    assert.equal(results[0].data.receipt, results[1].data.receipt);
    const { id, receipt } = results[0].data;
    assert.equal(await db.feedback.count({ where: { id } }), 1);
    const row = await db.feedback.findUniqueOrThrow({ where: { id } });
    assert.equal(row.recipient, "jovanku1@gmail.com");
    assert.notEqual(row.receiptHash, receipt);
    assert.equal(row.userId, null);
    assert.equal((await call({ id, receipt: randomBytes(32).toString("base64url") }, randomUUID(), true)).status, 404);
    assert.equal((await call({ ...payload, recipient: "attacker@test.local" })).status, 400);
    assert.equal((await call({ ...payload, website: "bot.invalid" })).status, 400);
    await until(async () => !!await db.feedback.findFirst({ where: { id, lastErrorCode: "DELIVERY_FAILED", deliveryLeaseUntil: null } }));
    smtp.reject(false);
    await db.feedback.update({ where: { id }, data: { nextAttemptAt: new Date() } });
    await Promise.all([new AccountMailWorker(db).deliver(), new AccountMailWorker(db).deliver()]);
    await until(async () => !!(await db.feedback.findUniqueOrThrow({ where: { id } })).deliveredAt);
    assert.equal(smtp.messages.filter(m => m.includes(id)).length, 1);
    const message = smtp.messages.find(m => m.includes(id))!;
    assert.match(message, /To: jovanku1@gmail\.com/);
    assert.match(message, /Reply-To: visitor@test\.local/);
    const status = await call({ id, receipt }, randomUUID(), true);
    assert.equal(status.status, 201);
    assert.equal(status.data.status, "SMTP_ACCEPTED");
    assert.equal(status.cache, "no-store");
    assert.equal(JSON.stringify(status.data).includes(payload.message), false);
    assert.equal(JSON.stringify(status.data).includes("senderEmail"), false);
});
test("feedback retains terminal failures and remains truthful while SMTP is unavailable", async () => {
    smtp.reject(true);
    const result = await call({ ...payload, subject: "DATA UJI failed delivery" });
    assert.equal(result.status, 201);
    const { id, receipt } = result.data;
    for (const attempts of [1, 2, 3]) {
        if (attempts > 1)
            await db.feedback.update({ where: { id }, data: { nextAttemptAt: new Date() } });
        await until(async () => !!await db.feedback.findFirst({ where: { id, attempts, lastErrorCode: "DELIVERY_FAILED", deliveryLeaseUntil: null } }));
    }
    const status = await call({ id, receipt }, randomUUID(), true);
    assert.equal(status.data.status, "FAILED");
    assert.equal((await db.feedback.findUniqueOrThrow({ where: { id } })).deliveredAt, null);
    const host = process.env.SMTP_HOST;
    try {
        delete process.env.SMTP_HOST;
        const captcha=new CaptchaService();
        captcha.verify=async token=>({tokenHash:token,expiresAt:new Date(Date.now()+300000)});
        const service = new FeedbackService(db, new Commands(db),captcha);
        const queued = await service.submit({ ...payload, subject: "DATA UJI waiting for SMTP" }, randomUUID(), null,"fixture-valid-direct");
        created.add(queued.id);
        assert.equal(queued.status, "WAITING_SMTP");
        assert.equal((await service.status(queued.id, queued.receipt)).status, "WAITING_SMTP");
    }
    finally {
        process.env.SMTP_HOST = host;
        smtp.reject(false);
    }
});
test("public submissions are rate limited while receipt status checks remain available", async () => {
    const r = await call(payload);
    assert.equal(r.status, 429);
    assert.match(r.data.error.detail, /Batas pengiriman/);
});
