// Proves the performance budget really fails the build. It makes the demo worse on purpose, runs the check,
// and always puts the code back and rebuilds. Exit 0 = the budget caught the regression (what we want).
//   node scripts/perf/mutation-check.mjs bundle      -> adds ~80 KB of JavaScript to the first page load
//   node scripts/perf/mutation-check.mjs lighthouse  -> blocks the main thread for 600 ms at start-up
import { readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const frontend = fileURLToPath(new URL('../../', import.meta.url));
const file = `${frontend}src/main.jsx`;
const mode = process.argv[2];
const regressions = {
  bundle: {
    what: 'Deliberate regression: about 80 KB of extra JavaScript in the first page load (src/main.jsx).',
    // Random data does not compress, so it adds its full size to the gzip total.
    code: `\nwindow.__perfBudgetCheck = ${JSON.stringify(randomBytes(60 * 1024).toString('base64'))};\n`,
    check: 'npm run perf:bundle',
    keep: /PASS|FAIL|Over budget|within budget/,
  },
  lighthouse: {
    what: 'Deliberate regression: the page blocks the main thread for 600 ms when it starts (src/main.jsx).',
    code: '\n{ const end = performance.now() + 600; while (performance.now() < end) { /* busy */ } }\n',
    check: 'npm run perf:lighthouse',
    keep: /result\(s\) for|failure for|expected:|found:|Assertion failed|All results processed/,
  },
};
const r = regressions[mode];
if (!r) throw new Error('Usage: node scripts/perf/mutation-check.mjs bundle|lighthouse');

const run = (cmd) => spawnSync(cmd, { cwd: frontend, shell: true, encoding: 'utf8' });
const original = readFileSync(file, 'utf8');
console.log(r.what);
let result;
try {
  writeFileSync(file, original + r.code);
  const build = run('npm run build');
  if (build.status !== 0) throw new Error(`Build failed:\n${build.stdout}${build.stderr}`);
  result = run(r.check);
} finally {
  writeFileSync(file, original);
  run('npm run build');
  console.log('Code restored and rebuilt.\n');
}
const out = `${result.stdout}${result.stderr}`.replace(/\u001b\[[0-9;]*m/g, '');
console.log(out.split('\n').filter((l) => r.keep.test(l)).map((l) => l.trimEnd()).join('\n'));
const caught = result.status !== 0;
console.log(`\n${r.check} exit code: ${result.status}`);
console.log(caught ? 'RESULT: the budget failed the build, as it should.' : 'RESULT: the regression was NOT caught.');
process.exit(caught ? 0 : 1);
