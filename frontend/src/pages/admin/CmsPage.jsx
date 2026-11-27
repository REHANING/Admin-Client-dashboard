import { useCallback, useEffect, useMemo, useState } from 'react';
import { Save, Undo2, RotateCcw, AlertCircle, CheckCircle2, FileEdit } from 'lucide-react';
import PageHeader from '../../components/dashboard/ui/PageHeader';
import Toggle from '../../components/dashboard/ui/Toggle';
import Field from '../../components/admin/ui/Field';
import ConfirmDialog from '../../components/admin/ui/ConfirmDialog';
import CmsPreview from '../../components/admin/cms/CmsPreview';
import Spinner from '../../components/ui/Spinner';
import { CMS_SECTIONS, CMS_FIELDS, normalizeValue, validateCms, isoToLocalInput } from '../../components/admin/cms/cmsFields';
import { FALLBACK_CONFIG } from '../../config/fallbacks';
import { adminApi } from '../../api/services';
import { getErrorMessage, getFieldErrors } from '../../api/axiosClient';
import { useToast } from '../../context/ToastContext';
import { useSite } from '../../context/SiteContext';

/** Stored value → form value. Missing keys use the site's built-in fallback. */
const toFormValues = (stored) =>
  Object.fromEntries(
    CMS_FIELDS.map((f) => {
      const raw = stored[f.key] !== undefined && stored[f.key] !== null ? stored[f.key] : FALLBACK_CONFIG[f.key];
      if (f.type === 'boolean') return [f.key, typeof raw === 'boolean' ? raw : Boolean(raw)];
      if (f.type === 'number') return [f.key, raw === undefined || raw === null ? '' : String(raw)];
      if (f.type === 'datetime') return [f.key, isoToLocalInput(raw)];
      return [f.key, typeof raw === 'string' ? raw : ''];
    })
  );

export default function CmsPage() {
  const toast = useToast();
  const { notifySiteUpdated } = useSite();
  const [original, setOriginal] = useState(null);
  const [values, setValues] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [serverErrors, setServerErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const load = useCallback(async () => {
    try {
      const { entries } = await adminApi.siteConfig.list();
      const stored = Object.fromEntries(entries.map((e) => [e.key, e.value]));
      const form = toFormValues(stored);
      setOriginal(form);
      setValues(form);
      setLoadError('');
    } catch (err) {
      setLoadError(getErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Warn before leaving with unsaved edits.
  const dirtyKeys = useMemo(() => {
    if (!values || !original) return [];
    return CMS_FIELDS.filter((f) => JSON.stringify(normalizeValue(f, values[f.key])) !== JSON.stringify(normalizeValue(f, original[f.key]))).map((f) => f.key);
  }, [values, original]);

  useEffect(() => {
    if (!dirtyKeys.length) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirtyKeys.length]);

  const clientErrors = useMemo(() => (values ? validateCms(values) : {}), [values]);
  const errors = submitted ? { ...serverErrors, ...clientErrors } : serverErrors;

  const set = (key, v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setServerErrors((s) => ({ ...s, [key]: undefined }));
  };

  const save = async () => {
    setSubmitted(true);
    if (Object.keys(clientErrors).length) {
      toast.error('Please fix the highlighted fields. Nothing was saved.');
      return;
    }
    setSaving(true);
    try {
      const items = CMS_FIELDS.filter((f) => dirtyKeys.includes(f.key)).map((f) => ({ key: f.key, value: normalizeValue(f, values[f.key]) }));
      await adminApi.siteConfig.bulkUpdate(items);
      await Promise.all([load(), notifySiteUpdated()]);
      setSubmitted(false);
      toast.success(`${items.length} change${items.length === 1 ? '' : 's'} published to the live website`);
    } catch (err) {
      setServerErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err, 'Could not save content'));
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    try {
      await adminApi.siteConfig.reset();
      await Promise.all([load(), notifySiteUpdated()]);
      setServerErrors({});
      setSubmitted(false);
      toast.success('Website content restored to the default PKHosting content');
      setConfirmReset(false);
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err));
      return false;
    }
  };

  if (loadError) return <p className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle className="h-4 w-4" /> {loadError}</p>;
  if (!values) return <div className="p-16 text-center text-electric-600"><Spinner className="h-6 w-6" /></div>;

  const renderField = (f) => {
    const id = `cms-${f.key}`;
    const err = errors[f.key];
    const changed = dirtyKeys.includes(f.key);
    const label = <span className="flex items-center gap-2">{f.label}{(f.required) && <span className="text-red-500">*</span>}{changed && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" title="Unsaved change" />}</span>;

    if (f.type === 'boolean') {
      return (
        <div key={f.key} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 sm:col-span-2">
          <span className="text-sm font-medium text-navy-900">{label}</span>
          <Toggle checked={values[f.key]} onChange={(v) => set(f.key, v)} label={f.label} />
        </div>
      );
    }
    const common = { id, value: values[f.key], onChange: (e) => set(f.key, e.target.value), className: `input py-2 ${err ? 'input-error' : ''}`, placeholder: f.placeholder };
    const counter = f.max && f.type !== 'number' ? `${String(values[f.key] || '').length}/${f.max}` : f.hint;
    return (
      <Field key={f.key} label={label} htmlFor={id} error={err} hint={f.hint && f.max ? `${f.hint} · ${counter}` : counter} className={f.type === 'text' || f.key === 'heroTitle' || f.key === 'promoBannerText' || f.key === 'announcementText' ? 'sm:col-span-2' : ''}>
        {f.type === 'text' ? (
          <textarea {...common} rows={f.rows || 3} />
        ) : f.type === 'datetime' ? (
          <input {...common} type="datetime-local" />
        ) : f.type === 'number' ? (
          <input {...common} type="number" min={f.min} max={f.max} />
        ) : (
          <input {...common} type={f.type === 'email' ? 'email' : 'text'} />
        )}
      </Field>
    );
  };

  return (
    <div className="space-y-6 pb-24">
      <PageHeader
        title="Website Content (CMS)"
        subtitle="Edit homepage copy, banners and contact details safely. Preview before you publish."
        actions={<button type="button" onClick={() => setConfirmReset(true)} className="btn-outline"><RotateCcw className="h-4 w-4" /> Reset to Default PKHosting Content</button>}
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_440px]">
        <div className="space-y-6">
          {CMS_SECTIONS.map((section) => (
            <section key={section.id} className="card p-6" aria-labelledby={`sec-${section.id}`}>
              <h2 id={`sec-${section.id}`} className="text-lg font-bold">{section.title}</h2>
              <p className="mb-5 text-sm text-slate-500">{section.description}</p>
              <div className="grid gap-4 sm:grid-cols-2">{section.fields.map(renderField)}</div>
            </section>
          ))}
        </div>

        <aside className="xl:sticky xl:top-24 xl:self-start">
          <CmsPreview values={values} />
          <p className="mt-3 flex items-start gap-2 text-xs text-slate-500">
            <FileEdit className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Values are validated before publishing. Empty optional fields fall back to safe defaults on the website, so a section can never break.
          </p>
        </aside>
      </div>

      {/* Sticky save bar */}
      <div className={`fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur transition-transform lg:left-72 ${dirtyKeys.length ? 'translate-y-0' : 'translate-y-full'}`} aria-hidden={!dirtyKeys.length}>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <p className="flex items-center gap-2 text-sm text-slate-600">
            {Object.keys(errors).filter((k) => errors[k]).length ? <AlertCircle className="h-4 w-4 text-red-500" /> : <CheckCircle2 className="h-4 w-4 text-amber-500" />}
            <strong>{dirtyKeys.length}</strong> unsaved change{dirtyKeys.length === 1 ? '' : 's'}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => { setValues(original); setServerErrors({}); setSubmitted(false); }} disabled={saving} className="btn-outline"><Undo2 className="h-4 w-4" /> Discard</button>
            <button type="button" onClick={save} disabled={saving} className="btn-electric">{saving ? <Spinner className="h-4 w-4" /> : <Save className="h-4 w-4" />} Publish changes</button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Reset website content?"
        tone="danger"
        confirmLabel="Reset to defaults"
        message="Hero text, promo & announcement bars, contact details and footer will be restored to the original PKHosting content. Plans and domain prices are not affected."
        onConfirm={reset}
        onClose={() => setConfirmReset(false)}
      />
    </div>
  );
}
