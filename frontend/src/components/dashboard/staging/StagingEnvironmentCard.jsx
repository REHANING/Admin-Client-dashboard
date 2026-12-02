import { useState } from 'react';
import {
  Globe, ArrowRight, ExternalLink, RefreshCw, Rocket, Trash2, RotateCcw, Clock, UploadCloud, HardDrive, Lock, LockOpen, KeyRound, AlertTriangle, Server,
} from 'lucide-react';
import StatusBadge from '../ui/StatusBadge';
import Toggle from '../ui/Toggle';
import Spinner from '../../ui/Spinner';
import PipelineProgress from './PipelineProgress';
import CredentialsBox from './CredentialsBox';
import { DeployModal, DestroyModal, ResyncModal } from './StagingModals';
import { displayStatus } from './pipelinePhases';
import { formatDateTime, formatMB, timeAgo } from '../../../utils/format';
import { getErrorMessage } from '../../../api/axiosClient';
import { useToast } from '../../../context/ToastContext';

const PHP_VERSIONS = ['7.4', '8.0', '8.1', '8.2', '8.3'];
const NODE_VERSIONS = ['18', '20', '22'];

function Meta({ icon: Icon, label, value, title }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2.5" title={title}>
      <p className="flex items-center gap-1.5 text-xs text-slate-500"><Icon className="h-3.5 w-3.5" /> {label}</p>
      <p className="mt-0.5 truncate text-sm font-semibold text-navy-900">{value}</p>
    </div>
  );
}

export default function StagingEnvironmentCard({ env, log, highlight, onAction, onSettings }) {
  const toast = useToast();
  const [modal, setModal] = useState(null); // 'deploy' | 'destroy' | 'clone' | 'reset'
  const [saving, setSaving] = useState(null); // field being saved
  const [credentials, setCredentials] = useState(null);
  const [pwOpen, setPwOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');

  const busy = Boolean(env.currentAction);
  const status = displayStatus(env);
  const isReady = env.status === 'ready' && !busy;
  const canDeploy = !busy && (env.status === 'ready' || (env.status === 'failed' && env.lastClonedAt));
  const canDestroy = !busy && ['ready', 'failed'].includes(env.status);
  const planName = typeof env.subscriptionId === 'object' ? env.subscriptionId?.planSnapshot?.name : null;

  /** Wraps an action so modals know whether to close (true) or stay open (false). */
  const act = async (action, options) => {
    try {
      await onAction(env, action, options);
      setModal(null);
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err));
      return false;
    }
  };

  const save = async (field, payload, successMsg) => {
    setSaving(field);
    try {
      const creds = await onSettings(env, payload);
      if (creds?.password) setCredentials(creds);
      toast.success(successMsg);
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err));
      return false;
    } finally {
      setSaving(null);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    const ok = await save('password', { stagingPassword: newPassword, passwordProtected: true }, 'Staging password updated');
    if (ok) {
      setCredentials({ username: env.stagingUsername || 'staging', password: newPassword });
      setNewPassword('');
      setPwOpen(false);
    }
  };

  return (
    <article id={`staging-${env._id}`} className={`card overflow-hidden transition ${highlight ? 'ring-2 ring-electric-600 ring-offset-2' : ''}`}>
      {/* URLs + status */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-5">
        <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm">
          <a href={env.productionPreviewUrl || `https://${env.productionDomain}`} target="_blank" rel="noreferrer" className="badge gap-1.5 bg-brand-50 px-3 py-1.5 text-sm text-brand-700 hover:bg-brand-100" title="Production (live) site">
            <Globe className="h-3.5 w-3.5" /> {env.productionDomain}
          </a>
          <ArrowRight className="h-4 w-4 rotate-180 text-slate-300" />
          <a
            href={env.previewUrl || `https://${env.stagingDomain}`}
            target="_blank"
            rel="noreferrer"
            className={`badge gap-1.5 bg-electric-50 px-3 py-1.5 font-mono text-[13px] text-electric-700 ${busy ? 'pointer-events-none opacity-60' : 'hover:bg-electric-100'}`}
            title="Open staging site"
          >
            {env.passwordProtected ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5" />} {env.stagingDomain} <ExternalLink className="h-3 w-3" />
          </a>
        </div>
        <div className="flex items-center gap-2">
          {env.providerName === 'docker' && (
            <span
              className="badge bg-amber-50 text-amber-700"
              title="Demo on local Docker, not connected to PKHosting: WordPress, files and database run in Docker containers on this computer"
              data-testid="demo-docker-badge"
            >
              <Server className="h-3 w-3" /> Demo: local Docker
            </span>
          )}
          <StatusBadge status={status} />
        </div>
      </div>

      <div className="space-y-5 p-5">
        {/* Live pipeline (provision is shown in the provision card) */}
        {busy && (
          <div className="rounded-xl border border-electric-600/20 bg-electric-50/30 p-4">
            <PipelineProgress action={env.currentAction} log={log} progressPercent={env.progressPercent} compact={env.currentAction === 'provision'} />
          </div>
        )}

        {env.status === 'failed' && !busy && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
            <div>
              <p className="font-semibold text-red-700">Last operation failed</p>
              <p className="text-red-600">{env.errorMessage || 'Unknown error'}</p>
              <p className="mt-1 text-xs text-red-500">Your live site is unaffected. Reset staging to rebuild it from live, or retry the deploy.</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Meta icon={Clock} label="Last cloned" value={timeAgo(env.lastClonedAt)} title={formatDateTime(env.lastClonedAt)} />
          <Meta icon={UploadCloud} label="Last deployed" value={timeAgo(env.lastDeployedAt)} title={formatDateTime(env.lastDeployedAt)} />
          <Meta icon={HardDrive} label="Disk usage" value={formatMB(env.diskUsageMB)} />
          <Meta icon={Server} label="Plan" value={planName || 'Hosting'} />
        </div>

        {/* Runtime & security settings */}
        <div className="grid gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-3">
          <div>
            <label htmlFor={`php-${env._id}`} className="mb-1 block text-xs font-medium text-slate-500">PHP runtime</label>
            <div className="relative">
              <select
                id={`php-${env._id}`}
                value={env.phpVersion}
                disabled={busy || saving === 'php'}
                onChange={(e) => save('php', { phpVersion: e.target.value }, `PHP switched to ${e.target.value}`)}
                className="input py-2"
              >
                {PHP_VERSIONS.map((v) => <option key={v} value={v}>PHP {v}</option>)}
              </select>
              {saving === 'php' && <Spinner className="absolute right-8 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />}
            </div>
          </div>
          <div>
            <label htmlFor={`node-${env._id}`} className="mb-1 block text-xs font-medium text-slate-500">Node.js runtime</label>
            <div className="relative">
              <select
                id={`node-${env._id}`}
                value={env.nodeVersion}
                disabled={busy || saving === 'node'}
                onChange={(e) => save('node', { nodeVersion: e.target.value }, `Node.js switched to ${e.target.value}`)}
                className="input py-2"
              >
                {NODE_VERSIONS.map((v) => <option key={v} value={v}>Node {v}</option>)}
              </select>
              {saving === 'node' && <Spinner className="absolute right-8 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />}
            </div>
          </div>
          <div>
            <span className="mb-1 block text-xs font-medium text-slate-500">Password protection</span>
            <div className="flex h-[38px] items-center gap-3">
              <Toggle
                checked={Boolean(env.passwordProtected)}
                loading={saving === 'protect'}
                disabled={busy}
                onChange={(v) => save('protect', { passwordProtected: v }, v ? 'Staging is now password protected 🔒' : 'Password protection disabled. Staging is publicly reachable')}
                label="Password protection"
              />
              <span className="text-sm text-slate-600">{env.passwordProtected ? 'Private' : 'Public'}</span>
              {env.passwordProtected && (
                <button type="button" onClick={() => setPwOpen((o) => !o)} disabled={busy} className="ml-auto flex items-center gap-1 text-xs font-semibold text-electric-600 hover:text-electric-700 disabled:opacity-50">
                  <KeyRound className="h-3.5 w-3.5" /> Change
                </button>
              )}
            </div>
          </div>
          {pwOpen && (
            <form onSubmit={changePassword} className="flex animate-fade-in-up gap-2 sm:col-span-3">
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New staging password (min 8 chars)"
                className="input py-2"
                autoComplete="new-password"
                aria-label="New staging password"
              />
              <button type="submit" className="btn-dark shrink-0 py-2" disabled={saving === 'password'}>
                {saving === 'password' ? <Spinner className="h-4 w-4" /> : 'Save'}
              </button>
            </form>
          )}
        </div>

        <CredentialsBox credentials={credentials} onDismiss={() => setCredentials(null)} />
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-2 border-t border-slate-100 bg-slate-50/60 p-4">
        <button type="button" onClick={() => setModal('clone')} disabled={!isReady} className="btn-outline py-2">
          <RefreshCw className="h-4 w-4" /> Re-Clone from Live
        </button>
        <button type="button" onClick={() => setModal('deploy')} disabled={!canDeploy} className="btn-electric py-2">
          <Rocket className="h-4 w-4" /> 1-Click Push to Live
        </button>
        {env.status === 'failed' && !busy && (
          <button type="button" onClick={() => setModal('reset')} className="btn-outline py-2">
            <RotateCcw className="h-4 w-4" /> Reset Staging
          </button>
        )}
        <button type="button" onClick={() => setModal('destroy')} disabled={!canDestroy} className="btn ml-auto border border-red-200 bg-white py-2 text-red-600 hover:bg-red-50">
          <Trash2 className="h-4 w-4" /> Destroy Staging
        </button>
      </div>

      <DeployModal env={env} open={modal === 'deploy'} onClose={() => setModal(null)} onConfirm={(opts) => act('deploy_to_live', opts)} />
      <DestroyModal env={env} open={modal === 'destroy'} onClose={() => setModal(null)} onConfirm={() => act('delete')} />
      <ResyncModal env={env} action={modal === 'reset' ? 'reset' : 'clone'} open={modal === 'clone' || modal === 'reset'} onClose={() => setModal(null)} onConfirm={() => act(modal)} />
    </article>
  );
}
