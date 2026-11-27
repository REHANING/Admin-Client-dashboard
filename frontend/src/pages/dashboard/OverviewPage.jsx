import { Link } from 'react-router-dom';
import { Server, Globe, GitBranch, ShieldCheck, Plus, AlertCircle, ArrowRight, RefreshCw } from 'lucide-react';
import PageHeader from '../../components/dashboard/ui/PageHeader';
import KpiCard from '../../components/dashboard/ui/KpiCard';
import EmptyState from '../../components/dashboard/ui/EmptyState';
import StatusBadge from '../../components/dashboard/ui/StatusBadge';
import SubscriptionCard from '../../components/dashboard/overview/SubscriptionCard';
import { useDashboard } from '../../context/DashboardContext';
import { useAuth } from '../../context/AuthContext';
import { formatDate } from '../../utils/format';

export default function OverviewPage() {
  const { user } = useAuth();
  const { hosting, domains, stats, loading, error, refresh } = useDashboard();

  const activeHosting = hosting.filter((s) => s.status === 'active');
  const sslCount = hosting.filter((s) => s.sslActive).length;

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
        <KpiCard icon={Server} label="Active Hosting Plans" value={activeHosting.length} hint={`${hosting.length} total`} loading={loading} />
        <KpiCard icon={Globe} label="Registered Domains" value={domains.filter((d) => d.status === 'active').length} tone="electric" loading={loading} />
        <KpiCard icon={GitBranch} label="Active Staging Environments" value={stats?.stagingEnvironments ?? 0} tone="violet" loading={loading} />
        <KpiCard icon={ShieldCheck} label="SSL Protected Sites" value={`${sslCount}/${hosting.length}`} tone="amber" loading={loading} />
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
