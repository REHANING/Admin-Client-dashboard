import { describe, it, expect } from 'vitest';
import { createMonitor } from './monitor.js';
import { buildStatusReport } from './report.js';

/** In-memory version of status/store.js. */
const memoryStore = () => {
  const checks = [];
  const incidents = [];
  return {
    checks,
    incidents,
    saveCheck: async (c) => checks.push(c),
    recentResults: async (service, n) => checks.filter((c) => c.service === service).slice(-n).reverse().map((c) => c.ok),
    findOpenIncident: async (service) => incidents.find((i) => i.service === service && i.status === 'investigating') || null,
    openIncident: async ({ message, ...i }) => {
      const doc = { _id: `i${incidents.length + 1}`, ...i, status: 'investigating', source: 'automatic', resolvedAt: null, updates: [{ status: 'investigating', message, at: i.startedAt }], alerts: [] };
      incidents.push(doc);
      return doc;
    },
    resolveIncident: async (inc, { resolvedAt, message }) => Object.assign(inc, { status: 'resolved', resolvedAt, updates: [...inc.updates, { status: 'resolved', message, at: resolvedAt }] }),
    dailyBuckets: async (since) => {
      const m = new Map();
      for (const c of checks.filter((x) => x.checkedAt >= since)) {
        const k = `${c.service}|${c.checkedAt.toISOString().slice(0, 10)}`;
        const b = m.get(k) || { service: c.service, date: k.split('|')[1], total: 0, ok: 0 };
        b.total += 1;
        b.ok += c.ok ? 1 : 0;
        m.set(k, b);
      }
      return [...m.values()];
    },
    latestChecks: async (service, n) => checks.filter((c) => c.service === service).slice(-n).reverse(),
    firstCheckAt: async () => checks[0]?.checkedAt || null,
    incidentsSince: async (since) => incidents.filter((i) => i.startedAt >= since || i.status === 'investigating').reverse(),
  };
};

/** A service whose check result we control, and a clock that moves 1 minute per round. */
const setup = ({ onIncident } = {}) => {
  const state = { up: true };
  let t = Date.parse('2026-12-16T10:00:00Z');
  const services = [
    { key: 'website', name: 'Website', description: 'd', check: async () => (state.up ? { ok: true, latencyMs: 12, reason: null } : { ok: false, latencyMs: 5000, reason: 'timed out' }) },
    { key: 'database', name: 'Database', description: 'd', check: async () => ({ ok: true, latencyMs: 3, reason: null }) },
  ];
  const store = memoryStore();
  const now = () => new Date(t);
  const inner = createMonitor({ services, store, now, onIncident });
  // One round per minute.
  const monitor = { runOnce: () => { t += 60000; return inner.runOnce(); } };
  return { state, store, monitor, services, now };
};

describe('status monitor', () => {
  it('stores every check result', async () => {
    const { store, monitor } = setup();
    await monitor.runOnce();
    await monitor.runOnce();
    expect(store.checks).toHaveLength(4);
  });

  it('opens one incident after 2 failures and resolves it after 2 passes', async () => {
    const { state, store, monitor } = setup();
    await monitor.runOnce(); // up
    state.up = false;
    await monitor.runOnce(); // 1st failure: no incident yet
    expect(store.incidents).toHaveLength(0);
    await monitor.runOnce(); // 2nd failure: incident opens
    await monitor.runOnce(); // 3rd failure: still the same incident
    expect(store.incidents).toHaveLength(1);
    expect(store.incidents[0]).toMatchObject({ service: 'website', status: 'investigating', title: 'Website: not responding' });
    state.up = true;
    await monitor.runOnce(); // 1st pass: still open
    expect(store.incidents[0].status).toBe('investigating');
    await monitor.runOnce(); // 2nd pass: resolved
    const inc = store.incidents[0];
    expect(inc.status).toBe('resolved');
    expect(inc.updates.map((u) => u.status)).toEqual(['investigating', 'resolved']);
    expect(inc.updates[1].message).toMatch(/about 3 min/); // opened in round 3, resolved in round 6
  });

  it('calls the alert hook once when an incident opens and once when it resolves', async () => {
    const calls = [];
    const { state, monitor } = setup({ onIncident: async (type, inc) => calls.push([type, inc.service, inc.status]) });
    state.up = false;
    await monitor.runOnce();
    await monitor.runOnce();
    await monitor.runOnce();
    state.up = true;
    await monitor.runOnce();
    await monitor.runOnce();
    expect(calls).toEqual([
      ['opened', 'website', 'investigating'],
      ['resolved', 'website', 'resolved'],
    ]);
  });

  it('keeps checking when sending an alert fails', async () => {
    const { state, store, monitor } = setup({ onIncident: async () => { throw new Error('webhook down'); } });
    state.up = false;
    await monitor.runOnce();
    await monitor.runOnce();
    await monitor.runOnce();
    expect(store.incidents).toHaveLength(1);
    expect(store.checks).toHaveLength(6);
  });

  it('keeps going for other services when storing one result fails', async () => {
    const { store, monitor } = setup();
    const save = store.saveCheck;
    store.saveCheck = async (c) => (c.service === 'website' ? Promise.reject(new Error('db down')) : save(c));
    const out = await monitor.runOnce();
    expect(out.find((r) => r.service === 'website').ok).toBeNull();
    expect(store.checks.map((c) => c.service)).toEqual(['database']);
  });
});

describe('status report', () => {
  it('shows current state, measured uptime and incident history from stored data', async () => {
    const { state, store, monitor, services, now } = setup();
    await monitor.runOnce();
    state.up = false;
    await monitor.runOnce();
    await monitor.runOnce();
    const report = await buildStatusReport({ services, store, now: now(), intervalSec: 60 });

    const web = report.services.find((s) => s.key === 'website');
    expect(report.overall).toBe('outage');
    expect(web).toMatchObject({ state: 'outage', lastReason: 'timed out', measuredChecks: 3 });
    expect(web.uptimePct).toBe(33.33);
    expect(web.days).toHaveLength(90);
    expect(web.days.filter((d) => d.pct === null)).toHaveLength(89);
    expect(report.services.find((s) => s.key === 'database').uptimePct).toBe(100);
    expect(report.incidents).toHaveLength(1);
    expect(report.incidents[0]).toMatchObject({ status: 'investigating', durationText: null, teamAlertedAt: null });
    expect(report.measuredSince).toEqual(new Date('2026-12-16T10:01:00Z'));
  });

  it('reports unknown and no uptime before any check, with no incidents', async () => {
    const { store, services } = setup();
    const report = await buildStatusReport({ services, store, now: new Date('2026-12-16T12:00:00Z'), intervalSec: 60 });
    expect(report.overall).toBe('unknown');
    expect(report.services.every((s) => s.uptimePct === null && s.state === 'unknown')).toBe(true);
    expect(report.incidents).toEqual([]);
    expect(report.measuredSince).toBeNull();
  });
});
