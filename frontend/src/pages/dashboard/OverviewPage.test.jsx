// @ts-check
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import OverviewPage from './OverviewPage';

const NOW = new Date('2026-12-16T12:00:00Z');
const inDays = (n) => new Date(NOW.getTime() + n * 86400000).toISOString();

const dashboard = {
  loading: false,
  error: '',
  refresh: vi.fn(),
  subscriptions: [
    { _id: 'h1', type: 'hosting', status: 'active', domainName: 'demo-store.pk', planSnapshot: { name: 'Business Hosting' }, expiresAt: inDays(305), autoRenew: true, sslActive: true, pricePaidPKR: 9990, billingCycle: 'yearly' },
    { _id: 'd1', type: 'domain', status: 'active', domainName: 'demo-store.pk', planSnapshot: { name: '.pk Domain Registration' }, expiresAt: inDays(670), autoRenew: true, pricePaidPKR: 3899, billingCycle: 'yearly' },
    { _id: 'd2', type: 'domain', status: 'active', domainName: 'demo-store.com', planSnapshot: { name: '.com Domain Registration' }, expiresAt: inDays(18), autoRenew: false, pricePaidPKR: 3999, billingCycle: 'yearly' },
  ],
  openTickets: [
    { _id: 't1', number: 'DEMO-1003', subject: 'Demo ticket: SSL', department: 'technical', priority: 'high', status: 'answered', lastReplyAt: inDays(0), isDemo: true },
    { _id: 't2', number: 'DEMO-1002', subject: 'Demo ticket: VPS', department: 'sales', priority: 'normal', status: 'open', lastReplyAt: inDays(-1), isDemo: true },
  ],
};
dashboard.hosting = dashboard.subscriptions.filter((s) => s.type === 'hosting');
dashboard.domains = dashboard.subscriptions.filter((s) => s.type === 'domain');

vi.mock('../../context/DashboardContext', () => ({ useDashboard: () => dashboard }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { name: 'Demo Client' } }) }));
// The hosting cards are covered elsewhere; keep this test about the overview.
vi.mock('../../components/dashboard/overview/SubscriptionCard', () => ({ default: ({ sub }) => <div data-testid="sub-card">{sub.domainName}</div> }));

describe('OverviewPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it('shows active services, upcoming renewals and open tickets with matching counts', () => {
    render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}><OverviewPage /></MemoryRouter>);

    expect(screen.getAllByTestId('active-service')).toHaveLength(3);

    const renewals = screen.getAllByTestId('renewal-row');
    expect(renewals).toHaveLength(1);
    expect(within(renewals[0]).getByText('demo-store.com')).toBeInTheDocument();
    expect(within(renewals[0]).getByText('18 days left')).toBeInTheDocument();

    expect(screen.getAllByTestId('ticket-row')).toHaveLength(2);
    expect(screen.getByText('1 need manual renewal')).toBeInTheDocument();
    expect(screen.getByText('1 waiting for your reply')).toBeInTheDocument();
    expect(screen.getByTestId('demo-data-note')).toHaveTextContent('written for the demo, not real');
  });
});
