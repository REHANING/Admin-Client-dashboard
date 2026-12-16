/**
 * Runs commands from the repo root and saves each real output as a terminal-style PNG
 * (for the task documents). Default: `npm run lint`, `npm run build` and `npm test`.
 *
 *   node scripts/screenshots/terminal-shots.mjs ../docs/<task>/screenshots
 *   node scripts/screenshots/terminal-shots.mjs <outDir> "name::command[::title]" ...
 *
 * The title is the bar above the output (default "PKHostingweb (local demo)").
 */
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(here, '../../..');
const OUT = resolve(process.argv[2] || resolve(ROOT, 'docs/screenshots'));
const channel = process.env.PW_CHANNEL ?? 'msedge';
mkdirSync(OUT, { recursive: true });

const strip = (s) => s.replace(/\u001b\[[0-9;]*m/g, '').replace(/\r/g, '');
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const custom = process.argv.slice(3).map((a) => a.split('::'));
const runs = custom.length
  ? custom
  : [
      ['lint', 'npm run lint'],
      ['build', 'npm run build'],
      ['test', 'npm test'],
    ];

const browser = await chromium.launch(channel ? { channel } : {});
const page = await browser.newPage({ viewport: { width: 1100, height: 200 } });
const summary = [];
for (const [name, cmd, title = 'PKHostingweb (local demo)'] of runs) {
  const r = spawnSync(cmd, { cwd: ROOT, shell: true, encoding: 'utf8', env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' } });
  let out = strip(`${r.stdout || ''}${r.stderr || ''}`).trim();
  // The build lists every chunk; keep the head and the tail so the image stays readable.
  const lines = out.split('\n');
  if (lines.length > 45) out = [...lines.slice(0, 12), `… (${lines.length - 32} lines of chunk sizes omitted) …`, ...lines.slice(-20)].join('\n');
  writeFileSync(resolve(OUT, `terminal-${name}.txt`), strip(`${r.stdout || ''}${r.stderr || ''}`));
  const ok = r.status === 0;
  summary.push({ name, cmd, exitCode: r.status });
  const html = esc(out)
    .replace(/(✓[^\n]*|passed[^\n]*|0 errors[^\n]*)/g, '<span style="color:#86efac">$1</span>')
    .replace(/(✖ [1-9]\d* problems? \([1-9]\d* errors?[^\n]*|FAIL[^\n]*|failed[^\n]*)/g, '<span style="color:#fca5a5">$1</span>');
  await page.setContent(`<body style="margin:0;background:#0c0c0c"><div style="background:#1f1f1f;color:#ddd;font:12px Segoe UI;padding:8px 14px">${esc(title)} — $ ${esc(cmd)} — exit code ${r.status}</div><pre style="margin:0;padding:14px 18px;color:#d4d4d4;font:12.5px/1.5 Consolas,monospace;white-space:pre-wrap;word-break:break-all">$ ${esc(cmd)}\n${html}\n\n<span style="color:${ok ? '#86efac' : '#fca5a5'}">exit code ${r.status}</span></pre></body>`);
  await page.screenshot({ path: resolve(OUT, `terminal-${name}.png`), fullPage: true });
}
await browser.close();
writeFileSync(resolve(OUT, 'terminal-summary.json'), JSON.stringify(summary, null, 2));
console.log(summary.map((s) => `${s.cmd}: exit ${s.exitCode}`).join('\n'));
if (summary.some((s) => s.exitCode !== 0)) process.exit(1);
