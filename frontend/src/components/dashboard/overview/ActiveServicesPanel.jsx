// @ts-check
import { Link } from 'react-router-dom';
import { Server, Globe, Layers } from 'lucide-react';
import { formatDate } from '../../../utils/format';

/** Compact list of every active hosting account and domain. */
export default function ActiveServicesPanel({ services, loading }) {
  return (
    <section className="card flex flex-col" aria-labelledby="active-services-title">
      <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h2 id="active-services-title" className="flex items-center gap-2 font-bold"><Layers className="h-4 w-4 text-brand-600" /> Active services</h2>
        <span className="text-xs font-semibold text-slate-500">{loading ? '…' : services.length}</span>
      </header>
      {loading ? (
        <div className="space-y-3 p-5">{[0, 1, 2].map((i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />)}</div>
      ) : services.length ? (
        <ul className="divide-y divide-slate-100">
          {services.map((s) => (
            <li key={s.id} className="flex items-center gap-3 px-5 py-3" data-testid="active-service">
              {s.type === 'domain' ? <Globe className="h-4 w-4 shrink-0 text-electric-600" /> : <Server className="h-4 w-4 shrink-0 text-brand-600" />}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-navy-900">{s.domainName}</p>
                <p className="truncate text-xs text-slate-500">{s.name}</p>
              </div>
              <p className="shrink-0 text-right text-xs text-slate-500">Renews {formatDate(s.expiresAt)}</p>
            </li>
          ))}
        </ul>
      ) : (
        <div className="p-5 text-sm text-slate-500">
          No active services yet. <Link to="/#pricing" className="font-semibold text-brand-600">Browse hosting plans</Link>
        </div>
      )}
    </section>
  );
}
