// @ts-check
import { Link } from 'react-router-dom';
import { useMemo } from 'react';
import { Server, Globe, ShieldCheck, Plus, AlertCircle, ArrowRight, RefreshCw, Layers, CalendarClock, LifeBuoy } from 'lucide-react';
import PageHeader from '../../components/dashboard/ui/PageHeader';
import KpiCard from '../../components/dashboard/ui/KpiCard';
import EmptyState from '../../components/dashboard/ui/EmptyState';
import StatusBadge from '../../components/dashboard/ui/StatusBadge';
import SubscriptionCard from '../../components/dashboard/overview/SubscriptionCard';
import ActiveServicesPanel from '../../components/dashboard/overview/ActiveServicesPanel';
import UpcomingRenewalsPanel from '../../components/dashboard/overview/UpcomingRenewalsPanel';
import OpenTicketsPanel from '../../components/dashboard/overview/OpenTicketsPanel';
import { useDashboard } from '../../context/DashboardContext';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../utils/format';
import { getActiveServices, getUpcomingRenewals, getOpenTickets, RENEWAL_WINDOW_DAYS } from '../../utils/overview';

export default function OverviewPage() {
  const { user } = useAuth();
  const { subscriptions, openTickets, hosting, domains, loading, error, refresh } = useDashboard();

  const sslCount = hosting.filter((s) => s.sslActive).length;
  const services = useMemo(() => getActiveServices(subscriptions), [subscriptions]);
  const renewals = useMemo(() => getUpcomingRenewals(subscriptions), [subscriptions]);
  const tickets = useMemo(() => getOpenTickets(openTickets), [openTickets]);
  const needsReply = tickets.filter((t) => t.needsYourReply).length;
  const manualRenewals = renewals.filter((r) => !r.autoRenew).length;

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Welcome back, ${user?.name?.split(' ')[0] || 'there'} 👋`}
        subtitle="Here’s everything happening across your websites."
        actions={
          <>
            <button type="button" onClick={() => refresh()} className="btn-outline px-3"><RefreshCw className="h-4 w-4" /> Refresh</button>
            <Link to="/#pricing" className="btn-primary"><Plus className="h-4 w-4" /> Order Hosting</Link>
          </>
        }
      />

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard icon={Layers} label="Active services" value={services.length} hint={`${services.filter((s) => s.type === 'hosting').length} hosting · ${services.filter((s) => s.type === 'domain').length} domains`} loading={loading} />
        <KpiCard icon={CalendarClock} label="Upcoming renewals" value={renewals.length} hint={manualRenewals ? `${manualRenewals} need manual renewal` : `in the next ${RENEWAL_WINDOW_DAYS} days`} tone="amber" loading={loading} />
        <KpiCard icon={LifeBuoy} label="Open tickets" value={tickets.length} hint={needsReply ? `${needsReply} waiting for your reply` : 'none waiting for you'} tone="violet" loading={loading} />
        <KpiCard icon={ShieldCheck} label="SSL Protected Sites" value={`${sslCount}/${hosting.length}`} tone="electric" loading={loading} />
      </div>

      <p className="-mt-4 text-xs text-slate-500" data-testid="demo-data-note">
        Local demo replica: the services, renewals and tickets here come from demo seed data, written for the demo, not real customer data.
      </p>

      <div className="grid gap-6 xl:grid-cols-3">
        <ActiveServicesPanel services={services} loading={loading} />
        <UpcomingRenewalsPanel renewals={renewals} loading={loading} />
        <OpenTicketsPanel tickets={tickets} loading={loading} />
      </div>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">My Hosting Services</h2>
          <span className="text-sm text-slate-500">{hosting.length} service{hosting.length === 1 ? '' : 's'}</span>
        </div>
        {loading ? (
          <div className="grid gap-6 lg:grid-cols-2">
            {[0, 1].map((i) => <div key={i} className="h-[420px] animate-pulse rounded-2xl border border-slate-200 bg-white" />)}
          </div>
        ) : hosting.length ? (
          <div className="grid gap-6 lg:grid-cols-2">
            {hosting.map((sub) => <SubscriptionCard key={sub._id} sub={sub} />)}
          </div>
        ) : (
          <EmptyState
            icon={Server}
            title="No hosting yet"
            text="Launch your first website on blazing-fast NVMe hosting with free SSL."
            action={<Link to="/#pricing" className="btn-primary">Browse hosting plans <ArrowRight className="h-4 w-4" /></Link>}
          />
        )}
      </section>

      {domains.length > 0 && (
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold">My Domains</h2>
            <Link to="/dashboard/domains" className="text-sm font-semibold text-brand-600 hover:text-brand-700">Manage domains →</Link>
          </div>
          <div className="card divide-y divide-slate-100">
            {domains.map((d) => (
              <div key={d._id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="flex items-center gap-3">
                  <Globe className="h-5 w-5 text-slate-400" />
                  <div>
                    <p className="font-semibold text-navy-900">{d.domainName}</p>
                    <p className="text-xs text-slate-500">Expires {formatDate(d.expiresAt)} · Auto-renew {d.autoRenew ? 'on' : 'off'}</p>
                  </div>
                </div>
                <StatusBadge status={d.status} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
