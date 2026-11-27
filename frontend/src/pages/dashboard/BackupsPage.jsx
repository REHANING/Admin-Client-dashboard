import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DatabaseBackup, RotateCcw, Trash2, Plus, ShieldCheck, ShieldOff, Clock, HardDrive, Server, Lock, RefreshCw, AlertCircle } from 'lucide-react';
import PageHeader from '../../components/dashboard/ui/PageHeader';
import EmptyState from '../../components/dashboard/ui/EmptyState';
import Modal from '../../components/dashboard/ui/Modal';
import Spinner from '../../components/ui/Spinner';
import { useDashboard } from '../../context/DashboardContext';
import { useToast } from '../../context/ToastContext';
import { clientApi } from '../../api/services';
import { getErrorMessage } from '../../api/axiosClient';
import { formatDateTime, formatMB, timeAgo } from '../../utils/format';

const TYPE_STYLES = {
  manual: 'bg-electric-50 text-electric-700',
  automatic: 'bg-slate-100 text-slate-600',
  pre_deploy: 'bg-violet-100 text-violet-700',
};
const TYPE_LABELS = { manual: 'Manual', automatic: 'Automatic', pre_deploy: 'Pre-deploy' };

export default function BackupsPage() {
  const { hosting, loading: dashLoading } = useDashboard();
  const toast = useToast();
  const [subId, setSubId] = useState('');
  const [backups, setBackups] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [label, setLabel] = useState('');
  const [creating, setCreating] = useState(false);
  const [confirm, setConfirm] = useState(null); // { type: 'restore' | 'delete', backup }
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (!subId && hosting.length) setSubId(hosting[0]._id);
  }, [hosting, subId]);

  const sub = hosting.find((h) => h._id === subId);

  const load = useCallback(async () => {
    if (!subId) return;
    setLoading(true);
    try {
      const res = await clientApi.listBackups(subId);
      setBackups(res.data);
      setMeta(res.meta);
      setError('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [subId]);

  useEffect(() => {
    load();
  }, [load]);

  const create = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const b = await clientApi.createBackup(subId, label.trim() || undefined);
      toast.success(`Backup created: ${b.label}`);
      setLabel('');
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const runConfirm = async () => {
    setWorking(true);
    try {
      if (confirm.type === 'restore') {
        const res = await clientApi.restoreBackup(subId, confirm.backup._id);
        toast.success(res.message || 'Restore started');
      } else {
        await clientApi.deleteBackup(subId, confirm.backup._id);
        toast.success('Backup deleted');
      }
      setConfirm(null);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setWorking(false);
    }
  };

  if (!dashLoading && hosting.length === 0) {
    return (
      <div className="space-y-8">
        <PageHeader title="Backups & Security" subtitle="Protect your websites with on-demand and automatic backups." />
        <EmptyState icon={DatabaseBackup} title="No hosting to back up" text="Backups are included with every hosting plan." action={<Link to="/#pricing" className="btn-primary">Browse plans</Link>} />
      </div>
    );
  }

  const retention = sub?.planSnapshot?.specs?.backupRetentionDays;
  const security = sub
    ? [
        { ok: sub.sslActive, icon: sub.sslActive ? ShieldCheck : ShieldOff, title: 'SSL certificate', text: sub.sslActive ? 'HTTPS enabled & auto-renewing' : 'Not enabled. Enable it from Domains & SSL', link: !sub.sslActive && '/dashboard/domains' },
        { ok: (retention ?? 0) > 0, icon: Clock, title: 'Automatic backups', text: retention ? `Daily snapshots kept for ${retention} days` : 'Not included in this plan' },
        { ok: !sub.staging || sub.staging.status === 'ready', icon: Lock, title: 'Staging isolation', text: sub.staging ? `Staging ${sub.staging.status}: sanitized & noindex` : 'No staging environment', link: '/dashboard/staging' },
        { ok: sub.status === 'active', icon: Server, title: 'Account status', text: sub.status === 'active' ? 'Active & in good standing' : `Subscription ${sub.status}` },
      ]
    : [];

  return (
    <div className="space-y-8">
      <PageHeader title="Backups & Security" subtitle="Create instant backups, restore in one click, and review your site’s security." />

      {/* Site selector */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Select website">
        {hosting.map((h) => (
          <button
            key={h._id}
            type="button"
            role="tab"
            aria-selected={h._id === subId}
            onClick={() => setSubId(h._id)}
            className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition ${h._id === subId ? 'border-navy-900 bg-navy-900 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'}`}
          >
            <Server className="h-4 w-4" /> {h.domainName}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card overflow-hidden lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold"><DatabaseBackup className="h-5 w-5 text-brand-600" /> Backups</h2>
              {meta && <p className="text-xs text-slate-500">{meta.count} of {meta.max} backup slots used</p>}
            </div>
            <button type="button" onClick={load} className="btn-outline px-3 py-1.5 text-xs"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button>
          </div>

          <form onSubmit={create} className="flex flex-col gap-2 border-b border-slate-100 bg-slate-50 px-6 py-4 sm:flex-row">
            <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label (optional), e.g. Before plugin update" className="input py-2" maxLength={100} aria-label="Backup label" />
            <button type="submit" className="btn-primary shrink-0 py-2" disabled={creating || sub?.status !== 'active'}>
              {creating ? <Spinner className="h-4 w-4" /> : <Plus className="h-4 w-4" />} Create Backup Now
            </button>
          </form>

          {error && <p className="flex items-center gap-2 px-6 py-4 text-sm text-red-600"><AlertCircle className="h-4 w-4" /> {error}</p>}
          {loading && backups.length === 0 ? (
            <div className="p-8 text-center text-brand-500"><Spinner /></div>
          ) : backups.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No backups yet. Create your first one above.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {backups.map((b) => (
                <li key={b._id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500"><HardDrive className="h-5 w-5" /></span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-navy-900">{b.label}</p>
                      <p className="text-xs text-slate-500" title={formatDateTime(b.createdAt)}>
                        {timeAgo(b.createdAt)} · {formatMB(b.sizeMB)}
                        {b.lastRestoredAt && <span className="text-brand-600"> · restored {timeAgo(b.lastRestoredAt)}</span>}
                      </p>
                    </div>
                    <span className={`badge shrink-0 ${TYPE_STYLES[b.type] || TYPE_STYLES.manual}`}>{TYPE_LABELS[b.type] || b.type}</span>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setConfirm({ type: 'restore', backup: b })} disabled={sub?.status !== 'active'} className="btn-outline px-3 py-1.5 text-xs">
                      <RotateCcw className="h-3.5 w-3.5" /> Restore
                    </button>
                    <button type="button" onClick={() => setConfirm({ type: 'delete', backup: b })} className="btn border border-red-200 bg-white px-3 py-1.5 text-xs text-red-600 hover:bg-red-50" aria-label={`Delete ${b.label}`}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card h-fit p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold"><ShieldCheck className="h-5 w-5 text-brand-600" /> Security Checklist</h2>
          <ul className="mt-4 space-y-3">
            {security.map(({ ok, icon: Icon, title, text, link }) => (
              <li key={title} className="flex items-start gap-3 rounded-xl bg-slate-50 p-3">
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${ok ? 'bg-brand-100 text-brand-600' : 'bg-amber-100 text-amber-600'}`}><Icon className="h-4 w-4" /></span>
                <div className="min-w-0 text-sm">
                  <p className="font-semibold text-navy-900">{title}</p>
                  <p className="text-xs text-slate-500">{text}</p>
                  {link && <Link to={link} className="text-xs font-semibold text-electric-600 hover:text-electric-700">Manage →</Link>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <Modal
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        locked={working}
        size="sm"
        title={confirm?.type === 'restore' ? 'Restore backup' : 'Delete backup'}
        icon={confirm?.type === 'restore' ? RotateCcw : Trash2}
        tone={confirm?.type === 'restore' ? 'brand' : 'danger'}
        footer={
          <>
            <button type="button" onClick={() => setConfirm(null)} disabled={working} className="btn-outline">Cancel</button>
            <button type="button" onClick={runConfirm} disabled={working} className={confirm?.type === 'restore' ? 'btn-primary' : 'btn bg-red-600 text-white hover:bg-red-700'}>
              {working && <Spinner className="h-4 w-4" />} {confirm?.type === 'restore' ? 'Restore now' : 'Delete'}
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          {confirm?.type === 'restore'
            ? <>Your live site <strong>{sub?.domainName}</strong> will be rolled back to <strong>{confirm?.backup.label}</strong> ({formatDateTime(confirm?.backup.createdAt)}). Changes made since then will be lost.</>
            : <>Permanently delete <strong>{confirm?.backup.label}</strong>? This cannot be undone.</>}
        </p>
      </Modal>
    </div>
  );
}
