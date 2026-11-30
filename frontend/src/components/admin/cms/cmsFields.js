/**
 * Fields managed by the CMS page. `type` matches the backend SiteConfig type
 * (values are validated against it server-side too). Client rules are stricter
 * so the homepage can never end up with a blank headline or broken link.
 */
const URL_RE = /^(https?:\/\/|\/)[^\s]*$/i;
const PHONE_RE = /^\+?[0-9\s()-]{7,20}$/;
const EMAIL_RE = /^\S+@\S+\.\S+$/;

export const CMS_SECTIONS = [
  {
    id: 'promo',
    title: 'Top Promo Bar',
    description: 'The offer strip at the very top of every page, plus the badge above the hero headline.',
    fields: [
      { key: 'promoBannerActive', label: 'Show promo bar', type: 'boolean' },
      { key: 'promoBannerText', label: 'Promo text', type: 'string', max: 200, requiredIf: 'promoBannerActive' },
      { key: 'promoBannerLink', label: 'Promo link', type: 'url', placeholder: '/#pricing' },
      { key: 'promoEndsAt', label: 'Countdown ends at', type: 'datetime', hint: 'Optional. Shows a live countdown until this time.' },
    ],
  },
  {
    id: 'announcement',
    title: 'Announcement Strip',
    description: 'A thin blue notice under the promo bar, for news like new features.',
    fields: [
      { key: 'announcementActive', label: 'Show announcement', type: 'boolean' },
      { key: 'announcementText', label: 'Announcement text', type: 'string', max: 200, requiredIf: 'announcementActive' },
    ],
  },
  {
    id: 'hero',
    title: 'Hero Section',
    description: 'The headline visitors see first on the homepage.',
    fields: [
      { key: 'heroTitle', label: 'Headline', type: 'string', required: true, max: 160 },
      { key: 'heroSubtitle', label: 'Sub-headline', type: 'text', required: true, max: 600, rows: 3 },
      { key: 'heroCtaText', label: 'Button text', type: 'string', required: true, max: 40 },
      { key: 'heroCtaLink', label: 'Button link', type: 'url', required: true, placeholder: '/#pricing' },
    ],
  },
  {
    id: 'support',
    title: 'Contact & Support',
    description: 'Shown in the navbar, footer, FAQ and client area.',
    fields: [
      { key: 'supportPhone', label: 'Support phone', type: 'phone', required: true, placeholder: '+92 42 1234567' },
      { key: 'supportEmail', label: 'Support email', type: 'email', required: true },
      { key: 'whatsappNumber', label: 'WhatsApp number', type: 'phone' },
      { key: 'officeAddress', label: 'Office address', type: 'string', required: true, max: 200 },
      { key: 'supportHours', label: 'Support hours', type: 'string', max: 60 },
    ],
  },
  {
    id: 'legal',
    title: 'Legal & Privacy',
    description: 'Shown on the Privacy, Cookie and Terms pages. Changing the policy version shows the cookie banner to every visitor again.',
    fields: [
      { key: 'privacyContactEmail', label: 'Privacy contact email', type: 'email', required: true },
      { key: 'companyLegalName', label: 'Legal entity name', type: 'string', required: true, max: 120 },
      { key: 'policyVersion', label: 'Policy version', type: 'string', required: true, max: 20, hint: 'e.g. 2026-11. Change it to re-ask consent.' },
      { key: 'policyLastUpdated', label: 'Last updated (display)', type: 'string', required: true, max: 40 },
    ],
  },
  {
    id: 'general',
    title: 'Brand & Footer',
    description: 'Site name, guarantees and footer text.',
    fields: [
      { key: 'siteName', label: 'Site name', type: 'string', required: true, max: 40 },
      { key: 'uptimeGuarantee', label: 'Uptime guarantee', type: 'string', max: 10, placeholder: '99.9%' },
      { key: 'moneyBackDays', label: 'Money-back days', type: 'number', min: 0, max: 365 },
      { key: 'footerText', label: 'Footer copyright', type: 'string', max: 200 },
    ],
  },
];

export const CMS_FIELDS = CMS_SECTIONS.flatMap((s) => s.fields);

/** Value as stored in the API for a field type. */
export const normalizeValue = (field, raw) => {
  if (field.type === 'boolean') return Boolean(raw);
  if (field.type === 'number') return raw === '' || raw === null ? null : Number(raw);
  if (field.type === 'datetime') return raw ? new Date(raw).toISOString() : '';
  return typeof raw === 'string' ? raw.trim() : raw ?? '';
};

export const validateCms = (values) => {
  const e = {};
  CMS_FIELDS.forEach((f) => {
    const v = values[f.key];
    if (f.type === 'boolean') return;
    const s = typeof v === 'string' ? v.trim() : v;
    const empty = s === '' || s === null || s === undefined;
    const required = f.required || (f.requiredIf && values[f.requiredIf]);
    if (required && empty) {
      e[f.key] = f.requiredIf ? `Required while “${CMS_FIELDS.find((x) => x.key === f.requiredIf).label}” is on` : 'Required';
      return;
    }
    if (empty) return;
    if (f.max && String(s).length > f.max) e[f.key] = `Max ${f.max} characters`;
    else if (f.type === 'url' && !URL_RE.test(s)) e[f.key] = 'Must start with / or https://';
    else if (f.type === 'phone' && !PHONE_RE.test(s)) e[f.key] = 'Invalid phone number';
    else if (f.type === 'email' && !EMAIL_RE.test(s)) e[f.key] = 'Invalid email address';
    else if (f.type === 'number' && (!Number.isInteger(Number(s)) || Number(s) < (f.min ?? -Infinity) || Number(s) > (f.max ?? Infinity))) e[f.key] = `Whole number ${f.min}–${f.max}`;
    else if (f.type === 'datetime' && Number.isNaN(Date.parse(s))) e[f.key] = 'Invalid date';
  });
  return e;
};

/** ISO string → value for <input type="datetime-local"> in the browser's timezone. */
export const isoToLocalInput = (iso) => {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
