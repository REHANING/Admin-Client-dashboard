import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { clientApi } from '../api/services';
import { getErrorMessage } from '../api/axiosClient';

const DashboardContext = createContext(null);

/**
 * Shared client-area data (subscriptions + stats) for every dashboard page.
 * Pages call `refresh()` after mutations, or `patchSubscription()` for instant
 * local updates.
 */
export function DashboardProvider({ children }) {
  const [state, setState] = useState({ subscriptions: [], openTickets: [], stats: null, loading: true, error: '' });

  const refresh = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setState((s) => ({ ...s, loading: s.subscriptions.length === 0 }));
    try {
      const data = await clientApi.getDashboard();
      setState({ subscriptions: data.subscriptions || [], openTickets: data.openTickets || [], stats: data.stats || null, loading: false, error: '' });
    } catch (err) {
      setState((s) => ({ ...s, loading: false, error: getErrorMessage(err) }));
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const patchSubscription = useCallback((id, patch) => {
    setState((s) => ({
      ...s,
      subscriptions: s.subscriptions.map((sub) => (sub._id === id ? { ...sub, ...patch } : sub)),
    }));
  }, []);

  const value = useMemo(() => {
    const hosting = state.subscriptions.filter((s) => s.type === 'hosting');
    const domains = state.subscriptions.filter((s) => s.type === 'domain');
    return { ...state, hosting, domains, refresh, patchSubscription };
  }, [state, refresh, patchSubscription]);

  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>;
}

export const useDashboard = () => {
  const ctx = useContext(DashboardContext);
  if (!ctx) throw new Error('useDashboard must be used inside <DashboardProvider>');
  return ctx;
};
