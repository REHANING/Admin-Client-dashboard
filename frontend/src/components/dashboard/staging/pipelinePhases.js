/**
 * Phase definitions per pipeline action. Keys match the `phase` tags the
 * backend stamps on every DeploymentLog entry (see backend/utils/stagingEngine.js).
 */
const PHASES = {
  provision: [
    { key: 'allocate', label: 'Allocating isolated container & subdomain' },
    { key: 'files', label: 'Cloning production file system & assets' },
    { key: 'database', label: 'Replicating & sanitizing database snapshot' },
    { key: 'config', label: 'Configuring SSL & environment variables' },
    { key: 'done', label: 'Staging Ready!' },
  ],
  clone: [
    { key: 'files', label: 'Syncing latest production files & assets' },
    { key: 'database', label: 'Replicating & sanitizing database snapshot' },
    { key: 'config', label: 'Re-applying staging configuration' },
    { key: 'done', label: 'Staging synced with live' },
  ],
  reset: [
    { key: 'files', label: 'Wiping staging & re-cloning files' },
    { key: 'database', label: 'Replicating & sanitizing database snapshot' },
    { key: 'config', label: 'Re-applying staging configuration' },
    { key: 'done', label: 'Staging reset complete' },
  ],
  deploy_to_live: [
    { key: 'preflight', label: 'Pre-flight checks' },
    { key: 'backup', label: 'Creating pre-deploy backup of live site' },
    { key: 'files', label: 'Syncing files staging → production' },
    { key: 'database', label: 'Merging database into production' },
    { key: 'live', label: 'Purging caches & health check' },
    { key: 'done', label: 'Deployed to live 🚀' },
  ],
  delete: [
    { key: 'teardown', label: 'Removing staging container, files, database & DNS' },
    { key: 'done', label: 'Staging destroyed' },
  ],
};

export const ACTION_LABELS = {
  provision: 'Provision',
  clone: 'Re-Clone',
  reset: 'Reset',
  deploy_to_live: 'Deploy to Live',
  delete: 'Destroy',
};

/** Phases for an action, respecting deploy options (files-only, no backup). */
export const getPhases = (action, options = {}) => {
  let phases = PHASES[action] || [];
  if (action === 'deploy_to_live') {
    if (options?.createBackup === false) phases = phases.filter((p) => p.key !== 'backup');
    if (options?.scope === 'files') phases = phases.filter((p) => p.key !== 'database');
  }
  return phases;
};

/**
 * → [{ ...phase, state: 'done' | 'active' | 'pending' | 'failed' }]
 * Driven by log.currentPhase (the phase of the step running right now).
 */
export const computePhaseStates = (phases, log) => {
  if (!log) return phases.map((p, i) => ({ ...p, state: i === 0 ? 'active' : 'pending' }));
  if (log.status === 'success') return phases.map((p) => ({ ...p, state: 'done' }));

  const keys = phases.map((p) => p.key);
  let idx = keys.indexOf(log.currentPhase);
  if (idx === -1) idx = 0; // queued / unknown → first phase

  return phases.map((p, i) => {
    if (i < idx) return { ...p, state: 'done' };
    if (i === idx) return { ...p, state: log.status === 'failed' ? 'failed' : 'active' };
    return { ...p, state: 'pending' };
  });
};

/** Status to display for an env, accounting for the running action. */
export const displayStatus = (env) => {
  switch (env.currentAction) {
    case 'delete': return 'deleting';
    case 'deploy_to_live': return 'deploying';
    case 'clone':
    case 'reset': return 'cloning';
    case 'provision': return env.status === 'ready' ? 'provisioning' : env.status;
    default: return env.status;
  }
};
