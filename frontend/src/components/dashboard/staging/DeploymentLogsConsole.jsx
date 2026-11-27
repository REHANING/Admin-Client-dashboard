import { useCallback, useEffect, useState } from 'react';
import { Terminal, ChevronRight, RefreshCw, Filter } from 'lucide-react';
import StatusBadge from '../ui/StatusBadge';
import LogTerminal from './LogTerminal';
import Spinner from '../../ui/Spinner';
import { stagingApi } from '../../../api/services';
import { getErrorMessage } from '../../../api/axiosClient';
import usePolling from '../../../hooks/usePolling';
import { ACTION_LABELS } from './pipelinePhases';
import { formatDateTime } from '../../../utils/format';

const ACTION_STYLES = {
  provision: 'bg-violet-500/15 text-violet-300',
  clone: 'bg-electric-500/15 text-electric-500',
  reset: 'bg-amber-500/15 text-amber-300',
  deploy_to_live: 'bg-brand-500/15 text-brand-400',
  delete: 'bg-red-500/15 text-red-400',
};

const PAGE_SIZE = 10;

/**
 * Audit trail of every staging pipeline run. Click a row to stream its full log.
 * Auto-refreshes while anything is in progress.
 * Props: refreshKey (bump to reload), focusLogId (auto-expand a new run).
 */
export default function DeploymentLogsConsole({
  refreshKey,
  focusLogId,
  fetchList = stagingApi.deployments,
  fetchDetail = stagingApi.deployment,
  showUser = false,
  title = 'deployment-logs',
}) {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ action: '', status: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(null);
  const [details, setDetails] = useState({}); // logId → full log

  const load = useCallback(async () => {
    try {
      const params = { page, limit: PAGE_SIZE, ...(filters.action && { action: filters.action }), ...(filters.status && { status: filters.status }) };
      const res = await fetchList(params);
      setRows(res.data);
      setMeta(res.meta);
      setError('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, filters, fetchList]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const loadDetail = useCallback(async (id) => {
    try {
      const log = await fetchDetail(id);
      setDetails((d) => ({ ...d, [id]: log }));
    } catch {
      /* row stays collapsed-looking */
    }
  }, [fetchDetail]);

  // Auto-expand a newly started run.
  useEffect(() => {
    if (!focusLogId) return;
    setPage(1);
    setFilters({ action: '', status: '' });
    setExpanded(focusLogId);
    loadDetail(focusLogId);
  }, [focusLogId, loadDetail]);

  const toggle = (id) => {
    if (expanded === id) {
      setExpanded(null);
      return;
    }
    setExpanded(id);
    if (!details[id] || details[id].status === 'in_progress') loadDetail(id);
  };

  // Live updates while something is running.
  const anyRunning = rows.some((r) => r.status === 'in_progress');
  const expandedRunning = expanded && (details[expanded]?.status === 'in_progress' || rows.find((r) => r._id === expanded)?.status === 'in_progress');
  usePolling(load, anyRunning ? 2000 : null);
  usePolling(() => loadDetail(expanded), expandedRunning ? 1000 : null);

  const setFilter = (key) => (e) => {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: e.target.value }));
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-navy-800 bg-navy-900 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5">
        <div className="flex items-center gap-3">
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="h-3 w-3 rounded-full bg-red-400/80" />
            <span className="h-3 w-3 rounded-full bg-amber-400/80" />
            <span className="h-3 w-3 rounded-full bg-brand-400/80" />
          </span>
          <h2 className="flex items-center gap-2 font-mono text-sm font-semibold text-slate-200">
            <Terminal className="h-4 w-4 text-brand-400" /> {title}
            {anyRunning && <span className="badge bg-electric-500/15 text-electric-500"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-electric-500" /> LIVE</span>}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-slate-500" />
          <select value={filters.action} onChange={setFilter('action')} className="rounded-lg border border-white/10 bg-navy-800 px-2.5 py-1.5 text-xs text-slate-200" aria-label="Filter by action">
            <option value="">All actions</option>
            {Object.entries(ACTION_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <select value={filters.status} onChange={setFilter('status')} className="rounded-lg border border-white/10 bg-navy-800 px-2.5 py-1.5 text-xs text-slate-200" aria-label="Filter by status">
            <option value="">All statuses</option>
            <option value="success">Success</option>
            <option value="in_progress">In progress</option>
            <option value="failed">Failed</option>
          </select>
          <button type="button" onClick={load} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Refresh logs">
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-8 text-center text-slate-400"><Spinner className="h-5 w-5" /></div>
      ) : error ? (
        <p className="p-6 font-mono text-sm text-red-400">✖ {error}</p>
      ) : rows.length === 0 ? (
        <p className="p-6 font-mono text-sm text-slate-500">$ no deployments yet. Create a staging environment to get started.</p>
      ) : (
        <ul className="divide-y divide-white/5">
          {rows.map((r) => {
            const open = expanded === r._id;
            const detail = details[r._id];
            return (
              <li key={r._id}>
                <button type="button" onClick={() => toggle(r._id)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 text-left font-mono text-xs transition hover:bg-white/[0.03] sm:flex-nowrap" aria-expanded={open}>
                  <ChevronRight className={`h-4 w-4 shrink-0 text-slate-500 transition ${open ? 'rotate-90' : ''}`} />
                  <span className="w-36 shrink-0 text-slate-500">{formatDateTime(r.createdAt)}</span>
                  <span className={`w-28 shrink-0 rounded px-2 py-0.5 text-center font-semibold ${ACTION_STYLES[r.action] || 'text-slate-300'}`}>{ACTION_LABELS[r.action] || r.action}</span>
                  {showUser && (
                    <span className="hidden w-36 shrink-0 truncate text-slate-400 lg:inline" title={r.userId?.email}>
                      {r.userId?.name || 'Unknown user'}
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate text-slate-300">
                    {r.action === 'deploy_to_live' ? `${r.stagingDomain} → ${r.productionDomain}` : r.stagingDomain}
                    {r.options?.scope === 'files' && <span className="ml-2 text-amber-300">[files only]</span>}
                  </span>
                  <span className="w-14 shrink-0 text-right text-slate-400">{r.status === 'in_progress' ? '…' : `${r.durationSeconds}s`}</span>
                  <StatusBadge status={r.status} label={r.status.toUpperCase()} className="shrink-0 font-mono" />
                </button>
                {open && (
                  <div className="px-5 pb-4">
                    {detail ? <LogTerminal log={detail} maxHeight="max-h-96" className="border border-white/5" /> : <div className="p-4 text-slate-500"><Spinner className="h-4 w-4" /></div>}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-white/10 px-5 py-3 font-mono text-xs text-slate-400">
          <span>page {meta.page}/{meta.totalPages} · {meta.total} runs</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-white/10 px-3 py-1 hover:bg-white/10 disabled:opacity-40">prev</button>
            <button type="button" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-white/10 px-3 py-1 hover:bg-white/10 disabled:opacity-40">next</button>
          </div>
        </div>
      )}
    </section>
  );
}
