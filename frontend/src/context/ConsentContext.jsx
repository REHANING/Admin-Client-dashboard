import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import axiosClient from '../api/axiosClient';
import { useSite } from './SiteContext';
import { loadAnalytics } from '../utils/analytics';

/**
 * Cookie / local-storage consent (GDPR + ePrivacy, PECA-aware).
 * - Nothing non-essential is stored or loaded before an explicit choice.
 * - "Reject" is as easy as "Accept" (same prominence, one click).
 * - Choices are versioned: changing `policyVersion` in the CMS re-asks everyone.
 * - Consent expires after 12 months and must be renewed.
 * - Every choice is logged server-side (POST /api/public/consent) as proof.
 */
export const CONSENT_KEY = 'pk_consent';
const MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;

export const CATEGORIES = [
  { key: 'necessary', label: 'Strictly necessary', locked: true, description: 'Keeps you logged in, remembers your cart during checkout and stores this consent choice. The site cannot work without these.' },
  { key: 'preferences', label: 'Preferences', description: 'Remembers choices like dismissing the offer banner.' },
  { key: 'analytics', label: 'Analytics', description: 'Anonymous statistics that help us understand which pages are used, so we can improve the site.' },
  { key: 'marketing', label: 'Marketing', description: 'Used to measure ad campaigns and show relevant offers on other websites.' },
];

const DENY_ALL = { necessary: true, preferences: false, analytics: false, marketing: false };
const ALLOW_ALL = { necessary: true, preferences: true, analytics: true, marketing: true };

const ConsentContext = createContext(null);

const readStored = () => {
  try {
    return JSON.parse(localStorage.getItem(CONSENT_KEY) || 'null');
  } catch {
    return null;
  }
};

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`);

export function ConsentProvider({ children }) {
  const { config, loading } = useSite();
  const policyVersion = typeof config.policyVersion === 'string' && config.policyVersion ? config.policyVersion : '2026-11';
  const [stored, setStored] = useState(readStored);
  const [prefsOpen, setPrefsOpen] = useState(false);

  // Valid = same policy version and younger than 12 months.
  const valid = Boolean(stored && stored.version === policyVersion && Date.now() - new Date(stored.timestamp).getTime() < MAX_AGE_MS);
  const categories = valid ? { ...DENY_ALL, ...stored.categories, necessary: true } : DENY_ALL;
  const needsChoice = !loading && !valid;

  const save = useCallback(
    async (action, cats) => {
      const record = {
        id: stored?.id || newId(),
        version: policyVersion,
        timestamp: new Date().toISOString(),
        action,
        categories: { ...cats, necessary: true },
      };
      localStorage.setItem(CONSENT_KEY, JSON.stringify(record)); // strictly necessary: stores the choice itself
      setStored(record);
      setPrefsOpen(false);

      // Withdrawn preferences → remove any optional data we already stored.
      if (!record.categories.preferences) {
        Object.keys(sessionStorage).filter((k) => k.startsWith('pk_promo_dismissed')).forEach((k) => sessionStorage.removeItem(k));
      }

      try {
        await axiosClient.post('/public/consent', {
          consentId: record.id,
          action,
          categories: { preferences: record.categories.preferences, analytics: record.categories.analytics, marketing: record.categories.marketing },
        });
      } catch {
        /* the local choice still applies; logging is best-effort */
      }
    },
    [stored?.id, policyVersion]
  );

  // Load optional scripts only once consent exists (and only the allowed ones).
  useEffect(() => {
    if (valid && categories.analytics) loadAnalytics();
  }, [valid, categories.analytics]);

  const value = useMemo(
    () => ({
      categories,
      hasConsent: (key) => Boolean(categories[key]),
      needsChoice,
      consentRecord: valid ? stored : null,
      policyVersion,
      acceptAll: () => save('accept_all', ALLOW_ALL),
      rejectAll: () => save('reject_all', DENY_ALL),
      savePreferences: (cats) => save('custom', cats),
      withdraw: () => save('withdraw', DENY_ALL),
      prefsOpen,
      openPreferences: () => setPrefsOpen(true),
      closePreferences: () => setPrefsOpen(false),
    }),
    [categories, needsChoice, valid, stored, policyVersion, save, prefsOpen]
  );

  return <ConsentContext.Provider value={value}>{children}</ConsentContext.Provider>;
}

export const useConsent = () => {
  const ctx = useContext(ConsentContext);
  if (!ctx) throw new Error('useConsent must be used inside <ConsentProvider>');
  return ctx;
};
