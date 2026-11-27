import { isUnlimited, formatGB } from '../../../utils/format';

/** Resource usage bar. `total` of -1 means unlimited/unmetered. */
export default function UsageBar({ label, icon: Icon, used = 0, total, unlimitedLabel = 'Unlimited' }) {
  const unlimited = isUnlimited(total) || !total;
  const pct = unlimited ? Math.min(used > 0 ? 8 + Math.log10(used + 1) * 10 : 0, 35) : Math.min((used / total) * 100, 100);
  const color = !unlimited && pct >= 90 ? 'bg-red-500' : !unlimited && pct >= 75 ? 'bg-amber-500' : 'bg-gradient-to-r from-brand-500 to-electric-600';

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="flex items-center gap-1.5 font-medium text-slate-600">
          {Icon && <Icon className="h-3.5 w-3.5" />} {label}
        </span>
        <span className="font-semibold text-navy-900">
          {Number(used).toFixed(used < 10 ? 1 : 0)} GB
          <span className="font-normal text-slate-400"> / {unlimited ? unlimitedLabel : formatGB(total)}</span>
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
