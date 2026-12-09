import { test, expect } from "@playwright/test";

test("QR visitors can submit public feedback after completing the CAPTCHA", async ({ page }) => {
    await page.route("**/api/v1/public/feedback/captcha", route => route.fulfill({json:{configured:true,siteKey:"e2e-site-key"}}));
    // Keep browser coverage deterministic; the API verification flow is covered
    // separately against the isolated provider fixture in integration tests.
    await page.route("https://challenges.cloudflare.com/turnstile/v0/api.js**", route => route.fulfill({contentType:"application/javascript",body:"window.turnstile={render:function(element,options){queueMicrotask(function(){options.callback('browser-e2e-token')});return 'e2e-widget'},remove:function(){},reset:function(){}};"}));
    await page.route("**/api/v1/public/feedback", route => {
        if(route.request().method()==="POST")return route.fulfill({status:201,json:{id:"123e4567-e89b-42d3-a456-426614174000",receipt:"e".repeat(43),status:"WAITING_SMTP"}});
        return route.continue();
    });
    await page.route("**/api/v1/public/feedback/status", route => route.fulfill({status:200,json:{id:"123e4567-e89b-42d3-a456-426614174000",status:"WAITING_SMTP",attempts:0,deliveredAt:null}}));
    await page.goto("/m/geng-ayam-hampton-demo");
    await page.getByRole("link", { name: "Kirim feedback", exact: true }).click();
    await expect(page).toHaveURL("/feedback");
    await page.getByLabel("Nama", { exact: true }).fill("Browser QR visitor");
    await page.getByLabel("Email untuk balasan").fill("feedback-browser@test.local");
    await page.getByLabel("Kategori feedback").selectOption("FEATURE");
    await page.getByLabel("Judul feedback").fill("DATA UJI Feedback dari QR");
    await page.getByLabel("Pesan feedback").fill("DATA UJI: saya ingin pencarian menu yang lebih mudah.");
    const response = page.waitForResponse(r => r.url().endsWith("/api/v1/public/feedback") && r.request().method() === "POST");
    await page.getByRole("button", { name: "Kirim feedback", exact: true }).click();
    expect((await response).status()).toBe(201);
    await expect(page.getByRole("status")).toHaveText("Feedback tersimpan. Email menunggu SMTP diaktifkan.");
    await page.getByRole("button", { name: "Perbarui status", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("menunggu SMTP");
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
