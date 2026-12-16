/**
 * Task 5 screenshots of the demo status page.
 *
 *   DEMO_URL=http://localhost:5176 node scripts/screenshots/task5-status-page.mjs <name> [--mobile] [--footer]
 *
 * Writes docs/task5-status-page/screenshots/<name>.png (full page). The data on the page is whatever
 * the running demo API has measured; this script does not change it.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(process.env.OUT_DIR || resolve(here, '../../../docs/task5-status-page/screenshots'));
const BASE = process.env.DEMO_URL || 'http://localhost:5173';
const [name, ...flags] = process.argv.slice(2);
if (!name) {
  console.error('Usage: node scripts/screenshots/task5-status-page.mjs <name> [--mobile] [--footer]');
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' });
const page = await browser.newPage({ viewport: flags.includes('--mobile') ? { width: 390, height: 844 } : { width: 1280, height: 900 } });

if (flags.includes('--footer')) {
  // The footer link that leads to the status page.
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /reject all/i }).click({ timeout: 5000 }).catch(() => {});
  const link = page.getByRole('link', { name: 'System Status' });
  await link.scrollIntoViewIfNeeded();
  await link.evaluate((el) => { el.style.outline = '3px solid #f59e0b'; el.style.outlineOffset = '3px'; });
  await page.locator('footer').screenshot({ path: resolve(OUT, `${name}.png`) });
} else {
  await page.goto(`${BASE}/status`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /reject all/i }).click({ timeout: 5000 }).catch(() => {});
  await page.getByTestId('overall').waitFor({ timeout: 15000 });
  await page.screenshot({ path: resolve(OUT, `${name}.png`), fullPage: true });
}
console.log('wrote', `${name}.png`);
await browser.close();
