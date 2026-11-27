import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Server, HardDrive, Activity, GitBranch, ShieldCheck, ShieldOff, DatabaseBackup, Calendar, ExternalLink, Cpu, MemoryStick } from 'lucide-react';
import StatusBadge from '../ui/StatusBadge';
import Toggle from '../ui/Toggle';
import UsageBar from '../ui/UsageBar';
import Spinner from '../../ui/Spinner';
import { clientApi } from '../../../api/services';
import { getErrorMessage } from '../../../api/axiosClient';
import { useToast } from '../../../context/ToastContext';
import { useDashboard } from '../../../context/DashboardContext';
import { daysUntil, formatDate, formatPKR } from '../../../utils/format';

export default function SubscriptionCard({ sub }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { patchSubscription, refresh } = useDashboard();
  const [busy, setBusy] = useState(null); // 'renew' | 'ssl' | 'backup'

  const specs = sub.planSnapshot?.specs || {};
  const isActive = sub.status === 'active';
  const days = daysUntil(sub.expiresAt);

  const run = async (key, fn, onSuccess) => {
    setBusy(key);
    try {
      const result = await fn();
      onSuccess(result);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const toggleAutoRenew = (enabled) =>
    run('renew', () => clientApi.toggleAutoRenew(sub._id, enabled), () => {
      patchSubscription(sub._id, { autoRenew: enabled });
      toast.success(`Auto-renew ${enabled ? 'enabled' : 'disabled'} for ${sub.domainName}`);
    });

  const toggleSsl = () =>
    run('ssl', () => clientApi.toggleSsl(sub._id, !sub.sslActive), (data) => {
      patchSubscription(sub._id, data);
      toast.success(data.sslActive ? `Free SSL issued for ${sub.domainName} 🔒` : `SSL disabled for ${sub.domainName}`);
    });

  const triggerBackup = () =>
    run('backup', () => clientApi.createBackup(sub._id), (backup) => {
      toast.success(`Backup created: ${backup.label}`);
      refresh({ silent: true });
    });

  return (
    <article className="card flex flex-col overflow-hidden transition hover:shadow-card-hover">
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-electric-600 text-white">
            <Server className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <a href={`https://${sub.domainName}`} target="_blank" rel="noreferrer" className="group flex items-center gap-1.5 truncate font-display text-lg font-bold text-navy-900 hover:text-brand-600">
              {sub.domainName} <ExternalLink className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" />
            </a>
            <p className="truncate text-sm text-slate-500">
              {sub.planSnapshot?.name || 'Hosting'} · {sub.billingCycle === 'monthly' ? 'Monthly' : 'Yearly'} · {formatPKR(sub.pricePaidPKR)}
            </p>
          </div>
        </div>
        <StatusBadge status={sub.status} />
      </div>

      <div className="grid flex-1 gap-5 p-5">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-slate-50 px-3 py-2.5">
            <p className="flex items-center gap-1.5 text-xs text-slate-500"><Calendar className="h-3.5 w-3.5" /> Expires</p>
            <p className="mt-0.5 font-semibold text-navy-900">{formatDate(sub.expiresAt)}</p>
            <p className={`text-xs ${days !== null && days <= 30 ? 'font-semibold text-amber-600' : 'text-slate-400'}`}>
              {days !== null && (days >= 0 ? `in ${days} days` : `${Math.abs(days)} days ago`)}
            </p>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5">
            <div>
              <p className="text-xs text-slate-500">Auto-renew</p>
              <p className="mt-0.5 font-semibold text-navy-900">{sub.autoRenew ? 'On' : 'Off'}</p>
            </div>
            <Toggle checked={Boolean(sub.autoRenew)} onChange={toggleAutoRenew} loading={busy === 'renew'} label={`Auto-renew ${sub.domainName}`} />
          </div>
        </div>

        {(specs.cpuCores || specs.ramGB) && (
          <div className="flex gap-4 text-xs text-slate-600">
            {specs.cpuCores && <span className="flex items-center gap-1"><Cpu className="h-3.5 w-3.5" /> {specs.cpuCores} vCPU</span>}
            {specs.ramGB && <span className="flex items-center gap-1"><MemoryStick className="h-3.5 w-3.5" /> {specs.ramGB} GB RAM</span>}
          </div>
        )}

        <div className="space-y-4">
          <UsageBar label="NVMe SSD Storage" icon={HardDrive} used={sub.resourceUsage?.storageUsedGB || 0} total={specs.storageSSD} />
          <UsageBar label="Bandwidth (this month)" icon={Activity} used={sub.resourceUsage?.bandwidthUsedGB || 0} total={specs.bandwidth} unlimitedLabel="Unmetered" />
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <span className={`badge ${sub.sslActive ? 'bg-brand-50 text-brand-700' : 'bg-amber-50 text-amber-700'}`}>
            {sub.sslActive ? <ShieldCheck className="h-3 w-3" /> : <ShieldOff className="h-3 w-3" />}
            {sub.sslActive ? `SSL active · renews ${formatDate(sub.sslExpiresAt)}` : 'No SSL'}
          </span>
          {sub.staging && <StatusBadge status={sub.staging.status} label={`Staging: ${sub.staging.status}`} />}
        </div>
      </div>

      <div className="grid grid-cols-3 border-t border-slate-100 bg-slate-50/60 text-xs font-semibold sm:text-sm">
        <button type="button" onClick={() => navigate(`/dashboard/staging?sub=${sub._id}`)} className="flex items-center justify-center gap-1.5 px-2 py-3 text-electric-600 hover:bg-electric-50">
          <GitBranch className="h-4 w-4" /> <span>Manage Staging</span>
        </button>
        <button type="button" onClick={toggleSsl} disabled={!isActive || busy === 'ssl'} className="flex items-center justify-center gap-1.5 border-x border-slate-100 px-2 py-3 text-navy-900 hover:bg-white disabled:opacity-50">
          {busy === 'ssl' ? <Spinner className="h-4 w-4" /> : sub.sslActive ? <ShieldOff className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
          <span>{sub.sslActive ? 'Disable SSL' : 'Enable SSL'}</span>
        </button>
        <button type="button" onClick={triggerBackup} disabled={!isActive || busy === 'backup'} className="flex items-center justify-center gap-1.5 px-2 py-3 text-brand-700 hover:bg-brand-50 disabled:opacity-50">
          {busy === 'backup' ? <Spinner className="h-4 w-4" /> : <DatabaseBackup className="h-4 w-4" />} <span>Instant Backup</span>
        </button>
      </div>
    </article>
  );
}
