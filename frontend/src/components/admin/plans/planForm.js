/**
 * Plan form <-> API mapping + validation. The rules mirror the backend
 * (validators/catalogValidators.js) and add storefront-safety rules, so a plan
 * that would render badly (Rs 0, "Save -20%", blank name) can't be saved.
 */
export const CATEGORIES = [
  { value: 'shared', label: 'Shared Web Hosting' },
  { value: 'wordpress', label: 'WordPress Hosting' },
  { value: 'vps', label: 'Cloud VPS' },
  { value: 'reseller', label: 'Reseller Hosting' },
];

const UNLIMITED = -1;
const str = (v) => (v === undefined || v === null ? '' : String(v));

export const emptyForm = () => ({
  name: '',
  category: 'shared',
  tagline: '',
  monthlyPricePKR: '',
  yearlyPricePKR: '',
  originalPricePKR: '',
  discountBadge: '',
  websitesCount: '1',
  websitesUnlimited: false,
  storageSSD: '',
  storageUnlimited: false,
  bandwidth: '',
  bandwidthUnlimited: true,
  emailAccounts: '10',
  emailUnlimited: false,
  backupRetentionDays: '7',
  freeSSL: true,
  freeDomain: false,
  cpuCores: '',
  ramGB: '',
  features: [''],
  isPopular: false,
  isActive: true,
  sortOrder: '0',
});

export const planToForm = (plan) => {
  const s = plan.specs || {};
  const lim = (v) => Number(v) === UNLIMITED;
  return {
    ...emptyForm(),
    name: plan.name || '',
    category: plan.category || 'shared',
    tagline: plan.tagline || '',
    monthlyPricePKR: str(plan.monthlyPricePKR),
    yearlyPricePKR: str(plan.yearlyPricePKR),
    originalPricePKR: str(plan.originalPricePKR),
    discountBadge: plan.discountBadge || '',
    websitesCount: lim(s.websitesCount) ? '' : str(s.websitesCount ?? 1),
    websitesUnlimited: lim(s.websitesCount),
    storageSSD: lim(s.storageSSD) ? '' : str(s.storageSSD),
    storageUnlimited: lim(s.storageSSD),
    bandwidth: lim(s.bandwidth ?? -1) ? '' : str(s.bandwidth),
    bandwidthUnlimited: lim(s.bandwidth ?? -1),
    emailAccounts: lim(s.emailAccounts) ? '' : str(s.emailAccounts ?? 0),
    emailUnlimited: lim(s.emailAccounts),
    backupRetentionDays: str(s.backupRetentionDays ?? 7),
    freeSSL: s.freeSSL ?? true,
    freeDomain: Boolean(s.freeDomain),
    cpuCores: str(s.cpuCores),
    ramGB: str(s.ramGB),
    features: plan.features?.length ? [...plan.features] : [''],
    isPopular: Boolean(plan.isPopular),
    isActive: plan.isActive !== false,
    sortOrder: str(plan.sortOrder ?? 0),
  };
};

const num = (v) => (v === '' || v === null || v === undefined ? NaN : Number(v));
const isInt = (v) => Number.isInteger(num(v));

export const validatePlanForm = (f) => {
  const e = {};
  const name = f.name.trim();
  if (name.length < 2 || name.length > 80) e.name = 'Name must be 2–80 characters';
  if (!CATEGORIES.some((c) => c.value === f.category)) e.category = 'Choose a category';
  if (f.tagline.length > 160) e.tagline = 'Max 160 characters';

  const monthly = num(f.monthlyPricePKR);
  const yearly = num(f.yearlyPricePKR);
  const original = num(f.originalPricePKR);
  if (!(monthly > 0) || monthly > 10000000) e.monthlyPricePKR = 'Enter a monthly price above Rs 0';
  if (!(yearly > 0) || yearly > 10000000) e.yearlyPricePKR = 'Enter a yearly price above Rs 0';
  if (f.originalPricePKR !== '' && !(original > yearly)) e.originalPricePKR = 'Must be higher than the yearly price (or leave empty)';
  if (f.discountBadge.length > 60) e.discountBadge = 'Max 60 characters';

  const limit = (key, unlimitedKey, min, label) => {
    if (f[unlimitedKey]) return;
    if (!isInt(f[key]) || num(f[key]) < min) e[key] = `${label} must be a whole number ≥ ${min}, or Unlimited`;
  };
  limit('websitesCount', 'websitesUnlimited', 1, 'Websites');
  limit('storageSSD', 'storageUnlimited', 1, 'Storage');
  limit('bandwidth', 'bandwidthUnlimited', 1, 'Bandwidth');
  limit('emailAccounts', 'emailUnlimited', 0, 'Email accounts');
  if (!isInt(f.backupRetentionDays) || num(f.backupRetentionDays) < 0 || num(f.backupRetentionDays) > 365) e.backupRetentionDays = '0–365 days';

  if (f.category === 'vps') {
    if (!isInt(f.cpuCores) || num(f.cpuCores) < 1 || num(f.cpuCores) > 256) e.cpuCores = 'VPS plans need 1–256 vCPU cores';
    if (!(num(f.ramGB) >= 0.5) || num(f.ramGB) > 2048) e.ramGB = 'VPS plans need 0.5–2048 GB RAM';
  }

  const features = f.features.map((x) => x.trim()).filter(Boolean);
  if (features.length > 40) e.features = 'Max 40 features';
  else if (features.some((x) => x.length > 120)) e.features = 'Each feature must be at most 120 characters';

  if (!isInt(f.sortOrder)) e.sortOrder = 'Whole number';
  return e;
};

export const formToPayload = (f) => {
  const lim = (key, unlimitedKey) => (f[unlimitedKey] ? UNLIMITED : parseInt(f[key], 10));
  const specs = {
    websitesCount: lim('websitesCount', 'websitesUnlimited'),
    storageSSD: lim('storageSSD', 'storageUnlimited'),
    bandwidth: lim('bandwidth', 'bandwidthUnlimited'),
    emailAccounts: lim('emailAccounts', 'emailUnlimited'),
    backupRetentionDays: parseInt(f.backupRetentionDays, 10),
    freeSSL: f.freeSSL,
    freeDomain: f.freeDomain,
  };
  if (f.category === 'vps') {
    specs.cpuCores = parseInt(f.cpuCores, 10);
    specs.ramGB = Number(f.ramGB);
  }
  return {
    name: f.name.trim(),
    category: f.category,
    tagline: f.tagline.trim(),
    monthlyPricePKR: Number(f.monthlyPricePKR),
    yearlyPricePKR: Number(f.yearlyPricePKR),
    originalPricePKR: f.originalPricePKR === '' ? null : Number(f.originalPricePKR),
    discountBadge: f.discountBadge.trim(),
    specs,
    features: [...new Set(f.features.map((x) => x.trim()).filter(Boolean))],
    isPopular: f.isPopular,
    isActive: f.isActive,
    sortOrder: parseInt(f.sortOrder, 10),
  };
};

/** Server 422 field names ("specs.storageSSD") → form keys ("storageSSD"). */
export const serverErrorsToForm = (fieldErrors) =>
  Object.fromEntries(Object.entries(fieldErrors).map(([k, v]) => [k.replace(/^specs\./, '').replace(/^features\.\d+$/, 'features'), v]));

/** Build a preview plan object for <PlanCard> from the (possibly invalid) form. */
export const formToPreview = (f) => {
  const safeNum = (v, d = 0) => (Number.isFinite(Number(v)) && v !== '' ? Number(v) : d);
  const p = formToPayload(f);
  return {
    ...p,
    _id: 'preview',
    name: p.name || 'Plan name',
    monthlyPricePKR: safeNum(f.monthlyPricePKR),
    yearlyPricePKR: safeNum(f.yearlyPricePKR),
    originalPricePKR: f.originalPricePKR === '' ? null : safeNum(f.originalPricePKR),
    specs: Object.fromEntries(Object.entries(p.specs).map(([k, v]) => [k, Number.isNaN(v) ? 0 : v])),
  };
};
