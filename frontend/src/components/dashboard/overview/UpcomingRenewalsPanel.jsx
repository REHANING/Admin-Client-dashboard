// @ts-check
import { Link } from 'react-router-dom';
import { CalendarClock, RefreshCw } from 'lucide-react';
import { formatDate, formatPKR } from '../../../utils/format';
import { daysLeftLabel, RENEWAL_WINDOW_DAYS, RENEWAL_LOOKBACK_DAYS } from '../../../utils/overview';

const TONE = {
  overdue: 'bg-red-100 text-red-700',
  urgent: 'bg-red-50 text-red-600',
  soon: 'bg-amber-100 text-amber-700',
  upcoming: 'bg-slate-100 text-slate-600',
};

/** Services renewing in the next RENEWAL_WINDOW_DAYS days or lapsed in the previous RENEWAL_LOOKBACK_DAYS, soonest first. */
export default function UpcomingRenewalsPanel({ renewals, loading }) {
  return (
    <section className="card flex flex-col" aria-labelledby="renewals-title">
      <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h2 id="renewals-title" className="flex items-center gap-2 font-bold"><CalendarClock className="h-4 w-4 text-amber-600" /> Upcoming renewals</h2>
        <span className="text-xs text-slate-500">next {RENEWAL_WINDOW_DAYS} days</span>
      </header>
      {loading ? (
        <div className="space-y-3 p-5">{[0, 1].map((i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100" />)}</div>
      ) : renewals.length ? (
        <ul className="divide-y divide-slate-100">
          {renewals.map((r) => (
            <li key={r.id} className="px-5 py-3" data-testid="renewal-row">
              <div className="flex items-center justify-between gap-3">
                <p className="truncate text-sm font-semibold text-navy-900">{r.domainName}</p>
                <span className={`badge whitespace-nowrap ${TONE[r.urgency]}`} data-urgency={r.urgency}>{daysLeftLabel(r.daysLeft)}</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>{r.name} · {formatDate(r.expiresAt)} · {formatPKR(r.amountPKR)}/{r.billingCycle === 'monthly' ? 'mo' : 'yr'}</span>
                {r.autoRenew ? (
                  <span className="inline-flex items-center gap-1 text-brand-700"><RefreshCw className="h-3 w-3" /> Auto-renew on</span>
                ) : (
                  <span className="font-semibold text-red-600">Auto-renew off: renew manually</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="p-5 text-sm text-slate-500">No expiry dates in the next {RENEWAL_WINDOW_DAYS} days or the previous {RENEWAL_LOOKBACK_DAYS} days.</div>
      )}
      <footer className="mt-auto border-t border-slate-100 px-5 py-3 text-right">
        <Link to="/dashboard/billing" className="text-sm font-semibold text-brand-600 hover:text-brand-700">Billing & renewals →</Link>
      </footer>
    </section>
  );
}
