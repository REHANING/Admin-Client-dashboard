import { useCallback, useEffect, useRef, useState } from 'react';
import { stagingApi } from '../../../api/services';
import { getErrorMessage } from '../../../api/axiosClient';
import usePolling from '../../../hooks/usePolling';
import { useToast } from '../../../context/ToastContext';
import { ACTION_LABELS } from './pipelinePhases';

const POLL_MS = 1000;

const SUCCESS_TOASTS = {
  provision: (e) => `Staging ready: ${e.stagingDomain} 🎉`,
  clone: (e) => `${e.stagingDomain} re-synced from live`,
  reset: (e) => `${e.stagingDomain} reset to a fresh copy of live`,
  deploy_to_live: (e) => `Deployed to ${e.productionDomain} 🚀`,
  delete: (e) => `Staging ${e.stagingDomain} destroyed`,
};

/** Keep the populated `subscriptionId` when the API returns an unpopulated one. */
const mergeEnv = (prev, next) => ({
  ...prev,
  ...next,
  subscriptionId: typeof next.subscriptionId === 'object' && next.subscriptionId ? next.subscriptionId : prev?.subscriptionId ?? next.subscriptionId,
});

/**
 * All staging state + actions for the Staging page.
 * - envs: staging environments
 * - logs: { [envId]: latest DeploymentLog } (live while a pipeline runs)
 * Polls every second, but only while at least one env is busy.
 */
export default function useStagingManager({ onStarted, onSettled } = {}) {
  const toast = useToast();
  const [envs, setEnvs] = useState([]);
  const [logs, setLogs] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const running = useRef(new Map()); // envId → { action, env snapshot }
  const callbacks = useRef({ onStarted, onSettled });
  callbacks.current = { onStarted, onSettled };

  const load = useCallback(async () => {
    try {
      const list = await stagingApi.list();
      setEnvs(list);
      setError('');
      list.filter((e) => e.currentAction).forEach((e) => running.current.set(e._id, { action: e.currentAction, env: e }));
      // Hydrate live logs for anything already running (e.g. after a page refresh).
      const busy = list.filter((e) => e.currentAction);
      const details = await Promise.allSettled(busy.map((e) => stagingApi.get(e._id)));
      details.forEach((r, i) => {
        if (r.status === 'fulfilled' && r.value.latestLog) setLogs((m) => ({ ...m, [busy[i]._id]: r.value.latestLog }));
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const settle = useCallback(
    (id, log) => {
      const run = running.current.get(id);
      running.current.delete(id);
      if (!run) return;
      if (log?.status === 'failed') {
        const lastError = [...(log.logs || [])].reverse().find((l) => l.level === 'error');
        toast.error(`${ACTION_LABELS[run.action]} failed: ${lastError?.message || 'unknown error'}`, { duration: 8000 });
      } else {
        toast.success(SUCCESS_TOASTS[run.action]?.(run.env) || 'Operation complete');
      }
      callbacks.current.onSettled?.(run.action, log);
    },
    [toast]
  );

  const busyIds = envs.filter((e) => e.currentAction).map((e) => e._id);

  const poll = async () => {
    const ids = busyIds;
    const results = await Promise.allSettled(ids.map((id) => stagingApi.get(id)));
    results.forEach((r, i) => {
      const id = ids[i];
      if (r.status === 'fulfilled') {
        const { staging, latestLog } = r.value;
        setEnvs((list) => list.map((e) => (e._id === id ? mergeEnv(e, staging) : e)));
        if (latestLog) setLogs((m) => ({ ...m, [id]: latestLog }));
        if (!staging.currentAction) settle(id, latestLog);
      } else if (r.reason?.response?.status === 404) {
        // Deleted: the delete pipeline finished.
        setEnvs((list) => list.filter((e) => e._id !== id));
        setLogs((m) => ({ ...m, [id]: { ...(m[id] || {}), status: 'success', currentPhase: 'done' } }));
        settle(id, { status: 'success' });
      }
    });
  };
  usePolling(poll, busyIds.length ? POLL_MS : null);

  /** Optimistically mark an env busy with a placeholder log until the first poll. */
  const markStarted = (env, action, res, options) => {
    running.current.set(env._id, { action, env });
    setEnvs((list) => {
      const exists = list.some((e) => e._id === env._id);
      const next = { ...res.staging, currentAction: action };
      return exists ? list.map((e) => (e._id === env._id ? mergeEnv(e, next) : e)) : [next, ...list];
    });
    setLogs((m) => ({
      ...m,
      [env._id]: { _id: res.deploymentLogId, action, status: 'in_progress', currentPhase: 'queued', currentStep: 0, totalSteps: 0, logs: [], options, startedAt: new Date().toISOString() },
    }));
    callbacks.current.onStarted?.(res.deploymentLogId);
  };

  const provision = async (payload) => {
    const res = await stagingApi.provision(payload);
    markStarted(res.staging, 'provision', res);
    return res;
  };

  const runAction = async (env, action, options) => {
    const calls = {
      clone: () => stagingApi.clone(env._id),
      reset: () => stagingApi.reset(env._id),
      deploy_to_live: () => stagingApi.deploy(env._id, options),
      delete: () => stagingApi.destroy(env._id),
    };
    const res = await calls[action]();
    markStarted(env, action, res, options);
    return res;
  };

  const updateSettings = async (env, payload) => {
    const res = await stagingApi.updateSettings(env._id, payload);
    setEnvs((list) => list.map((e) => (e._id === env._id ? mergeEnv(e, res.staging) : e)));
    return res.credentials;
  };

  return { envs, logs, loading, error, reload: load, provision, runAction, updateSettings };
}
