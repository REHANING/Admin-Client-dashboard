import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cookie, Settings2, ShieldCheck, X, Lock } from 'lucide-react';
import { useConsent, CATEGORIES } from '../../context/ConsentContext';
import Toggle from '../dashboard/ui/Toggle';

/** Granular preferences dialog (opened from the banner or "Cookie settings"). */
function PreferencesModal() {
  const { prefsOpen, closePreferences, categories, savePreferences, acceptAll, rejectAll, consentRecord } = useConsent();
  const [draft, setDraft] = useState(categories);

  useEffect(() => {
    if (prefsOpen) setDraft(categories);
  }, [prefsOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!prefsOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && consentRecord && closePreferences();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prefsOpen, consentRecord, closePreferences]);

  if (!prefsOpen) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="cookie-prefs-title">
      <div className="absolute inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => consentRecord && closePreferences()} />
      <div className="relative w-full max-w-lg animate-scale-in overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="cookie-prefs-title" className="flex items-center gap-2 text-lg font-bold"><Settings2 className="h-5 w-5 text-brand-600" /> Cookie preferences</h2>
          {consentRecord && (
            <button type="button" onClick={closePreferences} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Close"><X className="h-5 w-5" /></button>
          )}
        </div>
        <div className="max-h-[60vh] space-y-3 overflow-y-auto px-6 py-5">
          <p className="text-sm text-slate-600">
            Choose which optional cookies and similar technologies we may use. You can change this any time from “Cookie settings” in the footer.
            See our <Link to="/cookie-policy" onClick={closePreferences} className="font-semibold text-brand-600 hover:underline">Cookie Policy</Link>.
          </p>
          {CATEGORIES.map((c) => (
            <div key={c.key} className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 p-4">
              <div>
                <p className="flex items-center gap-1.5 text-sm font-semibold text-navy-900">
                  {c.label} {c.locked && <span className="badge bg-slate-100 text-slate-600"><Lock className="h-3 w-3" /> Always on</span>}
                </p>
                <p className="mt-1 text-xs text-slate-500">{c.description}</p>
              </div>
              <Toggle
                checked={c.locked ? true : Boolean(draft[c.key])}
                disabled={c.locked}
                onChange={(v) => setDraft((d) => ({ ...d, [c.key]: v }))}
                label={`${c.label} cookies`}
              />
            </div>
          ))}
          {consentRecord && (
            <p className="text-xs text-slate-400">
              Consent ID <span className="font-mono">{consentRecord.id.slice(0, 8)}</span> · saved {new Date(consentRecord.timestamp).toLocaleString('en-GB')} · policy v{consentRecord.version}
            </p>
          )}
        </div>
        <div className="grid gap-2 border-t border-slate-200 bg-slate-50 px-6 py-4 sm:grid-cols-3">
          <button type="button" onClick={rejectAll} className="btn-outline">Reject all</button>
          <button type="button" onClick={() => savePreferences(draft)} className="btn-outline">Save choices</button>
          <button type="button" onClick={acceptAll} className="btn-dark">Accept all</button>
        </div>
      </div>
    </div>
  );
}

/**
 * First-visit consent banner. Reject and Accept have equal weight (same size,
 * same style family). No pre-ticked boxes, and it doesn't block reading the
 * legal pages.
 */
export default function CookieBanner() {
  const { needsChoice, acceptAll, rejectAll, openPreferences, prefsOpen } = useConsent();

  return (
    <>
      {needsChoice && !prefsOpen && (
        <section
          className="fixed inset-x-0 bottom-0 z-[65] p-3 sm:p-4"
          role="region"
          aria-label="Cookie consent"
          data-testid="cookie-banner"
        >
          <div className="mx-auto max-w-5xl animate-fade-in-up rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_-8px_40px_rgba(15,23,42,0.18)] sm:p-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
              <div className="flex flex-1 gap-4">
                <span className="hidden h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 sm:grid"><Cookie className="h-6 w-6" /></span>
                <div>
                  <h2 className="text-base font-bold">We value your privacy</h2>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">
                    We use strictly necessary cookies and local storage to run this site (login, checkout). With your permission we’d also like to use
                    optional cookies for preferences, analytics and marketing. Nothing optional is used until you choose. Read our{' '}
                    <Link to="/privacy-policy" className="font-semibold text-brand-600 hover:underline">Privacy Policy</Link> and{' '}
                    <Link to="/cookie-policy" className="font-semibold text-brand-600 hover:underline">Cookie Policy</Link>.
                  </p>
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-400"><ShieldCheck className="h-3.5 w-3.5" /> GDPR & PECA-aware: you can change or withdraw consent any time.</p>
                </div>
              </div>
              <div className="grid shrink-0 gap-2 sm:grid-cols-3 lg:w-[420px]">
                <button type="button" onClick={openPreferences} className="btn-outline px-3">Customize</button>
                <button type="button" onClick={rejectAll} className="btn-dark px-3">Reject all</button>
                <button type="button" onClick={acceptAll} className="btn-dark px-3">Accept all</button>
              </div>
            </div>
          </div>
        </section>
      )}
      <PreferencesModal />
    </>
  );
}
