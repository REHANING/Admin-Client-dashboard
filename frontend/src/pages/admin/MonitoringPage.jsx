// @ts-check
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/dashboard/ui/PageHeader';
import { adminApi } from '../../api/services';
import { formatPkt } from '../../utils/status';

const ON = 'bg-brand-100 text-brand-700';
const OFF = 'bg-slate-100 text-slate-600';

/** @param {{ on: boolean, label: string, hint: string }} props */
function ConfigItem({ on, label, hint }) {
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold text-navy-900">{label}</p>
        <span className={`badge ${on ? ON : OFF}`}>{on ? 'On' : 'Off'}</span>
      </div>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
  );
}

/** Admin: error monitoring and uptime alerts in one place. */
export default function MonitoringPage() {
  const [data, setData] = useState(/** @type {any} */ (null));
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await adminApi.monitoring());
      setError('');
    } catch {
      setError('Could not load monitoring data.');
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader title="Monitoring & alerts" subtitle="Server and browser errors (Sentry) and uptime alerts from the status monitor." />
      {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {!data && !error && <p className="text-slate-500">Loading…</p>}

      {data && (
        <>
          {data.config.mockMonitoring && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800" data-testid="mock-note">
              Local demo: errors go to a mock Sentry receiver and alerts to a mock webhook inside this demo, not to sentry.io or Slack.
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <ConfigItem on={data.config.sentryBackend} label="Sentry (server)" hint="Unexpected 5xx errors are reported. No personal data." />
            <ConfigItem on={data.config.alertWebhook} label="Alert webhook" hint="Incidents opened/resolved are posted to the team channel." />
            <ConfigItem on={data.config.mockMonitoring} label="Mock receivers (demo)" hint="Local stand-ins for Sentry and the chat webhook." />
          </div>

          <section className="card" aria-labelledby="alerts-title">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 id="alerts-title" className="font-bold text-navy-900">Uptime alerts sent</h2>
              <p className="text-sm text-slate-500">
                One row per channel each time an incident opened or resolved. The same incidents are on the public <Link to="/status" className="text-brand-600 underline">status page</Link>.
              </p>
            </div>
            {data.alerts.length === 0 ? (
              <p className="px-5 py-4 text-sm text-slate-500">No alerts yet.</p>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr><th className="px-5 py-2">Time</th><th className="px-5 py-2">Service</th><th className="px-5 py-2">Event</th><th className="px-5 py-2">Channel</th><th className="px-5 py-2">Result</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.alerts.map((/** @type {any} */ a) => (
                    <tr key={a._id} data-testid="alert-row">
                      <td className="px-5 py-2 text-slate-600">{formatPkt(a.at)}</td>
                      <td className="px-5 py-2 font-medium text-navy-900">{a.service}</td>
                      <td className="px-5 py-2">{a.type === 'opened' ? 'Incident opened' : 'Incident resolved'}</td>
                      <td className="px-5 py-2">{a.channel}</td>
                      <td className="px-5 py-2">{a.ok ? <span className={`badge ${ON}`}>Delivered</span> : <span className="badge bg-red-100 text-red-700">Failed{a.error ? `: ${a.error}` : ''}</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {data.config.mockMonitoring && (
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="card" aria-labelledby="sentry-title">
                <div className="border-b border-slate-100 px-5 py-4">
                  <h2 id="sentry-title" className="font-bold text-navy-900">Mock Sentry inbox (demo)</h2>
                  <p className="text-sm text-slate-500">What the real Sentry SDKs sent, after personal data was removed.</p>
                </div>
                <ul className="divide-y divide-slate-100">
                  {data.mockSentryEvents.length === 0 && <li className="px-5 py-4 text-sm text-slate-500">No events yet.</li>}
                  {data.mockSentryEvents.map((/** @type {any} */ e) => (
                    <li key={e.eventId} className="px-5 py-3 text-sm" data-testid="sentry-event">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-medium text-navy-900">{e.title}</p>
                        <span className={`badge ${e.level === 'error' ? 'bg-red-100 text-red-700' : OFF}`}>{e.level}</span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {e.platform === 'javascript' ? 'Browser' : 'Server'} · {formatPkt(e.at)}
                        {e.tags?.route ? ` · ${e.tags.method || ''} ${e.tags.route}` : ''}
                        {e.tags?.kind === 'uptime' ? ` · uptime ${e.tags.incident_status}` : ''}
                        {e.url ? ` · ${e.url}` : ''} · user data: {e.hasUser ? 'yes' : 'none'}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="card" aria-labelledby="webhook-title">
                <div className="border-b border-slate-100 px-5 py-4">
                  <h2 id="webhook-title" className="font-bold text-navy-900">Mock team chat webhook (demo)</h2>
                  <p className="text-sm text-slate-500">The alert messages the team channel would receive.</p>
                </div>
                <ul className="divide-y divide-slate-100">
                  {data.mockWebhookMessages.length === 0 && <li className="px-5 py-4 text-sm text-slate-500">No messages yet.</li>}
                  {data.mockWebhookMessages.map((/** @type {any} */ m, /** @type {number} */ i) => (
                    <li key={`${m.at}-${i}`} className="whitespace-pre-line px-5 py-3 text-sm text-slate-700" data-testid="webhook-message">
                      <span className="text-xs text-slate-400">{formatPkt(m.at)}</span>
                      {'\n'}
                      {m.text}
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}
