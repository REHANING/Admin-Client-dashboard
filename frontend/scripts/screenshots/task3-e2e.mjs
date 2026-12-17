/**
 * Task 3 screenshots: the four flows the e2e tests cover, captured in the local demo, plus the
 * Playwright HTML report.
 *
 *   DEMO_URL=http://localhost:5182 node scripts/screenshots/task3-e2e.mjs
 *
 * Run it against the e2e test servers (test database), never your own data: it creates one new
 * test account and one domain order. The HTML report must exist (npx playwright test --reporter=html).
 */
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(process.env.OUT_DIR || resolve(here, '../../../docs/task3-e2e-tests/screenshots'));
const REPORT = resolve(here, '../../playwright-report/index.html');
const BASE = process.env.DEMO_URL || 'http://localhost:5182';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const shot = (name, target = page, opts = {}) => target.screenshot({ path: resolve(OUT, `${name}.png`), ...opts });
const rejectCookies = () => page.getByRole('button', { name: 'Reject all' }).first().click({ timeout: 5000 }).catch(() => {});
const dialog = page.getByRole('dialog');

// 1. Domain search.
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await rejectCookies();
await page.getByRole('textbox', { name: 'Domain name' }).fill('lahorebakery.pk');
await page.getByRole('button', { name: 'Search Domain' }).click();
await page.getByRole('heading', { name: /Results for/ }).waitFor();
await shot('demo-01-domain-search-results', page.locator('#domains'));

// 2. Signup (new test account, demo only).
const id = Date.now();
await page.goto(`${BASE}/register`, { waitUntil: 'networkidle' });
await page.getByLabel('Full name').fill('E2E Screenshot');
await page.getByLabel('Email address').fill(`e2e-screens-${id}@example.test`);
await page.getByLabel('Password', { exact: true }).fill('short');
await page.getByLabel('Confirm password').fill('other');
await page.getByRole('button', { name: 'Create account' }).click();
await page.getByText('Passwords do not match').waitFor();
await page.setViewportSize({ width: 1280, height: 1500 }); // whole form in one screen, no sticky-header overlap
await page.evaluate(() => window.scrollTo(0, 0));
await shot('demo-02-signup-validation');
await page.setViewportSize({ width: 1280, height: 900 });
await page.getByLabel('Password', { exact: true }).fill('E2eTest123');
await page.getByLabel('Confirm password').fill('E2eTest123');
await page.getByRole('checkbox', { name: /I agree to the Terms of Service/ }).check();
await page.getByRole('button', { name: 'Create account' }).click();
await page.waitForURL(/\/dashboard/);

// 3. Checkout: configure, payment error, success, billing.
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await page.getByRole('textbox', { name: 'Domain name' }).fill('islamabadtutors.pk');
await page.getByRole('button', { name: 'Search Domain' }).click();
await page.getByRole('listitem').filter({ has: page.getByText('islamabadtutors.pk', { exact: true }) }).first().getByRole('button', { name: 'Register' }).click();
await dialog.getByText('Total due today').waitFor();
await page.waitForTimeout(600); // let the open animation finish
await shot('demo-03-checkout-order-summary');
await dialog.getByRole('button', { name: /Continue to payment/ }).click();
await page.locator('#pay-mobile').fill('12345');
await dialog.getByRole('button', { name: /^Pay / }).click();
await dialog.getByRole('alert').waitFor();
await shot('demo-04-checkout-payment-error');
await page.locator('#pay-mobile').fill('0300-1234567');
await dialog.getByRole('button', { name: /^Pay / }).click();
await dialog.getByRole('heading', { name: 'Payment successful!' }).waitFor({ timeout: 15000 });
await shot('demo-05-checkout-success');
await dialog.getByRole('button', { name: /Go to Client Area/ }).click();
await page.goto(`${BASE}/dashboard/billing`, { waitUntil: 'networkidle' });
await page.getByRole('row').filter({ hasText: 'islamabadtutors.pk' }).waitFor();
await shot('demo-06-billing-order', page, { fullPage: true });

// 4. Renewal: the seeded demo client (demo seed data, not a real customer).
await page.evaluate(() => localStorage.removeItem('pk_token'));
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await page.getByLabel('Email address').fill('user@pkhosting.com');
await page.getByLabel('Password', { exact: true }).fill('User@123');
await page.getByRole('button', { name: 'Log in' }).click();
await page.waitForURL(/\/dashboard/);
const renewals = page.getByRole('region', { name: 'Upcoming renewals' });
await renewals.getByText('demo-store.com').waitFor();
await shot('demo-07-renewals-panel', renewals);
await page.goto(`${BASE}/dashboard/domains`, { waitUntil: 'networkidle' });
await page.getByRole('switch', { name: 'Auto-renew demo-store.com' }).waitFor();
await shot('demo-08-auto-renew-switch', page, { fullPage: true });

// 5. The Playwright HTML report of the last run.
if (existsSync(REPORT)) {
  const report = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  await report.goto(pathToFileURL(REPORT).href);
  await report.getByText('checkout.e2e.js').first().waitFor();
  await report.screenshot({ path: resolve(OUT, 'demo-09-playwright-report.png'), fullPage: true });
} else {
  console.log('No HTML report found: run npx playwright test --reporter=html first.');
}

await browser.close();
console.log(`Screenshots written to ${OUT}`);
