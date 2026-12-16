/**
 * Sentry error monitoring for the API. Off unless SENTRY_DSN is set.
 *   SENTRY_DSN          project DSN (in the local demo: the mock receiver, see mockMonitoring.js)
 *   SENTRY_ENVIRONMENT  defaults to NODE_ENV
 *   SENTRY_RELEASE      e.g. the git commit
 */
const Sentry = require('@sentry/node');
const { scrubEvent } = require('./scrub');

const NO_PERSONAL_DATA = Object.freeze({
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
});

let enabled = false;

const initSentry = () => {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn || enabled) return enabled;
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || 'development',
    release: process.env.SENTRY_RELEASE || undefined,
    // Sentry v11 collects user info, cookies, headers, bodies and query strings by default: turn all of it off.
    dataCollection: NO_PERSONAL_DATA,
    tracesSampleRate: 0,
    beforeSend: scrubEvent,
    // Sentry's Express integration would capture route errors itself, before our error handler, and then
    // drop our report (with its route tag) as a duplicate. Our error handler is the one place that reports.
    integrations: [Sentry.expressIntegration({ shouldHandleError: false })],
  });
  enabled = true;
  console.log('✔ Sentry error monitoring on');
  return enabled;
};

const isSentryEnabled = () => enabled;

/** Report an unexpected server error. No-op when Sentry is off. */
const reportError = (err, { method, path } = {}) => {
  if (!enabled) return null;
  return Sentry.captureException(err, { tags: { method, route: path } });
};

/** Report an uptime incident change as a Sentry message (an "alert" the team sees next to errors). */
const reportIncident = (type, incident) => {
  if (!enabled) return null;
  return Sentry.captureMessage(type === 'opened' ? `Uptime: ${incident.title}` : `Uptime: ${incident.serviceName} resolved`, {
    level: type === 'opened' ? 'error' : 'info',
    tags: { kind: 'uptime', service: incident.service, incident: String(incident._id), incident_status: type },
  });
};

const flushSentry = (ms = 2000) => (enabled ? Sentry.flush(ms) : Promise.resolve(true));

module.exports = { NO_PERSONAL_DATA, initSentry, isSentryEnabled, reportError, reportIncident, flushSentry };
