// @ts-check
// @vitest-environment node
// Tests for the performance budget logic used by CI (scripts/perf/budget.js) and for the budget file itself.
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import { checkBundle, formatRows, kb, lighthouseAssertions, measureDist } from '../../scripts/perf/budget.js';

const frontend = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const budgetFile = JSON.parse(readFileSync(join(frontend, 'perf-budget.json'), 'utf8'));
const gz = (s) => gzipSync(s, { level: 9 }).length;

/** Random-ish text, so gzip cannot shrink it to almost nothing. */
const noise = (n, seed) => {
  let x = seed;
  let out = '';
  for (let i = 0; i < n; i++) {
    x = (x * 1103515245 + 12345) % 2147483648;
    out += String.fromCharCode(33 + (x % 90));
  }
  return out;
};

let dirs = [];
afterEach(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
  dirs = [];
});

/** A small fake Vite build: index.html loads index.js and vendor.js; page.js is a lazy route chunk. */
function fakeDist() {
  const dir = mkdtempSync(join(tmpdir(), 'perf-budget-'));
  dirs.push(dir);
  mkdirSync(join(dir, 'assets'));
  const files = { 'index.js': noise(3000, 1), 'vendor.js': noise(2000, 2), 'page.js': noise(5000, 3), 'small.js': noise(100, 4), 'index.css': noise(800, 5) };
  for (const [name, body] of Object.entries(files)) writeFileSync(join(dir, 'assets', name), body);
  writeFileSync(
    join(dir, 'index.html'),
    '<script type="module" crossorigin src="/assets/index.js"></script><link rel="modulepreload" crossorigin href="/assets/vendor.js"><link rel="stylesheet" href="/assets/index.css">',
  );
  return { dir, files };
}

describe('measureDist', () => {
  it('splits a Vite build into initial JS, all JS, CSS and the largest lazy chunk (gzip bytes)', () => {
    const { dir, files } = fakeDist();
    const sizes = measureDist(dir);
    expect(sizes.initialJs).toBe(gz(files['index.js']) + gz(files['vendor.js']));
    expect(sizes.totalJs).toBe(gz(files['index.js']) + gz(files['vendor.js']) + gz(files['page.js']) + gz(files['small.js']));
    expect(sizes.css).toBe(gz(files['index.css']));
    expect(sizes.largestLazy).toEqual({ file: 'assets/page.js', gzipBytes: gz(files['page.js']) });
  });

  it('refuses a folder whose index.html loads no JavaScript', () => {
    const { dir } = fakeDist();
    writeFileSync(join(dir, 'index.html'), '<p>no scripts</p>');
    expect(() => measureDist(dir)).toThrow(/No JavaScript found/);
  });
});

describe('checkBundle', () => {
  const budget = { initialJsGzipKB: 100, totalJsGzipKB: 200, cssGzipKB: 20, largestLazyChunkGzipKB: 10 };
  const sizes = (over = {}) => ({ initialJs: 90 * 1024, totalJs: 150 * 1024, css: 10 * 1024, largestLazy: { file: 'assets/a.js', gzipBytes: 5 * 1024 }, ...over });

  it('passes when every size is within budget, including exactly on the limit', () => {
    const rows = checkBundle(sizes({ initialJs: 100 * 1024 }), budget);
    expect(rows).toHaveLength(4);
    expect(rows.every((r) => r.ok)).toBe(true);
  });

  it('fails only the row that is over budget', () => {
    const rows = checkBundle(sizes({ totalJs: 201 * 1024 }), budget);
    expect(rows.filter((r) => !r.ok).map((r) => r.name)).toEqual(['All JavaScript (gzip)']);
    expect(formatRows(rows)).toMatch(/FAIL\s+All JavaScript \(gzip\)\s+201 KB\s+\(budget 200 KB\)/);
  });

  it('names the largest lazy chunk so a failure says which file grew', () => {
    const rows = checkBundle(sizes({ largestLazy: { file: 'assets/Big.js', gzipBytes: 12 * 1024 } }), budget);
    expect(rows[3]).toMatchObject({ name: 'Largest lazy chunk (gzip): assets/Big.js', actual: 12, ok: false });
  });

  it('rounds to one decimal KB', () => {
    expect(kb(1536)).toBe(1.5);
    expect(kb(1000)).toBe(1);
  });
});

describe('lighthouseAssertions', () => {
  it('turns the budget into Lighthouse CI error assertions on the median run', () => {
    const a = lighthouseAssertions({ minScores: { performance: 0.8 }, maxMetrics: { 'total-blocking-time': 300 }, maxScriptKB: 100 });
    expect(a).toEqual({
      'categories:performance': ['error', { minScore: 0.8, aggregationMethod: 'median-run' }],
      'total-blocking-time': ['error', { maxNumericValue: 300, aggregationMethod: 'median-run' }],
      'resource-summary:script:size': ['error', { maxNumericValue: 102400, aggregationMethod: 'median-run' }],
    });
  });
});

describe('perf-budget.json', () => {
  it('has every bundle limit and all four Lighthouse categories', () => {
    expect(Object.keys(budgetFile.bundle).sort()).toEqual(['cssGzipKB', 'initialJsGzipKB', 'largestLazyChunkGzipKB', 'totalJsGzipKB']);
    expect(Object.keys(budgetFile.lighthouse.minScores).sort()).toEqual(['accessibility', 'best-practices', 'performance', 'seo']);
    for (const v of Object.values(budgetFile.lighthouse.minScores)) expect(v).toBeGreaterThan(0);
    expect(budgetFile.lighthouse.runs).toBeGreaterThanOrEqual(3);
  });
});
