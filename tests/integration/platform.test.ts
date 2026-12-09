import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { Database } from "../../apps/api/src/core/database";
import { randomUUID, randomBytes } from "node:crypto";
import { testDatabaseUrl } from "../support/database";
import { hashPassword } from "../../apps/api/src/auth/passwords";
import { sealToken } from "../../apps/api/src/auth/link-tokens";
const db = new Database(testDatabaseUrl());
const origin = "http://localhost:3134", base = "http://localhost:3135/api/v1", password = "Platform-test-only-2026!", secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
let server: ChildProcess, adminEmail: string;
async function call(path: string, body?: unknown, cookie = "", key = randomUUID(), method?: string) {
    const r = await fetch(base + path, { method: method ?? (body === undefined ? "GET" : "POST"), headers: { Origin: origin, Cookie: cookie, "Content-Type": "application/json", "Idempotency-Key": key }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    return { status: r.status, data: await r.json(), cookie: r.headers.getSetCookie().map(c => c.split(";")[0]).join("; "), cache: r.headers.get("cache-control") };
}
before(async () => {
    const linkKey = randomBytes(32).toString("hex");
    process.env.LINK_TOKEN_KEY = linkKey;
    adminEmail = `platform-${randomUUID()}@test.local`;
    await db.platformAdmin.create({ data: { email: adminEmail, name: "Platform tester", passwordHash: await hashPassword(password), encryptedTotpSecret: sealToken(secret) } });
    server = spawn(process.execPath, ["apps/api/dist/apps/api/src/main.js"], { env: { ...process.env, DATABASE_URL: testDatabaseUrl(), ASSET_STORAGE_PROVIDER: "local", NODE_ENV: "test", APP_ORIGIN: origin, PORT: "3135", LINK_TOKEN_KEY: linkKey }, stdio: "ignore", windowsHide: true });
    for (let i = 0; i < 120; i++) {
        try {
            if ((await fetch(base + "/health/ready")).ok)
                return;
        }
        catch { /* Wait until the isolated test server is listening. */ }
        await new Promise(r => setTimeout(r, 100));
    }
    throw new Error("Platform API did not start");
});
after(async () => { server?.kill(); await db.$disconnect(); });
test("platform-only provisioning enforces unified login, activation, tenant isolation and immutable account history", async () => {
    assert.equal((await call("/platform/login", { email: adminEmail, password: "invalid-password" })).status, 401);
    const admin = await call("/auth/login", { email: adminEmail, password });
    assert.equal(admin.status, 201, JSON.stringify(admin.data));
    assert.ok(admin.cookie.startsWith("platform_admin="));
    assert.equal(admin.data.role, "SUPERADMIN");
    assert.equal((await call("/auth/login", { email: adminEmail, password: "invalid-password" })).status, 401);
    assert.equal((await call("/finance/summary", undefined, admin.cookie)).status, 401);
    const email = `owner-platform-${randomUUID()}@test.local`, slug = `platform-${randomUUID()}`;
    const body = { email, name: "Platform owner", role: "OWNER", business: { name: "DATA UJI Platform", outletName: "Utama", slug } };
    const key = randomUUID();
    const created = await call("/platform/accounts", body, admin.cookie, key);
    assert.equal(created.status, 201, JSON.stringify(created.data));
    assert.equal((await call("/platform/accounts", body, admin.cookie, key)).data.id, created.data.id);
    assert.equal(await db.user.count({ where: { email } }), 1);
    assert.equal((await call("/auth/login", { email, password })).status, 401);
    const first = await call(`/platform/accounts/${created.data.id}/activation`, {}, admin.cookie);
    assert.equal(first.status, 201);
    assert.equal((await call(`/platform/accounts/${created.data.id}/activation/email`, {}, admin.cookie)).status, 503);
    const second = await call(`/platform/accounts/${created.data.id}/activation`, {}, admin.cookie);
    const raw = new URL(second.data.url).hash.slice(7);
    assert.equal((await call("/auth/activate", { token: new URL(first.data.url).hash.slice(7), password })).status, 403);
    assert.equal((await call("/auth/activate", { token: raw, password })).status, 201);
    assert.equal((await call("/auth/activate", { token: raw, password })).status, 403);
    const owner = await call("/auth/login", { email, password });
    assert.equal(owner.status, 201);
    const listed = await call(`/platform/accounts?search=${encodeURIComponent(email)}&page=999`, undefined, admin.cookie);
    assert.equal(listed.data.total, 1);
    assert.equal(listed.data.totalPages, 1);
    assert.equal(listed.data.page, 1);
    assert.equal(listed.data.items.length, 1);
    assert.equal(listed.data.pageSize, 25);
    const empty = await call(`/platform/accounts?search=missing-${randomUUID()}`, undefined, admin.cookie);
    assert.equal(empty.data.total, 0);
    assert.equal(empty.data.totalPages, 0);
    assert.equal((await call(`/platform/accounts/${created.data.id}/recovery`, {}, admin.cookie)).status, 503);
    assert.equal((await call("/platform/accounts", undefined, owner.cookie)).status, 401);
    assert.equal((await call("/platform/accounts", { ...body, email: `illegal-${randomUUID()}@test.local` }, owner.cookie)).status, 401);
    const register = { email: `public-${randomUUID()}@test.local`, password, userName: "Public", name: "Public", outletName: "Public", slug: `public-${randomUUID()}`, businessType: "GENERAL" };
    assert.equal((await call("/auth/register", register)).status, 403);
    assert.equal((await call("/admin/staff", { name: "Illegal", email: `staff-${randomUUID()}@test.local`, password, role: "CASHIER" }, owner.cookie)).status, 409);
    assert.equal((await call("/workspaces/invitations", { email: `unknown-${randomUUID()}@test.local`, role: "VIEWER" }, owner.cookie)).status, 409);
    assert.equal((await call(`/platform/accounts/${created.data.id}/status`, { active: false, reason: "Last owner protection" }, admin.cookie, randomUUID(), "PATCH")).status, 409);
    const requestedEmail = `requested-${randomUUID()}@test.local`;
    const request = await call("/workspaces/account-requests", { email: requestedEmail, name: "Requested cashier", role: "CASHIER" }, owner.cookie);
    assert.equal(request.status, 201);
    const pending = await call("/platform/requests", undefined, admin.cookie);
    assert.ok(pending.data.items.some((r: {
        id: string;
    }) => r.id === request.data.id));
    const approved = await call(`/platform/requests/${request.data.id}/review`, { approved: true, reason: "Approved account request" }, admin.cookie);
    assert.equal(approved.status, 201, JSON.stringify(approved.data));
    assert.equal((await call(`/platform/requests/${request.data.id}/review`, { approved: true, reason: "Repeated approval" }, admin.cookie)).status, 409);
    const id = approved.data.accountId;
    const activation = await call(`/platform/accounts/${id}/activation`, {}, admin.cookie);
    assert.equal((await call("/auth/activate", { token: new URL(activation.data.url).hash.slice(7), password })).status, 201);
    const staff = await call("/auth/login", { email: requestedEmail, password });
    assert.equal(staff.status, 201);
    assert.equal((await call(`/platform/accounts/${id}/revoke`, {}, admin.cookie)).status, 201);
    assert.equal((await call("/auth/me", undefined, staff.cookie)).status, 401);
    assert.equal((await call(`/platform/accounts/${id}/status`, { active: false, reason: "Suspend synthetic account" }, admin.cookie, randomUUID(), "PATCH")).status, 200);
    assert.equal((await call("/auth/login", { email: requestedEmail, password })).status, 401);
    assert.equal((await call(`/platform/accounts/${id}/status`, { active: true, reason: "Reactivate synthetic account" }, admin.cookie, randomUUID(), "PATCH")).status, 200);
    const list = await call("/platform/accounts?search=" + encodeURIComponent(requestedEmail), undefined, admin.cookie);
    assert.equal(list.cache, "no-store");
    assert.equal(list.data.items.length, 1);
    assert.equal(JSON.stringify(list.data).includes("passwordHash"), false);
    const detail = await call(`/platform/accounts/${id}`, undefined, admin.cookie);
    assert.ok(detail.data.memberships.length);
    assert.equal(JSON.stringify(detail.data).includes("tokenHash"), false);
    const log = await call("/platform/audit", undefined, admin.cookie);
    assert.equal(log.status, 200);
    assert.ok(log.data.items.length);
    await call("/platform/logout", {}, admin.cookie);
    assert.equal((await call("/platform/me", undefined, admin.cookie)).status, 401);
});
