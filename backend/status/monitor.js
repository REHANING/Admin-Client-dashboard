/**
 * Runs every service check on an interval, stores each result and opens/resolves
 * incidents automatically. Storage is injected so the flow can be unit-tested
 * without a database (see status/store.js for the MongoDB version).
 */
const logic = require('./statusLogic');

/**
 * @param {object} deps
 * @param {Array<{key:string,name:string,check:() => Promise<{ok:boolean,latencyMs:number,reason:string|null}>}>} deps.services
 * @param {object} deps.store  saveCheck, recentResults, findOpenIncident, openIncident, resolveIncident
 * @param {() => Date} [deps.now]
 * @param {(msg: string) => void} [deps.log]
 * @param {(type: 'opened'|'resolved', incident: object) => Promise<unknown>} [deps.onIncident]  e.g. send alerts
 */
const createMonitor = ({ services, store, now = () => new Date(), log = () => {}, onIncident = async () => {}, openAfter = logic.OPEN_AFTER, resolveAfter = logic.RESOLVE_AFTER }) => {
  // A failing alert must never stop the checks.
  const runHook = async (type, incident) => {
    try {
      await onIncident(type, incident);
    } catch (err) {
      log(`status: alert for ${incident?.service} failed: ${err.message}`);
    }
  };

  const checkService = async (service) => {
    const result = await service.check();
    const at = now();
    await store.saveCheck({ service: service.key, ok: result.ok, latencyMs: result.latencyMs, reason: result.reason, checkedAt: at });

    const recent = await store.recentResults(service.key, Math.max(openAfter, resolveAfter));
    const open = await store.findOpenIncident(service.key);
    const action = logic.decideIncident({ hasOpenIncident: Boolean(open), recent }, { openAfter, resolveAfter });

    if (action === 'open') {
      const text = logic.openIncidentText(service, result.reason, openAfter);
      const created = await store.openIncident({ service: service.key, serviceName: service.name, title: text.title, startedAt: at, message: text.message });
      log(`status: incident opened for ${service.key} (${result.reason})`);
      await runHook('opened', created);
    } else if (action === 'resolve') {
      const resolved = await store.resolveIncident(open, { resolvedAt: at, message: logic.resolveIncidentText(service, open.startedAt, at, resolveAfter) });
      log(`status: incident resolved for ${service.key}`);
      await runHook('resolved', resolved);
    }
    return { service: service.key, ...result, action };
  };

  let running = false;
  /** One round of checks. Overlapping rounds are skipped. */
  const runOnce = async () => {
    if (running) return [];
    running = true;
    try {
      const results = await Promise.allSettled(services.map(checkService));
      return results.map((r, i) => {
        if (r.status === 'fulfilled') return r.value;
        // Storing failed (e.g. the database is down): nothing can be recorded for this round.
        log(`status: could not record ${services[i].key}: ${r.reason?.message}`);
        return { service: services[i].key, ok: null, action: null };
      });
    } finally {
      running = false;
    }
  };

  let timer = null;
  const start = (intervalMs) => {
    if (timer) return;
    runOnce();
    timer = setInterval(runOnce, intervalMs);
    timer.unref();
  };
  const stop = () => {
    if (timer) clearInterval(timer);
    timer = null;
  };

  return { runOnce, start, stop };
};

module.exports = { createMonitor };
