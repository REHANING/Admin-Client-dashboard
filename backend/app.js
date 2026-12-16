const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const { securityHeaders } = require('./middleware/securityHeaders');
const morgan = require('morgan');

const { clientUrls, isProduction, serveFrontend, frontendDist } = require('./config/env');
const mongoSanitize = require('./middleware/sanitize');
const { apiLimiter } = require('./middleware/rateLimiter');
const { noStore, setStaticCacheHeaders, REVALIDATE_HTML } = require('./middleware/cacheControl');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const routes = require('./routes');

const app = express();

app.set('trust proxy', 1); // correct client IPs behind Nginx / load balancers (rate limiting)
app.set('etag', 'weak'); // ETags on every response → cheap 304 revalidation (explicit for clarity)
app.disable('x-powered-by');

// Security headers: CSP, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy (+ helmet defaults).
app.use(securityHeaders());

// CSP violation reports (sent by browsers). Logged without IPs or cookies; no response body.
app.post('/api/csp-report', apiLimiter, express.json({ type: ['application/csp-report', 'application/reports+json', 'application/json'], limit: '20kb' }), (req, res) => {
  const r = req.body?.['csp-report'] || req.body?.[0]?.body || req.body || {};
  console.warn('⚠ CSP violation:', r['violated-directive'] || r.effectiveDirective || '?', '→', r['blocked-uri'] || r.blockedURL || '?', 'on', (r['document-uri'] || r.documentURL || '').split('?')[0]);
  res.status(204).end();
});
app.use(
  cors({
    origin(origin, cb) {
      // Allow same-origin / server-to-server / curl (no Origin header) and whitelisted frontends.
      if (!origin || clientUrls.includes(origin)) return cb(null, true);
      return cb(null, false);
    },
    credentials: true,
  })
);
// LOCAL DEMO ONLY: mock Sentry receiver + alert webhook (MOCK_MONITORING=true). Before the JSON parser on purpose.
require('./monitoring/mockMonitoring').mountMockMonitoring(app);
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(mongoSanitize);
// Data minimisation (GDPR Art. 5(1)(c), PECA-aware): request logs record no IP
// addresses, user-agents or query strings, which can contain personal data.
morgan.token('path', (req) => req.originalUrl.split('?')[0]);
app.use(morgan(isProduction ? ':date[iso] :method :path :status :response-time ms' : 'dev'));

// API: `no-store` by default; public catalog routes opt in to stale-while-revalidate.
app.use('/api', apiLimiter, noStore, routes);

// Built frontend (single-server deployment) with long-lived caching for hashed assets.
const indexHtml = path.join(frontendDist, 'index.html');
if (serveFrontend && fs.existsSync(indexHtml)) {
  app.use(express.static(frontendDist, { index: false, etag: true, lastModified: true, setHeaders: setStaticCacheHeaders }));
  // SPA fallback: client-side routes (/dashboard, /admin/plans…) get index.html, always revalidated.
  app.get(/^(?!\/api(?:\/|$)).*/, (req, res, next) => {
    if (!req.accepts('html')) return next();
    res.set('Cache-Control', REVALIDATE_HTML);
    return res.sendFile(indexHtml);
  });
  console.log(`✔ Serving frontend build from ${frontendDist}`);
} else {
  app.get('/', (_req, res) => res.json({ success: true, name: 'PKHosting API', version: '1.0.0', docs: '/api/health' }));
}

app.use(notFound);
app.use(errorHandler);

module.exports = app;
