// Lighthouse budget: serves the production build (npm run build first) from the demo API on a test port,
// with a separate seeded test database, and runs Lighthouse CI on the pages in perf-budget.json.
// Exit 1 when a score or metric is worse than the budget.
//   npm run build && npm run perf:lighthouse
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lighthouseAssertions } from './budget.js';

const frontend = fileURLToPath(new URL('../../', import.meta.url));
const backend = fileURLToPath(new URL('../../../backend/', import.meta.url));
const PORT = Number(process.env.PERF_PORT || 5090);
const MONGO_URI = process.env.PERF_MONGO_URI || 'mongodb://127.0.0.1:27017/pkhosting_e2e_perf';

// This run wipes and re-seeds the database: only ever a test database.
const dbName = new URL(MONGO_URI).pathname.slice(1);
if (!/e2e/i.test(dbName)) throw new Error(`PERF_MONGO_URI must point at a test database with "e2e" in its name, got "${dbName}"`);

const budget = JSON.parse(readFileSync(`${frontend}perf-budget.json`, 'utf8')).lighthouse;
const env = {
  ...process.env,
  PORT: String(PORT),
  MONGO_URI,
  JWT_SECRET: process.env.JWT_SECRET || 'perf-only-secret',
  NODE_ENV: 'production', // production build, served like the real site (one origin, cache headers)
  SERVE_FRONTEND: 'true',
  FRONTEND_DIST: `${frontend}dist`,
  CLIENT_URL: `http://localhost:${PORT}`,
  CSP_UPGRADE_INSECURE: 'false', // plain http on localhost
  STATUS_MONITOR: 'off',
  SENTRY_DSN: '',
};

const seed = spawnSync(process.execPath, ['seed/seedData.js'], { cwd: backend, env, encoding: 'utf8' });
if (seed.status !== 0) throw new Error(`Seeding the test database failed:\n${seed.stdout}\n${seed.stderr}`);

const config = {
  ci: {
    collect: {
      startServerCommand: 'node ../backend/server.js',
      startServerReadyPattern: 'PKHosting API running',
      startServerReadyTimeout: 60000,
      url: budget.pages.map((p) => `http://localhost:${PORT}${p}`),
      numberOfRuns: budget.runs,
      // Default Lighthouse mobile settings (simulated slow 4G, 4x CPU slowdown), the same as the live-site run.
      settings: { chromeFlags: '--headless=new --no-sandbox' },
    },
    assert: { assertions: lighthouseAssertions(budget) },
    upload: { target: 'filesystem', outputDir: './lhci-report' },
  },
};
mkdirSync(`${frontend}.lighthouseci`, { recursive: true });
const configPath = `${frontend}.lighthouseci/lighthouserc.generated.json`;
writeFileSync(configPath, JSON.stringify(config, null, 2));

const run = spawnSync(`npx lhci autorun --config=${configPath}`, { cwd: frontend, env, shell: true, stdio: 'inherit' });
process.exit(run.status ?? 1);
