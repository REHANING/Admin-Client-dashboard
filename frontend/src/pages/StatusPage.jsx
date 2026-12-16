// @ts-check
import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { publicApi } from '../api/services';
import ServiceHealth from '../components/status/ServiceHealth';
import IncidentHistory from '../components/status/IncidentHistory';
import { OVERALL_TEXT, formatPkt, timeAgo, intervalText } from '../utils/status';

const REFRESH_MS = 60000;
const BANNER = {
  operational: 'bg-brand-600 text-white',
  degraded: 'bg-amber-500 text-white',
  outage: 'bg-red-600 text-white',
  partial: 'bg-slate-600 text-white',
  unknown: 'bg-slate-600 text-white',
};

/** Public status page: current health, daily uptime from stored checks, and the incident history. */
export default function StatusPage() {
  const [report, setReport] = useState(/** @type {any} */ (null));
  const [error, setError] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const load = useCallback(async () => {
    try {
      setReport(await publicApi.getStatus());
      setError(false);
    } catch {
      // Never keep showing an old "all good" when the status API cannot be reached.
      setReport(null);
      setError(true);
    }
    setNow(new Date());
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => clearInterval(id);
  }, [load]);

  return (
    <div className="bg-slate-50 py-12">
      <div className="mx-auto max-w-4xl px-4">
        <h1 className="font-display text-3xl font-extrabold text-navy-900">System status</h1>
        <p className="mt-2 text-slate-600">Health of our core services, checked automatically. Every check is stored, so the uptime and incidents below come from real measurements.</p>
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800" data-testid="demo-status-note">
          Local demo replica: these checks test the demo&apos;s own services on this computer, not pkhosting.com.
        </p>

        {error && (
          <p role="alert" className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            The status service could not be reached, so the current state is unknown. This page tries again every minute.
          </p>
        )}

        {!report && !error && <p className="mt-6 text-slate-500">Loading status…</p>}

        {report && (
          <>
            <div className={`mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl px-5 py-4 ${BANNER[report.overall] || BANNER.unknown}`} data-testid="overall">
              <p className="text-lg font-bold">{OVERALL_TEXT[report.overall] || OVERALL_TEXT.unknown}</p>
              <button type="button" onClick={load} className="flex items-center gap-1 text-sm opacity-90 hover:opacity-100">
                <RefreshCw className="h-4 w-4" /> Updated {timeAgo(report.generatedAt, now)}
              </button>
            </div>

            <section className="card mt-6" aria-labelledby="services-title">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 id="services-title" className="font-bold text-navy-900">Services</h2>
                <p className="text-sm text-slate-500">
                  Checked every {intervalText(report.checkIntervalSec)}. Daily uptime for the last {report.historyDays} days (UTC days). Grey days have no checks and are not counted.
                  {report.measuredSince ? ` Measuring since ${formatPkt(report.measuredSince)}.` : ' No checks stored yet.'}
                </p>
              </div>
              <ul className="divide-y divide-slate-100">
                {report.services.map((/** @type {any} */ s) => <ServiceHealth key={s.key} service={s} now={now} />)}
              </ul>
            </section>

            <section className="card mt-6" aria-labelledby="incidents-title">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 id="incidents-title" className="font-bold text-navy-900">Incident history</h2>
                <p className="text-sm text-slate-500">
                  An incident opens automatically after {report.rules.openAfterFailures} failed checks in a row and closes after {report.rules.resolveAfterPasses} passed checks in a row.
                </p>
              </div>
              <IncidentHistory incidents={report.incidents} historyDays={report.historyDays} />
            </section>
          </>
        )}
      </div>
    </div>
  );
}
