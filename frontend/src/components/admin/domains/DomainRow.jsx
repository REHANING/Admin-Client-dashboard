import { useEffect, useState } from 'react';
import { Save, Undo2, Trash2, Users } from 'lucide-react';
import Toggle from '../../dashboard/ui/Toggle';
import Spinner from '../../ui/Spinner';
import { billingYearsLabel, formatPKR } from '../../../utils/format';

const str = (v) => (v === null || v === undefined ? '' : String(v));

export const toDraft = (ext = {}) => ({
  tld: ext.tld || '',
  registerPricePKR: str(ext.registerPricePKR),
  renewPricePKR: str(ext.renewPricePKR),
  originalPricePKR: str(ext.originalPricePKR),
  billingCycleYears: String(ext.billingCycleYears || 1),
  promoBadge: ext.promoBadge || '',
  sortOrder: str(ext.sortOrder ?? 0),
});

export const normalizeTld = (v) => {
  const t = v.trim().toLowerCase().replace(/\s/g, '');
  return t ? (t.startsWith('.') ? t : `.${t}`) : '';
};

/** Validation mirroring the backend + storefront safety. */
export const validateDraft = (d, { requireTld = false } = {}) => {
  const e = {};
  if (requireTld && !/^\.[a-z]{2,}(\.[a-z]{2,})?$/.test(normalizeTld(d.tld))) e.tld = 'Like .io or .co.pk';
  const reg = Number(d.registerPricePKR);
  if (d.registerPricePKR === '' || !(reg > 0) || reg > 1000000) e.registerPricePKR = 'Price above Rs 0';
  if (d.renewPricePKR !== '' && !(Number(d.renewPricePKR) > 0)) e.renewPricePKR = '> 0 or empty';
  if (d.originalPricePKR !== '' && !(Number(d.originalPricePKR) > reg)) e.originalPricePKR = 'Must exceed register price';
  if (!['1', '2'].includes(String(d.billingCycleYears))) e.billingCycleYears = '1 or 2';
  if (d.promoBadge.length > 60) e.promoBadge = 'Max 60 chars';
  if (!Number.isInteger(Number(d.sortOrder))) e.sortOrder = 'Whole number';
  return e;
};

export const draftToPayload = (d, { includeTld = false } = {}) => ({
  ...(includeTld ? { tld: normalizeTld(d.tld) } : {}),
  registerPricePKR: Number(d.registerPricePKR),
  renewPricePKR: d.renewPricePKR === '' ? null : Number(d.renewPricePKR),
  originalPricePKR: d.originalPricePKR === '' ? null : Number(d.originalPricePKR),
  billingCycleYears: Number(d.billingCycleYears),
  promoBadge: d.promoBadge.trim(),
  sortOrder: parseInt(d.sortOrder, 10),
});

const cell = (err) => `input px-2.5 py-1.5 text-sm ${err ? 'input-error' : ''}`;

/** One editable TLD row. Edits are local until "Save". */
export default function DomainRow({ ext, onSave, onToggle, onDelete, toggling }) {
  const [draft, setDraft] = useState(() => toDraft(ext));
  const [saving, setSaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  useEffect(() => {
    setDraft(toDraft(ext));
    setShowErrors(false);
  }, [ext]);

  const original = toDraft(ext);
  const dirty = JSON.stringify(draft) !== JSON.stringify(original);
  const errors = validateDraft(draft);
  const visibleErrors = showErrors ? errors : {};
  const set = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));

  const save = async () => {
    setShowErrors(true);
    if (Object.keys(errors).length) return;
    setSaving(true);
    try {
      await onSave(ext, draftToPayload(draft));
    } finally {
      setSaving(false);
    }
  };

  return (
    <tr className={`align-top transition ${dirty ? 'bg-amber-50/50' : 'hover:bg-slate-50/60'} ${ext.isActive ? '' : 'opacity-60'}`}>
      <td className="px-4 py-3">
        <p className="font-mono text-base font-bold text-navy-900">{ext.tld}</p>
        <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400" title="Registered domains using this extension"><Users className="h-3 w-3" /> {ext.subscriberCount ?? 0}</p>
      </td>
      <td className="px-2 py-3">
        <input type="number" min="1" value={draft.registerPricePKR} onChange={set('registerPricePKR')} className={cell(visibleErrors.registerPricePKR)} aria-label={`${ext.tld} register price`} />
        {visibleErrors.registerPricePKR && <p className="mt-1 text-[11px] text-red-600">{visibleErrors.registerPricePKR}</p>}
      </td>
      <td className="px-2 py-3">
        <input type="number" min="0" value={draft.originalPricePKR} onChange={set('originalPricePKR')} placeholder="—" className={cell(visibleErrors.originalPricePKR)} aria-label={`${ext.tld} original price`} />
        {visibleErrors.originalPricePKR && <p className="mt-1 text-[11px] text-red-600">{visibleErrors.originalPricePKR}</p>}
      </td>
      <td className="px-2 py-3">
        <input type="number" min="0" value={draft.renewPricePKR} onChange={set('renewPricePKR')} placeholder="—" className={cell(visibleErrors.renewPricePKR)} aria-label={`${ext.tld} renewal price`} />
        {visibleErrors.renewPricePKR && <p className="mt-1 text-[11px] text-red-600">{visibleErrors.renewPricePKR}</p>}
      </td>
      <td className="px-2 py-3">
        <select value={draft.billingCycleYears} onChange={set('billingCycleYears')} className={cell()} aria-label={`${ext.tld} billing cycle`}>
          <option value="1">1 year</option>
          <option value="2">2 years</option>
        </select>
      </td>
      <td className="px-2 py-3">
        <input value={draft.promoBadge} onChange={set('promoBadge')} maxLength={60} placeholder="None" className={cell(visibleErrors.promoBadge)} aria-label={`${ext.tld} promo badge`} />
      </td>
      <td className="px-2 py-3">
        <input type="number" value={draft.sortOrder} onChange={set('sortOrder')} className={`${cell(visibleErrors.sortOrder)} w-16`} aria-label={`${ext.tld} sort order`} />
      </td>
      <td className="px-3 py-3">
        <div className="pt-1.5"><Toggle size="sm" checked={ext.isActive} loading={toggling} onChange={(v) => onToggle(ext, v)} label={`${ext.tld} active`} /></div>
      </td>
      <td className="px-4 py-3">
        <div className="flex justify-end gap-1">
          {dirty ? (
            <>
              <button type="button" onClick={save} disabled={saving} className="btn-electric px-3 py-1.5 text-xs">
                {saving ? <Spinner className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />} Save
              </button>
              <button type="button" onClick={() => { setDraft(original); setShowErrors(false); }} disabled={saving} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Discard changes" title="Discard"><Undo2 className="h-4 w-4" /></button>
            </>
          ) : (
            <span className="whitespace-nowrap pt-1.5 text-xs text-slate-500">{formatPKR(ext.registerPricePKR)}/{billingYearsLabel(ext.billingCycleYears)}</span>
          )}
          <button
            type="button"
            onClick={() => onDelete(ext)}
            disabled={ext.subscriberCount > 0}
            className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30"
            aria-label={`Delete ${ext.tld}`}
            title={ext.subscriberCount > 0 ? 'In use by registered domains. Deactivate it instead.' : 'Delete'}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </td>
    </tr>
  );
}
