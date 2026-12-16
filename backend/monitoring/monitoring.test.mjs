import { describe, it, expect } from 'vitest';
import { scrubEvent } from './scrub.js';
import { NO_PERSONAL_DATA } from './sentry.js';
import { createErrorRate } from './errorRate.js';
import { createAlerter, alertText } from './alerts.js';
import { parseEnvelope } from './mockMonitoring.js';

process.env.MONGO_URI ||= 'mongodb://127.0.0.1:27017/unused-in-this-test';
process.env.JWT_SECRET ||= 'test-only';
const { errorRateCheck, allOf } = await import('../status/checks.js');

describe('scrubEvent (no personal data to error monitoring)', () => {
  it('removes user, cookies, body, query strings and auth headers, and masks e-mails and tokens', () => {
    const e = scrubEvent({
      user: { email: 'ali@example.pk', ip_address: '1.2.3.4' },
      request: { url: 'https://x.pk/api/auth/login?email=ali@example.pk', cookies: { token: 'a' }, data: { password: 'p' }, query_string: 'a=1', headers: { Authorization: 'Bearer abc', Cookie: 'x', 'User-Agent': 'UA' } },
      message: 'Login failed for ali@example.pk',
      exception: { values: [{ type: 'Error', value: 'bad token eyJhbGciOi.eyJzdWIi.c2ln for sara@test.com' }] },
      breadcrumbs: [{ message: 'GET /x?email=a@b.co', data: { url: '/api/x?token=1' } }],
    });
    expect(e.user).toBeUndefined();
    expect(e.request).toEqual({ url: 'https://x.pk/api/auth/login', headers: { 'User-Agent': 'UA' } });
    expect(e.message).toBe('Login failed for [email]');
    expect(e.exception.values[0].value).toBe('bad token [token] for [email]');
    expect(e.breadcrumbs[0]).toEqual({ message: 'GET /x?email=[email]', data: { url: '/api/x' } });
  });
});

describe('Sentry v11 data collection', () => {
  it('switches off every kind of personal data at the source (v11 collects them by default)', () => {
    expect(NO_PERSONAL_DATA).toEqual({
      userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false,
      stackFrameVariables: false, databaseQueryData: false, queues: false,
      graphQL: { document: false, variables: false }, genAI: { inputs: false, outputs: false },
    });
  });
});

describe('error rate', () => {
  it('counts server errors inside the window only', () => {
    let t = 0;
    const rate = createErrorRate({ windowMs: 60000, now: () => t });
    rate.record();
    t = 30000;
    rate.record();
    expect(rate.count()).toBe(2);
    t = 70000;
    expect(rate.count()).toBe(1);
  });

  it('fails the client-area check at the threshold, and allOf reports the first failure', async () => {
    let n = 4;
    const check = errorRateCheck({ count: () => n }, 5);
    expect((await check()).ok).toBe(true);
    n = 5;
    expect(await check()).toMatchObject({ ok: false, reason: 'high server error rate' });

    const healthy = async () => ({ ok: true, latencyMs: 20, reason: null });
    expect(await allOf(healthy, check)()).toEqual({ ok: false, latencyMs: 20, reason: 'high server error rate' });
    n = 0;
    expect(await allOf(healthy, check)()).toEqual({ ok: true, latencyMs: 20, reason: null });
  });
});

describe('uptime alerts', () => {
  const incident = {
    _id: 'inc1', service: 'website', serviceName: 'Website', title: 'Website: not responding', startedAt: new Date('2026-12-16T10:00:00Z'),
    updates: [{ status: 'investigating', message: 'Automatic check: Website failed 2 checks in a row (timed out).' }],
  };
  const setup = ({ webhookUrl = 'http://hook.test/x', sentryOn = true, fetchImpl } = {}) => {
    const saved = [];
    const posted = [];
    const reported = [];
    const alerter = createAlerter({
      webhookUrl,
      statusPageUrl: 'http://localhost:5173/status',
      sentry: { enabled: () => sentryOn, report: (type, inc) => reported.push([type, inc.service]) },
      saveAlert: async (a) => saved.push(a),
      fetchImpl: fetchImpl || (async (url, opts) => (posted.push([url, JSON.parse(opts.body)]), { ok: true, status: 200 })),
      now: () => new Date('2026-12-16T10:00:05Z'),
    });
    return { alerter, saved, posted, reported };
  };

  it('sends the webhook and the Sentry message, and stores one record per channel', async () => {
    const { alerter, saved, posted, reported } = setup();
    const r = await alerter.notify('opened', incident);
    expect(r.delivered).toEqual(['webhook', 'sentry']);
    expect(posted[0][0]).toBe('http://hook.test/x');
    expect(posted[0][1]).toMatchObject({ event: 'incident.opened', incident: { id: 'inc1', service: 'website' }, statusPageUrl: 'http://localhost:5173/status' });
    expect(posted[0][1].text).toContain('🔴 Website: not responding');
    expect(reported).toEqual([['opened', 'website']]);
    expect(saved.map((a) => [a.channel, a.ok])).toEqual([['webhook', true], ['sentry', true]]);
  });

  it('records a failed webhook and still reports to Sentry', async () => {
    const { alerter, saved } = setup({ fetchImpl: async () => ({ ok: false, status: 500 }) });
    const r = await alerter.notify('opened', incident);
    expect(r).toMatchObject({ delivered: ['sentry'], failed: ['webhook'] });
    expect(saved[0]).toMatchObject({ channel: 'webhook', ok: false, error: 'HTTP 500' });
  });

  it('stores that nobody was alerted when no channel is configured', async () => {
    const { alerter, saved } = setup({ webhookUrl: null, sentryOn: false });
    const r = await alerter.notify('resolved', incident);
    expect(r.delivered).toEqual([]);
    expect(saved).toEqual([expect.objectContaining({ channel: 'none', ok: false, error: 'No alert channel configured' })]);
  });

  it('writes a readable message with the status page link', () => {
    const resolved = { ...incident, updates: [...incident.updates, { status: 'resolved', message: 'Automatic check: Website passed 2 checks in a row.' }] };
    expect(alertText('resolved', resolved, 'http://s/status')).toBe('✅ Website is working again\nAutomatic check: Website passed 2 checks in a row.\nStatus page: http://s/status');
  });
});

describe('parseEnvelope (mock Sentry receiver)', () => {
  it('uses the message, not "undefined", when a message event carries an exception entry without a type', () => {
    const env = [
      JSON.stringify({ event_id: 'ghi' }),
      JSON.stringify({ type: 'event' }),
      JSON.stringify({ event_id: 'ghi', level: 'error', message: 'Uptime: Website: not responding', exception: { values: [{ value: 'Uptime: Website: not responding' }] } }),
    ].join('\n');
    expect(parseEnvelope(env)[0].title).toBe('Uptime: Website: not responding');
  });

  it('reads error and message events from a Sentry envelope and skips other items', () => {
    const env = [
      JSON.stringify({ event_id: 'abc', sent_at: '2026-12-16T10:00:00Z' }),
      JSON.stringify({ type: 'event' }),
      JSON.stringify({ event_id: 'abc', level: 'error', platform: 'node', environment: 'demo', timestamp: 1797415200, exception: { values: [{ type: 'Error', value: 'boom' }] }, tags: { route: '/api/x' } }),
      JSON.stringify({ type: 'session' }),
      JSON.stringify({ sid: 's1' }),
      JSON.stringify({ type: 'event' }),
      JSON.stringify({ event_id: 'def', level: 'info', message: 'Uptime: Website resolved' }),
      '',
    ].join('\n');
    const events = parseEnvelope(env);
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({ eventId: 'abc', level: 'error', title: 'Error: boom', platform: 'node', tags: { route: '/api/x' }, hasUser: false });
    expect(events[1]).toMatchObject({ eventId: 'def', level: 'info', title: 'Uptime: Website resolved' });
  });
});
