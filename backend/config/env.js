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
  staging: Object.freeze({
    baseDomain: process.env.STAGING_BASE_DOMAIN || 'pkhosting.com',
    stepDelayMs: toInt(process.env.STAGING_STEP_DELAY_MS, 1200),
    failureRate: Math.min(Math.max(toFloat(process.env.STAGING_FAILURE_RATE, 0), 0), 1),
    rateLimitPerMin: toInt(process.env.STAGING_RATE_LIMIT_PER_MIN, 10),
  }),
});
