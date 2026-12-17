// @ts-check
// Guards the CI workflow: if a step is removed, reordered or points at a script that
// does not exist, this test fails locally before the change reaches GitHub.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { parse } from 'yaml';
import { describe, it, expect } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..', '..');
const workflow = parse(readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8'));
const pkg = JSON.parse(readFileSync(path.join(root, 'frontend/package.json'), 'utf8'));
const backendPkg = JSON.parse(readFileSync(path.join(root, 'backend/package.json'), 'utf8'));

/** @param {any} job */
const runSteps = (job) => job.steps.filter((/** @type {any} */ s) => s.run).map((/** @type {any} */ s) => s.run.trim());

describe('CI workflow (.github/workflows/ci.yml)', () => {
  it('runs on every push, on pull requests and by hand', () => {
    expect(workflow.on.push.branches).toEqual(['**']);
    expect(workflow.on).toHaveProperty('pull_request');
    expect(workflow.on).toHaveProperty('workflow_dispatch');
  });

  it('only needs read access to the repo', () => {
    expect(workflow.permissions).toEqual({ contents: 'read' });
  });

  it('checks job installs, then runs lint, type check, unit tests, build and the bundle budget in that order', () => {
    expect(runSteps(workflow.jobs.checks)).toEqual(['npm ci', 'npm run lint', 'npm run typecheck', 'npm test', 'npm run build', 'npm run perf:bundle']);
  });

  it('backend job installs and runs the backend unit tests', () => {
    expect(workflow.jobs.backend.defaults.run['working-directory']).toBe('backend');
    expect(runSteps(workflow.jobs.backend)).toEqual(['npm ci', 'npm test']);
    expect(backendPkg.scripts).toHaveProperty('test');
  });

  it('every npm script the frontend jobs call exists in frontend/package.json', () => {
    const used = [workflow.jobs.checks, workflow.jobs.e2e, workflow.jobs.performance, workflow.jobs.preview]
      .flatMap(runSteps)
      .flatMap((cmd) => [...cmd.matchAll(/npm (?:--prefix frontend )?run ([\w:-]+)/g)].map((m) => m[1]));
    expect(used.length).toBeGreaterThan(0);
    for (const name of [...used, 'test']) expect(pkg.scripts).toHaveProperty(name);
  });

  it('caches npm with the lock file of the folder it runs in and uses one Node version for all jobs', () => {
    for (const job of Object.values(workflow.jobs)) {
      const setup = job.steps.find((/** @type {any} */ s) => String(s.uses).startsWith('actions/setup-node'));
      const dir = job.defaults.run['working-directory'];
      expect(setup.with).toMatchObject({ cache: 'npm', 'cache-dependency-path': `${dir}/package-lock.json`, 'node-version': '${{ env.NODE_VERSION }}' });
    }
  });

  it('e2e job runs Playwright against a throwaway MongoDB test database', () => {
    const e2e = workflow.jobs.e2e;
    expect(e2e.services.mongo.image).toMatch(/^mongo:/);
    expect(e2e.env.E2E_MONGO_URI).toMatch(/\/[^/]*e2e[^/]*$/); // playwright.config.js refuses other databases
    expect(runSteps(e2e)).toEqual(['npm ci && npm --prefix ../backend ci', 'npx playwright install --with-deps chromium', 'npm run test:e2e']);
    const upload = e2e.steps.find((/** @type {any} */ s) => String(s.uses).startsWith('actions/upload-artifact'));
    expect(upload.if).toBe('failure()');
  });

  it('performance job builds, runs the Lighthouse budget on a throwaway test database and always keeps the reports', () => {
    const perf = workflow.jobs.performance;
    expect(perf.services.mongo.image).toMatch(/^mongo:/);
    expect(perf.env.PERF_MONGO_URI).toMatch(/\/[^/]*e2e[^/]*$/); // scripts/perf/lighthouse.mjs refuses other databases
    expect(runSteps(perf)).toEqual(['npm ci && npm --prefix ../backend ci', 'npm run build', 'npm run perf:lighthouse']);
    const upload = perf.steps.find((/** @type {any} */ s) => String(s.uses).startsWith('actions/upload-artifact'));
    expect(upload.if).toBe('always()');
    expect(upload.with.path).toBe('frontend/lhci-report');
  });

  it('preview job waits for all test jobs and uploads the built site as an artifact', () => {
    const preview = workflow.jobs.preview;
    expect(preview.needs).toEqual(['checks', 'backend', 'e2e', 'performance']);
    const upload = preview.steps.find((/** @type {any} */ s) => String(s.uses).startsWith('actions/upload-artifact'));
    expect(upload.with).toMatchObject({ path: 'frontend/dist', 'if-no-files-found': 'error' });
    expect(upload.with.name).not.toMatch(/ref_name/); // branch names can contain "/", which artifact names cannot
  });
});
