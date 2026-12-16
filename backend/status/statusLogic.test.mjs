import { describe, it, expect } from 'vitest';
import logic from './statusLogic.js';

const NOW = new Date('2026-12-16T12:00:00Z');

describe('currentState', () => {
  it('is unknown before any check', () => expect(logic.currentState([])).toBe('unknown'));
  it('is operational when the newest check passed', () => expect(logic.currentState([true, false, false])).toBe('operational'));
  it('is degraded after one failure, outage after two in a row', () => {
    expect(logic.currentState([false, true])).toBe('degraded');
    expect(logic.currentState([false, false, true])).toBe('outage');
  });
});

describe('decideIncident', () => {
  it('opens only after 2 failures in a row and no open incident', () => {
    expect(logic.decideIncident({ hasOpenIncident: false, recent: [false] })).toBeNull();
    expect(logic.decideIncident({ hasOpenIncident: false, recent: [false, true] })).toBeNull();
    expect(logic.decideIncident({ hasOpenIncident: false, recent: [false, false] })).toBe('open');
    expect(logic.decideIncident({ hasOpenIncident: true, recent: [false, false] })).toBeNull();
  });
  it('resolves only after 2 passes in a row', () => {
    expect(logic.decideIncident({ hasOpenIncident: true, recent: [true, false] })).toBeNull();
    expect(logic.decideIncident({ hasOpenIncident: true, recent: [true, true] })).toBe('resolve');
    expect(logic.decideIncident({ hasOpenIncident: false, recent: [true, true] })).toBeNull();
  });
});

describe('buildDays and uptimePercent', () => {
  it('returns one entry per day, oldest first, with null for days that were not measured', () => {
    const days = logic.buildDays([{ date: '2026-12-16', total: 10, ok: 9 }, { date: '2026-12-14', total: 4, ok: 4 }], { days: 3, now: NOW });
    expect(days.map((d) => d.date)).toEqual(['2026-12-14', '2026-12-15', '2026-12-16']);
    expect(days.map((d) => d.pct)).toEqual([100, null, 90]);
  });
  it('ignores buckets outside the window', () => {
    const days = logic.buildDays([{ date: '2026-01-01', total: 5, ok: 0 }], { days: 90, now: NOW });
    expect(days).toHaveLength(90);
    expect(days.every((d) => d.total === 0)).toBe(true);
  });
  it('averages over measured checks only and never rounds up to 100%', () => {
    expect(logic.uptimePercent([{ total: 0, ok: 0 }, { total: 100000, ok: 99999 }])).toBe(99.99);
    expect(logic.uptimePercent([{ total: 0, ok: 0 }])).toBeNull();
  });
});

describe('overallState', () => {
  it('takes the worst state', () => {
    expect(logic.overallState(['operational', 'degraded'])).toBe('degraded');
    expect(logic.overallState(['operational', 'outage', 'degraded'])).toBe('outage');
    expect(logic.overallState(['operational', 'unknown'])).toBe('partial');
    expect(logic.overallState(['unknown', 'unknown'])).toBe('unknown');
    expect(logic.overallState(['operational', 'operational'])).toBe('operational');
  });
});

describe('formatDuration and incident text', () => {
  it('formats durations', () => {
    expect(logic.formatDuration(30000)).toBe('under 1 min');
    expect(logic.formatDuration(3 * 60000)).toBe('3 min');
    expect(logic.formatDuration(65 * 60000)).toBe('1 h 5 min');
    expect(logic.formatDuration(52 * 3600000)).toBe('2 d 4 h');
  });
  it('writes plain public messages', () => {
    const s = { name: 'Website' };
    expect(logic.openIncidentText(s, 'timed out')).toEqual({
      title: 'Website: not responding',
      message: 'Automatic check: Website failed 2 checks in a row (timed out). We are looking into it.',
    });
    expect(logic.openIncidentText({ name: 'Client area & billing' }, 'high server error rate').title).toBe('Client area & billing: high server error rate');
    expect(logic.resolveIncidentText(s, '2026-12-16T10:00:00Z', '2026-12-16T10:04:30Z')).toMatch(/passed 2 checks in a row.*about 4 min\./);
  });
});
