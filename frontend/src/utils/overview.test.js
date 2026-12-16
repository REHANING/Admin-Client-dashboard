// @ts-check
import { describe, it, expect } from 'vitest';
import { daysUntil, renewalUrgency, daysLeftLabel, getActiveServices, getUpcomingRenewals, getOpenTickets } from './overview';

const NOW = new Date('2026-12-16T12:00:00Z');
const inDays = (n) => new Date(NOW.getTime() + n * 86400000).toISOString();

const sub = (over) => ({ _id: over.domainName + over.type, type: 'hosting', status: 'active', autoRenew: true, pricePaidPKR: 1000, billingCycle: 'yearly', planSnapshot: { name: 'Business Hosting' }, ...over });

describe('daysUntil / renewalUrgency / daysLeftLabel', () => {
  it('counts whole days, rounding up, and negative after the date', () => {
    expect(daysUntil(inDays(10), NOW)).toBe(10);
    expect(daysUntil(inDays(0.5), NOW)).toBe(1);
    expect(daysUntil(inDays(-3), NOW)).toBe(-3);
    expect(daysUntil('not a date', NOW)).toBeNull();
  });

  it('maps days left to urgency bands', () => {
    expect(renewalUrgency(-1)).toBe('overdue');
    expect(renewalUrgency(0)).toBe('urgent');
    expect(renewalUrgency(7)).toBe('urgent');
    expect(renewalUrgency(8)).toBe('soon');
    expect(renewalUrgency(30)).toBe('soon');
    expect(renewalUrgency(31)).toBe('upcoming');
  });

  it('writes a readable label', () => {
    expect(daysLeftLabel(-1)).toBe('Expired 1 day ago');
    expect(daysLeftLabel(-4)).toBe('Expired 4 days ago');
    expect(daysLeftLabel(0)).toBe('Expires today');
    expect(daysLeftLabel(1)).toBe('1 day left');
    expect(daysLeftLabel(18)).toBe('18 days left');
  });
});

describe('getActiveServices', () => {
  it('keeps only active services, hosting first, then domains alphabetically', () => {
    const out = getActiveServices([
      sub({ type: 'domain', domainName: 'zeta.pk', planSnapshot: { name: '.pk Domain' } }),
      sub({ type: 'domain', domainName: 'alpha.com', planSnapshot: { name: '.com Domain' } }),
      sub({ type: 'hosting', domainName: 'shop.pk' }),
      sub({ type: 'hosting', domainName: 'old.pk', status: 'suspended' }),
      sub({ type: 'hosting', domainName: 'new.pk', status: 'pending' }),
    ]);
    expect(out.map((s) => s.domainName)).toEqual(['shop.pk', 'alpha.com', 'zeta.pk']);
    expect(out[0].name).toBe('Business Hosting');
  });
});

describe('getUpcomingRenewals', () => {
  const subs = [
    sub({ domainName: 'later.pk', expiresAt: inDays(305) }),
    sub({ type: 'domain', domainName: 'soon.com', expiresAt: inDays(18), autoRenew: false }),
    sub({ domainName: 'lapsed.pk', status: 'suspended', expiresAt: inDays(-2) }),
    sub({ domainName: 'edge.pk', expiresAt: inDays(60) }),
    sub({ domainName: 'pending.pk', status: 'pending', expiresAt: inDays(5) }),
    sub({ domainName: 'nodate.pk', expiresAt: undefined }),
    sub({ domainName: 'old.pk', status: 'suspended', expiresAt: inDays(-31) }),
  ];

  it('returns services inside the window, soonest (and overdue) first', () => {
    const out = getUpcomingRenewals(subs, { now: NOW });
    expect(out.map((r) => r.domainName)).toEqual(['lapsed.pk', 'soon.com', 'edge.pk']);
    expect(out.map((r) => r.urgency)).toEqual(['overdue', 'soon', 'upcoming']);
  });

  it('carries auto-renew, amount and cycle for display', () => {
    const soon = getUpcomingRenewals(subs, { now: NOW }).find((r) => r.domainName === 'soon.com');
    expect(soon).toMatchObject({ daysLeft: 18, autoRenew: false, amountPKR: 1000, billingCycle: 'yearly', type: 'domain' });
  });

  it('respects a custom window', () => {
    expect(getUpcomingRenewals(subs, { now: NOW, windowDays: 400 })).toHaveLength(4);
    expect(getUpcomingRenewals(subs, { now: NOW, windowDays: 7 }).map((r) => r.domainName)).toEqual(['lapsed.pk']);
  });

  it('keeps lapsed services from the previous 30 days only, like the live dashboard', () => {
    const names = getUpcomingRenewals(subs, { now: NOW }).map((r) => r.domainName);
    expect(names).toContain('lapsed.pk');
    expect(names).not.toContain('old.pk');
    expect(getUpcomingRenewals(subs, { now: NOW, lookbackDays: 31 }).map((r) => r.domainName)[0]).toBe('old.pk');
  });

  it('handles empty input', () => {
    expect(getUpcomingRenewals()).toEqual([]);
  });
});

describe('getOpenTickets', () => {
  const tickets = [
    { number: 'A', status: 'open', priority: 'low', lastReplyAt: inDays(-1) },
    { number: 'B', status: 'closed', priority: 'high', lastReplyAt: inDays(0) },
    { number: 'C', status: 'answered', priority: 'normal', lastReplyAt: inDays(-5) },
    { number: 'D', status: 'open', priority: 'high', lastReplyAt: inDays(-3) },
    { number: 'E', status: 'open', priority: 'low', lastReplyAt: inDays(-0.1) },
  ];

  it('drops closed tickets and puts "your reply needed" first, then priority, then recent', () => {
    const out = getOpenTickets(tickets);
    expect(out.map((t) => t.number)).toEqual(['C', 'D', 'E', 'A']);
    expect(out[0].needsYourReply).toBe(true);
    expect(out.slice(1).every((t) => !t.needsYourReply)).toBe(true);
  });

  it('handles empty input', () => {
    expect(getOpenTickets()).toEqual([]);
  });
});
