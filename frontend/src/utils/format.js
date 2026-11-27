const UNLIMITED = -1;

/** 4490 → "Rs 4,490" */
export const formatPKR = (amount) => {
  const n = Number(amount);
  if (!Number.isFinite(n)) return 'Rs —';
  return `Rs ${Math.round(n).toLocaleString('en-PK')}`;
};

export const isUnlimited = (v) => Number(v) === UNLIMITED;

/** Generic numeric limit, -1 → "Unlimited". */
export const formatLimit = (value, singular, plural = `${singular}s`) => {
  if (isUnlimited(value)) return `Unlimited ${plural}`;
  const n = Number(value) || 0;
  return `${n} ${n === 1 ? singular : plural}`;
};

/** GB → "50 GB" / "1 TB", -1 → "Unlimited" */
export const formatGB = (gb, { unlimitedLabel = 'Unlimited' } = {}) => {
  if (isUnlimited(gb)) return unlimitedLabel;
  const n = Number(gb) || 0;
  if (n >= 1024) return `${+(n / 1024).toFixed(1)} TB`;
  return `${n} GB`;
};

export const billingYearsLabel = (years) => (Number(years) === 2 ? '2 yrs' : 'yr');

export const discountPercent = (price, original) => {
  if (!original || original <= price) return 0;
  return Math.round(((original - price) / original) * 100);
};

/** Safe access for CMS values whose type might change. */
export const asString = (v, fallback = '') => (typeof v === 'string' && v.trim() ? v : fallback);
export const asBool = (v, fallback = false) => (typeof v === 'boolean' ? v : fallback);
export const asNumber = (v, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
export const asObject = (v, fallback = {}) => (v && typeof v === 'object' && !Array.isArray(v) ? v : fallback);

/** Deterministic hash for simulated tools. */
export const hashString = (str = '') => {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
};

/** "3 minutes ago", "in 2 days", or "Never" */
export const timeAgo = (date) => {
  if (!date) return 'Never';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return 'Never';
  const diff = (d.getTime() - Date.now()) / 1000;
  const abs = Math.abs(diff);
  const units = [
    ['year', 31536000], ['month', 2592000], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1],
  ];
  if (abs < 10) return 'just now';
  const [unit, secs] = units.find(([, s]) => abs >= s);
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(Math.round(diff / secs), unit);
};

export const formatDate = (date, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => {
  if (!date) return '—';
  const d = new Date(date);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', opts);
};

export const formatDateTime = (date) => {
  if (!date) return '—';
  const d = new Date(date);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const formatTime = (date) => (date ? new Date(date).toLocaleTimeString('en-GB', { hour12: false }) : '--:--:--');

export const daysUntil = (date) => (date ? Math.ceil((new Date(date).getTime() - Date.now()) / 86400000) : null);

export const formatMB = (mb) => (mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${Math.round(mb || 0)} MB`);

export const normalizeDomain = (input = '') =>
  input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '');

export const isValidDomain = (d) => /^(?=.{3,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(d);
