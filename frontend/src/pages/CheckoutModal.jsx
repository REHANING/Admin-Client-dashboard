import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X, Globe, Server, CreditCard, Smartphone, Landmark, Lock, CheckCircle2, ArrowLeft, ArrowRight,
  AlertCircle, Search, ShieldCheck, PartyPopper, LogIn,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCheckout } from '../context/CheckoutContext';
import { useSite } from '../context/SiteContext';
import { clientApi, publicApi } from '../api/services';
import { getErrorMessage } from '../api/axiosClient';
import Spinner from '../components/ui/Spinner';
import { billingYearsLabel, formatPKR, isValidDomain, normalizeDomain } from '../utils/format';

const PAYMENT_METHODS = [
  { key: 'jazzcash', label: 'JazzCash', icon: Smartphone, hint: 'Pay from your JazzCash mobile account' },
  { key: 'easypaisa', label: 'EasyPaisa', icon: Smartphone, hint: 'Pay from your EasyPaisa mobile account' },
  { key: 'card', label: 'Debit / Credit Card', icon: CreditCard, hint: 'Visa, Mastercard & UnionPay' },
  { key: 'bank', label: 'Bank Transfer', icon: Landmark, hint: 'Manual transfer, activated on confirmation' },
];

const STEPS = ['Configure', 'Payment', 'Done'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function StepIndicator({ current }) {
  return (
    <ol className="flex items-center gap-2 text-xs font-semibold">
      {STEPS.map((s, i) => (
        <li key={s} className="flex items-center gap-2">
          <span className={`grid h-6 w-6 place-items-center rounded-full ${i <= current ? 'bg-brand-500 text-white' : 'bg-slate-200 text-slate-500'}`}>
            {i < current ? <CheckCircle2 className="h-4 w-4" /> : i + 1}
          </span>
          <span className={i <= current ? 'text-navy-900' : 'text-slate-400'}>{s}</span>
          {i < STEPS.length - 1 && <span className="h-px w-6 bg-slate-200" />}
        </li>
      ))}
    </ol>
  );
}

export default function CheckoutModal({ order, onClose }) {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const { savePendingCheckout } = useCheckout();
  const { domains: extensions, plans: livePlans, loading: siteLoading } = useSite();
  const isHosting = order.type === 'hosting';
  // Always price from the latest catalog: an admin may have edited the plan
  // while this modal was open. If it was hidden, block the order with a notice.
  const livePlan = isHosting ? livePlans.find((p) => p._id === order.plan?._id) : null;
  const plan = livePlan || order.plan;
  const planUnavailable = isHosting && !siteLoading && livePlans.length > 0 && !livePlan;
  const firstInput = useRef(null);

  const [step, setStep] = useState('configure'); // configure | payment | processing | success
  const [domainName, setDomainName] = useState(order.domainName || (isHosting ? '' : order.domain?.domain) || '');
  const [billingCycle, setBillingCycle] = useState(order.billingCycle || 'yearly');
  const [addDomain, setAddDomain] = useState(Boolean(order.addDomain));
  const [domainCheck, setDomainCheck] = useState({ status: 'idle', result: null }); // for "also register"
  const [method, setMethod] = useState('jazzcash');
  const [pay, setPay] = useState({ mobile: '', cardNumber: '', expiry: '', cvc: '', cardName: '' });
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');

  // Lock page scroll while the modal is mounted.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    firstInput.current?.focus();
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Close on Escape (except mid-payment).
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && step !== 'processing' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, step]);

  const normalized = normalizeDomain(domainName);
  const domainValid = isValidDomain(normalized);

  // Domain registration add-on (hosting orders only).
  const domainAddon = isHosting && addDomain && domainCheck.result?.available ? domainCheck.result : null;

  const lines = useMemo(() => {
    const items = [];
    if (isHosting) {
      const price = billingCycle === 'yearly' ? plan.yearlyPricePKR : plan.monthlyPricePKR;
      items.push({ label: `${plan.name} (${billingCycle === 'yearly' ? '1 year' : '1 month'})`, amount: price, original: billingCycle === 'yearly' ? plan.originalPricePKR : null });
      if (domainAddon) items.push({ label: `Domain registration: ${domainAddon.domain} (${billingYearsLabel(domainAddon.billingCycleYears)})`, amount: domainAddon.registerPricePKR });
    } else {
      const d = order.domain;
      items.push({ label: `${d.domain} registration (${Number(d.billingCycleYears) === 2 ? '2 years' : '1 year'})`, amount: d.registerPricePKR, original: d.originalPricePKR });
    }
    return items;
  }, [isHosting, plan, billingCycle, domainAddon, order.domain]);
  const total = lines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0);

  // Check whether the hosting domain can also be registered with us.
  const checkAddonDomain = async () => {
    if (!domainValid) return;
    const supported = extensions.some((e) => normalized.endsWith(e.tld));
    if (!supported) {
      setDomainCheck({ status: 'unsupported', result: null });
      return;
    }
    setDomainCheck({ status: 'loading', result: null });
    try {
      const data = await publicApi.checkDomain(normalized);
      setDomainCheck({ status: 'done', result: data.exactMatch });
      if (!data.exactMatch?.available) setAddDomain(false);
    } catch {
      setDomainCheck({ status: 'error', result: null });
    }
  };

  const goToPayment = () => {
    setError('');
    if (!domainValid) {
      setError('Please enter a valid domain name, e.g. mybusiness.pk');
      return;
    }
    if (!isAuthenticated) {
      savePendingCheckout({ ...order, domainName: normalized, billingCycle, addDomain });
      onClose();
      navigate('/login');
      return;
    }
    setStep('payment');
  };

  const validatePayment = () => {
    if (method === 'jazzcash' || method === 'easypaisa') {
      if (!/^03\d{2}-?\d{7}$/.test(pay.mobile.trim())) return 'Enter a valid mobile number, e.g. 0300-1234567';
    }
    if (method === 'card') {
      if (!pay.cardName.trim()) return 'Enter the name on the card';
      if (!/^\d{16}$/.test(pay.cardNumber.replace(/\s/g, ''))) return 'Enter a valid 16-digit card number';
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(pay.expiry)) return 'Expiry must be in MM/YY format';
      if (!/^\d{3,4}$/.test(pay.cvc)) return 'Enter a valid CVC';
    }
    return '';
  };

  const submitPayment = async (e) => {
    e.preventDefault();
    const payError = validatePayment();
    if (payError) {
      setError(payError);
      return;
    }
    setError('');
    setStep('processing');
    await sleep(1600); // simulated payment gateway round-trip

    try {
      if (isHosting) {
        await clientApi.purchase({ type: 'hosting', planId: plan._id, domainName: normalized, billingCycle });
        if (domainAddon) {
          try {
            await clientApi.purchase({ type: 'domain', domainName: domainAddon.domain });
          } catch (err) {
            setWarning(`Hosting is active, but the domain could not be registered: ${getErrorMessage(err)}`);
          }
        }
      } else {
        await clientApi.purchase({ type: 'domain', domainName: normalized });
      }
      setStep('success');
    } catch (err) {
      setError(getErrorMessage(err, 'Payment could not be completed.'));
      setStep(err?.response?.status === 409 || err?.response?.status === 422 ? 'configure' : 'payment');
    }
  };

  const finish = () => {
    onClose();
    navigate('/dashboard');
  };

  const stepIndex = step === 'configure' ? 0 : step === 'success' ? 2 : 1;
  const setPayField = (k) => (e) => setPay((p) => ({ ...p, [k]: e.target.value }));

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="checkout-title">
      <div className="absolute inset-0 bg-navy-950/70 backdrop-blur-sm" onClick={() => step !== 'processing' && onClose()} />

      <div className="relative flex max-h-[95vh] w-full max-w-4xl animate-scale-in flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
              {isHosting ? <Server className="h-5 w-5" /> : <Globe className="h-5 w-5" />}
            </span>
            <div>
              <h2 id="checkout-title" className="text-lg font-bold">{isHosting ? plan.name : 'Domain Registration'}</h2>
              <div className="hidden sm:block"><StepIndicator current={stepIndex} /></div>
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={step === 'processing'} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-navy-900 disabled:opacity-40" aria-label="Close checkout">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid flex-1 overflow-y-auto md:grid-cols-5">
          {/* Main panel */}
          <div className="p-6 md:col-span-3">
            {planUnavailable && step !== 'success' && (
              <div className="mb-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800" role="alert">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> This plan is no longer available. Please close this window and choose another plan.
              </div>
            )}
            {error && (
              <div className="mb-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
              </div>
            )}

            {step === 'configure' && (
              <div className="space-y-6">
                <div>
                  <label htmlFor="checkout-domain" className="label">{isHosting ? 'Domain for your hosting' : 'Domain'}</label>
                  {isHosting ? (
                    <>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <Globe className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <input
                            ref={firstInput}
                            id="checkout-domain"
                            value={domainName}
                            onChange={(e) => { setDomainName(e.target.value); setDomainCheck({ status: 'idle', result: null }); setAddDomain(false); }}
                            onBlur={() => domainValid && domainCheck.status === 'idle' && checkAddonDomain()}
                            placeholder="mybusiness.pk"
                            className={`input pl-10 ${domainName && !domainValid ? 'input-error' : ''}`}
                            spellCheck="false"
                          />
                        </div>
                        <button type="button" onClick={checkAddonDomain} disabled={!domainValid || domainCheck.status === 'loading'} className="btn-outline px-4">
                          {domainCheck.status === 'loading' ? <Spinner className="h-4 w-4" /> : <Search className="h-4 w-4" />} Check
                        </button>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500">Use a domain you already own, or register a new one below.</p>

                      {domainCheck.status === 'done' && domainCheck.result && (
                        domainCheck.result.available ? (
                          <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-brand-500/40 bg-brand-50/60 px-4 py-3">
                            <span className="flex items-center gap-3">
                              <input type="checkbox" checked={addDomain} onChange={(e) => setAddDomain(e.target.checked)} className="h-4 w-4 rounded accent-brand-500" />
                              <span className="text-sm">
                                <span className="font-semibold text-navy-900">{domainCheck.result.domain}</span> is available! Register it too
                              </span>
                            </span>
                            <span className="text-sm font-bold text-navy-900">{formatPKR(domainCheck.result.registerPricePKR)}<span className="text-xs font-normal text-slate-500">/{billingYearsLabel(domainCheck.result.billingCycleYears)}</span></span>
                          </label>
                        ) : (
                          <p className="mt-3 flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                            <CheckCircle2 className="h-4 w-4 text-electric-600" /> {domainCheck.result.domain} is already registered. Fine if you own it.
                          </p>
                        )
                      )}
                      {domainCheck.status === 'unsupported' && (
                        <p className="mt-3 text-xs text-slate-500">We don&apos;t sell this extension, but you can still host it by pointing your nameservers to us.</p>
                      )}
                    </>
                  ) : (
                    <div className="flex items-center justify-between rounded-xl border border-brand-500/40 bg-brand-50/60 px-4 py-3">
                      <span className="flex items-center gap-2 font-semibold text-navy-900"><CheckCircle2 className="h-5 w-5 text-brand-500" /> {order.domain.domain}</span>
                      <span className="badge bg-brand-100 text-brand-700">Available!</span>
                    </div>
                  )}
                </div>

                {isHosting && (
                  <div>
                    <span className="label">Billing cycle</span>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {[
                        { key: 'yearly', title: 'Yearly', price: plan.yearlyPricePKR, sub: `${formatPKR(Math.round(plan.yearlyPricePKR / 12))}/mo · best value`, badge: plan.discountBadge },
                        { key: 'monthly', title: 'Monthly', price: plan.monthlyPricePKR, sub: 'Pay as you go, cancel anytime' },
                      ].map((opt) => (
                        <label key={opt.key} className={`relative cursor-pointer rounded-xl border p-4 transition ${billingCycle === opt.key ? 'border-brand-500 bg-brand-50/40 ring-1 ring-brand-500' : 'border-slate-200 hover:border-slate-300'}`}>
                          <input type="radio" name="billing" value={opt.key} checked={billingCycle === opt.key} onChange={() => setBillingCycle(opt.key)} className="sr-only" />
                          {opt.badge && <span className="badge absolute -top-2.5 right-3 bg-red-500 text-white">{opt.badge.replace(/^.*·\s*/, '')}</span>}
                          <span className="block text-sm font-semibold text-navy-900">{opt.title}</span>
                          <span className="mt-1 block font-display text-2xl font-extrabold text-navy-900">{formatPKR(opt.price)}</span>
                          <span className="block text-xs text-slate-500">{opt.sub}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <button type="button" onClick={goToPayment} disabled={planUnavailable} className="btn-primary w-full py-3">
                  {isAuthenticated ? <>Continue to payment <ArrowRight className="h-4 w-4" /></> : <><LogIn className="h-4 w-4" /> Log in to continue</>}
                </button>
                {!isAuthenticated && <p className="text-center text-xs text-slate-500">Your cart will be saved while you log in or create an account.</p>}
              </div>
            )}

            {(step === 'payment' || step === 'processing') && (
              <form onSubmit={submitPayment} className="space-y-5">
                <fieldset disabled={step === 'processing'} className="space-y-5">
                  <div>
                    <span className="label">Payment method</span>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {PAYMENT_METHODS.map(({ key, label, icon: Icon, hint }) => (
                        <label key={key} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${method === key ? 'border-brand-500 bg-brand-50/40 ring-1 ring-brand-500' : 'border-slate-200 hover:border-slate-300'}`}>
                          <input type="radio" name="method" value={key} checked={method === key} onChange={() => { setMethod(key); setError(''); }} className="sr-only" />
                          <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${method === key ? 'text-brand-600' : 'text-slate-400'}`} />
                          <span>
                            <span className="block text-sm font-semibold text-navy-900">{label}</span>
                            <span className="block text-xs text-slate-500">{hint}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {(method === 'jazzcash' || method === 'easypaisa') && (
                    <div>
                      <label htmlFor="pay-mobile" className="label">{method === 'jazzcash' ? 'JazzCash' : 'EasyPaisa'} mobile number</label>
                      <input id="pay-mobile" value={pay.mobile} onChange={setPayField('mobile')} placeholder="0300-1234567" className="input" inputMode="tel" />
                      <p className="mt-1.5 text-xs text-slate-500">You&apos;ll receive a prompt on your phone to approve the payment.</p>
                    </div>
                  )}

                  {method === 'card' && (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label htmlFor="pay-name" className="label">Name on card</label>
                        <input id="pay-name" value={pay.cardName} onChange={setPayField('cardName')} className="input" autoComplete="off" placeholder="ALI KHAN" />
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="pay-card" className="label">Card number</label>
                        <input
                          id="pay-card"
                          value={pay.cardNumber}
                          onChange={(e) => setPay((p) => ({ ...p, cardNumber: e.target.value.replace(/[^\d]/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ') }))}
                          className="input font-mono"
                          inputMode="numeric"
                          autoComplete="off"
                          placeholder="4242 4242 4242 4242"
                        />
                      </div>
                      <div>
                        <label htmlFor="pay-exp" className="label">Expiry</label>
                        <input
                          id="pay-exp"
                          value={pay.expiry}
                          onChange={(e) => {
                            const v = e.target.value.replace(/[^\d]/g, '').slice(0, 4);
                            setPay((p) => ({ ...p, expiry: v.length > 2 ? `${v.slice(0, 2)}/${v.slice(2)}` : v }));
                          }}
                          className="input font-mono"
                          placeholder="MM/YY"
                          autoComplete="off"
                        />
                      </div>
                      <div>
                        <label htmlFor="pay-cvc" className="label">CVC</label>
                        <input id="pay-cvc" value={pay.cvc} onChange={(e) => setPay((p) => ({ ...p, cvc: e.target.value.replace(/[^\d]/g, '').slice(0, 4) }))} className="input font-mono" placeholder="123" autoComplete="off" />
                      </div>
                    </div>
                  )}

                  {method === 'bank' && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                      <p className="font-semibold text-navy-900">Transfer {formatPKR(total)} to:</p>
                      <dl className="mt-2 grid grid-cols-3 gap-y-1 text-slate-600">
                        <dt>Bank</dt><dd className="col-span-2 font-medium text-navy-900">Your Bank Name</dd>
                        <dt>Title</dt><dd className="col-span-2 font-medium text-navy-900">PKHosting (Pvt) Ltd</dd>
                        <dt>IBAN</dt><dd className="col-span-2 font-mono text-navy-900">PK00 XXXX 0000 0000 0000 0000</dd>
                      </dl>
                      <p className="mt-3 text-xs text-slate-500">Demo mode: your service activates immediately.</p>
                    </div>
                  )}
                </fieldset>

                <div className="flex gap-3">
                  <button type="button" onClick={() => { setStep('configure'); setError(''); }} disabled={step === 'processing'} className="btn-outline">
                    <ArrowLeft className="h-4 w-4" /> Back
                  </button>
                  <button type="submit" className="btn-primary flex-1 py-3" disabled={step === 'processing' || planUnavailable}>
                    {step === 'processing' ? <Spinner className="h-5 w-5" label="Processing payment…" /> : <><Lock className="h-4 w-4" /> Pay {formatPKR(total)}</>}
                  </button>
                </div>
                <p className="flex items-center justify-center gap-1.5 text-xs text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-brand-500" /> Simulated payment: no real money is charged.
                </p>
                <p className="text-center text-xs text-slate-500">
                  By paying you agree to our <a href="/terms" target="_blank" rel="noreferrer" className="font-semibold text-brand-600 hover:underline">Terms</a> and{' '}
                  <a href="/privacy-policy" target="_blank" rel="noreferrer" className="font-semibold text-brand-600 hover:underline">Privacy Policy</a>. Card details are handled by the payment provider and never stored by us.
                </p>
              </form>
            )}

            {step === 'success' && (
              <div className="py-6 text-center">
                <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand-100 text-brand-600">
                  <PartyPopper className="h-8 w-8" />
                </span>
                <h3 className="mt-5 text-2xl font-extrabold">Payment successful!</h3>
                <p className="mt-2 text-slate-600">
                  {isHosting ? `${plan.name} for ${normalized} is now active.` : `${normalized} is now registered to you.`}
                  <br />A receipt has been sent to {user?.email}.
                </p>
                {warning && (
                  <p className="mx-auto mt-4 max-w-sm rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-700">{warning}</p>
                )}
                <button type="button" onClick={finish} className="btn-primary mt-8 px-8 py-3">
                  Go to Client Area <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {/* Order summary */}
          <aside className="border-t border-slate-200 bg-slate-50 p-6 md:col-span-2 md:border-l md:border-t-0">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">Order summary</h3>
            <ul className="mt-4 space-y-4">
              {lines.map((l) => (
                <li key={l.label} className="flex justify-between gap-4 text-sm">
                  <span className="text-slate-700">{l.label}</span>
                  <span className="shrink-0 text-right">
                    {l.original > l.amount && <span className="block text-xs text-slate-400 line-through">{formatPKR(l.original)}</span>}
                    <span className="font-semibold text-navy-900">{formatPKR(l.amount)}</span>
                  </span>
                </li>
              ))}
              {isHosting && plan.specs?.freeSSL && (
                <li className="flex justify-between text-sm">
                  <span className="text-slate-700">SSL Certificate</span>
                  <span className="font-semibold text-brand-600">FREE</span>
                </li>
              )}
            </ul>
            <div className="mt-5 flex items-baseline justify-between border-t border-slate-200 pt-5">
              <span className="font-semibold text-navy-900">Total due today</span>
              <span className="font-display text-2xl font-extrabold text-navy-900">{formatPKR(total)}</span>
            </div>
            {normalized && domainValid && (
              <p className="mt-4 rounded-lg bg-white px-3 py-2 text-xs text-slate-500">
                Domain: <span className="font-semibold text-navy-900">{normalized}</span>
              </p>
            )}
            <ul className="mt-6 space-y-2 text-xs text-slate-500">
              <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-brand-500" /> Instant activation</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-brand-500" /> Money-back guarantee</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-brand-500" /> Prices in PKR, all taxes included</li>
            </ul>
          </aside>
        </div>
      </div>
    </div>
  );
}
