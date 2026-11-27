import { useEffect, useState } from 'react';
import { Check, X, Loader2, Timer } from 'lucide-react';
import LogTerminal from './LogTerminal';
import { computePhaseStates, getPhases, ACTION_LABELS } from './pipelinePhases';

const useElapsed = (start, running) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);
  if (!start) return 0;
  return Math.max(0, Math.round((now - new Date(start).getTime()) / 1000));
};

/**
 * Live multi-phase pipeline visualisation.
 *   compact → progress bar + current step only
 *   full    → phase stepper + progress bar + live terminal tail
 */
export default function PipelineProgress({ action, log, progressPercent = 0, compact = false, showTerminal = true }) {
  const phases = computePhaseStates(getPhases(action, log?.options), log);
  const running = !log || log.status === 'in_progress';
  const elapsed = useElapsed(log?.startedAt, running);
  const done = log?.status === 'success';
  const failed = log?.status === 'failed';

  const stepPct = log?.totalSteps ? Math.round(((log.logs || []).filter((l) => l.step).length / log.totalSteps) * 100) : 0;
  const pct = done ? 100 : Math.max(stepPct, progressPercent || 0);
  const barColor = failed ? 'bg-red-500' : done ? 'bg-brand-500' : 'bg-gradient-to-r from-brand-500 via-electric-500 to-brand-500 bg-[length:200%_100%] animate-[shimmer_2s_linear_infinite]';

  const header = (
    <div className="flex items-center justify-between gap-3 text-xs">
      <span className="flex min-w-0 items-center gap-2 font-medium text-slate-600">
        {running && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-electric-600" />}
        <span className="truncate">
          {failed ? `${ACTION_LABELS[action]} failed` : done ? `${ACTION_LABELS[action]} complete` : log?.currentMessage || `${ACTION_LABELS[action]} queued…`}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-3 font-mono text-slate-500">
        {log?.totalSteps > 0 && !done && <span>step {Math.max(log.currentStep || 0, 1)}/{log.totalSteps}</span>}
        <span className="flex items-center gap-1"><Timer className="h-3.5 w-3.5" />{log?.durationSeconds && !running ? log.durationSeconds : elapsed}s</span>
        <span className="font-semibold text-navy-900">{pct}%</span>
      </span>
    </div>
  );

  const bar = (
    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
      <div className={`h-full rounded-full transition-all duration-700 ${barColor}`} style={{ width: `${pct}%` }} />
    </div>
  );

  if (compact) {
    return (
      <div className="space-y-2">
        {header}
        {bar}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ol className="space-y-1">
        {phases.map((p, i) => (
          <li key={p.key} className="flex items-center gap-3">
            <span className="relative flex flex-col items-center">
              <span
                className={`grid h-7 w-7 place-items-center rounded-full border-2 text-xs font-bold transition ${
                  p.state === 'done'
                    ? 'border-brand-500 bg-brand-500 text-white'
                    : p.state === 'active'
                      ? 'border-electric-600 bg-electric-50 text-electric-600 shadow-[0_0_0_4px_rgba(37,99,235,0.12)]'
                      : p.state === 'failed'
                        ? 'border-red-500 bg-red-500 text-white'
                        : 'border-slate-200 bg-white text-slate-400'
                }`}
              >
                {p.state === 'done' ? <Check className="h-4 w-4" strokeWidth={3} /> : p.state === 'active' ? <Loader2 className="h-4 w-4 animate-spin" /> : p.state === 'failed' ? <X className="h-4 w-4" strokeWidth={3} /> : i + 1}
              </span>
            </span>
            <span className={`py-1.5 text-sm ${p.state === 'pending' ? 'text-slate-400' : p.state === 'failed' ? 'font-semibold text-red-600' : p.state === 'active' ? 'font-semibold text-navy-900' : 'text-slate-700'}`}>
              {p.label}
              {p.state === 'active' && p.key !== 'done' && '…'}
            </span>
          </li>
        ))}
      </ol>
      {header}
      {bar}
      {showTerminal && <LogTerminal log={log} tail={6} maxHeight="max-h-52" />}
    </div>
  );
}
