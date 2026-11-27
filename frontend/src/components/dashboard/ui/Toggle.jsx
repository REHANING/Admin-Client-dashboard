import Spinner from '../../ui/Spinner';

/** Accessible switch. Shows a spinner while `loading`. */
export default function Toggle({ checked, onChange, disabled = false, loading = false, label, size = 'md' }) {
  const dims = size === 'sm' ? { track: 'h-5 w-9', knob: 'h-4 w-4', on: 'left-[18px]' } : { track: 'h-6 w-11', knob: 'h-5 w-5', on: 'left-[22px]' };
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled || loading}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex shrink-0 items-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-60 ${dims.track} ${checked ? 'bg-brand-500' : 'bg-slate-300'}`}
    >
      <span className={`absolute top-0.5 grid place-items-center rounded-full bg-white shadow transition-all ${dims.knob} ${checked ? dims.on : 'left-0.5'}`}>
        {loading && <Spinner className="h-3 w-3 text-slate-400" />}
      </span>
    </button>
  );
}
