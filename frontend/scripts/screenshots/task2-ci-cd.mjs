/**
 * Task 2 screenshots: public GitHub Actions pages of the demo repo, and the downloaded
 * preview artifact served locally.
 *
 *   RUN_OK=<id> JOB_OK=<id> RUN_FAIL=<id> JOB_FAIL=<id> [PREVIEW_DIR=<unzipped artifact>] \
 *     node scripts/screenshots/task2-ci-cd.mjs [outDir]
 *
 * The GitHub pages are public (no login). PREVIEW_DIR is served with `vite preview` on port 4179.
 */
import { chromium } from 'playwright';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const FRONTEND = resolve(here, '../..');
const OUT = resolve(process.argv[2] || resolve(FRONTEND, '../docs/task2-ci-cd/screenshots'));
const REPO = process.env.REPO || 'REHANING/Admin-Client-dashboard';
const { RUN_OK, JOB_OK, RUN_FAIL, JOB_FAIL, PREVIEW_DIR } = process.env;
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' });
const page = await browser.newPage({ viewport: { width: 1360, height: 900 }, colorScheme: 'light' });

/** Open a GitHub page, hide the cookie banner / sign-in prompts, and screenshot the main area. */
async function github(url, file, { fullPage = false, expandAll = false } = {}) {
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: '.js-cookie-consent-banner, cookie-consent-banner, .flash-full, .js-notice { display:none !important }' }).catch(() => {});
  if (expandAll) {
    // Job page: open every step so its log lines show.
    for (const s of await page.locator('summary.CheckStep-header, check-step summary').all()) await s.click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(2500);
  }
  await page.screenshot({ path: resolve(OUT, file), fullPage });
  console.log('wrote', file);
}

const base = `https://github.com/${REPO}`;
if (RUN_OK) await github(`${base}/actions/runs/${RUN_OK}`, 'gh-01-run-passed.png', { fullPage: true });
if (JOB_OK) await github(`${base}/actions/runs/${RUN_OK}/job/${JOB_OK}`, 'gh-02-job-steps-passed.png');
if (RUN_FAIL) await github(`${base}/actions/runs/${RUN_FAIL}`, 'gh-03-run-failed.png', { fullPage: true });
if (JOB_FAIL) await github(`${base}/actions/runs/${RUN_FAIL}/job/${JOB_FAIL}`, 'gh-04-job-failed-typecheck.png', { expandAll: true });
await github(`${base}/blob/task2-ci-cd/.github/workflows/ci.yml`, 'gh-05-workflow-file.png');

if (PREVIEW_DIR) {
  const server = spawn('npx', ['vite', 'preview', '--outDir', resolve(PREVIEW_DIR), '--port', '4179', '--strictPort'], { cwd: FRONTEND, shell: true });
  try {
    await new Promise((ok, fail) => {
      const t = setTimeout(() => fail(new Error('vite preview did not start')), 30000);
      server.stdout.on('data', (d) => String(d).includes('4179') && (clearTimeout(t), ok()));
    });
    await page.goto('http://localhost:4179/', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /reject all/i }).click({ timeout: 5000 }).catch(() => {});
    await page.evaluate(() => {
      const bar = document.createElement('div');
      bar.textContent = 'PREVIEW BUILD from GitHub Actions artifact · served locally with vite preview · local demo, not pkhosting.com';
      bar.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;background:#b91c1c;color:#fff;font:bold 13px Segoe UI;padding:6px 12px;text-align:center';
      document.body.appendChild(bar);
    });
    await page.screenshot({ path: resolve(OUT, 'demo-01-preview-build-served.png') });
    console.log('wrote demo-01-preview-build-served.png');
  } finally {
    // Stop vite preview and its child processes (npx -> node) before exiting.
    if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F']);
    else server.kill();
  }
}
await browser.close();
process.exit(0);
