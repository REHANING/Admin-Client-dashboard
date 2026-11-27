import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { publicApi } from '../api/services';
import { FALLBACK_CONFIG, FALLBACK_DOMAINS, FALLBACK_PLANS } from '../config/fallbacks';

const SiteContext = createContext(null);
const CHANNEL = 'pk-site-updates';

/**
 * Loads all public data once on app start. Each request is independent
 * (Promise.allSettled): if one fails, the others still render and the failed
 * one falls back to bundled defaults.
 *
 * Admin edits call `notifySiteUpdated()`, which refreshes this tab and, via
 * BroadcastChannel, every other open tab of the site. A failed refresh never
 * replaces good data with fallbacks: the last good data is kept.
 */
export function SiteProvider({ children }) {
  const [state, setState] = useState({
    plans: [],
    domains: [],
    config: FALLBACK_CONFIG,
    loading: true,
    offline: false,
    updatedAt: null,
  });
  const hasLive = useRef({ plans: false, domains: false, config: false });

  const load = useCallback(async () => {
    const [plansRes, domainsRes, configRes] = await Promise.allSettled([
      publicApi.getPlans(),
      publicApi.getDomainExtensions(),
      publicApi.getSiteConfig(),
    ]);

    const ok = (r) => r.status === 'fulfilled';
    setState((prev) => {
      const next = { ...prev, loading: false, updatedAt: Date.now() };

      if (ok(plansRes) && Array.isArray(plansRes.value)) {
        next.plans = plansRes.value;
        hasLive.current.plans = true;
      } else if (!hasLive.current.plans) next.plans = FALLBACK_PLANS;

      if (ok(domainsRes) && Array.isArray(domainsRes.value) && domainsRes.value.length) {
        next.domains = domainsRes.value;
        hasLive.current.domains = true;
      } else if (!hasLive.current.domains) next.domains = FALLBACK_DOMAINS;

      if (ok(configRes)) {
        const live = configRes.value?.config || {};
        // Drop nulls so a cleared CMS value falls back instead of rendering "null".
        const clean = Object.fromEntries(Object.entries(live).filter(([, v]) => v !== null && v !== undefined));
        next.config = { ...FALLBACK_CONFIG, ...clean };
        hasLive.current.config = true;
      }

      next.offline = !ok(plansRes) || !ok(domainsRes) || !ok(configRes);
      return next;
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Cross-tab refresh when an admin saves something.
  const channelRef = useRef(null);
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined;
    const ch = new BroadcastChannel(CHANNEL);
    ch.onmessage = (e) => e.data === 'updated' && load();
    channelRef.current = ch;
    return () => ch.close();
  }, [load]);

  const notifySiteUpdated = useCallback(async () => {
    await load();
    channelRef.current?.postMessage('updated');
  }, [load]);

  const value = useMemo(() => ({ ...state, refresh: load, notifySiteUpdated }), [state, load, notifySiteUpdated]);
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export const useSite = () => {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error('useSite must be used inside <SiteProvider>');
  return ctx;
};

/** Read one config key with a guaranteed fallback. */
export const useSiteConfig = (key, fallback) => {
  const { config } = useSite();
  const v = config?.[key];
  return v === undefined || v === null || v === '' ? fallback ?? FALLBACK_CONFIG[key] : v;
};
