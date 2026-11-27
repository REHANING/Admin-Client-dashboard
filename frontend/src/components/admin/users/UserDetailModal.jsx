import { useCallback, useEffect, useState } from 'react';
import { User, Server, Globe, GitBranch, PauseCircle, PlayCircle } from 'lucide-react';
import Modal from '../../dashboard/ui/Modal';
import StatusBadge from '../../dashboard/ui/StatusBadge';
import Spinner from '../../ui/Spinner';
import { displayStatus } from '../../dashboard/staging/pipelinePhases';
import { adminApi } from '../../../api/services';
import { getErrorMessage } from '../../../api/axiosClient';
import { formatDate, formatPKR, timeAgo } from '../../../utils/format';

/** Inspect one customer: profile, subscriptions (suspend/reactivate) and staging envs. */
export default function UserDetailModal({ userId, onClose, onSubscriptionAction }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!userId) return;
    try {
      setData(await adminApi.users.get(userId));
      setError('');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, [userId]);

  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  const u = data?.user;

  return (
    <Modal open={Boolean(userId)} onClose={onClose} size="lg" title={u ? u.name : 'Customer details'} icon={User} tone="electric">
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!data && !error && <div className="p-8 text-center text-electric-600"><Spinner /></div>}
      {u && (
        <div className="space-y-6">
          <dl className="grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-slate-500">Email</dt><dd className="font-semibold text-navy-900">{u.email}</dd></div>
            <div><dt className="text-xs text-slate-500">Phone</dt><dd className="font-semibold text-navy-900">{u.phone || '—'}</dd></div>
            <div><dt className="text-xs text-slate-500">Role / status</dt><dd className="flex gap-2 pt-0.5"><span className={`badge ${u.role === 'admin' ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-700'}`}>{u.role}</span><StatusBadge status={u.isActive ? 'active' : 'suspended'} /></dd></div>
            <div><dt className="text-xs text-slate-500">Joined · last login</dt><dd className="font-semibold text-navy-900">{formatDate(u.createdAt)} · {u.lastLoginAt ? timeAgo(u.lastLoginAt) : 'never'}</dd></div>
          </dl>

          <section>
            <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-500">Subscriptions ({data.subscriptions.length})</h3>
            {data.subscriptions.length === 0 ? (
              <p className="text-sm text-slate-500">No subscriptions.</p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {data.subscriptions.map((s) => (
                  <li key={s._id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      {s.type === 'hosting' ? <Server className="h-4 w-4 shrink-0 text-slate-400" /> : <Globe className="h-4 w-4 shrink-0 text-slate-400" />}
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-navy-900">{s.domainName}</p>
                        <p className="truncate text-xs text-slate-500">{s.planSnapshot?.name} · {formatPKR(s.pricePaidPKR)} · expires {formatDate(s.expiresAt)}</p>
                        {s.status === 'suspended' && s.suspendedReason && <p className="text-xs text-red-500">Reason: {s.suspendedReason}</p>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={s.status} />
                      {s.status === 'suspended' ? (
                        <button type="button" onClick={() => onSubscriptionAction(s, 'active', load)} className="btn-outline px-2.5 py-1 text-xs"><PlayCircle className="h-3.5 w-3.5" /> Reactivate</button>
                      ) : (
                        <button type="button" onClick={() => onSubscriptionAction(s, 'suspended', load)} className="btn border border-red-200 bg-white px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"><PauseCircle className="h-3.5 w-3.5" /> Suspend</button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-slate-500">Staging environments ({data.staging.length})</h3>
            {data.staging.length === 0 ? (
              <p className="text-sm text-slate-500">None.</p>
            ) : (
              <ul className="space-y-2">
                {data.staging.map((e) => (
                  <li key={e._id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm">
                    <span className="flex items-center gap-2 font-mono text-xs text-navy-900"><GitBranch className="h-4 w-4 text-electric-600" /> {e.stagingDomain}</span>
                    <StatusBadge status={displayStatus(e)} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </Modal>
  );
}
