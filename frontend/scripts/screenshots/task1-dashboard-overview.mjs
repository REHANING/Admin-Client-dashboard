/**
 * Demo screenshots for task 1 (dashboard overview). LOCAL DEMO REPLICA, not pkhosting.com.
 *
 *   1. backend:  npm run seed && npm start          (demo data incl. tickets written for the demo)
 *   2. frontend: npm run dev
 *   3. node scripts/screenshots/task1-dashboard-overview.mjs
 *
 * Env: DEMO_URL (default http://localhost:5173), OUT_DIR (default ../docs/task1-dashboard-overview/screenshots)
 * Uses the installed Microsoft Edge (channel "msedge"); set PW_CHANNEL=chrome or "" for bundled Chromium.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.DEMO_URL || 'http://localhost:5173';
const OUT = resolve(process.env.OUT_DIR || resolve(here, '../../../docs/task1-dashboard-overview/screenshots'));
const channel = process.env.PW_CHANNEL ?? 'msedge';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch(channel ? { channel } : {});
const login = async (page) => {
  await page.goto(`${BASE}/login`);
  const reject = page.getByTestId('cookie-banner').getByRole('button', { name: 'Reject all' });
  // The demo's cookie banner slides in after a moment; dismiss it if it shows up.
  await reject.click({ timeout: 5000 }).catch(() => {});
  await page.getByRole('button', { name: /Fill Demo Client/ }).click();
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForURL('**/dashboard');
  await page.getByTestId('renewal-row').first().waitFor();
};

// Desktop: whole overview, then the three panels.
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
await login(page);
await page.screenshot({ path: `${OUT}/demo-01-overview-desktop.png` });
const panels = page.locator('section[aria-labelledby="active-services-title"]').locator('..');
await panels.screenshot({ path: `${OUT}/demo-02-three-panels.png` });
await page.locator('section[aria-labelledby="renewals-title"]').screenshot({ path: `${OUT}/demo-03-renewals-panel.png` });
await page.locator('section[aria-labelledby="tickets-title"]').screenshot({ path: `${OUT}/demo-04-tickets-panel.png` });
await page.screenshot({ path: `${OUT}/demo-05-overview-full-page.png`, fullPage: true });

// Mobile.
const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const mp = await m.newPage();
await login(mp);
await mp.screenshot({ path: `${OUT}/demo-06-overview-mobile.png`, fullPage: true });

await browser.close();
console.log(`Screenshots written to ${OUT}`);
