import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Globe, ShieldCheck, ShieldOff, Plus, Copy, Check, Server, Lock } from 'lucide-react';
import PageHeader from '../../components/dashboard/ui/PageHeader';
import StatusBadge from '../../components/dashboard/ui/StatusBadge';
import Toggle from '../../components/dashboard/ui/Toggle';
import EmptyState from '../../components/dashboard/ui/EmptyState';
import KpiCard from '../../components/dashboard/ui/KpiCard';
import Spinner from '../../components/ui/Spinner';
import { useDashboard } from '../../context/DashboardContext';
import { useToast } from '../../context/ToastContext';
import { clientApi } from '../../api/services';
import { getErrorMessage } from '../../api/axiosClient';
import { daysUntil, formatDate } from '../../utils/format';

const NAMESERVERS = ['ns1.pkhosting.com', 'ns2.pkhosting.com'];

function ExpiryCell({ date }) {
  const days = daysUntil(date);
  return (
    <div>
      <p className="font-medium text-navy-900">{formatDate(date)}</p>
      <p className={`text-xs ${days !== null && days <= 30 ? 'font-semibold text-amber-600' : 'text-slate-400'}`}>
        {days === null ? '' : days >= 0 ? `${days} days left` : 'Expired'}
      </p>
    </div>
  );
}

export default function DomainsSslPage() {
  const { domains, hosting, loading, patchSubscription } = useDashboard();
  const toast = useToast();
  const [busy, setBusy] = useState(null);
  const [copied, setCopied] = useState(false);

  const withBusy = async (key, fn) => {
    setBusy(key);
    try {
      await fn();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const toggleRenew = (sub, enabled) =>
    withBusy(`renew-${sub._id}`, async () => {
      await clientApi.toggleAutoRenew(sub._id, enabled);
      patchSubscription(sub._id, { autoRenew: enabled });
      toast.success(`Auto-renew ${enabled ? 'enabled' : 'disabled'} for ${sub.domainName}`);
    });

  const toggleSsl = (sub, enabled) =>
    withBusy(`ssl-${sub._id}`, async () => {
      const data = await clientApi.toggleSsl(sub._id, enabled);
      patchSubscription(sub._id, data);
      toast.success(enabled ? `SSL certificate issued for ${sub.domainName} 🔒` : `SSL disabled for ${sub.domainName}`);
    });

  const copyNs = async () => {
    try {
      await navigator.clipboard.writeText(NAMESERVERS.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('Could not copy to clipboard');
    }
  };

  const sslActive = hosting.filter((h) => h.sslActive).length;
  const expiringSoon = [...domains, ...hosting].filter((s) => (daysUntil(s.expiresAt) ?? 999) <= 30).length;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Domains & SSL"
        subtitle="Manage your domain registrations, renewals and SSL certificates."
        actions={<Link to="/#domains" className="btn-primary"><Plus className="h-4 w-4" /> Register Domain</Link>}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard icon={Globe} label="Registered domains" value={domains.length} tone="electric" loading={loading} />
        <KpiCard icon={ShieldCheck} label="SSL certificates active" value={`${sslActive}/${hosting.length}`} loading={loading} />
        <KpiCard icon={Lock} label="Expiring in 30 days" value={expiringSoon} tone="amber" loading={loading} />
      </div>

      {/* Domains */}
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Globe className="h-5 w-5 text-electric-600" /> My Domains</h2>
        </div>
        {loading ? (
          <div className="p-8 text-center text-brand-500"><Spinner /></div>
        ) : domains.length === 0 ? (
          <div className="p-6">
            <EmptyState icon={Globe} title="No domains registered" text="Secure your brand with a .pk, .com.pk or .com domain." action={<Link to="/#domains" className="btn-primary">Search domains</Link>} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Domain</th>
                  <th className="px-6 py-3">Registered</th>
                  <th className="px-6 py-3">Expires</th>
                  <th className="px-6 py-3">Auto-renew</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {domains.map((d) => (
                  <tr key={d._id} className="hover:bg-slate-50/60">
                    <td className="px-6 py-4">
                      <p className="font-semibold text-navy-900">{d.domainName}</p>
                      <p className="text-xs text-slate-500">{d.planSnapshot?.name}</p>
                    </td>
                    <td className="px-6 py-4 text-slate-600">{formatDate(d.startedAt)}</td>
                    <td className="px-6 py-4"><ExpiryCell date={d.expiresAt} /></td>
                    <td className="px-6 py-4">
                      <Toggle checked={Boolean(d.autoRenew)} loading={busy === `renew-${d._id}`} onChange={(v) => toggleRenew(d, v)} label={`Auto-renew ${d.domainName}`} size="sm" />
                    </td>
                    <td className="px-6 py-4"><StatusBadge status={d.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <div className="flex items-center gap-3 text-sm">
            <Server className="h-4 w-4 text-slate-400" />
            <span className="text-slate-600">Point external domains to us:</span>
            {NAMESERVERS.map((ns) => <code key={ns} className="rounded bg-white px-2 py-0.5 text-xs text-navy-900 ring-1 ring-slate-200">{ns}</code>)}
          </div>
          <button type="button" onClick={copyNs} className="btn-outline px-3 py-1.5 text-xs">
            {copied ? <Check className="h-3.5 w-3.5 text-brand-600" /> : <Copy className="h-3.5 w-3.5" />} Copy nameservers
          </button>
        </div>
      </section>

      {/* SSL */}
      <section className="card overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="flex items-center gap-2 text-lg font-bold"><ShieldCheck className="h-5 w-5 text-brand-600" /> SSL Certificates</h2>
          <p className="text-sm text-slate-500">Free Let’s Encrypt certificates, auto-renewed every 90 days.</p>
        </div>
        {hosting.length === 0 && !loading ? (
          <p className="p-6 text-sm text-slate-500">SSL certificates are included with every hosting plan. <Link to="/#pricing" className="font-semibold text-brand-600">Get hosting →</Link></p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {hosting.map((h) => (
              <li key={h._id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
                <div className="flex items-center gap-3">
                  <span className={`grid h-10 w-10 place-items-center rounded-xl ${h.sslActive ? 'bg-brand-50 text-brand-600' : 'bg-amber-50 text-amber-600'}`}>
                    {h.sslActive ? <ShieldCheck className="h-5 w-5" /> : <ShieldOff className="h-5 w-5" />}
                  </span>
                  <div>
                    <p className="font-semibold text-navy-900">{h.domainName}</p>
                    <p className="text-xs text-slate-500">
                      {h.sslActive ? `Let’s Encrypt · covers ${h.domainName}, www.${h.domainName} · renews ${formatDate(h.sslExpiresAt)}` : 'No certificate: visitors see a “Not secure” warning'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={h.sslActive ? 'active' : 'pending'} label={h.sslActive ? 'Secured' : 'Not issued'} />
                  <Toggle checked={Boolean(h.sslActive)} disabled={h.status !== 'active'} loading={busy === `ssl-${h._id}`} onChange={(v) => toggleSsl(h, v)} label={`SSL for ${h.domainName}`} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
