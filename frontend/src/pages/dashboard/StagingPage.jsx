import { useEffect, useMemo, useState } from 'react';
import { stagingApi } from '../../api/services';
import { useSearchParams } from 'react-router-dom';
import { GitBranch, AlertCircle, Layers, ShieldCheck, Zap, Undo2 } from 'lucide-react';
import PageHeader from '../../components/dashboard/ui/PageHeader';
import EmptyState from '../../components/dashboard/ui/EmptyState';
import ProvisionCard from '../../components/dashboard/staging/ProvisionCard';
import StagingEnvironmentCard from '../../components/dashboard/staging/StagingEnvironmentCard';
import DeploymentLogsConsole from '../../components/dashboard/staging/DeploymentLogsConsole';
import useStagingManager from '../../components/dashboard/staging/useStagingManager';
import { useDashboard } from '../../context/DashboardContext';

const subIdOf = (env) => (typeof env.subscriptionId === 'object' ? env.subscriptionId?._id : env.subscriptionId);

export default function StagingPage() {
  const [params] = useSearchParams();
  const focusSubId = params.get('sub');
  const { hosting, refresh: refreshDashboard } = useDashboard();
  const [logsKey, setLogsKey] = useState(0);
  const [focusLogId, setFocusLogId] = useState(null);

  const { envs, logs, loading, error, provision, runAction, updateSettings } = useStagingManager({
    onStarted: (logId) => {
      setFocusLogId(logId);
      setLogsKey((k) => k + 1);
    },
    onSettled: () => {
      setLogsKey((k) => k + 1);
      refreshDashboard({ silent: true });
    },
  });

  // Active hosting sites that don't have a staging env yet.
  const eligible = useMemo(() => {
    const taken = new Set(envs.map(subIdOf));
    return hosting.filter((s) => s.status === 'active' && !taken.has(s._id));
  }, [hosting, envs]);

  const highlightedEnv = focusSubId ? envs.find((e) => subIdOf(e) === focusSubId) : null;

  // "Manage Staging" from the overview scrolls to that site's environment.
  useEffect(() => {
    if (!highlightedEnv) return;
    const t = setTimeout(() => document.getElementById(`staging-${highlightedEnv._id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
    return () => clearTimeout(t);
  }, [highlightedEnv?._id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Honest environment label: this build is a demo and is not connected to PKHosting.
  const [providerInfo, setProviderInfo] = useState(null);
  useEffect(() => {
    stagingApi.provider().then(setProviderInfo).catch(() => {});
  }, []);

  return (
    <div className="space-y-8">
      <PageHeader title="Staging & Deployments" subtitle="Clone your live site, test changes safely, and push to production in one click." />

      {providerInfo && !providerInfo.connectedToPKHosting && (
        <div role="note" data-testid="demo-environment-notice" className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <p>
            <span className="font-semibold">{providerInfo.label}.</span>{' '}
            {providerInfo.name === 'docker'
              ? 'The sites below run in Docker containers on this computer (localhost). No PKHosting server, account or API is used.'
              : 'Steps are simulated. No PKHosting server, account or API is used.'}
          </p>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { icon: Zap, title: 'Instant clones', text: 'Files + database copied in seconds' },
          { icon: ShieldCheck, title: 'Private & sanitized', text: 'Password protected, PII anonymised, noindex' },
          { icon: Undo2, title: 'Safe deploys', text: 'Automatic pre-deploy backups' },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <Icon className="h-5 w-5 shrink-0 text-brand-500" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-navy-900">{title}</p>
              <p className="truncate text-xs text-slate-500">{text}</p>
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4" /> {error}
        </div>
      )}

      {focusSubId && !loading && !highlightedEnv && eligible.some((s) => s._id === focusSubId) && (
        <div className="flex items-center gap-2 rounded-xl border border-electric-600/20 bg-electric-50 px-4 py-3 text-sm text-electric-700">
          <GitBranch className="h-4 w-4" /> This site has no staging environment yet. It’s preselected below, so create one in a single click.
        </div>
      )}

      <ProvisionCard eligible={eligible} envs={envs} logs={logs} onProvision={provision} preselectSubId={focusSubId} />

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Layers className="h-5 w-5 text-electric-600" /> Active Staging Environments</h2>
          <span className="text-sm text-slate-500">{envs.length} environment{envs.length === 1 ? '' : 's'}</span>
        </div>
        {loading ? (
          <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        ) : envs.length ? (
          <div className="space-y-6">
            {envs.map((env) => (
              <StagingEnvironmentCard
                key={env._id}
                env={env}
                log={logs[env._id]}
                highlight={highlightedEnv?._id === env._id}
                onAction={runAction}
                onSettings={updateSettings}
              />
            ))}
          </div>
        ) : (
          <EmptyState icon={GitBranch} title="No staging environments yet" text="Use 1-Click Provision above to create a private copy of your live website." />
        )}
      </section>

      <section>
        <h2 className="mb-4 text-lg font-bold">Live Deployment & Audit Logs</h2>
        <DeploymentLogsConsole refreshKey={logsKey} focusLogId={focusLogId} />
      </section>
    </div>
  );
}
