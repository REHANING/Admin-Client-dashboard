/**
 * Builds the public status-page response from stored checks and incidents.
 * Storage is injected (status/store.js in the app, a fake in tests).
 */
const logic = require('./statusLogic');

const DAY_MS = 86400000;

const buildStatusReport = async ({ services, store, now = new Date(), days = logic.HISTORY_DAYS, intervalSec }) => {
  const since = new Date(Date.parse(`${now.toISOString().slice(0, 10)}T00:00:00Z`) - (days - 1) * DAY_MS);
  const [buckets, incidents, measuredSince] = await Promise.all([store.dailyBuckets(since), store.incidentsSince(since), store.firstCheckAt()]);

  const rows = await Promise.all(
    services.map(async (s) => {
      const recent = await store.latestChecks(s.key, logic.OPEN_AFTER);
      const dayList = logic.buildDays(buckets.filter((b) => b.service === s.key), { days, now });
      const last = recent[0] || null;
      return {
        key: s.key,
        name: s.name,
        description: s.description,
        state: logic.currentState(recent.map((c) => c.ok)),
        lastCheckedAt: last ? last.checkedAt : null,
        latencyMs: last ? last.latencyMs : null,
        lastReason: last && !last.ok ? last.reason : null,
        uptimePct: logic.uptimePercent(dayList),
        measuredChecks: dayList.reduce((n, d) => n + d.total, 0),
        days: dayList,
      };
    })
  );

  return {
    overall: logic.overallState(rows.map((r) => r.state)),
    generatedAt: now,
    measuredSince,
    checkIntervalSec: intervalSec,
    historyDays: days,
    rules: { openAfterFailures: logic.OPEN_AFTER, resolveAfterPasses: logic.RESOLVE_AFTER },
    services: rows,
    incidents: incidents.map((i) => ({
      id: String(i._id),
      service: i.service,
      serviceName: i.serviceName,
      title: i.title,
      status: i.status,
      source: i.source,
      startedAt: i.startedAt,
      resolvedAt: i.resolvedAt,
      durationText: i.resolvedAt ? logic.formatDuration(new Date(i.resolvedAt) - new Date(i.startedAt)) : null,
      updates: [...i.updates].sort((a, b) => new Date(b.at) - new Date(a.at)),
      // Public: only when the team was alerted, not how.
      teamAlertedAt: (i.alerts || []).find((a) => a.type === 'opened' && a.delivered?.length)?.at || null,
    })),
  };
};

module.exports = { buildStatusReport };
