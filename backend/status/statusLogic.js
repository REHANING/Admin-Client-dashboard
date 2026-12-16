/**
 * Pure status-page logic (no database, no network), so it can be unit-tested.
 *
 * Every check result is stored. From those results we derive:
 *  - the current state of each service,
 *  - when an incident opens or resolves,
 *  - daily uptime for the last N days. Days without checks are "no data", never 100%.
 */
const DAY_MS = 86400000;

/** An incident opens after this many failed checks in a row, and resolves after this many passed checks in a row. */
const OPEN_AFTER = 2;
const RESOLVE_AFTER = 2;
const HISTORY_DAYS = 90;

/** Leading run of equal results, e.g. [false, false, true] → { ok: false, length: 2 }. `recent` is newest first. */
const streak = (recent = []) => {
  if (!recent.length) return { ok: null, length: 0 };
  const ok = Boolean(recent[0]);
  let length = 0;
  while (length < recent.length && Boolean(recent[length]) === ok) length += 1;
  return { ok, length };
};

/**
 * Current state from the newest check results (newest first).
 * operational: last check passed · degraded: last check failed, not yet confirmed ·
 * outage: failed OPEN_AFTER times in a row · unknown: never checked.
 */
const currentState = (recent = [], { openAfter = OPEN_AFTER } = {}) => {
  const s = streak(recent);
  if (s.ok === null) return 'unknown';
  if (s.ok) return 'operational';
  return s.length >= openAfter ? 'outage' : 'degraded';
};

/**
 * What to do with incidents after a new check.
 * @returns {'open'|'resolve'|null}
 */
const decideIncident = ({ hasOpenIncident, recent = [] }, { openAfter = OPEN_AFTER, resolveAfter = RESOLVE_AFTER } = {}) => {
  const s = streak(recent);
  if (!hasOpenIncident && s.ok === false && s.length >= openAfter) return 'open';
  if (hasOpenIncident && s.ok === true && s.length >= resolveAfter) return 'resolve';
  return null;
};

const dayKey = (date) => new Date(date).toISOString().slice(0, 10);

/**
 * One entry per day (oldest first) for the last `days` days, in UTC.
 * `buckets` = [{ date: 'YYYY-MM-DD', total, ok }] as counted by the database.
 * pct is null when the day has no checks.
 */
const buildDays = (buckets = [], { days = HISTORY_DAYS, now = new Date() } = {}) => {
  const byDate = new Map(buckets.map((b) => [b.date, b]));
  const today = Date.parse(`${dayKey(now)}T00:00:00Z`);
  const out = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = dayKey(today - i * DAY_MS);
    const b = byDate.get(date);
    const total = b ? b.total : 0;
    const ok = b ? b.ok : 0;
    out.push({ date, total, ok, pct: total ? floor2((ok / total) * 100) : null });
  }
  return out;
};

/** Round down to 2 decimals so 99.999% never shows as 100%. */
const floor2 = (n) => Math.floor(n * 100) / 100;

/** Uptime over all measured checks in `days`, or null when nothing was measured. */
const uptimePercent = (days = []) => {
  const total = days.reduce((n, d) => n + d.total, 0);
  if (!total) return null;
  return floor2((days.reduce((n, d) => n + d.ok, 0) / total) * 100);
};

/** Worst state across services. */
const overallState = (states = []) => {
  if (!states.length || states.every((s) => s === 'unknown')) return 'unknown';
  if (states.includes('outage')) return 'outage';
  if (states.includes('degraded')) return 'degraded';
  if (states.includes('unknown')) return 'partial';
  return 'operational';
};

/** "3 min", "1 h 5 min", "2 d 4 h"; under a minute → "under 1 min". */
const formatDuration = (ms) => {
  const min = Math.floor(ms / 60000);
  if (min < 1) return 'under 1 min';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return min % 60 ? `${h} h ${min % 60} min` : `${h} h`;
  const d = Math.floor(h / 24);
  return h % 24 ? `${d} d ${h % 24} h` : `${d} d`;
};

/** Public text for a new automatic incident. */
const openIncidentText = (service, reason, count = OPEN_AFTER) => ({
  // A burst of server errors is not the same as "down": say what is actually wrong.
  title: reason === 'high server error rate' ? `${service.name}: high server error rate` : `${service.name}: not responding`,
  message: `Automatic check: ${service.name} failed ${count} checks in a row (${reason || 'no reason given'}). We are looking into it.`,
});

/** Public text when an automatic incident resolves. */
const resolveIncidentText = (service, startedAt, resolvedAt, count = RESOLVE_AFTER) =>
  `Automatic check: ${service.name} passed ${count} checks in a row and is working again. Affected for about ${formatDuration(new Date(resolvedAt) - new Date(startedAt))}.`;

module.exports = {
  OPEN_AFTER,
  RESOLVE_AFTER,
  HISTORY_DAYS,
  streak,
  currentState,
  decideIncident,
  buildDays,
  uptimePercent,
  overallState,
  formatDuration,
  openIncidentText,
  resolveIncidentText,
};
