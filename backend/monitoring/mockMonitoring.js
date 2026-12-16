/**
 * LOCAL DEMO ONLY (MOCK_MONITORING=true). The demo has no Sentry account and no Slack, so:
 *  - POST /api/:projectId/envelope/  receives what the real Sentry SDKs send (point SENTRY_DSN /
 *    VITE_SENTRY_DSN at this server, e.g. http://demo@localhost:5070/1) and keeps the events in memory;
 *  - POST /mock/alert-webhook        receives uptime alerts (set ALERT_WEBHOOK_URL to it);
 *  - GET  /api/demo/server-error     throws on purpose, to test error capture.
 * Nothing here is sent to sentry.io or any other outside service.
 */
const zlib = require('zlib');
const express = require('express');

const MAX = 200;
const inbox = { sentryEvents: [], webhookMessages: [] };
const keep = (list, item) => {
  list.unshift(item);
  if (list.length > MAX) list.pop();
};

/** Sentry envelope (newline-delimited JSON) → the event items in it, summarised. */
const parseEnvelope = (text) => {
  const lines = String(text).split('\n');
  const events = [];
  for (let i = 1; i < lines.length - 1; i += 2) {
    let header;
    try {
      header = JSON.parse(lines[i]);
    } catch {
      continue;
    }
    if (header.type !== 'event') continue;
    let e;
    try {
      e = JSON.parse(lines[i + 1]);
    } catch {
      continue;
    }
    const ex = e.exception?.values?.[e.exception.values.length - 1];
    events.push({
      eventId: e.event_id,
      level: e.level || (ex ? 'error' : 'info'),
      platform: e.platform,
      // captureMessage events can carry an exception entry with no type (only a stack), so fall back to the message.
      title: ex?.type
        ? `${ex.type}: ${ex.value}`
        : e.message?.formatted || e.message || e.logentry?.message || ex?.value || '(no message)',
      environment: e.environment,
      release: e.release || null,
      tags: e.tags || {},
      url: e.request?.url || null,
      hasUser: Boolean(e.user),
      at: e.timestamp ? new Date(e.timestamp * 1000) : new Date(),
    });
  }
  return events;
};

const mountMockMonitoring = (app) => {
  if (process.env.MOCK_MONITORING !== 'true') return false;

  app.post('/api/:projectId/envelope', express.raw({ type: () => true, limit: '2mb' }), (req, res) => {
    let body = req.body || Buffer.alloc(0);
    if (/gzip/i.test(req.get('content-encoding') || '')) body = zlib.gunzipSync(body);
    for (const ev of parseEnvelope(body.toString('utf8'))) keep(inbox.sentryEvents, { ...ev, project: req.params.projectId });
    res.json({});
  });

  app.post('/mock/alert-webhook', express.json({ limit: '100kb' }), (req, res) => {
    keep(inbox.webhookMessages, { at: new Date(), ...req.body });
    res.status(204).end();
  });

  app.get('/api/demo/server-error', () => {
    throw new Error('Demo: deliberate server error to test error monitoring');
  });

  console.log('⚠ MOCK_MONITORING on: local mock Sentry receiver and alert webhook (demo only)');
  return true;
};

module.exports = { mountMockMonitoring, parseEnvelope, inbox };
