// Fails (exit 1) when the production build is bigger than perf-budget.json allows.
//   npm run build && npm run perf:bundle
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkBundle, formatRows, measureDist } from './budget.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const budget = JSON.parse(readFileSync(`${root}perf-budget.json`, 'utf8')).bundle;
const rows = checkBundle(measureDist(`${root}dist`), budget);

console.log('Bundle size budget (frontend/perf-budget.json)\n');
console.log(formatRows(rows));
const over = rows.filter((r) => !r.ok);
if (over.length) {
  console.log(`\nOver budget: ${over.map((r) => r.name).join(', ')}. Make the bundle smaller, or raise the budget on purpose in a reviewed commit.`);
  process.exit(1);
}
console.log('\nAll bundle sizes are within budget.');
