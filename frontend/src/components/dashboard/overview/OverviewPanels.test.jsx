// @ts-check
import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ActiveServicesPanel from './ActiveServicesPanel';
import UpcomingRenewalsPanel from './UpcomingRenewalsPanel';
import OpenTicketsPanel from './OpenTicketsPanel';

const wrap = (ui) => render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>{ui}</MemoryRouter>);

describe('ActiveServicesPanel', () => {
  it('lists each service with its plan', () => {
    wrap(<ActiveServicesPanel loading={false} services={[
      { id: '1', type: 'hosting', domainName: 'demo-store.pk', name: 'Business Hosting', expiresAt: '2027-10-17' },
      { id: '2', type: 'domain', domainName: 'demo-store.com', name: '.com Domain Registration', expiresAt: '2027-01-03' },
    ]} />);
    const rows = screen.getAllByTestId('active-service');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText('demo-store.pk')).toBeInTheDocument();
    expect(within(rows[1]).getByText('.com Domain Registration')).toBeInTheDocument();
  });

  it('shows an empty state', () => {
    wrap(<ActiveServicesPanel loading={false} services={[]} />);
    expect(screen.getByText(/No active services yet/)).toBeInTheDocument();
  });
});

describe('UpcomingRenewalsPanel', () => {
  const renewals = [
    { id: 'a', domainName: 'demo-store.com', name: '.com Domain Registration', expiresAt: '2027-01-03', daysLeft: 18, urgency: 'soon', autoRenew: false, amountPKR: 3999, billingCycle: 'yearly' },
    { id: 'b', domainName: 'lapsed.pk', name: 'Business Hosting', expiresAt: '2026-12-14', daysLeft: -2, urgency: 'overdue', autoRenew: true, amountPKR: 9990, billingCycle: 'monthly' },
  ];

  it('shows days left, price and the auto-renew state', () => {
    wrap(<UpcomingRenewalsPanel loading={false} renewals={renewals} />);
    const [first, second] = screen.getAllByTestId('renewal-row');
    expect(within(first).getByText('18 days left')).toHaveAttribute('data-urgency', 'soon');
    expect(within(first).getByText(/Rs 3,999\/yr/)).toBeInTheDocument();
    expect(within(first).getByText(/renew manually/)).toBeInTheDocument();
    expect(within(second).getByText('Expired 2 days ago')).toHaveAttribute('data-urgency', 'overdue');
    expect(within(second).getByText(/Auto-renew on/)).toBeInTheDocument();
    expect(within(second).getByText(/\/mo/)).toBeInTheDocument();
  });

  it('shows an empty state and links to billing', () => {
    wrap(<UpcomingRenewalsPanel loading={false} renewals={[]} />);
    expect(screen.getByText(/No expiry dates in the next 60 days or the previous 30 days/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Billing & renewals/ })).toHaveAttribute('href', '/dashboard/billing');
  });
});

describe('OpenTicketsPanel', () => {
  it('labels demo tickets and highlights the ones waiting for the client', () => {
    wrap(<OpenTicketsPanel loading={false} tickets={[
      { _id: 't1', number: 'DEMO-1003', subject: 'Demo ticket: SSL', department: 'technical', priority: 'high', status: 'answered', needsYourReply: true, lastReplyAt: '2026-12-16', isDemo: true },
      { _id: 't2', number: 'DEMO-1002', subject: 'Demo ticket: VPS', department: 'sales', priority: 'normal', status: 'open', needsYourReply: false, lastReplyAt: '2026-12-15', isDemo: true },
    ]} />);
    expect(screen.getByTestId('demo-tickets-note')).toHaveTextContent('written for the demo, not real');
    const [first, second] = screen.getAllByTestId('ticket-row');
    expect(within(first).getByText(/your turn/)).toBeInTheDocument();
    expect(within(second).getByText('Waiting for support')).toBeInTheDocument();
  });

  it('shows no demo note and an empty state when there are no tickets', () => {
    wrap(<OpenTicketsPanel loading={false} tickets={[]} />);
    expect(screen.queryByTestId('demo-tickets-note')).not.toBeInTheDocument();
    expect(screen.getByText('No open tickets.')).toBeInTheDocument();
  });
});
