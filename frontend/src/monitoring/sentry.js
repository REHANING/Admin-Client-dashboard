// @ts-check
/**
 * Browser error monitoring (Sentry). Off unless VITE_SENTRY_DSN is set at build time.
 * No session replay, no performance tracing, no personal data: collection is switched off at the
 * source (dataCollection) and anything left is scrubbed before sending (scrubEvent.js).
 */
import * as Sentry from '@sentry/react';
import { scrubEvent } from './scrubEvent';

/** @type {import('@sentry/react').BrowserOptions['dataCollection']} */
export const NO_PERSONAL_DATA = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  stackFrameVariables: false,
  databaseQueryData: false,
  queues: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
};

let enabled = false;

export const initSentry = () => {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn || enabled) return enabled;
  Sentry.init({
    dsn,
    environment: import.meta.env.VITE_SENTRY_ENVIRONMENT || import.meta.env.MODE,
    release: import.meta.env.VITE_RELEASE || undefined,
    // Sentry v11 collects user info, cookies, headers and query strings by default: turn all of it off.
    dataCollection: NO_PERSONAL_DATA,
    tracesSampleRate: 0,
    beforeSend: scrubEvent,
  });
  enabled = true;
  return enabled;
};

export const isMonitoringEnabled = () => enabled;
