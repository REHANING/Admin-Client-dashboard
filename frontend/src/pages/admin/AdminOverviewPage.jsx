import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wallet, Users, Server, GitBranch, Rocket, RefreshCw, AlertCircle, Package, Globe, FileEdit, ArrowRight, Activity } from 'lucide-react';
import PageHeader from '../../components/dashboard/ui/PageHeader';
import KpiCard from '../../components/dashboard/ui/KpiCard';
import StatusBadge from '../../components/dashboard/ui/StatusBadge';
import { ACTION_LABELS } from '../../components/dashboard/staging/pipelinePhases';
import { adminApi } from '../../api/services';
import { getErrorMessage } from '../../api/axiosClient';
import usePolling from '../../hooks/usePolling';
import { formatPKR, timeAgo, formatDateTime } from '../../utils/format';

function Breakdown({ title, rows }) {
  const total = rows.reduce((s, r) => s + r.value, 0) || 1;
  return (
    <div>
      <p className="mb-3 text-sm font-semibold text-navy-900">{title}</p>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-100">
        {rows.map((r) => r.value > 0 && <div key={r.label} className={r.color} style={{ width: `${(r.value / total) * 100}%` }} title={`${r.label}: ${r.value}`} />)}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-2 text-slate-600">
            <span className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${r.color}`} />{r.label}</span>
            <span className="font-semibold text-navy-900">{r.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function AdminOverviewPage() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setStats(await adminApi.stats());
      setError('');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  usePolling(load, 15000); // keep the overview fresh

  const loading = !stats && !error;
  const hosting = stats?.subscriptions?.hosting || {};
  const domain = stats?.subscriptions?.domain || {};
  const staging = stats?.staging || {};

  return (
    <div className="space-y-8">
      <PageHeader
        title="Platform Overview"
        subtitle="Live metrics across every customer, subscription and staging environment."
        actions={<button type="button" onClick={load} className="btn-outline px-3"><RefreshCw className="h-4 w-4" /> Refresh</button>}
      />

      {error && <p className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle className="h-4 w-4" /> {error}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard icon={Wallet} label="Total Revenue (PKR)" value={formatPKR(stats?.revenuePKR?.total)} hint={stats && `${formatPKR(stats.revenuePKR.thisMonth)} this month`} loading={loading} />
        <KpiCard icon={Users} label="Active Customers" value={stats?.users?.activeCustomers ?? 0} hint={stats && `${stats.users.total} registered`} tone="electric" loading={loading} />
        <KpiCard icon={Server} label="Active Hosting Subscriptions" value={hosting.active ?? 0} hint={stats && `${hosting.suspended ?? 0} suspended`} tone="violet" loading={loading} />
        <KpiCard icon={GitBranch} label="Running Staging Envs" value={staging.running ?? 0} hint={stats && `${staging.total ?? 0} total environments`} tone="amber" loading={loading} />
        <KpiCard icon={Rocket} label="Total Deployments" value={stats?.deployments?.total ?? 0} hint={stats && `${stats.deployments.failed ?? 0} failed`} tone="brand" loading={loading} />
      </div>

      {stats && (
        <div className="card grid gap-8 p-6 md:grid-cols-3">
          <Breakdown title="Hosting subscriptions" rows={[
            { label: 'Active', value: hosting.active || 0, color: 'bg-brand-500' },
            { label: 'Pending', value: hosting.pending || 0, color: 'bg-amber-400' },
            { label: 'Suspended', value: hosting.suspended || 0, color: 'bg-red-500' },
            { label: 'Domains', value: Object.values(domain).reduce((a, b) => a + b, 0), color: 'bg-electric-600' },
          ]} />
          <Breakdown title="Staging environments" rows={[
            { label: 'Ready', value: staging.ready || 0, color: 'bg-brand-500' },
            { label: 'Busy', value: (staging.provisioning || 0) + (staging.cloning || 0) + (staging.deploying || 0), color: 'bg-electric-600' },
            { label: 'Failed', value: staging.failed || 0, color: 'bg-red-500' },
          ]} />
          <Breakdown title="Deployments" rows={[
            { label: 'Success', value: stats.deployments.success || 0, color: 'bg-brand-500' },
            { label: 'In progress', value: stats.deployments.in_progress || 0, color: 'bg-electric-600' },
            { label: 'Failed', value: stats.deployments.failed || 0, color: 'bg-red-500' },
          ]} />
          <div className="md:col-span-3">
            <Breakdown title="Cookie consent choices (last 30 days)" rows={[
              { label: 'Accepted all', value: stats.consent30d?.accept_all || 0, color: 'bg-brand-500' },
              { label: 'Rejected all', value: stats.consent30d?.reject_all || 0, color: 'bg-slate-400' },
              { label: 'Customised', value: stats.consent30d?.custom || 0, color: 'bg-electric-600' },
              { label: 'Withdrawn', value: stats.consent30d?.withdraw || 0, color: 'bg-amber-500' },
            ]} />
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <h2 className="flex items-center gap-2 text-lg font-bold"><Server className="h-5 w-5 text-violet-600" /> Recent Subscriptions</h2>
            <Link to="/admin/users?tab=subscriptions" className="text-sm font-semibold text-electric-600 hover:text-electric-700">View all →</Link>
          </div>
          {loading ? (
            <div className="h-64 animate-pulse bg-slate-50" />
          ) : !stats?.recentSubscriptions?.length ? (
            <p className="p-6 text-sm text-slate-500">No subscriptions yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {stats.recentSubscriptions.map((s) => (
                <li key={s._id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-navy-900">{s.domainName}</p>
                    <p className="truncate text-xs text-slate-500">{s.planSnapshot?.name} · {s.userId?.name || 'Deleted user'} · {timeAgo(s.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-navy-900">{formatPKR(s.pricePaidPKR)}</span>
                    <StatusBadge status={s.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <h2 className="flex items-center gap-2 text-lg font-bold"><Activity className="h-5 w-5 text-electric-600" /> Staging & Deployment Activity</h2>
            <Link to="/admin/staging" className="text-sm font-semibold text-electric-600 hover:text-electric-700">Monitor →</Link>
          </div>
          {loading ? (
            <div className="h-64 animate-pulse bg-slate-50" />
          ) : !stats?.recentDeployments?.length ? (
            <p className="p-6 text-sm text-slate-500">No staging activity yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {stats.recentDeployments.map((d) => (
                <li key={d._id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-navy-900">
                      {ACTION_LABELS[d.action] || d.action} · <span className="font-mono font-normal text-slate-600">{d.action === 'deploy_to_live' ? d.productionDomain : d.stagingDomain}</span>
                    </p>
                    <p className="truncate text-xs text-slate-500" title={formatDateTime(d.createdAt)}>
                      {d.userId?.name || 'Unknown'} · {timeAgo(d.createdAt)}{d.status !== 'in_progress' && ` · ${d.durationSeconds}s`}
                    </p>
                  </div>
                  <StatusBadge status={d.status} label={d.status.toUpperCase()} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { to: '/admin/plans', icon: Package, title: 'Edit hosting plans', text: `${stats?.catalog?.activePlans ?? '–'} plans live in the store` },
          { to: '/admin/domains', icon: Globe, title: 'Update domain pricing', text: `${stats?.catalog?.activeExtensions ?? '–'} TLDs on sale` },
          { to: '/admin/cms', icon: FileEdit, title: 'Edit website content', text: 'Hero, promo banner, contact info' },
        ].map(({ to, icon: Icon, title, text }) => (
          <Link key={to} to={to} className="card group flex items-center gap-4 p-5 transition hover:border-electric-600/40 hover:shadow-card-hover">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-electric-50 text-electric-600"><Icon className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-navy-900">{title}</span>
              <span className="block truncate text-xs text-slate-500">{text}</span>
            </span>
            <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-1 group-hover:text-electric-600" />
          </Link>
        ))}
      </div>
    </div>
  );
}
