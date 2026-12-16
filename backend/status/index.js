/**
 * Status page wiring: the monitor that runs in the API process and the public handler.
 *   STATUS_MONITOR=off            do not run checks (e.g. for scripts)
 *   STATUS_CHECK_INTERVAL_MS=60000 how often to check (default 1 minute)
 */
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { SERVICES } = require('./checks');
const store = require('./store');
const { createMonitor } = require('./monitor');
const { buildStatusReport } = require('./report');
const { createAlerter } = require('../monitoring/alerts');
const { isSentryEnabled, reportIncident } = require('../monitoring/sentry');
const { clientUrls } = require('../config/env');

const intervalMs = Math.max(5000, Number(process.env.STATUS_CHECK_INTERVAL_MS) || 60000);
const alerter = createAlerter({
  webhookUrl: process.env.ALERT_WEBHOOK_URL,
  statusPageUrl: process.env.STATUS_PAGE_URL || `${clientUrls[0]}/status`,
  sentry: { enabled: isSentryEnabled, report: reportIncident },
  saveAlert: store.saveAlert,
});

/** Uptime alert for every incident the monitor opens or resolves; the incident records when the team was told. */
const onIncident = async (type, incident) => {
  const { at, delivered } = await alerter.notify(type, incident);
  await store.recordIncidentAlert(incident._id, { type, at, delivered });
};

const monitor = createMonitor({ services: SERVICES, store, onIncident, log: (m) => console.log(m) });

const startStatusMonitor = () => {
  if (process.env.STATUS_MONITOR === 'off') return;
  monitor.start(intervalMs);
  console.log(`✔ Status monitor checking ${SERVICES.length} services every ${Math.round(intervalMs / 1000)}s`);
};

/**
 * @route   GET /api/public/status
 * @access  Public (never cached: inherits no-store)
 */
const getStatus = asyncHandler(async (_req, res) => {
  const data = await buildStatusReport({ services: SERVICES, store, now: new Date(), intervalSec: Math.round(intervalMs / 1000) });
  return sendSuccess(res, { data });
});

module.exports = { startStatusMonitor, stopStatusMonitor: monitor.stop, getStatus };
