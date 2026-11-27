import { useEffect, useMemo, useState } from 'react';
import { Package, Plus, Trash2, ArrowUp, ArrowDown, Eye, AlertCircle, Save } from 'lucide-react';
import Modal from '../../dashboard/ui/Modal';
import Toggle from '../../dashboard/ui/Toggle';
import Field from '../ui/Field';
import Spinner from '../../ui/Spinner';
import PlanCard from '../../home/PlanCard';
import { CATEGORIES, emptyForm, planToForm, validatePlanForm, formToPayload, formToPreview, serverErrorsToForm } from './planForm';
import { getErrorMessage, getFieldErrors } from '../../../api/axiosClient';

function LimitInput({ id, label, value, unlimited, onValue, onUnlimited, error, unit, unlimitedLabel = 'Unlimited' }) {
  return (
    <Field label={label} htmlFor={id} error={error}>
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <input
            id={id}
            type="number"
            min="0"
            value={unlimited ? '' : value}
            disabled={unlimited}
            onChange={(e) => onValue(e.target.value)}
            placeholder={unlimited ? unlimitedLabel : ''}
            className={`input py-2 pr-12 ${error ? 'input-error' : ''} disabled:bg-slate-50`}
          />
          {unit && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">{unit}</span>}
        </div>
        <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-xs text-slate-600">
          <input type="checkbox" checked={unlimited} onChange={(e) => onUnlimited(e.target.checked)} className="h-4 w-4 accent-electric-600" />
          {unlimitedLabel}
        </label>
      </div>
    </Field>
  );
}

/**
 * Create / edit / duplicate a hosting plan.
 * Props: open, plan (null = create), duplicateFrom, onClose, onSave(payload, id?) → Promise
 */
export default function PlanFormModal({ open, plan, duplicateFrom, onClose, onSave }) {
  const [form, setForm] = useState(emptyForm);
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [previewBilling, setPreviewBilling] = useState('yearly');

  useEffect(() => {
    if (!open) return;
    if (plan) setForm(planToForm(plan));
    else if (duplicateFrom) setForm({ ...planToForm(duplicateFrom), name: `${duplicateFrom.name} (Copy)`.slice(0, 80), isActive: false, isPopular: false });
    else setForm(emptyForm());
    setSubmitted(false);
    setServerErrors({});
    setFormError('');
    setSaving(false);
  }, [open, plan, duplicateFrom]);

  const clientErrors = useMemo(() => validatePlanForm(form), [form]);
  const errors = submitted ? { ...serverErrors, ...clientErrors } : serverErrors;
  const preview = useMemo(() => formToPreview(form), [form]);

  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setServerErrors((s) => ({ ...s, [key]: undefined }));
  };
  const onInput = (key) => (e) => set(key)(e.target.value);

  const setFeature = (i, value) => setForm((f) => ({ ...f, features: f.features.map((x, j) => (j === i ? value : x)) }));
  const addFeature = () => setForm((f) => ({ ...f, features: [...f.features, ''] }));
  const removeFeature = (i) => setForm((f) => ({ ...f, features: f.features.length > 1 ? f.features.filter((_, j) => j !== i) : [''] }));
  const moveFeature = (i, dir) =>
    setForm((f) => {
      const next = [...f.features];
      const j = i + dir;
      if (j < 0 || j >= next.length) return f;
      [next[i], next[j]] = [next[j], next[i]];
      return { ...f, features: next };
    });

  const submit = async () => {
    setSubmitted(true);
    setFormError('');
    if (Object.keys(clientErrors).length) {
      setFormError('Please fix the highlighted fields. Nothing has been saved.');
      return;
    }
    setSaving(true);
    try {
      await onSave(formToPayload(form), plan?._id);
    } catch (err) {
      setServerErrors(serverErrorsToForm(getFieldErrors(err)));
      setFormError(getErrorMessage(err, 'Could not save the plan.'));
      setSaving(false);
    }
  };

  const isEdit = Boolean(plan);
  const errorCount = Object.values(errors).filter(Boolean).length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      locked={saving}
      size="xl"
      icon={Package}
      tone="electric"
      title={isEdit ? `Edit plan: ${plan.name}` : duplicateFrom ? 'Duplicate plan' : 'Add new hosting plan'}
      footer={
        <>
          {submitted && errorCount > 0 && <span className="mr-auto flex items-center gap-1.5 text-sm text-red-600"><AlertCircle className="h-4 w-4" /> {errorCount} field(s) need attention</span>}
          <button type="button" onClick={onClose} disabled={saving} className="btn-outline">Cancel</button>
          <button type="button" onClick={submit} disabled={saving} className="btn-electric">
            {saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} {isEdit ? 'Save changes' : 'Create plan'}
          </button>
        </>
      }
    >
      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="space-y-7">
          {formError && <p className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {formError}</p>}
          {isEdit && plan.subscriberCount > 0 && (
            <p className="rounded-xl border border-electric-600/20 bg-electric-50 px-4 py-3 text-xs text-electric-700">
              {plan.subscriberCount} existing subscription(s) keep the price & specs they purchased. Your changes apply to new orders only.
            </p>
          )}

          <fieldset className="space-y-4">
            <legend className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-500">Basics</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Plan name *" htmlFor="pf-name" error={errors.name}>
                <input id="pf-name" value={form.name} onChange={onInput('name')} maxLength={80} className={`input py-2 ${errors.name ? 'input-error' : ''}`} placeholder="e.g. Business Hosting" />
              </Field>
              <Field label="Category *" htmlFor="pf-category" error={errors.category}>
                <select id="pf-category" value={form.category} onChange={onInput('category')} className="input py-2">
                  {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Tagline" htmlFor="pf-tagline" error={errors.tagline} hint={`${form.tagline.length}/160`}>
              <input id="pf-tagline" value={form.tagline} onChange={onInput('tagline')} maxLength={160} className="input py-2" placeholder="Short sales line shown under the name" />
            </Field>
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-500">Pricing (PKR)</legend>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Monthly price *" htmlFor="pf-monthly" error={errors.monthlyPricePKR}>
                <input id="pf-monthly" type="number" min="1" value={form.monthlyPricePKR} onChange={onInput('monthlyPricePKR')} className={`input py-2 ${errors.monthlyPricePKR ? 'input-error' : ''}`} />
              </Field>
              <Field label="Yearly price *" htmlFor="pf-yearly" error={errors.yearlyPricePKR}>
                <input id="pf-yearly" type="number" min="1" value={form.yearlyPricePKR} onChange={onInput('yearlyPricePKR')} className={`input py-2 ${errors.yearlyPricePKR ? 'input-error' : ''}`} />
              </Field>
              <Field label="Original (“was”) price" htmlFor="pf-original" error={errors.originalPricePKR} hint="Shown struck-through">
                <input id="pf-original" type="number" min="0" value={form.originalPricePKR} onChange={onInput('originalPricePKR')} className={`input py-2 ${errors.originalPricePKR ? 'input-error' : ''}`} placeholder="Optional" />
              </Field>
            </div>
            <Field label="Discount badge" htmlFor="pf-badge" error={errors.discountBadge} hint="e.g. Black Friday · 40% off (shown on yearly view)">
              <input id="pf-badge" value={form.discountBadge} onChange={onInput('discountBadge')} maxLength={60} className="input py-2" />
            </Field>
            {(() => {
              // Keep the badge honest: flag when its % no longer matches the real discount.
              const y = Number(form.yearlyPricePKR);
              const o = Number(form.originalPricePKR);
              if (!(y > 0) || !(o > y)) return null;
              const pct = Math.round(((o - y) / o) * 100);
              const badgePct = /(\d+)\s*%/.exec(form.discountBadge)?.[1];
              const mismatch = badgePct && Number(badgePct) !== pct;
              return (
                <p className={`-mt-2 flex flex-wrap items-center gap-2 text-xs ${mismatch ? 'text-amber-700' : 'text-slate-500'}`}>
                  Actual yearly discount: <strong>{pct}%</strong>
                  {mismatch && <span>(badge says {badgePct}%)</span>}
                  {(mismatch || !form.discountBadge) && (
                    <button
                      type="button"
                      onClick={() => set('discountBadge')(badgePct ? form.discountBadge.replace(/\d+\s*%/, `${pct}%`) : `Save ${pct}%`)}
                      className="font-semibold text-electric-600 hover:text-electric-700"
                    >
                      {badgePct ? `Update badge to ${pct}%` : `Use “Save ${pct}%”`}
                    </button>
                  )}
                </p>
              );
            })()}
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="mb-1 text-xs font-bold uppercase tracking-wider text-slate-500">Resources</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <LimitInput id="pf-sites" label="Websites" value={form.websitesCount} unlimited={form.websitesUnlimited} onValue={set('websitesCount')} onUnlimited={set('websitesUnlimited')} error={errors.websitesCount} />
              <LimitInput id="pf-storage" label="NVMe SSD storage" unit="GB" value={form.storageSSD} unlimited={form.storageUnlimited} onValue={set('storageSSD')} onUnlimited={set('storageUnlimited')} error={errors.storageSSD} />
              <LimitInput id="pf-bw" label="Bandwidth / month" unit="GB" unlimitedLabel="Unmetered" value={form.bandwidth} unlimited={form.bandwidthUnlimited} onValue={set('bandwidth')} onUnlimited={set('bandwidthUnlimited')} error={errors.bandwidth} />
              <LimitInput id="pf-email" label="Email accounts" value={form.emailAccounts} unlimited={form.emailUnlimited} onValue={set('emailAccounts')} onUnlimited={set('emailUnlimited')} error={errors.emailAccounts} />
              <Field label="Backup retention" htmlFor="pf-backup" error={errors.backupRetentionDays}>
                <div className="relative">
                  <input id="pf-backup" type="number" min="0" max="365" value={form.backupRetentionDays} onChange={onInput('backupRetentionDays')} className={`input py-2 pr-14 ${errors.backupRetentionDays ? 'input-error' : ''}`} />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">days</span>
                </div>
              </Field>
              <div className="flex items-end gap-6 pb-2">
                <label className="flex items-center gap-2 text-sm text-slate-700"><Toggle size="sm" checked={form.freeSSL} onChange={set('freeSSL')} label="Free SSL" /> Free SSL</label>
                <label className="flex items-center gap-2 text-sm text-slate-700"><Toggle size="sm" checked={form.freeDomain} onChange={set('freeDomain')} label="Free domain" /> Free domain</label>
              </div>
            </div>
            {form.category === 'vps' && (
              <div className="grid gap-4 rounded-xl bg-violet-50/60 p-4 sm:grid-cols-2">
                <Field label="vCPU cores *" htmlFor="pf-cpu" error={errors.cpuCores}>
                  <input id="pf-cpu" type="number" min="1" value={form.cpuCores} onChange={onInput('cpuCores')} className={`input py-2 ${errors.cpuCores ? 'input-error' : ''}`} />
                </Field>
                <Field label="RAM (GB) *" htmlFor="pf-ram" error={errors.ramGB}>
                  <input id="pf-ram" type="number" min="0.5" step="0.5" value={form.ramGB} onChange={onInput('ramGB')} className={`input py-2 ${errors.ramGB ? 'input-error' : ''}`} />
                </Field>
              </div>
            )}
          </fieldset>

          <fieldset>
            <legend className="mb-3 flex w-full items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-500">
              Features list
              <button type="button" onClick={addFeature} disabled={form.features.length >= 40} className="flex items-center gap-1 normal-case tracking-normal text-electric-600 hover:text-electric-700"><Plus className="h-3.5 w-3.5" /> Add feature</button>
            </legend>
            {errors.features && <p className="mb-2 text-xs font-medium text-red-600">{errors.features}</p>}
            <ul className="space-y-2">
              {form.features.map((feat, i) => (
                <li key={i} className="flex items-center gap-2">
                  <input value={feat} onChange={(e) => setFeature(i, e.target.value)} maxLength={120} className="input py-2" placeholder="e.g. Free SSL Certificate" aria-label={`Feature ${i + 1}`} />
                  <button type="button" onClick={() => moveFeature(i, -1)} disabled={i === 0} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-30" aria-label="Move up"><ArrowUp className="h-4 w-4" /></button>
                  <button type="button" onClick={() => moveFeature(i, 1)} disabled={i === form.features.length - 1} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-30" aria-label="Move down"><ArrowDown className="h-4 w-4" /></button>
                  <button type="button" onClick={() => removeFeature(i)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Remove feature"><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-slate-500">Empty rows are ignored. Duplicates are removed automatically.</p>
          </fieldset>

          <fieldset className="grid gap-4 sm:grid-cols-3">
            <legend className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">Visibility</legend>
            <Field label="Sort order" htmlFor="pf-sort" error={errors.sortOrder} hint="Lower numbers show first">
              <input id="pf-sort" type="number" value={form.sortOrder} onChange={onInput('sortOrder')} className="input py-2" />
            </Field>
            <div>
              <span className="mb-1.5 block text-sm font-medium text-navy-900">Store visibility</span>
              <div className="flex h-[38px] items-center gap-2 text-sm"><Toggle checked={form.isActive} onChange={set('isActive')} label="Active" /> {form.isActive ? 'Active (visible)' : 'Hidden'}</div>
            </div>
            <div>
              <span className="mb-1.5 block text-sm font-medium text-navy-900">Highlight</span>
              <div className="flex h-[38px] items-center gap-2 text-sm"><Toggle checked={form.isPopular} onChange={set('isPopular')} label="Most popular" /> “Most Popular”</div>
            </div>
          </fieldset>
        </div>

        {/* Live preview */}
        <aside className="lg:sticky lg:top-0 lg:self-start">
          <div className="mb-3 flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500"><Eye className="h-4 w-4" /> Live storefront preview</p>
            <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
              {['monthly', 'yearly'].map((b) => (
                <button key={b} type="button" onClick={() => setPreviewBilling(b)} className={`rounded-md px-2.5 py-1 capitalize ${previewBilling === b ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-500'}`}>{b}</button>
              ))}
            </div>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4 pt-6">
            <div className="pointer-events-none">
              <PlanCard plan={preview} billing={previewBilling} onOrder={() => {}} />
            </div>
          </div>
          {!form.isActive && <p className="mt-3 text-center text-xs text-amber-600">Hidden plans are not shown on the website.</p>}
        </aside>
      </div>
    </Modal>
  );
}
