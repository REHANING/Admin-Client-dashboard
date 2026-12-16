/**
 * Task 4 screenshots (local demo with MOCK_MONITORING=true and VITE_MONITORING_DEMO=true).
 *
 *   DEMO_URL=http://localhost:5176 node scripts/screenshots/task4-monitoring.mjs <mode> <name>
 *
 * mode: crash   open /demo/crash (deliberate browser error) and capture the error screen
 *       admin   log in as the demo admin and capture /admin/monitoring (full page)
 *       status  capture /status (full page)
 * The script only reads pages; data is whatever the running demo has recorded.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(process.env.OUT_DIR || resolve(here, '../../../docs/task4-monitoring-alerts/screenshots'));
const BASE = process.env.DEMO_URL || 'http://localhost:5173';
const [mode, name] = process.argv.slice(2);
if (!['crash', 'admin', 'status'].includes(mode) || !name) {
  console.error('Usage: node scripts/screenshots/task4-monitoring.mjs <crash|admin|status> <name>');
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const rejectCookies = () => page.getByRole('button', { name: /reject all/i }).click({ timeout: 5000 }).catch(() => {});

if (mode === 'crash') {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await rejectCookies();
  await page.goto(`${BASE}/demo/crash`, { waitUntil: 'networkidle' });
  await page.getByRole('alert').waitFor();
  await page.waitForTimeout(1500); // let the SDK send the event
  await page.screenshot({ path: resolve(OUT, `${name}.png`) });
} else if (mode === 'admin') {
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
  await rejectCookies();
  await page.getByRole('button', { name: /fill demo admin/i }).click();
  await page.getByRole('button', { name: /^log in$/i }).click();
  await page.waitForURL(/\/admin/);
  await page.goto(`${BASE}/admin/monitoring`, { waitUntil: 'networkidle' });
  await page.getByText('Uptime alerts sent').waitFor();
  await page.screenshot({ path: resolve(OUT, `${name}.png`), fullPage: true });
} else {
  await page.goto(`${BASE}/status`, { waitUntil: 'networkidle' });
  await rejectCookies();
  await page.getByTestId('overall').waitFor();
  await page.screenshot({ path: resolve(OUT, `${name}.png`), fullPage: true });
}
console.log('wrote', `${name}.png`);
await browser.close();
