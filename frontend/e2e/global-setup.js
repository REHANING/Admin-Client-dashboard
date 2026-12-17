// Before the tests: wipe and re-seed the separate e2e test database, so every run starts from the same data
// (demo client, plans, domain prices, and demo-store.com renewing in 18 days with auto-renew off).
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { E2E_MONGO_URI } from '../playwright.config.js';

export default function globalSetup() {
  const backend = fileURLToPath(new URL('../../backend/', import.meta.url));
  const r = spawnSync(process.execPath, ['seed/seedData.js'], {
    cwd: backend,
    env: { ...process.env, MONGO_URI: E2E_MONGO_URI, JWT_SECRET: process.env.JWT_SECRET || 'e2e-only-secret' },
    encoding: 'utf8',
  });
  if (r.status !== 0) throw new Error(`Seeding the e2e database failed:\n${r.stdout}\n${r.stderr}`);
}
