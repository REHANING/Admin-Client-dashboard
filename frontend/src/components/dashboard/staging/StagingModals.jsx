import { useEffect, useState } from 'react';
import { Rocket, Trash2, RefreshCw, ArrowRight, AlertTriangle, Database, FileCode2, DatabaseBackup } from 'lucide-react';
import Modal from '../ui/Modal';
import Spinner from '../../ui/Spinner';

/** Deploy staging → production with scope + backup options. */
export function DeployModal({ env, open, onClose, onConfirm }) {
  const [scope, setScope] = useState('full');
  const [createBackup, setCreateBackup] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setScope('full');
      setCreateBackup(true);
      setSubmitting(false);
    }
  }, [open]);

  const confirm = async () => {
    setSubmitting(true);
    const ok = await onConfirm({ scope, createBackup });
    if (!ok) setSubmitting(false);
  };

  const options = [
    { key: 'full', icon: Database, title: 'Deploy Files + Database', text: 'Push code, themes, plugins, uploads and all database changes.' },
    { key: 'files', icon: FileCode2, title: 'Files Only', text: 'Push code & assets. Live orders, users and posts stay untouched.' },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      locked={submitting}
      title="Push staging to live"
      icon={Rocket}
      tone="electric"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={submitting} className="btn-outline">Cancel</button>
          <button type="button" onClick={confirm} disabled={submitting} className="btn-electric">
            {submitting ? <Spinner className="h-4 w-4" /> : <Rocket className="h-4 w-4" />} Deploy to Live
          </button>
        </>
      }
    >
      <div className="flex items-center justify-center gap-3 rounded-xl bg-slate-50 p-4 font-mono text-xs sm:text-sm">
        <span className="truncate rounded-lg bg-electric-50 px-2.5 py-1 text-electric-700">{env?.stagingDomain}</span>
        <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
        <span className="truncate rounded-lg bg-brand-50 px-2.5 py-1 text-brand-700">{env?.productionDomain}</span>
      </div>

      <fieldset className="mt-5 space-y-3">
        <legend className="label">What should be deployed?</legend>
        {options.map(({ key, icon: Icon, title, text }) => (
          <label key={key} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${scope === key ? 'border-electric-600 bg-electric-50/50 ring-1 ring-electric-600' : 'border-slate-200 hover:border-slate-300'}`}>
            <input type="radio" name="deploy-scope" value={key} checked={scope === key} onChange={() => setScope(key)} className="mt-1 accent-electric-600" />
            <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${scope === key ? 'text-electric-600' : 'text-slate-400'}`} />
            <span>
              <span className="block text-sm font-semibold text-navy-900">{title}</span>
              <span className="block text-xs text-slate-500">{text}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4">
        <input type="checkbox" checked={createBackup} onChange={(e) => setCreateBackup(e.target.checked)} className="mt-1 h-4 w-4 accent-brand-500" />
        <DatabaseBackup className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
        <span>
          <span className="block text-sm font-semibold text-navy-900">Create Pre-Deploy Backup</span>
          <span className="block text-xs text-slate-500">Snapshot the live site first so you can roll back in one click.</span>
        </span>
      </label>

      {!createBackup && (
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Without a backup, this deployment can’t be rolled back automatically.
        </p>
      )}
    </Modal>
  );
}

/** Destroy requires typing the staging domain to confirm. */
export function DestroyModal({ env, open, onClose, onConfirm }) {
  const [typed, setTyped] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setTyped('');
      setSubmitting(false);
    }
  }, [open]);

  const matches = typed.trim().toLowerCase() === env?.stagingDomain;
  const confirm = async () => {
    setSubmitting(true);
    const ok = await onConfirm();
    if (!ok) setSubmitting(false);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      locked={submitting}
      size="sm"
      title="Destroy staging environment"
      icon={Trash2}
      tone="danger"
      footer={
        <>
          <button type="button" onClick={onClose} disabled={submitting} className="btn-outline">Cancel</button>
          <button type="button" onClick={confirm} disabled={!matches || submitting} className="btn bg-red-600 text-white hover:bg-red-700">
            {submitting ? <Spinner className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />} Destroy
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-600">
        This permanently deletes the staging files, database, DNS record and SSL certificate for{' '}
        <span className="font-semibold text-navy-900">{env?.stagingDomain}</span>. Your live site is <strong>not</strong> affected.
      </p>
      <label htmlFor="destroy-confirm" className="label mt-4">
        Type <span className="font-mono text-red-600">{env?.stagingDomain}</span> to confirm
      </label>
      <input id="destroy-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} className="input font-mono" autoComplete="off" spellCheck="false" />
    </Modal>
  );
}

/** Confirm re-clone / reset (both overwrite staging). */
export function ResyncModal({ env, action, open, onClose, onConfirm }) {
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => {
    if (open) setSubmitting(false);
  }, [open]);

  const isReset = action === 'reset';
  const confirm = async () => {
    setSubmitting(true);
    const ok = await onConfirm();
    if (!ok) setSubmitting(false);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      locked={submitting}
      size="sm"
      title={isReset ? 'Reset staging environment' : 'Re-clone from live'}
      icon={RefreshCw}
      footer={
        <>
          <button type="button" onClick={onClose} disabled={submitting} className="btn-outline">Cancel</button>
          <button type="button" onClick={confirm} disabled={submitting} className="btn-primary">
            {submitting ? <Spinner className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />} {isReset ? 'Reset Staging' : 'Re-Clone Now'}
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-600">
        {isReset
          ? 'Staging will be wiped completely and rebuilt from a fresh copy of your live site.'
          : 'The latest live files and database will be synced into staging.'}{' '}
        Any unsaved changes on <span className="font-semibold text-navy-900">{env?.stagingDomain}</span> will be overwritten.
      </p>
      <p className="mt-3 flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" /> Customer data is sanitized automatically (emails anonymised, payments disabled).
      </p>
    </Modal>
  );
}
