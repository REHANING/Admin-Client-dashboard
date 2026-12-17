/**
 * Task 6 screenshots: the Lighthouse reports from the last `npm run perf:lighthouse` run (median run of each
 * page), and the budget file. Run perf:lighthouse first.
 *
 *   node scripts/screenshots/task6-performance.mjs
 */
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const frontend = resolve(here, '../..');
const OUT = resolve(process.env.OUT_DIR || resolve(frontend, '../docs/task6-performance-budget/screenshots'));
mkdirSync(OUT, { recursive: true });

const manifest = JSON.parse(readFileSync(resolve(frontend, 'lhci-report/manifest.json'), 'utf8'));
const median = (path) => manifest.find((e) => e.isRepresentativeRun && new URL(e.url).pathname === path);

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'msedge' });
const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });

let n = 1;
for (const [path, name] of [['/', 'home'], ['/login', 'login']]) {
  const run = median(path);
  if (!run) throw new Error(`No median Lighthouse run for ${path}: run npm run perf:lighthouse first.`);
  await page.goto(pathToFileURL(run.htmlPath).href, { waitUntil: 'load' });
  await page.locator('.lh-category .lh-metrics-container').first().waitFor();
  // Scores and the five metrics of the median run, as Lighthouse shows them.
  const top = page.locator('.lh-scores-header').first();
  await top.screenshot({ path: resolve(OUT, `demo-0${n++}-lighthouse-${name}-scores.png`) });
  const perf = page.locator('.lh-category').first();
  const box = await perf.boundingBox();
  const metrics = await page.locator('.lh-category .lh-metrics-container').first().boundingBox();
  await page.screenshot({
    path: resolve(OUT, `demo-0${n++}-lighthouse-${name}-metrics.png`),
    fullPage: true,
    clip: { x: box.x, y: box.y, width: box.width, height: metrics.y + metrics.height - box.y + 10 },
  });
}

// The budget file, so the limits are visible in the report.
const budget = readFileSync(resolve(frontend, 'perf-budget.json'), 'utf8').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
await page.setViewportSize({ width: 900, height: 200 });
await page.setContent(`<body style="margin:0;background:#1e1e1e"><div style="background:#2d2d2d;color:#ddd;font:12px Segoe UI;padding:8px 14px">frontend/perf-budget.json (local demo)</div><pre style="margin:0;padding:14px 18px;color:#d4d4d4;font:12.5px/1.5 Consolas,monospace;white-space:pre-wrap">${budget}</pre></body>`);
await page.screenshot({ path: resolve(OUT, `demo-0${n++}-budget-file.png`), fullPage: true });

await browser.close();
console.log(`Saved ${n - 1} screenshots to ${OUT}`);
