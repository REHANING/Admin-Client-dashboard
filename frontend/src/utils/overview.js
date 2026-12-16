// @ts-check
/**
 * Pure helpers for the client overview (active services, upcoming renewals, open tickets).
 * Kept free of React so they can be unit-tested directly.
 */
const DAY = 86400000;

export const RENEWAL_WINDOW_DAYS = 60;
/** Same window as the live dashboard's empty text: "next 60 days or the previous 30 days". */
export const RENEWAL_LOOKBACK_DAYS = 30;

/** Whole days from `now` until `date` (negative when the date has passed). */
export const daysUntil = (date, now = new Date()) => {
  const t = new Date(date).getTime();
  if (!Number.isFinite(t)) return null;
  return Math.ceil((t - new Date(now).getTime()) / DAY);
};

/** overdue (< 0), urgent (≤ 7), soon (≤ 30), upcoming (later). */
export const renewalUrgency = (daysLeft) => {
  if (daysLeft === null || daysLeft === undefined) return 'upcoming';
  if (daysLeft < 0) return 'overdue';
  if (daysLeft <= 7) return 'urgent';
  if (daysLeft <= 30) return 'soon';
  return 'upcoming';
};

export const daysLeftLabel = (daysLeft) => {
  if (daysLeft < 0) return `Expired ${Math.abs(daysLeft)} day${daysLeft === -1 ? '' : 's'} ago`;
  if (daysLeft === 0) return 'Expires today';
  return `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`;
};

const serviceName = (s) => (s.type === 'domain' ? s.planSnapshot?.name || 'Domain' : s.planSnapshot?.name || s.planId?.name || 'Hosting');

/** Active hosting first, then domains, each alphabetical by domain name. */
export const getActiveServices = (subscriptions = []) =>
  subscriptions
    .filter((s) => s.status === 'active')
    .map((s) => ({ id: s._id, type: s.type, domainName: s.domainName, name: serviceName(s), expiresAt: s.expiresAt, autoRenew: Boolean(s.autoRenew) }))
    .sort((a, b) => (a.type === b.type ? a.domainName.localeCompare(b.domainName) : a.type === 'hosting' ? -1 : 1));

/**
 * Services that renew in the next `windowDays` days or lapsed in the previous
 * `lookbackDays` days, soonest first. Pending orders are ignored: they have not started yet.
 */
export const getUpcomingRenewals = (
  subscriptions = [],
  { now = new Date(), windowDays = RENEWAL_WINDOW_DAYS, lookbackDays = RENEWAL_LOOKBACK_DAYS } = {}
) =>
  subscriptions
    .filter((s) => (s.status === 'active' || s.status === 'suspended') && s.expiresAt)
    .map((s) => {
      const daysLeft = daysUntil(s.expiresAt, now);
      return {
        id: s._id,
        type: s.type,
        domainName: s.domainName,
        name: serviceName(s),
        expiresAt: s.expiresAt,
        daysLeft,
        urgency: renewalUrgency(daysLeft),
        autoRenew: Boolean(s.autoRenew),
        amountPKR: Number(s.pricePaidPKR) || 0,
        billingCycle: s.billingCycle,
      };
    })
    .filter((r) => r.daysLeft !== null && r.daysLeft >= -lookbackDays && r.daysLeft <= windowDays)
    .sort((a, b) => a.daysLeft - b.daysLeft);

const PRIORITY_WEIGHT = { high: 0, normal: 1, low: 2 };

/**
 * Tickets that are not closed. Ones waiting for the client's reply come first,
 * then by priority, then most recent activity.
 */
export const getOpenTickets = (tickets = []) =>
  tickets
    .filter((t) => t.status !== 'closed')
    .map((t) => ({ ...t, needsYourReply: t.status === 'answered' }))
    .sort((a, b) => {
      if (a.needsYourReply !== b.needsYourReply) return a.needsYourReply ? -1 : 1;
      const p = (PRIORITY_WEIGHT[a.priority] ?? 1) - (PRIORITY_WEIGHT[b.priority] ?? 1);
      if (p) return p;
      return new Date(b.lastReplyAt).getTime() - new Date(a.lastReplyAt).getTime();
    });
