const rateLimit = require('express-rate-limit');
const { staging, apiRateLimitPer15Min } = require('../config/env');

const message = (msg) => ({ success: false, message: msg });

/** General API limiter. */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: apiRateLimitPer15Min,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: message('Too many requests, please try again later.'),
});

/** Stricter limiter for login/register to slow down brute-force attempts. */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 25,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: message('Too many authentication attempts. Try again in 15 minutes.'),
});

/** Limiter for expensive staging pipeline triggers. */
const stagingActionLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: staging.rateLimitPerMin,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: message('Too many staging operations. Please wait a minute.'),
});

module.exports = { apiLimiter, authLimiter, stagingActionLimiter };
