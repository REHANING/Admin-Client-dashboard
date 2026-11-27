import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Server, WifiOff } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { useCheckout } from '../../context/CheckoutContext';
import SectionHeading from '../ui/SectionHeading';
import PlanCard from './PlanCard';

const CATEGORY_TABS = [
  { key: 'shared', label: 'Shared Web Hosting' },
  { key: 'wordpress', label: 'WordPress Hosting' },
  { key: 'vps', label: 'Cloud VPS' },
  { key: 'reseller', label: 'Reseller Hosting' },
];

export default function PricingPlansSection() {
  const { plans, loading, offline } = useSite();
  const { openCheckout } = useCheckout();
  const { hash } = useLocation();
  const [billing, setBilling] = useState('yearly');

  // Only show tabs that have plans (Shared, WordPress, VPS always visible).
  const tabs = useMemo(
    () => CATEGORY_TABS.filter((t) => t.key !== 'reseller' || plans.some((p) => p.category === 'reseller')),
    [plans]
  );
  const [category, setCategory] = useState('shared');

  // Navbar links like "/#pricing-vps" select the matching tab.
  useEffect(() => {
    const m = /^#pricing-(\w+)$/.exec(hash);
    if (m && CATEGORY_TABS.some((t) => t.key === m[1])) setCategory(m[1]);
  }, [hash]);

  const visible = plans
    .filter((p) => p.category === category)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.yearlyPricePKR - b.yearlyPricePKR);

  const orderPlan = (plan) => openCheckout({ type: 'hosting', plan, billingCycle: billing });

  return (
    <section id="pricing" className="scroll-mt-20 bg-slate-50 py-20 sm:py-24">
      <div className="container-page">
        <SectionHeading
          eyebrow="Pricing"
          title="Choose the perfect hosting plan"
          subtitle="Every plan includes free SSL, LiteSpeed servers, NVMe storage and 24/7 local support. Prices in Pakistani Rupees, no hidden fees."
        />

        {/* Category tabs */}
        <div className="mt-10 flex justify-center">
          <div className="inline-flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm" role="tablist">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={category === t.key}
                onClick={() => setCategory(t.key)}
                className={`whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold transition sm:px-6 ${
                  category === t.key ? 'bg-navy-900 text-white shadow' : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Billing toggle */}
        <div className="mt-6 flex items-center justify-center gap-3 text-sm font-semibold">
          <span className={billing === 'monthly' ? 'text-navy-900' : 'text-slate-400'}>Monthly</span>
          <button
            type="button"
            role="switch"
            aria-checked={billing === 'yearly'}
            aria-label="Toggle yearly billing"
            onClick={() => setBilling((b) => (b === 'yearly' ? 'monthly' : 'yearly'))}
            className={`relative h-7 w-14 rounded-full transition ${billing === 'yearly' ? 'bg-brand-500' : 'bg-slate-300'}`}
          >
            <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${billing === 'yearly' ? 'left-8' : 'left-1'}`} />
          </button>
          <span className={billing === 'yearly' ? 'text-navy-900' : 'text-slate-400'}>Yearly</span>
          <span className="badge bg-brand-100 text-brand-700">Save up to 40%</span>
        </div>

        {offline && (
          <p className="mx-auto mt-6 flex max-w-md items-center justify-center gap-2 rounded-lg bg-amber-50 px-4 py-2 text-center text-sm text-amber-700">
            <WifiOff className="h-4 w-4" /> Showing cached prices: live catalog is temporarily unavailable.
          </p>
        )}

        {/* Plans */}
        <div className="mt-12">
          {loading ? (
            <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-[560px] animate-pulse rounded-2xl border border-slate-200 bg-white" />
              ))}
            </div>
          ) : visible.length ? (
            <div className={`mx-auto grid gap-8 md:grid-cols-2 ${visible.length >= 3 ? 'lg:grid-cols-3' : 'max-w-4xl'}`}>
              {visible.map((plan) => (
                <PlanCard key={plan._id} plan={plan} billing={billing} onOrder={orderPlan} />
              ))}
            </div>
          ) : (
            <div className="card mx-auto max-w-lg p-10 text-center">
              <Server className="mx-auto h-10 w-10 text-slate-300" />
              <h3 className="mt-4 text-lg font-bold">New plans coming soon</h3>
              <p className="mt-2 text-sm text-slate-500">
                We&apos;re preparing great {tabs.find((t) => t.key === category)?.label} plans. Check back shortly or contact our sales team.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
