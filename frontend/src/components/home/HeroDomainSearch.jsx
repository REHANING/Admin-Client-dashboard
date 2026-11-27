import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, CheckCircle2, XCircle, ShoppingCart, Sparkles, ShieldCheck, Headphones, Zap, RotateCcw, AlertCircle } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { useCheckout } from '../../context/CheckoutContext';
import { publicApi } from '../../api/services';
import { getErrorMessage } from '../../api/axiosClient';
import { asNumber, asString, billingYearsLabel, formatPKR } from '../../utils/format';
import Spinner from '../ui/Spinner';

function DomainResultRow({ result, highlight = false, onRegister }) {
  const { domain, available, registerPricePKR, originalPricePKR, billingCycleYears, promoBadge } = result;
  return (
    <li
      className={`flex flex-col gap-3 rounded-xl border px-4 py-3 transition sm:flex-row sm:items-center sm:justify-between ${
        highlight
          ? available
            ? 'border-brand-500 bg-brand-50/60 ring-1 ring-brand-500'
            : 'border-red-200 bg-red-50/60'
          : 'border-slate-200 bg-white hover:border-slate-300'
      }`}
    >
      <div className="flex min-w-0 items-center gap-3">
        {available ? (
          <CheckCircle2 className="h-5 w-5 shrink-0 text-brand-500" />
        ) : (
          <XCircle className="h-5 w-5 shrink-0 text-red-500" />
        )}
        <span className={`truncate font-semibold ${available ? 'text-navy-900' : 'text-slate-400 line-through'}`}>{domain}</span>
        {available ? (
          <span className="badge bg-brand-100 text-brand-700">Available!</span>
        ) : (
          <span className="badge bg-red-100 text-red-600">Taken</span>
        )}
        {available && promoBadge && <span className="badge hidden bg-electric-50 text-electric-700 md:inline-flex">{promoBadge}</span>}
      </div>

      {available && (
        <div className="flex items-center justify-between gap-4 sm:justify-end">
          <div className="text-right leading-tight">
            {originalPricePKR > registerPricePKR && (
              <span className="block text-xs text-slate-400 line-through">{formatPKR(originalPricePKR)}</span>
            )}
            <span className="font-bold text-navy-900">{formatPKR(registerPricePKR)}</span>
            <span className="text-xs text-slate-500">/{billingYearsLabel(billingCycleYears)}</span>
          </div>
          <button type="button" onClick={() => onRegister(result)} className="btn-primary px-4 py-2">
            <ShoppingCart className="h-4 w-4" /> Register
          </button>
        </div>
      )}
    </li>
  );
}

export default function HeroDomainSearch() {
  const { config, domains } = useSite();
  const { openCheckout } = useCheckout();
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('idle'); // idle | loading | done | error
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const search = async (raw = query) => {
    const q = raw.trim();
    if (!q) {
      inputRef.current?.focus();
      return;
    }
    setStatus('loading');
    setError('');
    try {
      setResult(await publicApi.checkDomain(q));
      setStatus('done');
    } catch (err) {
      setError(getErrorMessage(err));
      setStatus('error');
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    search();
  };

  const pickTld = (tld) => {
    const sld = query.trim().toLowerCase().split('.')[0].replace(/[^a-z0-9-]/g, '');
    if (sld) {
      const next = `${sld}${tld}`;
      setQuery(next);
      search(next);
    } else {
      setQuery(tld);
      inputRef.current?.focus();
      setTimeout(() => inputRef.current?.setSelectionRange(0, 0), 0);
    }
  };

  const register = (domainResult) => openCheckout({ type: 'domain', domain: domainResult });

  // Results: exact match first, then the other TLDs.
  const others = result ? result.results.filter((r) => r.domain !== result.exactMatch?.domain) : [];
  const uptime = asString(config.uptimeGuarantee, '99.9%');
  const moneyBack = asNumber(config.moneyBackDays, 30);

  return (
    <section id="domains" className="relative overflow-hidden bg-navy-900 pb-20 pt-16 sm:pt-20">
      {/* Background decoration */}
      <div className="pointer-events-none absolute inset-0 bg-hero-grid bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-brand-500/20 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 right-0 h-[360px] w-[520px] rounded-full bg-electric-600/20 blur-[120px]" />

      <div className="container-page relative">
        <div className="mx-auto max-w-4xl text-center">
          {config.promoBannerActive !== false && asString(config.promoBannerText) && (
            <Link
              to={asString(config.promoBannerLink, '/#pricing')}
              className="inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-4 py-1.5 text-sm font-medium text-brand-400 hover:bg-brand-500/20"
            >
              <Sparkles className="h-4 w-4" />
              {asString(config.promoBannerText).replace(/^[^\w\s]*\s*/u, '').slice(0, 90)}
            </Link>
          )}

          <h1 className="mt-6 text-4xl font-extrabold leading-[1.1] text-white sm:text-5xl lg:text-6xl">
            {asString(config.heroTitle, 'Fast, Secure & Reliable Web Hosting in Pakistan')}
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-300">
            {asString(config.heroSubtitle)}
          </p>
        </div>

        {/* Search box */}
        <form onSubmit={onSubmit} className="mx-auto mt-10 max-w-3xl" role="search">
          <div className="flex flex-col gap-2 rounded-2xl bg-white p-2 shadow-2xl shadow-black/30 sm:flex-row">
            <div className="flex flex-1 items-center gap-3 px-3">
              <Search className="h-5 w-5 shrink-0 text-slate-400" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Find your perfect domain, e.g. mybusiness.pk"
                className="w-full bg-transparent py-3 text-base text-navy-900 placeholder-slate-400 focus:outline-none"
                aria-label="Domain name"
                autoComplete="off"
                spellCheck="false"
              />
            </div>
            <button type="submit" className="btn-primary px-8 py-3.5 text-base" disabled={status === 'loading'}>
              {status === 'loading' ? <Spinner className="h-5 w-5" /> : <Search className="h-5 w-5" />}
              Search Domain
            </button>
          </div>

          {/* TLD pricing pills */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {domains.map((ext) => (
              <button
                key={ext._id || ext.tld}
                type="button"
                onClick={() => pickTld(ext.tld)}
                className="group flex items-baseline gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm backdrop-blur transition hover:border-brand-500/60 hover:bg-white/10"
              >
                <span className="font-bold text-white">{ext.tld}</span>
                {ext.originalPricePKR > ext.registerPricePKR && (
                  <span className="text-xs text-slate-500 line-through">{formatPKR(ext.originalPricePKR)}</span>
                )}
                <span className="font-semibold text-brand-400">{formatPKR(ext.registerPricePKR)}</span>
                <span className="text-xs text-slate-400">/{billingYearsLabel(ext.billingCycleYears)}</span>
              </button>
            ))}
          </div>
        </form>

        {/* Results */}
        <div className="mx-auto mt-8 max-w-3xl" aria-live="polite">
          {status === 'error' && (
            <div className="flex items-start gap-3 rounded-xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-200">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {status === 'done' && result && (
            <div className="animate-fade-in-up rounded-2xl bg-white p-4 shadow-2xl shadow-black/30 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-bold">
                  Results for “<span className="text-brand-600">{result.query}</span>”
                </h2>
                <button type="button" onClick={() => { setStatus('idle'); setResult(null); setQuery(''); }} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy-900">
                  <RotateCcw className="h-4 w-4" /> Clear
                </button>
              </div>

              <ul className="space-y-2.5">
                {result.exactMatch && <DomainResultRow result={result.exactMatch} highlight onRegister={register} />}
                {others.map((r) => (
                  <DomainResultRow key={r.domain} result={r} onRegister={register} />
                ))}
              </ul>

              {result.suggestions?.length > 0 && (
                <div className="mt-6">
                  <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">You might also like</h3>
                  <ul className="grid gap-2.5 sm:grid-cols-2">
                    {result.suggestions.map((s) => (
                      <li key={s.domain} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-4 py-2.5">
                        <span className="truncate text-sm font-semibold text-navy-900">{s.domain}</span>
                        <button type="button" onClick={() => register(s)} className="shrink-0 text-sm font-semibold text-brand-600 hover:text-brand-700">
                          {formatPKR(s.registerPricePKR)} →
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Trust strip */}
        <ul className="mx-auto mt-10 flex max-w-4xl flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm text-slate-300">
          <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-brand-500" /> Free SSL on every plan</li>
          <li className="flex items-center gap-2"><Zap className="h-4 w-4 text-brand-500" /> {uptime} uptime guarantee</li>
          <li className="flex items-center gap-2"><RotateCcw className="h-4 w-4 text-brand-500" /> {moneyBack}-day money-back</li>
          <li className="flex items-center gap-2"><Headphones className="h-4 w-4 text-brand-500" /> 24/7 local support</li>
        </ul>
      </div>
    </section>
  );
}
