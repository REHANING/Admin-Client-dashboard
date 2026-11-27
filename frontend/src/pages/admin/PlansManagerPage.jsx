import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Copy, Trash2, Star, Search, AlertCircle, Package, Users, Archive } from 'lucide-react';
import PageHeader from '../../components/dashboard/ui/PageHeader';
import Toggle from '../../components/dashboard/ui/Toggle';
import EmptyState from '../../components/dashboard/ui/EmptyState';
import ConfirmDialog from '../../components/admin/ui/ConfirmDialog';
import PlanFormModal from '../../components/admin/plans/PlanFormModal';
import { CATEGORIES } from '../../components/admin/plans/planForm';
import { adminApi } from '../../api/services';
import { getErrorMessage } from '../../api/axiosClient';
import { useToast } from '../../context/ToastContext';
import { useSite } from '../../context/SiteContext';
import { discountPercent, formatGB, formatPKR, isUnlimited } from '../../utils/format';

const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.value, c.label]));
const CATEGORY_STYLE = { shared: 'bg-brand-50 text-brand-700', wordpress: 'bg-electric-50 text-electric-700', vps: 'bg-violet-100 text-violet-700', reseller: 'bg-amber-100 text-amber-700' };
const lim = (v, unit = '') => (isUnlimited(v) ? '∞' : `${v}${unit}`);

export default function PlansManagerPage() {
  const toast = useToast();
  const { notifySiteUpdated } = useSite();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('all');
  const [visibility, setVisibility] = useState('all');
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState(null); // { plan?, duplicateFrom? }
  const [confirm, setConfirm] = useState(null); // { type: 'delete' | 'hide', plan }
  const [toggling, setToggling] = useState(null);

  const load = useCallback(async () => {
    try {
      setPlans(await adminApi.plans.list());
      setError('');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /** After any successful change: reload this table AND the public storefront (all tabs). */
  const afterChange = async () => {
    await Promise.all([load(), notifySiteUpdated()]);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plans
      .filter((p) => category === 'all' || p.category === category)
      .filter((p) => visibility === 'all' || (visibility === 'active' ? p.isActive : !p.isActive))
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.slug?.includes(q))
      .sort((a, b) => a.category.localeCompare(b.category) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  }, [plans, category, visibility, search]);

  const save = async (payload, id) => {
    const saved = id ? await adminApi.plans.update(id, payload) : await adminApi.plans.create(payload);
    toast.success(id ? `“${saved.name}” updated. Live on the website now` : `“${saved.name}” created${saved.isActive ? ' and published' : ' (hidden)'}`);
    setEditor(null);
    await afterChange();
  };

  const setActive = async (plan, isActive) => {
    setToggling(plan._id);
    try {
      await adminApi.plans.toggle(plan._id, isActive);
      toast.success(isActive ? `“${plan.name}” is now visible in the store` : `“${plan.name}” hidden from the store. Existing customers are unaffected`);
      await afterChange();
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err));
      return false;
    } finally {
      setToggling(null);
    }
  };

  const onToggle = (plan, next) => {
    // Hiding a plan people are subscribed to deserves a confirmation.
    if (!next && plan.activeSubscriberCount > 0) setConfirm({ type: 'hide', plan });
    else setActive(plan, next);
  };

  const remove = async (plan) => {
    try {
      await adminApi.plans.remove(plan._id);
      toast.success(`“${plan.name}” deleted`);
      setConfirm(null);
      await afterChange();
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err));
      return false;
    }
  };

  const counts = useMemo(() => ({ total: plans.length, active: plans.filter((p) => p.isActive).length }), [plans]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hosting Plans Manager"
        subtitle={`${counts.active} of ${counts.total} plans are live in the store. Edits apply to new orders only.`}
        actions={<button type="button" onClick={() => setEditor({})} className="btn-electric"><Plus className="h-4 w-4" /> Add New Plan</button>}
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1" role="tablist">
          {[{ value: 'all', label: 'All' }, ...CATEGORIES].map((c) => (
            <button key={c.value} type="button" role="tab" aria-selected={category === c.value} onClick={() => setCategory(c.value)} className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${category === c.value ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
              {c.label.replace(' Hosting', '').replace('Web ', '')}
            </button>
          ))}
        </div>
        <select value={visibility} onChange={(e) => setVisibility(e.target.value)} className="input w-auto py-2" aria-label="Filter visibility">
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="hidden">Hidden</option>
        </select>
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search plans…" className="input py-2 pl-9" aria-label="Search plans" />
        </div>
      </div>

      {error && <p className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle className="h-4 w-4" /> {error}</p>}

      <section className="card overflow-hidden">
        {loading ? (
          <div className="h-80 animate-pulse bg-slate-50" />
        ) : filtered.length === 0 ? (
          <div className="p-6"><EmptyState icon={Package} title="No plans match" text="Change the filters or add a new plan." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">#</th>
                  <th className="px-5 py-3">Plan</th>
                  <th className="px-5 py-3">Monthly</th>
                  <th className="px-5 py-3">Yearly</th>
                  <th className="px-5 py-3">Resources</th>
                  <th className="px-5 py-3">Subscribers</th>
                  <th className="px-5 py-3">Visible</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => {
                  const pct = discountPercent(p.yearlyPricePKR, p.originalPricePKR);
                  const s = p.specs || {};
                  return (
                    <tr key={p._id} className={`transition hover:bg-slate-50/60 ${p.isActive ? '' : 'bg-slate-50/50 text-slate-400'}`}>
                      <td className="px-5 py-4 font-mono text-xs text-slate-400">{p.sortOrder ?? 0}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span className={`font-semibold ${p.isActive ? 'text-navy-900' : 'text-slate-500'}`}>{p.name}</span>
                          {p.isPopular && <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-label="Most popular" />}
                          {!p.isActive && <span className="badge bg-slate-200 text-slate-600"><Archive className="h-3 w-3" /> Hidden</span>}
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <span className={`badge ${CATEGORY_STYLE[p.category] || 'bg-slate-100'}`}>{CATEGORY_LABEL[p.category] || p.category}</span>
                          <span className="font-mono text-[11px] text-slate-400">/{p.slug}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4 font-semibold">{formatPKR(p.monthlyPricePKR)}</td>
                      <td className="px-5 py-4">
                        <p className="font-semibold">{formatPKR(p.yearlyPricePKR)}</p>
                        {p.originalPricePKR > p.yearlyPricePKR && (
                          <p className="text-xs"><span className="text-slate-400 line-through">{formatPKR(p.originalPricePKR)}</span> <span className="font-semibold text-brand-600">-{pct}%</span></p>
                        )}
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-600">
                        {s.cpuCores && <span className="mr-2">{s.cpuCores} vCPU · {s.ramGB} GB</span>}
                        <span>{lim(s.websitesCount)} sites · {isUnlimited(s.storageSSD) ? '∞' : formatGB(s.storageSSD)} · BW {isUnlimited(s.bandwidth) ? '∞' : formatGB(s.bandwidth)}</span>
                        <p className="mt-0.5 text-slate-400">{(p.features || []).length} features</p>
                      </td>
                      <td className="px-5 py-4">
                        <span className="flex items-center gap-1.5 text-xs" title={`${p.activeSubscriberCount} active / ${p.subscriberCount} total`}>
                          <Users className="h-3.5 w-3.5 text-slate-400" /> <strong className="text-navy-900">{p.activeSubscriberCount}</strong> / {p.subscriberCount}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <Toggle checked={p.isActive} loading={toggling === p._id} onChange={(v) => onToggle(p, v)} label={`${p.name} visible`} size="sm" />
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-1">
                          <button type="button" onClick={() => setEditor({ plan: p })} className="rounded-lg p-2 text-slate-500 hover:bg-electric-50 hover:text-electric-600" aria-label={`Edit ${p.name}`} title="Edit"><Pencil className="h-4 w-4" /></button>
                          <button type="button" onClick={() => setEditor({ duplicateFrom: p })} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-navy-900" aria-label={`Duplicate ${p.name}`} title="Duplicate"><Copy className="h-4 w-4" /></button>
                          <button
                            type="button"
                            onClick={() => setConfirm({ type: 'delete', plan: p })}
                            disabled={p.subscriberCount > 0}
                            className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30"
                            aria-label={`Delete ${p.name}`}
                            title={p.subscriberCount > 0 ? `In use by ${p.subscriberCount} subscription(s). Hide it instead.` : 'Delete'}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-xs text-slate-500">
        <strong>Safe by design:</strong> plans with subscribers can’t be deleted, only hidden. Each subscription stores a snapshot of the plan at purchase, so renaming, repricing or hiding a plan never changes what existing customers have.
      </p>

      <PlanFormModal open={Boolean(editor)} plan={editor?.plan} duplicateFrom={editor?.duplicateFrom} onClose={() => setEditor(null)} onSave={save} />

      <ConfirmDialog
        open={confirm?.type === 'delete'}
        title="Delete plan permanently?"
        tone="danger"
        confirmLabel="Delete plan"
        message={<>“<strong>{confirm?.plan.name}</strong>” has no subscribers and will be removed permanently. Consider hiding it instead if you may reuse it.</>}
        onConfirm={() => remove(confirm.plan)}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm?.type === 'hide'}
        title="Hide plan from the store?"
        confirmLabel="Hide plan"
        message={<>“<strong>{confirm?.plan.name}</strong>” will disappear from the website. Its <strong>{confirm?.plan.activeSubscriberCount}</strong> active subscriber(s) keep their service, price and staging environments unchanged.</>}
        onConfirm={async () => {
          const ok = await setActive(confirm.plan, false);
          if (ok) setConfirm(null);
          return ok;
        }}
        onClose={() => setConfirm(null)}
      />
    </div>
  );
}
