/**
 * The services the demo status page checks, and how each one is checked.
 * Every check returns { ok, latencyMs, reason } where `reason` is short and safe to show
 * publicly (no URLs, hostnames or stack traces).
 *
 * These are the demo's own services on this machine. They are not pkhosting.com.
 */
const mongoose = require('mongoose');
const { docker } = require('../staging/docker/dockerCli');
const { port, clientUrls } = require('../config/env');
const { serverErrors } = require('../monitoring/errorRate');

const TIMEOUT_MS = Number(process.env.STATUS_CHECK_TIMEOUT_MS) || 5000;

/** Short public reason for a failed check. */
const publicReason = (err) => {
  const m = [err?.name, err?.code, err?.cause?.code, err?.message].filter(Boolean).join(' ');
  if (/TimeoutError|AbortError|timed out/i.test(m)) return 'timed out';
  if (/ECONNREFUSED/i.test(m)) return 'connection refused';
  if (/ENOTFOUND|EAI_AGAIN/i.test(m)) return 'host not found';
  if (/ECONNRESET/i.test(m)) return 'connection reset';
  return 'check failed';
};

const timed = async (fn) => {
  const t0 = Date.now();
  try {
    await fn();
    return { ok: true, latencyMs: Date.now() - t0, reason: null };
  } catch (err) {
    return { ok: false, latencyMs: Date.now() - t0, reason: err.publicReason || publicReason(err) };
  }
};

const withTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error('timed out'), { publicReason: 'timed out' })), ms).unref())]);

/** HTTP check: passes on any 2xx/3xx answer within the timeout. */
const httpCheck = (url, { timeoutMs = TIMEOUT_MS } = {}) => () =>
  timed(async () => {
    const res = await fetch(url, { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) });
    if (res.status >= 400) throw Object.assign(new Error(`HTTP ${res.status}`), { publicReason: `HTTP ${res.status}` });
  });

/** MongoDB check: the connection is open and answers a ping. */
const mongoCheck = () =>
  timed(async () => {
    if (mongoose.connection.readyState !== 1) throw Object.assign(new Error('not connected'), { publicReason: 'not connected' });
    await withTimeout(mongoose.connection.db.admin().ping(), TIMEOUT_MS);
  });

/** Docker check: the engine that runs staging sites answers `docker version`. */
const dockerCheck = () =>
  timed(async () => {
    try {
      await docker(['version', '--format', '{{.Server.Version}}'], { timeout: TIMEOUT_MS });
    } catch (err) {
      throw Object.assign(err, { publicReason: /timed out/i.test(err.message) ? 'timed out' : 'engine not reachable' });
    }
  });

/**
 * Fails when the API has had at least `threshold` unexpected server errors (5xx) in the error window,
 * even if its health endpoint still answers. Connects error monitoring to the status page.
 */
const errorRateCheck = (counter, threshold) => async () => {
  const n = counter.count();
  return n >= threshold ? { ok: false, latencyMs: 0, reason: 'high server error rate' } : { ok: true, latencyMs: 0, reason: null };
};

/** All checks must pass; the first failure wins. Latency is the slowest. */
const allOf = (...checks) => async () => {
  let latencyMs = 0;
  for (const check of checks) {
    const r = await check();
    latencyMs = Math.max(latencyMs, r.latencyMs);
    if (!r.ok) return { ...r, latencyMs };
  }
  return { ok: true, latencyMs, reason: null };
};

const ERROR_THRESHOLD = Number(process.env.STATUS_ERROR_THRESHOLD) || 5;

const websiteUrl = process.env.STATUS_WEBSITE_URL || clientUrls[0];
const apiUrl = process.env.STATUS_API_URL || `http://127.0.0.1:${port}/api/health`;

/** Order = order on the page. */
const SERVICES = [
  { key: 'website', name: 'Website', description: 'The demo website is serving pages.', check: httpCheck(websiteUrl) },
  {
    key: 'client-area',
    name: 'Client area & billing',
    description: 'The API behind login, the dashboard and billing is answering without a burst of server errors.',
    check: allOf(httpCheck(apiUrl), errorRateCheck(serverErrors, ERROR_THRESHOLD)),
  },
  { key: 'database', name: 'Database', description: 'The database answers a ping.', check: mongoCheck },
  { key: 'staging-node', name: 'Staging node (Docker)', description: 'The Docker engine that runs staging sites is answering.', check: dockerCheck },
];

module.exports = { SERVICES, httpCheck, mongoCheck, dockerCheck, publicReason, errorRateCheck, allOf };
