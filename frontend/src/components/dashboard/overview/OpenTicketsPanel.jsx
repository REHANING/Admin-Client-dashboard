// @ts-check
import { LifeBuoy, MessageSquareReply } from 'lucide-react';
import { formatDate } from '../../../utils/format';

const PRIORITY = { high: 'bg-red-50 text-red-600', normal: 'bg-slate-100 text-slate-600', low: 'bg-slate-50 text-slate-500' };

/** Support tickets that are not closed. The demo has no real helpdesk: seeded tickets are marked as demo data. */
export default function OpenTicketsPanel({ tickets, loading }) {
  const hasDemo = tickets.some((t) => t.isDemo);
  return (
    <section className="card flex flex-col" aria-labelledby="tickets-title">
      <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h2 id="tickets-title" className="flex items-center gap-2 font-bold"><LifeBuoy className="h-4 w-4 text-violet-600" /> Open tickets</h2>
        <span className="text-xs font-semibold text-slate-500">{loading ? '…' : tickets.length}</span>
      </header>
      {hasDemo && (
        <p className="border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs font-semibold text-amber-800" data-testid="demo-tickets-note">
          Demo tickets: written for the demo, not real.
        </p>
      )}
      {loading ? (
        <div className="space-y-3 p-5">{[0, 1].map((i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100" />)}</div>
      ) : tickets.length ? (
        <ul className="divide-y divide-slate-100">
          {tickets.map((t) => (
            <li key={t._id || t.number} className="px-5 py-3" data-testid="ticket-row">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-navy-900">
                  <span className="mr-1 font-mono text-xs text-slate-400">#{t.number}</span> {t.subject}
                </p>
                <span className={`badge shrink-0 capitalize ${PRIORITY[t.priority] || PRIORITY.normal}`}>{t.priority}</span>
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span><span className="capitalize">{t.department}</span> · last reply {formatDate(t.lastReplyAt)}</span>
                {t.needsYourReply ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-violet-700"><MessageSquareReply className="h-3 w-3" /> Support replied: your turn</span>
                ) : (
                  <span>Waiting for support</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="p-5 text-sm text-slate-500">No open tickets.</div>
      )}
    </section>
  );
}
