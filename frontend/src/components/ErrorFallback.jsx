// @ts-check
import { AlertTriangle } from 'lucide-react';

/**
 * Shown when the app crashes. Points visitors to the public status page so they can see
 * whether it is a wider problem.
 * @param {{ resetError?: () => void, eventId?: string, reported: boolean }} props
 */
export default function ErrorFallback({ resetError, eventId, reported }) {
  return (
    <div role="alert" className="mx-auto my-20 max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" />
      <h1 className="mt-4 font-display text-2xl font-extrabold text-navy-900">Something went wrong on this page</h1>
      <p className="mt-2 text-slate-600">
        {reported ? 'The error was reported to our team automatically.' : 'Please try again.'} You can check whether our services are working on the status page.
      </p>
      {reported && eventId && <p className="mt-2 text-xs text-slate-400">Reference: {eventId.slice(0, 8)}</p>}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {resetError && (
          <button type="button" onClick={resetError} className="btn-primary">
            Try again
          </button>
        )}
        {/* Plain link: works even if the router itself crashed. */}
        <a href="/status" className="btn-outline">
          Check system status
        </a>
      </div>
    </div>
  );
}
