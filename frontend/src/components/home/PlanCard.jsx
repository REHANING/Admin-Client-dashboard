import { useState } from 'react';
import { Check, X, Star, ChevronDown, Cpu, MemoryStick } from 'lucide-react';
import { discountPercent, formatGB, formatLimit, formatPKR, isUnlimited } from '../../utils/format';

/**
 * Storefront plan card. Shared by the pricing section and the admin plan
 * editor's live preview, so admins see exactly what customers will see.
 */
/** Builds the spec rows shown on every card (works for any plan shape). */
export const buildSpecRows = (plan) => {
  const s = plan.specs || {};
  const rows = [];
  if (s.cpuCores) rows.push({ icon: Cpu, ok: true, text: `${s.cpuCores} vCPU Cores` });
  if (s.ramGB) rows.push({ icon: MemoryStick, ok: true, text: `${s.ramGB} GB RAM` });
  rows.push(
    { ok: true, text: formatLimit(s.websitesCount ?? 1, 'Website') },
    { ok: true, text: `${formatGB(s.storageSSD ?? 0)} NVMe SSD Storage` },
    { ok: true, text: isUnlimited(s.bandwidth ?? -1) ? 'Unmetered Bandwidth' : `${formatGB(s.bandwidth)} Bandwidth` },
    { ok: true, text: formatLimit(s.emailAccounts ?? 0, 'Email Account') },
    { ok: Boolean(s.freeSSL), text: 'Free SSL Certificate' },
    { ok: Boolean(s.freeDomain), text: 'Free Domain (1st year)' },
    {
      ok: (s.backupRetentionDays ?? 0) > 0,
      text: (s.backupRetentionDays ?? 0) >= 14 ? `Daily Backups (${s.backupRetentionDays}-day)` : (s.backupRetentionDays ?? 0) > 0 ? 'Weekly Backups' : 'Backups',
    }
  );
  return rows;
};

export default function PlanCard({ plan, billing, onOrder }) {
  const [showAll, setShowAll] = useState(false);
  const isYearly = billing === 'yearly';
  const price = isYearly ? plan.yearlyPricePKR : plan.monthlyPricePKR;
  const yearlyDiscount = plan.discountPercent ?? discountPercent(plan.yearlyPricePKR, plan.originalPricePKR);
  const monthlyEquivalent = Math.round((plan.yearlyPricePKR || 0) / 12);
  const yearlySavingsVsMonthly = discountPercent(plan.yearlyPricePKR, (plan.monthlyPricePKR || 0) * 12);
  const features = Array.isArray(plan.features) ? plan.features.filter((f) => typeof f === 'string') : [];
  const popular = Boolean(plan.isPopular);

  return (
    <article
      className={`relative flex flex-col rounded-2xl border bg-white p-7 transition duration-300 hover:-translate-y-1 ${
        popular ? 'border-brand-500 shadow-glow lg:scale-[1.03]' : 'border-slate-200 shadow-card hover:shadow-card-hover'
      }`}
    >
      {popular && (
        <span className="absolute -top-3.5 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-gradient-to-r from-brand-500 to-electric-600 px-4 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-lg">
          <Star className="h-3.5 w-3.5 fill-current" /> Most Popular
        </span>
      )}

      {/* Fixed-height badge row keeps prices aligned across cards. */}
      <div className="h-6">
        {isYearly && plan.discountBadge && (
          <span className="badge bg-red-50 text-red-600 ring-1 ring-red-100">{plan.discountBadge}</span>
        )}
      </div>
      <h3 className="mt-3 text-xl font-bold">{plan.name}</h3>
      {plan.tagline && <p className="mt-2 min-h-[40px] text-sm text-slate-500">{plan.tagline}</p>}

      <div className="mt-6">
        {isYearly && plan.originalPricePKR > plan.yearlyPricePKR && (
          <div className="flex items-center gap-2 text-sm">
            <span className="text-slate-400 line-through">{formatPKR(plan.originalPricePKR)}</span>
            {yearlyDiscount > 0 && <span className="font-semibold text-brand-600">Save {yearlyDiscount}%</span>}
          </div>
        )}
        <div className="mt-1 flex items-baseline gap-1">
          <span className="font-display text-4xl font-extrabold text-navy-900">{formatPKR(price)}</span>
          <span className="text-slate-500">/{isYearly ? 'year' : 'month'}</span>
        </div>
        <p className="mt-1 h-5 text-xs text-slate-500">
          {isYearly
            ? `Just ${formatPKR(monthlyEquivalent)}/mo, billed yearly`
            : yearlySavingsVsMonthly > 0 && `Save ${yearlySavingsVsMonthly}% with yearly billing`}
        </p>
      </div>

      <button
        type="button"
        onClick={() => onOrder(plan)}
        disabled={plan.isFallback}
        title={plan.isFallback ? 'Ordering is unavailable while offline' : undefined}
        className={`mt-6 w-full py-3 ${popular ? 'btn-primary' : 'btn-dark'}`}
      >
        Order Now
      </button>

      <ul className="mt-7 space-y-3 border-t border-slate-100 pt-6 text-sm">
        {buildSpecRows(plan).map((row) => (
          <li key={row.text} className={`flex items-center gap-3 ${row.ok ? 'text-slate-700' : 'text-slate-400'}`}>
            {row.ok ? (
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-50">
                <Check className="h-3.5 w-3.5 text-brand-600" strokeWidth={3} />
              </span>
            ) : (
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-slate-100">
                <X className="h-3.5 w-3.5 text-slate-400" strokeWidth={3} />
              </span>
            )}
            <span className={row.ok ? '' : 'line-through'}>{row.text}</span>
          </li>
        ))}
      </ul>

      {features.length > 0 && (
        <div className="mt-5">
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="inline-flex items-center gap-1 text-sm font-semibold text-electric-600 hover:text-electric-700"
            aria-expanded={showAll}
          >
            {showAll ? 'Hide' : 'See all'} features
            <ChevronDown className={`h-4 w-4 transition ${showAll ? 'rotate-180' : ''}`} />
          </button>
          {showAll && (
            <ul className="mt-3 animate-fade-in-up space-y-2 text-sm text-slate-600">
              {features.map((f) => (
                <li key={f} className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" /> {f}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  );
}

