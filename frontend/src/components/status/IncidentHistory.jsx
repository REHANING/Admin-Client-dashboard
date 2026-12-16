// @ts-check
import { formatPkt } from '../../utils/status';

/**
 * Incidents newest first, each with its updates. Only incidents the monitor recorded; nothing is seeded.
 * @param {{ incidents: any[], historyDays: number }} props
 */
export default function IncidentHistory({ incidents, historyDays }) {
  if (!incidents.length) {
    return (
      <p className="px-5 py-6 text-sm text-slate-500" data-testid="no-incidents">
        No incidents recorded by the automatic checks in the last {historyDays} days. This only covers the services and the time shown above.
      </p>
    );
  }
  return (
    <ol className="divide-y divide-slate-100">
      {incidents.map((i) => (
        <li key={i.id} className="px-5 py-4" data-testid="incident" data-status={i.status}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="font-semibold text-navy-900">{i.title}</p>
            <span className={`badge ${i.status === 'resolved' ? 'bg-brand-100 text-brand-700' : 'bg-red-100 text-red-700'}`}>
              {i.status === 'resolved' ? 'Resolved' : 'Ongoing'}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            {formatPkt(i.startedAt)}
            {i.resolvedAt ? ` → ${formatPkt(i.resolvedAt)} · ${i.durationText}` : ' · still open'} · detected automatically
            {i.teamAlertedAt ? ` · team alerted ${formatPkt(i.teamAlertedAt)}` : ''}
          </p>
          <ul className="mt-2 space-y-1 border-l-2 border-slate-100 pl-3">
            {i.updates.map((/** @type {any} */ u) => (
              <li key={`${u.status}-${u.at}`} className="text-sm text-slate-600">
                <span className="font-semibold capitalize text-navy-900">{u.status}</span> · <span className="text-xs text-slate-400">{formatPkt(u.at)}</span>
                <br />
                {u.message}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
