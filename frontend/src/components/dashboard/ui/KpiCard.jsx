const TONES = {
  brand: 'bg-brand-50 text-brand-600',
  electric: 'bg-electric-50 text-electric-600',
  violet: 'bg-violet-50 text-violet-600',
  amber: 'bg-amber-50 text-amber-600',
};

export default function KpiCard({ icon: Icon, label, value, hint = undefined, tone = 'brand', loading = false }) {
  return (
    <div className="card flex items-center gap-4 p-5">
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${TONES[tone]}`}>
        <Icon className="h-6 w-6" />
      </span>
      <div className="min-w-0">
        <p className="text-sm leading-tight text-slate-500">{label}</p>
        {loading ? (
          <div className="mt-1 h-7 w-12 animate-pulse rounded bg-slate-100" />
        ) : (
          <p className="font-display text-2xl font-extrabold text-navy-900">{value}</p>
        )}
        {hint && <p className="truncate text-xs text-slate-400">{hint}</p>}
      </div>
    </div>
  );
}
