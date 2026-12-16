// End to end with the real @sentry/node SDK: a server error is captured, scrubbed and sent to the
// local mock receiver (no network access outside this machine).
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import { createRequire } from 'node:module';

// Load through Node's require so the test shares module state with the app code (which uses require).
const require = createRequire(import.meta.url);

process.env.MONGO_URI ||= 'mongodb://127.0.0.1:27017/unused-in-this-test';
process.env.JWT_SECRET ||= 'test-only';
process.env.MOCK_MONITORING = 'true';

let server;
let base;
let inbox;
let serverErrors;

beforeAll(async () => {
  // Same order as server.js: Sentry starts before Express is loaded, so Sentry's Express integration is active.
  server = http.createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  process.env.SENTRY_DSN = `http://demo@127.0.0.1:${server.address().port}/1`;
  process.env.SENTRY_ENVIRONMENT = 'test';
  const sentry = require('./sentry.js');
  expect(sentry.initSentry()).toBe(true);
  globalThis.__flush = sentry.flushSentry;

  const express = require('express');
  const app = express();
  const mock = require('./mockMonitoring.js');
  inbox = mock.inbox;
  mock.mountMockMonitoring(app);
  const { errorHandler } = require('../middleware/errorHandler.js');
  app.use(errorHandler);
  server.on('request', app);
  ({ serverErrors } = require('./errorRate.js'));
});

afterAll(() => new Promise((r) => server.close(r)));

describe('server error → Sentry (real SDK) → mock receiver', () => {
  it('captures a 500 with its route, counts it for the status page, and sends no personal data', async () => {
    const before = serverErrors.count();
    const res = await fetch(`${base}/api/demo/server-error?email=ali@example.pk`, { headers: { Cookie: 'token=secret', Authorization: 'Bearer abc' } });
    expect(res.status).toBe(500);
    expect(serverErrors.count()).toBe(before + 1);

    await globalThis.__flush(5000);
    const ev = inbox.sentryEvents.find((e) => e.title.includes('deliberate server error'));
    expect(ev).toBeTruthy();
    expect(ev).toMatchObject({ level: 'error', platform: 'node', environment: 'test', hasUser: false, project: '1' });
    expect(ev.tags).toMatchObject({ method: 'GET', route: '/api/demo/server-error' });
    expect(JSON.stringify(ev)).not.toMatch(/ali@example\.pk|secret|Bearer/);
    // Reported once, by our error handler (Sentry's own Express capture is switched off).
    expect(inbox.sentryEvents.filter((e) => e.title.includes('deliberate server error'))).toHaveLength(1);
  }, 15000);
});
