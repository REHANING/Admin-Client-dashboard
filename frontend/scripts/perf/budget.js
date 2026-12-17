// @ts-check
// Performance budget logic, shared by the bundle check, the Lighthouse CI config and the unit tests.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

export const kb = (bytes) => Math.round((bytes / 1024) * 10) / 10;
const gz = (buf) => gzipSync(buf, { level: 9 }).length;

/**
 * Gzip sizes of a Vite build. "Initial" JS is what index.html loads straight away (script + modulepreload);
 * everything else is loaded later (route chunks).
 * @param {string} distDir
 */
export function measureDist(distDir) {
  const html = readFileSync(join(distDir, 'index.html'), 'utf8');
  const initial = new Set([...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)].map((m) => m[1]));
  const files = readdirSync(join(distDir, 'assets'))
    .filter((f) => /\.(js|css)$/.test(f))
    .map((f) => ({ file: `assets/${f}`, gzipBytes: gz(readFileSync(join(distDir, 'assets', f))) }));
  const js = files.filter((f) => f.file.endsWith('.js'));
  const lazy = js.filter((f) => !initial.has(f.file)).sort((a, b) => b.gzipBytes - a.gzipBytes);
  const sum = (list) => list.reduce((s, f) => s + f.gzipBytes, 0);
  if (initial.size === 0) throw new Error('No JavaScript found in index.html: is this a Vite build?');
  return {
    initialJs: sum(js.filter((f) => initial.has(f.file))),
    totalJs: sum(js),
    css: sum(files.filter((f) => f.file.endsWith('.css'))),
    largestLazy: lazy[0] || { file: '(none)', gzipBytes: 0 },
  };
}

/**
 * Compare measured sizes with the budget. Returns one row per limit; ok=false means over budget.
 * @param {ReturnType<typeof measureDist>} sizes
 * @param {{ initialJsGzipKB: number, totalJsGzipKB: number, cssGzipKB: number, largestLazyChunkGzipKB: number }} budget
 */
export function checkBundle(sizes, budget) {
  const rows = [
    { name: 'Initial JavaScript (gzip)', actual: kb(sizes.initialJs), limit: budget.initialJsGzipKB },
    { name: 'All JavaScript (gzip)', actual: kb(sizes.totalJs), limit: budget.totalJsGzipKB },
    { name: 'CSS (gzip)', actual: kb(sizes.css), limit: budget.cssGzipKB },
    { name: `Largest lazy chunk (gzip): ${sizes.largestLazy.file}`, actual: kb(sizes.largestLazy.gzipBytes), limit: budget.largestLazyChunkGzipKB },
  ];
  return rows.map((r) => ({ ...r, ok: r.actual <= r.limit }));
}

/** @param {ReturnType<typeof checkBundle>} rows */
export function formatRows(rows) {
  const width = Math.max(...rows.map((r) => r.name.length));
  return rows
    .map((r) => `${r.ok ? 'PASS' : 'FAIL'}  ${r.name.padEnd(width)}  ${String(r.actual).padStart(6)} KB  (budget ${r.limit} KB)`)
    .join('\n');
}

/**
 * Lighthouse CI assertions built from the same budget file, so there is one place to change limits.
 * @param {{ minScores: Record<string, number>, maxMetrics: Record<string, number>, maxScriptKB: number }} lh
 */
export function lighthouseAssertions(lh) {
  /** @type {Record<string, [string, Record<string, any>]>} */
  const assertions = {};
  // Judge the median of the runs, not the best one, so one lucky run cannot hide a regression.
  /** @type {Record<string, any>} */
  const median = { aggregationMethod: 'median-run' };
  for (const [category, minScore] of Object.entries(lh.minScores)) assertions[`categories:${category}`] = ['error', { minScore, ...median }];
  for (const [audit, maxNumericValue] of Object.entries(lh.maxMetrics)) assertions[audit] = ['error', { maxNumericValue, ...median }];
  assertions['resource-summary:script:size'] = ['error', { maxNumericValue: lh.maxScriptKB * 1024, ...median }];
  return assertions;
}
