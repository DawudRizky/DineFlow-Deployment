/* global window, PerformanceObserver, URL, console */
import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

// Run against the production build, using a seeded, read-only demo account.
const browser = await chromium.launch({ channel: 'chrome' });
const results = [];
for (let run = 0; run < 3; run++) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const login = await context.request.post('http://localhost:3000/api/v1/auth/login', {
    headers: { Origin: 'http://localhost:3000' },
    data: { email: 'owner@gengayam.test', password: process.env.DEMO_PASSWORD ?? 'GengAyam-demo-2026!' },
  });
  if (!login.ok()) throw new Error(`Demo login failed (${login.status()}); check seed/password and rate limits.`);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.addInitScript(() => {
    window.__metrics = { lcp: 0, interactions: [] };
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) window.__metrics.lcp = e.startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver(list => {
      for (const e of list.getEntries()) if (e.interactionId) window.__metrics.interactions.push(e.duration);
    }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
  });
  const requests = [];
  page.on('requestfinished', request => {
    const timing = request.timing();
    requests.push({ path: new URL(request.url()).pathname, ms: timing.responseEnd - timing.requestStart });
  });
  await page.goto('http://localhost:3000/finance');
  await page.getByRole('heading', { name: 'Riwayat jurnal' }).waitFor();
  await page.waitForTimeout(1500);
  const initial = requests.length;
  const link = page.locator('nav').getByRole('link', { name: 'Akun keuangan', exact: true });
  await link.hover();
  await page.waitForTimeout(400);
  const start = Date.now();
  await link.click();
  await page.getByRole('heading', { name: 'Akun keuangan', exact: true }).waitFor();
  await page.waitForTimeout(16000);
  results.push({ run, initialRequests: initial, totalRequests: requests.length, navigationMs: Date.now() - start - 16000,
    ...await page.evaluate(() => window.__metrics), api: requests.filter(r => r.path.startsWith('/api/v1/')) });
  await context.close();
}
await browser.close();
await writeFile(process.argv[2] ?? 'tmp/performance/latest.json', JSON.stringify(results, null, 2));
console.log(JSON.stringify(results));
