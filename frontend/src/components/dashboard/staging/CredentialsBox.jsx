import { useState } from 'react';
import { KeyRound, Copy, Check, X } from 'lucide-react';

/** Shows staging basic-auth credentials once (only the hash is stored server-side). */
export default function CredentialsBox({ credentials, onDismiss }) {
  const [copied, setCopied] = useState('');
  if (!credentials?.password) return null;

  const copy = async (key, value) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied(''), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-semibold text-amber-800">
          <KeyRound className="h-4 w-4" /> Staging password: save it now, it won’t be shown again
        </p>
        {onDismiss && (
          <button type="button" onClick={onDismiss} className="rounded p-0.5 text-amber-700 hover:bg-amber-100" aria-label="Dismiss credentials">
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <dl className="mt-3 grid gap-2 sm:grid-cols-2">
        {[
          ['username', 'Username', credentials.username],
          ['password', 'Password', credentials.password],
        ].map(([key, label, value]) => (
          <div key={key} className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2">
            <div className="min-w-0">
              <dt className="text-[11px] uppercase tracking-wider text-slate-500">{label}</dt>
              <dd className="truncate font-mono text-sm font-semibold text-navy-900">{value}</dd>
            </div>
            <button type="button" onClick={() => copy(key, value)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-navy-900" aria-label={`Copy ${label}`}>
              {copied === key ? <Check className="h-4 w-4 text-brand-600" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>
        ))}
      </dl>
    </div>
  );
}
