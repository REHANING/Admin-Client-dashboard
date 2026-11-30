const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const REQUIRED = ['MONGO_URI', 'JWT_SECRET'];
const missing = REQUIRED.filter((key) => !process.env[key]);
if (missing.length) {
  throw new Error(
    `Missing required environment variables: ${missing.join(', ')}. ` +
      'Copy .env.example to .env and fill in the values.'
  );
}

const toInt = (value, fallback) => {
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
};

const toFloat = (value, fallback) => {
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : fallback;
};

module.exports = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: toInt(process.env.PORT, 5000),
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrls: (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  bcryptSaltRounds: 12,
  // General API limit per IP per 15 min. The dashboards poll live progress
  // (~1-3 req/s while a pipeline runs), so this must comfortably exceed that.
  apiRateLimitPer15Min: toInt(process.env.API_RATE_LIMIT_PER_15MIN, 3000),
  cache: Object.freeze({
    // Public pricing/catalog responses: fresh for maxAge, then served stale while
    // revalidating in the background for up to staleWhileRevalidate seconds.
    pricing: Object.freeze({
      maxAge: toInt(process.env.PRICING_CACHE_MAX_AGE, 60),
      staleWhileRevalidate: toInt(process.env.PRICING_CACHE_SWR, 600),
      staleIfError: toInt(process.env.PRICING_CACHE_STALE_IF_ERROR, 86400),
    }),
  }),
  security: Object.freeze({
    // Add `includeSubDomains; preload` eligibility. Only enable once you're ready to submit to hstspreload.org.
    hstsPreload: process.env.HSTS_PRELOAD === 'true',
    // Upgrade http:// sub-requests to https:// (production only; would break plain-http local testing).
    upgradeInsecureRequests: process.env.CSP_UPGRADE_INSECURE ? process.env.CSP_UPGRADE_INSECURE === 'true' : process.env.NODE_ENV === 'production',
    // Allow Google Analytics hosts in the CSP (only if VITE_GA_ID is configured on the frontend).
    allowGoogleAnalytics: process.env.CSP_ALLOW_GOOGLE_ANALYTICS === 'true',
    // Extra API origins for connect-src when the frontend calls an API on another domain.
    extraConnectSrc: (process.env.CSP_CONNECT_SRC || '').split(',').map((s) => s.trim()).filter(Boolean),
  }),
  // Serve the built React app (frontend/dist) from Express with cache headers.
  // Defaults to on in production when the build exists.
  serveFrontend: process.env.SERVE_FRONTEND ? process.env.SERVE_FRONTEND === 'true' : process.env.NODE_ENV === 'production',
  frontendDist: process.env.FRONTEND_DIST || path.resolve(__dirname, '..', '..', 'frontend', 'dist'),
  staging: Object.freeze({
    baseDomain: process.env.STAGING_BASE_DOMAIN || 'pkhosting.com',
    stepDelayMs: toInt(process.env.STAGING_STEP_DELAY_MS, 1200),
    failureRate: Math.min(Math.max(toFloat(process.env.STAGING_FAILURE_RATE, 0), 0), 1),
    rateLimitPerMin: toInt(process.env.STAGING_RATE_LIMIT_PER_MIN, 10),
  }),
});
