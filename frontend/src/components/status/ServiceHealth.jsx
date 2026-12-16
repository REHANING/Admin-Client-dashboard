// @ts-check
import { stateInfo, dayTone, uptimeLabel, timeAgo, dayTitle } from '../../utils/status';

const BADGE = {
  green: 'bg-brand-100 text-brand-700',
  amber: 'bg-amber-100 text-amber-700',
  red: 'bg-red-100 text-red-700',
  slate: 'bg-slate-100 text-slate-600',
};
const BAR = { green: 'bg-brand-500', amber: 'bg-amber-400', red: 'bg-red-500', none: 'bg-slate-200' };

/**
 * One service: current state, last check and one bar per day.
 * @param {{ service: any, now?: Date }} props
 */
export default function ServiceHealth({ service, now = new Date() }) {
  const info = stateInfo(service.state);
  return (
    <li className="px-5 py-4" data-testid="service-row" data-state={service.state}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-navy-900">{service.name}</p>
          <p className="text-sm text-slate-500">{service.description}</p>
        </div>
        <span className={`badge whitespace-nowrap ${BADGE[info.tone]}`}>{info.label}</span>
      </div>

      <div className="mt-3 flex h-8 items-end gap-[2px]" role="img" aria-label={`${service.name}: daily uptime for the last ${service.days.length} days`}>
        {service.days.map((/** @type {any} */ d) => (
          <span key={d.date} title={dayTitle(d)} data-tone={dayTone(d.pct)} className={`h-full flex-1 rounded-sm ${BAR[dayTone(d.pct)]}`} />
        ))}
      </div>

      <div className="mt-1 flex flex-wrap justify-between gap-2 text-xs text-slate-500">
        <span>{service.days.length} days ago</span>
        <span data-testid="service-uptime">
          {uptimeLabel(service.uptimePct)}
          {service.measuredChecks ? ` · ${service.measuredChecks.toLocaleString('en-US')} checks` : ''}
        </span>
        <span>Today</span>
      </div>
      <p className="mt-1 text-xs text-slate-400">
        Last checked {timeAgo(service.lastCheckedAt, now)}
        {service.latencyMs !== null && service.latencyMs !== undefined ? ` · ${service.latencyMs} ms` : ''}
        {service.lastReason ? ` · last failure: ${service.lastReason}` : ''}
      </p>
    </li>
  );
}
