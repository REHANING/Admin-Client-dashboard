// Proves the checkout tests catch a real pricing bug, like the live one (Rs 32,990 at checkout,
// Rs 32,989.86 on the invoice). It makes the server charge 14 paisa less for domains, runs the checkout
// tests, and always puts the code back. Exit 0 = the tests caught the bug (what we want).
//   node frontend/scripts/e2e/mutation-check.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const file = fileURLToPath(new URL('../../../backend/controllers/clientController.js', import.meta.url));
const frontend = fileURLToPath(new URL('../../', import.meta.url));
const original = readFileSync(file, 'utf8');
const from = 'pricePaidPKR: cycles * ext.registerPricePKR,';
if (!original.includes(from)) throw new Error('Pricing line not found; update this script.');

console.log('Deliberate bug: the server charges 14 paisa less for a domain than the checkout shows.');
let result;
try {
  writeFileSync(file, original.replace(from, 'pricePaidPKR: cycles * ext.registerPricePKR - 0.14,'));
  result = spawnSync('npx playwright test checkout --reporter=line', { cwd: frontend, shell: true, encoding: 'utf8' });
} finally {
  writeFileSync(file, original);
  console.log('Code restored.');
}
const out = `${result.stdout}${result.stderr}`.replace(/\u001b\[[0-9;]*m/g, '');
const keep = out.split('\n').filter((l) => /›|Expected|Received|"amount"|passed|failed/.test(l));
console.log(keep.join('\n'));
const caught = result.status !== 0 && /failed/.test(out);
console.log(caught ? 'RESULT: the checkout tests caught the bug.' : 'RESULT: the bug was NOT caught.');
process.exit(caught ? 0 : 1);
