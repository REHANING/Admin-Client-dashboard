// @ts-check
import { describe, it, expect } from 'vitest';
import { stateInfo, dayTone, uptimeLabel, timeAgo, formatPkt, dayTitle, intervalText } from './status';

describe('status helpers', () => {
  it('maps states to labels, with a safe fallback', () => {
    expect(stateInfo('operational').label).toBe('Operational');
    expect(stateInfo('outage').tone).toBe('red');
    expect(stateInfo('something-new').label).toBe('Not checked yet');
  });

  it('colours day bars: grey without data, green at 100%, amber from 99%, red below', () => {
    expect(dayTone(null)).toBe('none');
    expect(dayTone(100)).toBe('green');
    expect(dayTone(99.5)).toBe('amber');
    expect(dayTone(98.99)).toBe('red');
  });

  it('never shows an uptime figure without data', () => {
    expect(uptimeLabel(null)).toBe('No data yet');
    expect(uptimeLabel(99.95)).toBe('99.95% uptime');
  });

  it('formats relative times', () => {
    const now = new Date('2026-12-16T12:00:00Z');
    expect(timeAgo(null, now)).toBe('never');
    expect(timeAgo('2026-12-16T11:59:48Z', now)).toBe('12 s ago');
    expect(timeAgo('2026-12-16T11:55:00Z', now)).toBe('5 min ago');
    expect(timeAgo('2026-12-16T09:00:00Z', now)).toBe('3 h ago');
    expect(timeAgo('2026-12-14T12:00:00Z', now)).toBe('2 d ago');
  });

  it('shows times in Pakistan time', () => {
    expect(formatPkt('2026-12-16T10:04:00Z')).toBe('16 Dec 2026, 15:04 PKT');
  });

  it('describes the check interval', () => {
    expect(intervalText(60)).toBe('minute');
    expect(intervalText(120)).toBe('2 minutes');
    expect(intervalText(15)).toBe('15 seconds');
  });

  it('explains each day bar', () => {
    expect(dayTitle({ date: '2026-12-15', total: 0, ok: 0, pct: null })).toBe('2026-12-15 (UTC): not measured');
    expect(dayTitle({ date: '2026-12-16', total: 1440, ok: 1438, pct: 99.86 })).toBe('2026-12-16 (UTC): 99.86% · 1438 of 1440 checks passed');
  });
});
