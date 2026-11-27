import { useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { formatTime } from '../../../utils/format';

const LEVEL = {
  info: { sym: '›', cls: 'text-slate-300' },
  success: { sym: '✔', cls: 'text-brand-400 font-semibold' },
  warn: { sym: '!', cls: 'text-amber-300' },
  error: { sym: '✖', cls: 'text-red-400 font-semibold' },
};

/**
 * Terminal-style renderer for DeploymentLog.logs. Auto-scrolls while running.
 * `tail` limits the number of lines shown (for compact previews).
 */
export default function LogTerminal({ log, tail, maxHeight = 'max-h-80', className = '' }) {
  const ref = useRef(null);
  const lines = log?.logs || [];
  const shown = tail ? lines.slice(-tail) : lines;
  const running = log?.status === 'in_progress';

  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [lines.length, log?.currentMessage]);

  return (
    <div ref={ref} className={`overflow-y-auto rounded-xl bg-navy-950 p-4 font-mono text-[12.5px] leading-relaxed ${maxHeight} ${className}`}>
      {shown.length === 0 && !running && <p className="text-slate-500">No log output.</p>}
      {shown.map((l, i) => {
        const lv = LEVEL[l.level] || LEVEL.info;
        return (
          <div key={`${l.timestamp}-${i}`} className="flex gap-3">
            <span className="shrink-0 text-slate-600">[{formatTime(l.timestamp)}]</span>
            <span className={`w-3 shrink-0 ${lv.cls}`}>{lv.sym}</span>
            <span className={`break-words ${lv.cls}`}>
              {l.step ? <span className="text-slate-600">{String(l.step).padStart(2, '0')}/{log.totalSteps || '?'} </span> : null}
              {l.message}
            </span>
          </div>
        );
      })}
      {running && (
        <div className="flex gap-3 text-electric-500">
          <span className="shrink-0 text-slate-600">[{formatTime(new Date())}]</span>
          <Loader2 className="mt-1 h-3 w-3 shrink-0 animate-spin" />
          <span className="break-words">
            {log.currentStep ? <span className="text-slate-600">{String(log.currentStep).padStart(2, '0')}/{log.totalSteps} </span> : null}
            {log.currentMessage || 'Waiting for worker…'}
            <span className="ml-0.5 inline-block w-2 animate-pulse bg-electric-500">&nbsp;</span>
          </span>
        </div>
      )}
    </div>
  );
}
