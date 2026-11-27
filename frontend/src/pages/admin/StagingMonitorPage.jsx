import { useCallback, useEffect, useState } from 'react';
import { Search, RotateCcw, ChevronRight, GitBranch, AlertCircle, ExternalLink, Lock, LockOpen } from 'lucide-react';
import PageHeader from '../../components/dashboard/ui/PageHeader';
import StatusBadge from '../../components/dashboard/ui/StatusBadge';
import EmptyState from '../../components/dashboard/ui/EmptyState';
import Pagination from '../../components/admin/ui/Pagination';
import ConfirmDialog from '../../components/admin/ui/ConfirmDialog';
import PipelineProgress from '../../components/dashboard/staging/PipelineProgress';
import LogTerminal from '../../components/dashboard/staging/LogTerminal';
import DeploymentLogsConsole from '../../components/dashboard/staging/DeploymentLogsConsole';
import { displayStatus, ACTION_LABELS } from '../../components/dashboard/staging/pipelinePhases';
import Spinner from '../../components/ui/Spinner';
import usePolling from '../../hooks/usePolling';
import { adminApi } from '../../api/services';
import { getErrorMessage } from '../../api/axiosClient';
import { useToast } from '../../context/ToastContext';
import { timeAgo, formatDateTime } from '../../utils/format';

function EnvDetail({ env }) {
  const [log, setLog] = useState(null);
  const load = useCallback(async () => {
    try {
      const res = await adminApi.staging.get(env._id);
      setLog(res.latestLog);
    } catch {
      /* ignore */
    }
  }, [env._id]);
  useEffect(() => {
    load();
  }, [load, env.currentAction, env.status]);
  usePolling(load, env.currentAction ? 1000 : null);

  if (!log) return <div className="p-4 text-electric-600"><Spinner className="h-4 w-4" /></div>;
  return (
    <div className="space-y-3">
      {env.currentAction ? (
        <PipelineProgress action={env.currentAction} log={log} progressPercent={env.progressPercent} />
      ) : (
        <>
          <p className="text-xs text-slate-500">Latest run: <strong>{ACTION_LABELS[log.action]}</strong> · {formatDateTime(log.createdAt)} · {log.durationSeconds}s · <StatusBadge status={log.status} label={log.status.toUpperCase()} /></p>
          <LogTerminal log={log} maxHeight="max-h-72" />
        </>
      )}
    </div>
  );
}

const fetchAdminDeployments = (p) => adminApi.deployments(p);
const fetchAdminDeployment = (id) => adminApi.deployment(id);

export default function StagingMonitorPage() {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(null);
  const [resetting, setResetting] = useState(null);
  const [logsKey, setLogsKey] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => setPage(1), [q, status]);

  const load = useCallback(async () => {
    try {
      const res = await adminApi.staging.list({ page, limit: 10, ...(status && { status }), ...(q && { search: q }) });
      setRows(res.data);
      setMeta(res.meta);
      setError('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, status, q]);

  useEffect(() => {
    load();
  }, [load]);

  const anyBusy = rows.some((r) => r.currentAction);
  usePolling(async () => {
    await load();
  }, anyBusy ? 2000 : null);

  // When a busy env finishes, refresh the global log console too.
  const [wasBusy, setWasBusy] = useState(false);
  useEffect(() => {
    if (wasBusy && !anyBusy) setLogsKey((k) => k + 1);
    setWasBusy(anyBusy);
  }, [anyBusy]); // eslint-disable-line react-hooks/exhaustive-deps

  const forceReset = async () => {
    try {
      await adminApi.staging.reset(resetting._id);
      toast.info(`Force reset started for ${resetting.stagingDomain}`);
      setExpanded(resetting._id);
      setResetting(null);
      setLogsKey((k) => k + 1);
      await load();
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err));
      return false;
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader title="Global Staging & Logs" subtitle="Monitor every customer staging environment and deployment in real time." />

      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search production or staging domain…" className="input py-2 pl-9" aria-label="Search staging" />
          </div>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="input w-auto py-2" aria-label="Filter staging status">
            <option value="">All statuses</option>
            {['ready', 'provisioning', 'cloning', 'deploying', 'failed'].map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
          </select>
          {anyBusy && <span className="badge bg-electric-50 text-electric-700"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-electric-600" /> Live: auto-refreshing</span>}
        </div>

        {error && <p className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle className="h-4 w-4" /> {error}</p>}

        <div className="card overflow-hidden">
          {loading ? (
            <div className="h-60 animate-pulse bg-slate-50" />
          ) : rows.length === 0 ? (
            <div className="p-6"><EmptyState icon={GitBranch} title="No staging environments" text="Environments created by customers appear here." /></div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {rows.map((env) => {
                const open = expanded === env._id;
                const canReset = !env.currentAction && ['ready', 'failed'].includes(env.status);
                return (
                  <li key={env._id}>
                    <div className="flex flex-wrap items-center gap-4 px-5 py-4">
                      <button type="button" onClick={() => setExpanded(open ? null : env._id)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-expanded={open} aria-label="Toggle details">
                        <ChevronRight className={`h-4 w-4 transition ${open ? 'rotate-90' : ''}`} />
                      </button>
                      <div className="min-w-[220px] flex-1">
                        <p className="font-semibold text-navy-900">{env.productionDomain}</p>
                        <a href={`https://${env.stagingDomain}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-xs text-electric-600 hover:underline">
                          {env.passwordProtected ? <Lock className="h-3 w-3" /> : <LockOpen className="h-3 w-3" />} {env.stagingDomain} <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                      <div className="w-44 text-sm">
                        <p className="truncate text-navy-900">{env.userId?.name || 'Unknown'}</p>
                        <p className="truncate text-xs text-slate-500">{env.userId?.email}</p>
                      </div>
                      <div className="w-36 text-xs text-slate-500">
                        <p title={formatDateTime(env.lastClonedAt)}>Cloned {timeAgo(env.lastClonedAt)}</p>
                        <p title={formatDateTime(env.lastDeployedAt)}>Deployed {timeAgo(env.lastDeployedAt)}</p>
                      </div>
                      <div className="w-36">
                        <StatusBadge status={displayStatus(env)} />
                        {env.currentAction && (
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-electric-600 transition-all" style={{ width: `${env.progressPercent}%` }} /></div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setResetting(env)}
                        disabled={!canReset}
                        title={canReset ? 'Wipe & rebuild from the live site' : 'An operation is running'}
                        className="btn-outline px-3 py-1.5 text-xs"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Force Reset
                      </button>
                    </div>
                    {env.status === 'failed' && env.errorMessage && !open && <p className="-mt-2 px-14 pb-3 text-xs text-red-600">✖ {env.errorMessage}</p>}
                    {open && <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-4"><EnvDetail env={env} /></div>}
                  </li>
                );
              })}
            </ul>
          )}
          <Pagination meta={meta} onPage={setPage} />
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-bold">Platform-wide Deployment Logs</h2>
        <DeploymentLogsConsole refreshKey={logsKey} fetchList={fetchAdminDeployments} fetchDetail={fetchAdminDeployment} showUser title="global-deployment-logs" />
      </section>

      <ConfirmDialog
        open={Boolean(resetting)}
        title="Force reset staging environment?"
        tone="danger"
        confirmLabel="Force reset"
        message={<>The staging site <strong className="font-mono">{resetting?.stagingDomain}</strong> owned by <strong>{resetting?.userId?.name}</strong> will be wiped and rebuilt from their live site. Their live website is not affected. The run is logged under your admin account.</>}
        onConfirm={forceReset}
        onClose={() => setResetting(null)}
      />
    </div>
  );
}
