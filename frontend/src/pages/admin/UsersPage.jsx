import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Eye, ShieldCheck, ShieldOff, UserX, UserCheck, PauseCircle, PlayCircle, Server, Globe, AlertCircle, Users, CreditCard } from 'lucide-react';
import PageHeader from '../../components/dashboard/ui/PageHeader';
import StatusBadge from '../../components/dashboard/ui/StatusBadge';
import Pagination from '../../components/admin/ui/Pagination';
import ConfirmDialog from '../../components/admin/ui/ConfirmDialog';
import UserDetailModal from '../../components/admin/users/UserDetailModal';
import Spinner from '../../components/ui/Spinner';
import { adminApi } from '../../api/services';
import { getErrorMessage } from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDate, formatPKR } from '../../utils/format';

const useDebounced = (value, ms = 350) => {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
};

/** Generic paginated fetch for the two tabs. */
const usePaged = (fetcher, params) => {
  const [state, setState] = useState({ rows: [], meta: null, loading: true, error: '' });
  const key = JSON.stringify(params);
  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    try {
      const res = await fetcher(JSON.parse(key));
      setState({ rows: res.data, meta: res.meta, loading: false, error: '' });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: getErrorMessage(err) }));
    }
  }, [fetcher, key]);
  useEffect(() => {
    load();
  }, [load]);
  return { ...state, reload: load };
};

function UsersTab({ onInspect }) {
  const { user: me } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const params = { page, limit: 15, ...(q && { search: q }), ...(role && { role }), ...(status && { isActive: status === 'active' }) };
  const { rows, meta, loading, error, reload } = usePaged(adminApi.users.list, params);
  const [confirm, setConfirm] = useState(null); // { kind: 'role' | 'status', user }

  useEffect(() => setPage(1), [q, role, status]);

  const run = async () => {
    const { kind, user } = confirm;
    try {
      if (kind === 'role') {
        const next = user.role === 'admin' ? 'user' : 'admin';
        await adminApi.users.setRole(user._id, next);
        toast.success(`${user.name} is now ${next === 'admin' ? 'an admin' : 'a regular client'}`);
      } else {
        await adminApi.users.setStatus(user._id, !user.isActive);
        toast.success(`${user.name} ${user.isActive ? 'suspended. Their sessions are blocked' : 'reactivated'}`);
      }
      setConfirm(null);
      reload();
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err));
      return false;
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email or phone…" className="input py-2 pl-9" aria-label="Search users" />
        </div>
        <select value={role} onChange={(e) => setRole(e.target.value)} className="input w-auto py-2" aria-label="Filter role">
          <option value="">All roles</option><option value="user">Clients</option><option value="admin">Admins</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="input w-auto py-2" aria-label="Filter status">
          <option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option>
        </select>
        {loading && <Spinner className="h-4 w-4 text-electric-600" />}
      </div>

      {error && <p className="flex items-center gap-2 text-sm text-red-600"><AlertCircle className="h-4 w-4" /> {error}</p>}

      <section className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr><th className="px-5 py-3">User</th><th className="px-5 py-3">Phone</th><th className="px-5 py-3">Role</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Services</th><th className="px-5 py-3">Joined</th><th className="px-5 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((u) => {
                const isMe = u._id === me?._id;
                return (
                  <tr key={u._id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-electric-600 text-xs font-bold text-white">{u.name.charAt(0).toUpperCase()}</span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-navy-900">{u.name} {isMe && <span className="text-xs font-normal text-slate-400">(you)</span>}</p>
                          <p className="truncate text-xs text-slate-500">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-slate-600">{u.phone || '—'}</td>
                    <td className="px-5 py-3"><span className={`badge ${u.role === 'admin' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'}`}>{u.role === 'admin' ? 'Admin' : 'Client'}</span></td>
                    <td className="px-5 py-3"><StatusBadge status={u.isActive ? 'active' : 'suspended'} /></td>
                    <td className="px-5 py-3 font-semibold text-navy-900">{u.subscriptionCount}</td>
                    <td className="px-5 py-3 text-slate-600">{formatDate(u.createdAt)}</td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1">
                        <button type="button" onClick={() => onInspect(u._id)} className="rounded-lg p-2 text-slate-500 hover:bg-electric-50 hover:text-electric-600" title="Inspect" aria-label={`Inspect ${u.name}`}><Eye className="h-4 w-4" /></button>
                        <button type="button" disabled={isMe} onClick={() => setConfirm({ kind: 'role', user: u })} className="rounded-lg p-2 text-slate-500 hover:bg-amber-50 hover:text-amber-700 disabled:opacity-30" title={u.role === 'admin' ? 'Demote to client' : 'Promote to admin'} aria-label={u.role === 'admin' ? `Demote ${u.name}` : `Promote ${u.name}`}>
                          {u.role === 'admin' ? <ShieldOff className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                        </button>
                        <button type="button" disabled={isMe} onClick={() => setConfirm({ kind: 'status', user: u })} className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-30" title={u.isActive ? 'Suspend user' : 'Reactivate user'} aria-label={u.isActive ? `Suspend ${u.name}` : `Reactivate ${u.name}`}>
                          {u.isActive ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!loading && rows.length === 0 && <tr><td colSpan={7} className="px-5 py-10 text-center text-slate-500">No users found.</td></tr>}
            </tbody>
          </table>
        </div>
        <Pagination meta={meta} onPage={setPage} />
      </section>

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.kind === 'role' ? (confirm.user.role === 'admin' ? 'Demote admin?' : 'Promote to admin?') : confirm?.user.isActive ? 'Suspend user?' : 'Reactivate user?'}
        tone={confirm?.kind === 'status' && confirm.user.isActive ? 'danger' : 'electric'}
        confirmLabel={confirm?.kind === 'role' ? (confirm.user.role === 'admin' ? 'Demote' : 'Promote') : confirm?.user.isActive ? 'Suspend' : 'Reactivate'}
        message={
          confirm?.kind === 'role'
            ? confirm.user.role === 'admin'
              ? <><strong>{confirm.user.name}</strong> will lose access to the admin panel.</>
              : <><strong>{confirm?.user.name}</strong> will get full access to the admin panel, including pricing and customer data.</>
            : confirm?.user.isActive
              ? <><strong>{confirm?.user.name}</strong> will be logged out and blocked from logging in. Their websites keep running.</>
              : <><strong>{confirm?.user.name}</strong> will be able to log in again.</>
        }
        onConfirm={run}
        onClose={() => setConfirm(null)}
      />
    </>
  );
}

function SubscriptionsTab({ onAction, refreshKey }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const params = { page, limit: 15, ...(q && { search: q }), ...(status && { status }), ...(type && { type }), _r: refreshKey };
  const fetcher = useCallback(({ _r, ...p }) => adminApi.subscriptions.list(p), []);
  const { rows, meta, loading, error } = usePaged(fetcher, params);

  useEffect(() => setPage(1), [q, status, type]);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search domain…" className="input py-2 pl-9" aria-label="Search subscriptions" />
        </div>
        <select value={type} onChange={(e) => setType(e.target.value)} className="input w-auto py-2" aria-label="Filter type">
          <option value="">All types</option><option value="hosting">Hosting</option><option value="domain">Domains</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="input w-auto py-2" aria-label="Filter subscription status">
          <option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="pending">Pending</option>
        </select>
        {loading && <Spinner className="h-4 w-4 text-electric-600" />}
      </div>
      {error && <p className="flex items-center gap-2 text-sm text-red-600"><AlertCircle className="h-4 w-4" /> {error}</p>}

      <section className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr><th className="px-5 py-3">Service</th><th className="px-5 py-3">Customer</th><th className="px-5 py-3">Price</th><th className="px-5 py-3">Expires</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((s) => (
                <tr key={s._id} className="hover:bg-slate-50/60">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      {s.type === 'hosting' ? <Server className="h-4 w-4 text-slate-400" /> : <Globe className="h-4 w-4 text-slate-400" />}
                      <div>
                        <p className="font-semibold text-navy-900">{s.domainName}</p>
                        <p className="text-xs text-slate-500">{s.planSnapshot?.name || s.type}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3"><p className="text-navy-900">{s.userId?.name || 'Deleted user'}</p><p className="text-xs text-slate-500">{s.userId?.email}</p></td>
                  <td className="px-5 py-3 font-semibold text-navy-900">{formatPKR(s.pricePaidPKR)} <span className="text-xs font-normal text-slate-400">/{s.billingCycle === 'monthly' ? 'mo' : 'yr'}</span></td>
                  <td className="px-5 py-3 text-slate-600">{formatDate(s.expiresAt)}</td>
                  <td className="px-5 py-3">
                    <StatusBadge status={s.status} />
                    {s.status === 'suspended' && s.suspendedReason && <p className="mt-1 max-w-[180px] truncate text-xs text-red-500" title={s.suspendedReason}>{s.suspendedReason}</p>}
                  </td>
                  <td className="px-5 py-3 text-right">
                    {s.status === 'suspended' ? (
                      <button type="button" onClick={() => onAction(s, 'active')} className="btn-outline px-3 py-1.5 text-xs"><PlayCircle className="h-3.5 w-3.5" /> Reactivate</button>
                    ) : (
                      <button type="button" onClick={() => onAction(s, 'suspended')} className="btn border border-red-200 bg-white px-3 py-1.5 text-xs text-red-600 hover:bg-red-50"><PauseCircle className="h-3.5 w-3.5" /> Suspend</button>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && rows.length === 0 && <tr><td colSpan={6} className="px-5 py-10 text-center text-slate-500">No subscriptions found.</td></tr>}
            </tbody>
          </table>
        </div>
        <Pagination meta={meta} onPage={setPage} />
      </section>
    </>
  );
}

export default function UsersPage() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'subscriptions' ? 'subscriptions' : 'users';
  const [inspectId, setInspectId] = useState(null);
  const [subAction, setSubAction] = useState(null); // { sub, status, after }
  const [refreshKey, setRefreshKey] = useState(0);

  const requestSubAction = (sub, status, after) => setSubAction({ sub, status, after });

  const runSubAction = async (reason) => {
    const { sub, status, after } = subAction;
    try {
      await adminApi.subscriptions.setStatus(sub._id, status, reason);
      toast.success(`${sub.domainName} ${status === 'suspended' ? 'suspended' : 'reactivated'}`);
      setSubAction(null);
      setRefreshKey((k) => k + 1);
      after?.();
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err));
      return false;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Users & Subscriptions" subtitle="Manage customer accounts, admin roles and service status across the platform." />

      <div className="flex gap-1 rounded-xl border border-slate-200 bg-white p-1 sm:w-fit" role="tablist">
        {[['users', 'Users', Users], ['subscriptions', 'Subscriptions', CreditCard]].map(([key, label, Icon]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setParams(key === 'users' ? {} : { tab: key })} className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${tab === key ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {tab === 'users' ? <UsersTab onInspect={setInspectId} /> : <SubscriptionsTab onAction={(s, st) => requestSubAction(s, st)} refreshKey={refreshKey} />}

      <UserDetailModal userId={inspectId} onClose={() => setInspectId(null)} onSubscriptionAction={requestSubAction} />

      <ConfirmDialog
        open={Boolean(subAction)}
        title={subAction?.status === 'suspended' ? `Suspend ${subAction?.sub.domainName}?` : `Reactivate ${subAction?.sub.domainName}?`}
        tone={subAction?.status === 'suspended' ? 'danger' : 'brand'}
        confirmLabel={subAction?.status === 'suspended' ? 'Suspend service' : 'Reactivate'}
        withReason={subAction?.status === 'suspended'}
        reasonLabel="Reason shown to the customer (optional)"
        message={subAction?.status === 'suspended'
          ? 'The customer will see this service as suspended. SSL, backups and new staging actions are blocked until it is reactivated.'
          : 'The service returns to active and all features are unlocked again.'}
        onConfirm={runSubAction}
        onClose={() => setSubAction(null)}
      />
    </div>
  );
}
