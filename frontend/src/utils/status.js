// @ts-check
/** Display helpers for the public status page (pure, unit-tested). */

/** @type {Record<string, {label: string, tone: string}>} */
export const STATE = {
  operational: { label: 'Operational', tone: 'green' },
  degraded: { label: 'Check failed, re-checking', tone: 'amber' },
  outage: { label: 'Outage', tone: 'red' },
  unknown: { label: 'Not checked yet', tone: 'slate' },
};

/** @type {Record<string, string>} */
export const OVERALL_TEXT = {
  operational: 'All checked services are working',
  degraded: 'A check just failed and is being re-checked',
  outage: 'Some services are down',
  partial: 'Some services have not been checked yet',
  unknown: 'No checks have run yet',
};

export const stateInfo = (/** @type {string} */ state) => STATE[state] || STATE.unknown;

/** Colour of one day bar: no data (grey), 100% (green), ≥ 99% (amber), lower (red). */
export const dayTone = (/** @type {number|null} */ pct) => {
  if (pct === null || pct === undefined) return 'none';
  if (pct >= 100) return 'green';
  if (pct >= 99) return 'amber';
  return 'red';
};

/** "99.95% uptime" or "No data yet". */
export const uptimeLabel = (/** @type {number|null} */ pct) => (pct === null || pct === undefined ? 'No data yet' : `${pct}% uptime`);

/** "12 s ago", "5 min ago", "3 h ago", "2 d ago". */
export const timeAgo = (/** @type {string|Date|null} */ date, now = new Date()) => {
  if (!date) return 'never';
  const s = Math.max(0, Math.round((now.getTime() - new Date(date).getTime()) / 1000));
  if (s < 60) return `${s} s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
};

/** Pakistan time, e.g. "16 Dec 2026, 15:04 PKT". */
export const formatPkt = (/** @type {string|Date} */ date) =>
  `${new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(date))} PKT`;

/** 60 → "minute", 120 → "2 minutes", 15 → "15 seconds". */
export const intervalText = (/** @type {number} */ sec) => {
  if (sec % 60) return `${sec} seconds`;
  return sec === 60 ? 'minute' : `${sec / 60} minutes`;
};

/** Tooltip text for one day bar. */
export const dayTitle = (/** @type {{date: string, total: number, ok: number, pct: number|null}} */ d) =>
  d.pct === null ? `${d.date} (UTC): not measured` : `${d.date} (UTC): ${d.pct}% · ${d.ok} of ${d.total} checks passed`;
