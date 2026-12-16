// @ts-check
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import StatusPage from './StatusPage';
import { publicApi } from '../api/services';

vi.mock('../api/services', () => ({ publicApi: { getStatus: vi.fn() } }));
const getStatus = /** @type {import('vitest').Mock} */ (publicApi.getStatus);

const days = (n, filled) =>
  Array.from({ length: n }, (_, i) => {
    const date = new Date(Date.UTC(2026, 11, 16 - (n - 1 - i))).toISOString().slice(0, 10);
    return i >= n - filled ? { date, total: 1440, ok: i === n - 1 ? 1436 : 1440, pct: i === n - 1 ? 99.72 : 100 } : { date, total: 0, ok: 0, pct: null };
  });

const report = {
  overall: 'operational',
  generatedAt: new Date().toISOString(),
  measuredSince: '2026-12-15T00:00:00Z',
  checkIntervalSec: 60,
  historyDays: 90,
  rules: { openAfterFailures: 2, resolveAfterPasses: 2 },
  services: [
    { key: 'website', name: 'Website', description: 'The demo website is serving pages.', state: 'operational', lastCheckedAt: new Date().toISOString(), latencyMs: 14, lastReason: null, uptimePct: 99.86, measuredChecks: 2880, days: days(90, 2) },
    { key: 'staging-node', name: 'Staging node (Docker)', description: 'Docker engine.', state: 'unknown', lastCheckedAt: null, latencyMs: null, lastReason: null, uptimePct: null, measuredChecks: 0, days: days(90, 0) },
  ],
  incidents: [
    {
      id: 'a1', service: 'website', serviceName: 'Website', title: 'Website: not responding', status: 'resolved', source: 'automatic',
      startedAt: '2026-12-16T10:02:00Z', resolvedAt: '2026-12-16T10:06:00Z', durationText: '4 min', teamAlertedAt: '2026-12-16T10:02:01Z',
      updates: [
        { status: 'resolved', message: 'Automatic check: Website passed 2 checks in a row and is working again. Affected for about 4 min.', at: '2026-12-16T10:06:00Z' },
        { status: 'investigating', message: 'Automatic check: Website failed 2 checks in a row (connection refused). We are looking into it.', at: '2026-12-16T10:02:00Z' },
      ],
    },
  ],
};

describe('StatusPage', () => {

  it('shows overall state, each service with 90 day bars, and the incident history', async () => {
    getStatus.mockResolvedValue(report);
    render(<StatusPage />);

    expect(await screen.findByTestId('overall')).toHaveTextContent('All checked services are working');
    expect(screen.getByTestId('demo-status-note')).toHaveTextContent('not pkhosting.com');
    expect(screen.getByText(/Checked every minute\./)).toBeInTheDocument();

    const rows = screen.getAllByTestId('service-row');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText('Operational')).toBeInTheDocument();
    expect(within(rows[0]).getByTestId('service-uptime')).toHaveTextContent('99.86% uptime · 2,880 checks');
    expect(rows[0].querySelectorAll('[data-tone="none"]')).toHaveLength(88);
    expect(rows[0].querySelectorAll('[data-tone="amber"]')).toHaveLength(1);
    expect(within(rows[1]).getByText('Not checked yet')).toBeInTheDocument();
    expect(within(rows[1]).getByTestId('service-uptime')).toHaveTextContent('No data yet');

    const incident = screen.getByTestId('incident');
    expect(incident).toHaveAttribute('data-status', 'resolved');
    expect(within(incident).getByText('Website: not responding')).toBeInTheDocument();
    expect(incident).toHaveTextContent('16 Dec 2026, 15:02 PKT → 16 Dec 2026, 15:06 PKT · 4 min · detected automatically · team alerted 16 Dec 2026, 15:02 PKT');
    expect(incident).toHaveTextContent('failed 2 checks in a row (connection refused)');
  });

  it('says when no incidents were recorded, without claiming 100% uptime', async () => {
    getStatus.mockResolvedValue({ ...report, incidents: [] });
    render(<StatusPage />);
    expect(await screen.findByTestId('no-incidents')).toHaveTextContent('No incidents recorded by the automatic checks in the last 90 days');
  });

  it('shows an error instead of a stale "all good" when the API cannot be reached', async () => {
    getStatus.mockRejectedValue(new Error('network'));
    render(<StatusPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('current state is unknown');
    expect(screen.queryByTestId('overall')).not.toBeInTheDocument();
  });
});
