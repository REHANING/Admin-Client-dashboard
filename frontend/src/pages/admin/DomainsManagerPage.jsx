import { useCallback, useEffect, useState } from 'react';
import { Plus, AlertCircle, Globe, X, Eye } from 'lucide-react';
import PageHeader from '../../components/dashboard/ui/PageHeader';
import Spinner from '../../components/ui/Spinner';
import ConfirmDialog from '../../components/admin/ui/ConfirmDialog';
import DomainRow, { toDraft, validateDraft, draftToPayload, normalizeTld } from '../../components/admin/domains/DomainRow';
import { adminApi } from '../../api/services';
import { getErrorMessage, getFieldErrors } from '../../api/axiosClient';
import { useToast } from '../../context/ToastContext';
import { useSite } from '../../context/SiteContext';
import { billingYearsLabel, formatPKR } from '../../utils/format';

function AddTldForm({ onCreate, onCancel }) {
  const [draft, setDraft] = useState({ ...toDraft(), sortOrder: '10' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = validateDraft(draft, { requireTld: true });
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      await onCreate(draftToPayload(draft, { includeTld: true }));
    } catch (err) {
      const fe = getFieldErrors(err);
      setErrors(Object.keys(fe).length ? fe : { tld: getErrorMessage(err) });
      setSaving(false);
    }
  };

  const f = (k, label, props = {}) => (
    <div>
      <label htmlFor={`new-${k}`} className="mb-1 block text-xs font-medium text-slate-600">{label}</label>
      <input id={`new-${k}`} value={draft[k]} onChange={set(k)} className={`input py-2 ${errors[k] ? 'input-error' : ''}`} {...props} />
      {errors[k] && <p className="mt-1 text-[11px] text-red-600">{errors[k]}</p>}
    </div>
  );

  return (
    <form onSubmit={submit} className="card animate-fade-in-up p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-bold">Add a new domain extension</h2>
        <button type="button" onClick={onCancel} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Cancel"><X className="h-4 w-4" /></button>
      </div>
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-7">
        {f('tld', 'TLD *', { placeholder: '.io', autoFocus: true })}
        {f('registerPricePKR', 'Register price *', { type: 'number', min: 1 })}
        {f('originalPricePKR', 'Original price', { type: 'number', min: 0, placeholder: 'Optional' })}
        {f('renewPricePKR', 'Renewal price', { type: 'number', min: 0, placeholder: 'Optional' })}
        <div>
          <label htmlFor="new-cycle" className="mb-1 block text-xs font-medium text-slate-600">Billing cycle</label>
          <select id="new-cycle" value={draft.billingCycleYears} onChange={set('billingCycleYears')} className="input py-2">
            <option value="1">1 year</option>
            <option value="2">2 years</option>
          </select>
        </div>
        {f('promoBadge', 'Promo badge', { maxLength: 60, placeholder: 'Optional' })}
        <div className="flex items-end">
          <button type="submit" disabled={saving} className="btn-electric w-full py-2">{saving ? <Spinner className="h-4 w-4" /> : <Plus className="h-4 w-4" />} Add {normalizeTld(draft.tld) || 'TLD'}</button>
        </div>
      </div>
    </form>
  );
}

export default function DomainsManagerPage() {
  const toast = useToast();
  const { notifySiteUpdated } = useSite();
  const [exts, setExts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [toggling, setToggling] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const load = useCallback(async () => {
    try {
      setExts(await adminApi.domains.list());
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

  const afterChange = () => Promise.all([load(), notifySiteUpdated()]);

  const save = async (ext, payload) => {
    try {
      await adminApi.domains.update(ext._id, payload);
      toast.success(`${ext.tld} pricing updated. Live on the website now`);
      await afterChange();
    } catch (err) {
      toast.error(getErrorMessage(err));
      throw err;
    }
  };

  const create = async (payload) => {
    const created = await adminApi.domains.create(payload);
    toast.success(`${created.tld} added to the domain store`);
    setAdding(false);
    await afterChange();
  };

  const toggle = async (ext, isActive) => {
    setToggling(ext._id);
    try {
      await adminApi.domains.toggle(ext._id, isActive);
      toast.success(`${ext.tld} ${isActive ? 'is now on sale' : 'removed from the store'}`);
      await afterChange();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setToggling(null);
    }
  };

  const remove = async () => {
    try {
      await adminApi.domains.remove(deleting._id);
      toast.success(`${deleting.tld} deleted`);
      setDeleting(null);
      await afterChange();
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err));
      return false;
    }
  };

  const active = exts.filter((e) => e.isActive).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Domain Pricing Manager"
        subtitle="Edit prices inline and click Save on the row. Changes go live on the domain search instantly."
        actions={!adding && <button type="button" onClick={() => setAdding(true)} className="btn-electric"><Plus className="h-4 w-4" /> Add TLD</button>}
      />

      {adding && <AddTldForm onCreate={create} onCancel={() => setAdding(false)} />}
      {error && <p className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle className="h-4 w-4" /> {error}</p>}

      <section className="card overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-electric-600"><Spinner /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">TLD</th>
                  <th className="px-2 py-3">Register (PKR)</th>
                  <th className="px-2 py-3">Original</th>
                  <th className="px-2 py-3">Renewal</th>
                  <th className="px-2 py-3">Cycle</th>
                  <th className="px-2 py-3">Promo badge</th>
                  <th className="px-2 py-3">Order</th>
                  <th className="px-3 py-3">Active</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {exts.map((ext) => (
                  <DomainRow key={ext._id} ext={ext} onSave={save} onToggle={toggle} onDelete={setDeleting} toggling={toggling === ext._id} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Live preview of the hero TLD strip */}
      <section className="overflow-hidden rounded-2xl bg-navy-900 p-6">
        <p className="mb-4 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400"><Eye className="h-4 w-4" /> Live preview: homepage price strip</p>
        {active.length ? (
          <div className="flex flex-wrap gap-2.5">
            {active.map((ext) => (
              <span key={ext._id} className="flex items-baseline gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm">
                <span className="font-bold text-white">{ext.tld}</span>
                {ext.originalPricePKR > ext.registerPricePKR && <span className="text-xs text-slate-500 line-through">{formatPKR(ext.originalPricePKR)}</span>}
                <span className="font-semibold text-brand-400">{formatPKR(ext.registerPricePKR)}</span>
                <span className="text-xs text-slate-400">/{billingYearsLabel(ext.billingCycleYears)}</span>
              </span>
            ))}
          </div>
        ) : (
          <p className="flex items-center gap-2 text-sm text-amber-300"><Globe className="h-4 w-4" /> No active extensions. The website will fall back to its built-in default price list.</p>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Delete ${deleting?.tld}?`}
        tone="danger"
        confirmLabel="Delete extension"
        message={<>No domains are registered with <strong>{deleting?.tld}</strong>, so it can be removed safely. To pause sales temporarily, deactivate it instead.</>}
        onConfirm={remove}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
