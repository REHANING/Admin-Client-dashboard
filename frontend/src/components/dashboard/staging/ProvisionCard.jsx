import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Rocket, Sparkles, ChevronDown, ExternalLink, CheckCircle2, XCircle, Server, Plus, Lock } from 'lucide-react';
import PipelineProgress from './PipelineProgress';
import CredentialsBox from './CredentialsBox';
import Toggle from '../ui/Toggle';
import Spinner from '../../ui/Spinner';
import { getErrorMessage } from '../../../api/axiosClient';
import { useToast } from '../../../context/ToastContext';

const PHP_VERSIONS = ['7.4', '8.0', '8.1', '8.2', '8.3'];
const NODE_VERSIONS = ['18', '20', '22'];

/**
 * 1-click provision & clone. After clicking, the card turns into a live
 * pipeline tracker for the new environment until it is ready.
 */
export default function ProvisionCard({ eligible, envs, logs, onProvision, preselectSubId }) {
  const toast = useToast();
  const [subscriptionId, setSubscriptionId] = useState('');
  const [phpVersion, setPhpVersion] = useState('8.2');
  const [nodeVersion, setNodeVersion] = useState('20');
  const [passwordProtected, setPasswordProtected] = useState(true);
  const [advanced, setAdvanced] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [trackedId, setTrackedId] = useState(null);
  const [credentials, setCredentials] = useState(null);

  // Default / preselected subscription.
  useEffect(() => {
    if (preselectSubId && eligible.some((s) => s._id === preselectSubId)) setSubscriptionId(preselectSubId);
    else if (!eligible.some((s) => s._id === subscriptionId)) setSubscriptionId(eligible[0]?._id || '');
  }, [eligible, preselectSubId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Resume tracking a provision that is already running (e.g. after navigation).
  useEffect(() => {
    if (trackedId) return;
    const running = envs.find((e) => e.currentAction === 'provision');
    if (running) setTrackedId(running._id);
  }, [envs, trackedId]);

  const tracked = trackedId ? envs.find((e) => e._id === trackedId) : null;
  const trackedLog = trackedId ? logs[trackedId] : null;

  const submit = async () => {
    if (!subscriptionId) return;
    setSubmitting(true);
    try {
      const res = await onProvision({ subscriptionId, phpVersion, nodeVersion, passwordProtected });
      setTrackedId(res.staging._id);
      setCredentials(res.credentials?.password ? res.credentials : null);
      toast.info(`Provisioning ${res.staging.stagingDomain}…`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setTrackedId(null);
    setCredentials(null);
  };

  return (
    <section className="card overflow-hidden">
      <div className="relative overflow-hidden bg-navy-900 px-6 py-5">
        <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-electric-600 text-white shadow-lg">
            <Sparkles className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-white">1-Click Provision & Clone</h2>
            <p className="text-sm text-slate-400">Spin up a private copy of your live site in seconds.</p>
          </div>
        </div>
      </div>

      <div className="p-6">
        {tracked || trackedLog ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Provisioning staging for</p>
                <p className="truncate font-semibold text-navy-900">{tracked?.productionDomain}</p>
              </div>
              {tracked && (
                <a
                  href={tracked.previewUrl || `https://${tracked.stagingDomain}`}
                  target="_blank"
                  rel="noreferrer"
                  className={`badge max-w-full gap-1.5 truncate bg-electric-50 px-3 py-1 font-mono text-electric-700 ${tracked.currentAction ? 'pointer-events-none opacity-60' : 'hover:bg-electric-100'}`}
                >
                  {tracked.stagingDomain} <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              )}
            </div>

            <PipelineProgress action="provision" log={trackedLog} progressPercent={tracked?.progressPercent} />

            <CredentialsBox credentials={credentials} />

            {trackedLog?.status === 'success' && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-500/30 bg-brand-50 p-4">
                <p className="flex items-center gap-2 font-semibold text-brand-700">
                  <CheckCircle2 className="h-5 w-5" /> Staging Ready! Test away safely.
                </p>
                <div className="flex gap-2">
                  {tracked && (
                    <a href={tracked.previewUrl || `https://${tracked.stagingDomain}`} target="_blank" rel="noreferrer" className="btn-primary px-4 py-2">
                      Open staging <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                  <button type="button" onClick={reset} className="btn-outline px-4 py-2">Done</button>
                </div>
              </div>
            )}
            {trackedLog?.status === 'failed' && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-red-700">
                  <XCircle className="h-5 w-5" /> Provisioning failed. Use “Reset” on the environment below to retry.
                </p>
                <button type="button" onClick={reset} className="btn-outline px-4 py-2">Dismiss</button>
              </div>
            )}
          </div>
        ) : eligible.length === 0 ? (
          <div className="flex flex-col items-start gap-3 rounded-xl bg-slate-50 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Server className="h-5 w-5 text-slate-400" />
              <p className="text-sm text-slate-600">
                {envs.length ? 'Every active hosting site already has a staging environment.' : 'You need an active hosting plan to create a staging environment.'}
              </p>
            </div>
            <Link to="/#pricing" className="btn-outline px-4 py-2"><Plus className="h-4 w-4" /> Add hosting</Link>
          </div>
        ) : (
          <div className="space-y-5">
            <div>
              <label htmlFor="provision-sub" className="label">Production website</label>
              <select id="provision-sub" value={subscriptionId} onChange={(e) => setSubscriptionId(e.target.value)} className="input">
                {eligible.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.domainName} ({s.planSnapshot?.name || 'Hosting'})
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-slate-500">Only active hosting sites without a staging environment are listed.</p>
            </div>

            <button type="button" onClick={() => setAdvanced((a) => !a)} className="flex items-center gap-1 text-sm font-semibold text-electric-600 hover:text-electric-700" aria-expanded={advanced}>
              Advanced options <ChevronDown className={`h-4 w-4 transition ${advanced ? 'rotate-180' : ''}`} />
            </button>
            {advanced && (
              <div className="grid animate-fade-in-up gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="prov-php" className="label">PHP version</label>
                  <select id="prov-php" value={phpVersion} onChange={(e) => setPhpVersion(e.target.value)} className="input">
                    {PHP_VERSIONS.map((v) => <option key={v} value={v}>PHP {v}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="prov-node" className="label">Node.js version</label>
                  <select id="prov-node" value={nodeVersion} onChange={(e) => setNodeVersion(e.target.value)} className="input">
                    {NODE_VERSIONS.map((v) => <option key={v} value={v}>Node {v}</option>)}
                  </select>
                </div>
                <div>
                  <span className="label">Password protect</span>
                  <div className="flex h-[42px] items-center gap-3">
                    <Toggle checked={passwordProtected} onChange={setPasswordProtected} label="Password protect staging" />
                    <span className="flex items-center gap-1 text-sm text-slate-600"><Lock className="h-3.5 w-3.5" /> {passwordProtected ? 'On' : 'Off'}</span>
                  </div>
                </div>
              </div>
            )}

            <button type="button" onClick={submit} disabled={submitting || !subscriptionId} className="btn-primary w-full py-3.5 text-base">
              {submitting ? <Spinner className="h-5 w-5" /> : <Rocket className="h-5 w-5" />}
              1-Click Create Staging Environment
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
