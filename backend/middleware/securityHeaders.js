/**
 * HTTP security headers: CSP, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy
 * (plus helmet's other defaults: X-Content-Type-Options, COOP, CORP, etc.).
 *
 * CSP is strict for scripts: only same-origin files, with NO 'unsafe-inline' and NO
 * 'unsafe-eval'. Vite's production build emits only external script files, so
 * this works without nonces. Injected inline <script> (XSS) is therefore blocked.
 */
const helmet = require('helmet');
const { security, isProduction } = require('../config/env');

const GA = {
  script: ['https://www.googletagmanager.com'],
  connect: ['https://www.google-analytics.com', 'https://region1.google-analytics.com', 'https://www.googletagmanager.com'],
  img: ['https://www.google-analytics.com', 'https://www.googletagmanager.com'],
};

const buildCspDirectives = () => {
  const ga = security.allowGoogleAnalytics;
  const directives = {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'", ...(ga ? GA.script : [])],
    // React sets inline style attributes (progress bars etc.), which needs 'unsafe-inline' for styles only.
    styleSrc: ["'self'", "'unsafe-inline'"],
    imgSrc: ["'self'", 'data:', 'blob:', ...(ga ? GA.img : [])],
    fontSrc: ["'self'", 'data:'], // fonts are self-hosted (@fontsource)
    connectSrc: ["'self'", ...security.extraConnectSrc, ...(ga ? GA.connect : [])],
    frameSrc: ["'none'"],
    frameAncestors: ["'none'"], // modern clickjacking protection (pairs with X-Frame-Options: DENY)
    objectSrc: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    manifestSrc: ["'self'"],
    workerSrc: ["'self'"],
    reportUri: ['/api/csp-report'],
  };
  if (security.upgradeInsecureRequests) directives.upgradeInsecureRequests = [];
  return directives;
};

/** Browser features this site never needs: denied for the page and any embedded content. */
const PERMISSIONS_POLICY = [
  'accelerometer=()',
  'autoplay=()',
  'browsing-topics=()',
  'camera=()',
  'display-capture=()',
  'encrypted-media=()',
  'geolocation=()',
  'gyroscope=()',
  'magnetometer=()',
  'microphone=()',
  'midi=()',
  'payment=()',
  'publickey-credentials-get=()',
  'screen-wake-lock=()',
  'serial=()',
  'usb=()',
  'xr-spatial-tracking=()',
  'fullscreen=(self)',
].join(', ');

const permissionsPolicy = (_req, res, next) => {
  res.setHeader('Permissions-Policy', PERMISSIONS_POLICY);
  next();
};

const securityHeaders = () => [
  helmet({
    contentSecurityPolicy: { useDefaults: false, directives: buildCspDirectives() },
    strictTransportSecurity: {
      maxAge: 63072000, // 2 years
      includeSubDomains: true,
      preload: security.hstsPreload,
    },
    frameguard: { action: 'deny' }, // X-Frame-Options: DENY
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    crossOriginEmbedderPolicy: false,
  }),
  permissionsPolicy,
];

module.exports = { securityHeaders, buildCspDirectives, PERMISSIONS_POLICY, isProduction };
