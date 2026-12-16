// @ts-check
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { scrubEvent } from './scrubEvent';
import { NO_PERSONAL_DATA } from './sentry';
import AppErrorBoundary from '../components/AppErrorBoundary';
import ErrorFallback from '../components/ErrorFallback';
import MonitoringPage from '../pages/admin/MonitoringPage';
import { adminApi } from '../api/services';

vi.mock('../api/services', () => ({ adminApi: { monitoring: vi.fn() } }));
const monitoring = /** @type {import('vitest').Mock} */ (adminApi.monitoring);
const ROUTER = { v7_startTransition: true, v7_relativeSplatPath: true };

describe('scrubEvent (browser)', () => {
  it('removes user, cookies, query strings and masks e-mails and tokens', () => {
    const e = scrubEvent({
      user: { email: 'ali@example.pk' },
      request: { url: 'http://localhost:5173/login?email=ali@example.pk#x', cookies: { a: '1' }, headers: { Cookie: 'a=1', 'User-Agent': 'UA' } },
      message: 'Payment failed for ali@example.pk',
      exception: { values: [{ type: 'Error', value: 'Bearer abc.def failed' }] },
      breadcrumbs: [{ message: 'nav', data: { from: '/a?x=1', to: '/b?token=2' } }],
    });
    expect(e.user).toBeUndefined();
    expect(e.request).toEqual({ url: 'http://localhost:5173/login', headers: { 'User-Agent': 'UA' } });
    expect(e.message).toBe('Payment failed for [email]');
    expect(e.exception.values[0].value).toBe('[token] failed');
    expect(e.breadcrumbs[0].data).toEqual({ from: '/a', to: '/b' });
  });
});

describe('Sentry v11 data collection (browser)', () => {
  it('collects no user info, cookies, headers, bodies or query strings', () => {
    expect(NO_PERSONAL_DATA).toMatchObject({ userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false, stackFrameVariables: false });
  });
});

describe('crash screen', () => {
  /** @returns {import('react').ReactElement} */
  function Boom() {
    throw new Error('render failed');
  }

  it('catches a render error and links to the status page', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <AppErrorBoundary>
        <Boom />
      </AppErrorBoundary>
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong on this page');
    expect(screen.getByRole('link', { name: 'Check system status' })).toHaveAttribute('href', '/status');
    // Sentry is off in tests, so the page must not claim the error was reported.
    expect(screen.getByRole('alert')).not.toHaveTextContent('reported to our team');
  });

  it('says the error was reported, with a short reference, when monitoring is on', () => {
    render(<ErrorFallback reported eventId="0123456789abcdef" resetError={() => {}} />);
    expect(screen.getByRole('alert')).toHaveTextContent('The error was reported to our team automatically.');
    expect(screen.getByText('Reference: 01234567')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('MonitoringPage (admin)', () => {
  it('shows configuration, alerts sent per channel and the demo inboxes', async () => {
    monitoring.mockResolvedValue({
      config: { sentryBackend: true, alertWebhook: true, mockMonitoring: true },
      alerts: [
        { _id: 'a1', at: '2026-12-16T10:06:00Z', service: 'website', type: 'opened', channel: 'webhook', ok: true, error: null },
        { _id: 'a2', at: '2026-12-16T10:06:00Z', service: 'website', type: 'opened', channel: 'sentry', ok: false, error: 'timeout' },
      ],
      mockSentryEvents: [
        { eventId: 'e1', level: 'error', platform: 'node', title: 'Error: boom', at: '2026-12-16T10:05:00Z', tags: { method: 'GET', route: '/api/x' }, hasUser: false },
        { eventId: 'e2', level: 'error', platform: 'node', title: 'Uptime: Website: not responding', at: '2026-12-16T10:06:00Z', tags: { kind: 'uptime', incident_status: 'opened' }, hasUser: false },
      ],
      mockWebhookMessages: [{ at: '2026-12-16T10:06:00Z', text: '🔴 Website: not responding\nStatus page: http://x/status' }],
    });
    render(<MemoryRouter future={ROUTER}><MonitoringPage /></MemoryRouter>);

    expect(await screen.findByTestId('mock-note')).toHaveTextContent('not to sentry.io or Slack');
    const rows = screen.getAllByTestId('alert-row');
    expect(rows[0]).toHaveTextContent('Incident opened');
    expect(rows[0]).toHaveTextContent('Delivered');
    expect(rows[1]).toHaveTextContent('Failed: timeout');
    const events = screen.getAllByTestId('sentry-event');
    expect(events[0]).toHaveTextContent('Server · 16 Dec 2026, 15:05 PKT · GET /api/x · user data: none');
    expect(events[1]).toHaveTextContent('uptime opened');
    expect(screen.getByTestId('webhook-message')).toHaveTextContent('🔴 Website: not responding');
  });

  it('hides the demo inboxes when the mock receivers are off', async () => {
    monitoring.mockResolvedValue({ config: { sentryBackend: false, alertWebhook: false, mockMonitoring: false }, alerts: [], mockSentryEvents: [], mockWebhookMessages: [] });
    render(<MemoryRouter future={ROUTER}><MonitoringPage /></MemoryRouter>);
    expect(await screen.findByText('No alerts yet.')).toBeInTheDocument();
    expect(screen.queryByTestId('mock-note')).not.toBeInTheDocument();
    expect(screen.queryByText(/Mock Sentry inbox/)).not.toBeInTheDocument();
  });
});
