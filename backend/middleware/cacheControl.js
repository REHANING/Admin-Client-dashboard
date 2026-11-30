/**
 * HTTP caching policy.
 *
 * API:
 *   - Default for every /api response: `no-store`. Account, billing and staging
 *     data must never be kept by browsers or shared caches/CDNs.
 *   - Public catalog (plans, domain prices, site content): short fresh window +
 *     stale-while-revalidate. Visitors get prices instantly from cache while the
 *     browser/CDN refreshes them in the background. ETags make revalidation a
 *     cheap 304 when nothing changed. Clients can force a fresh copy with the
 *     request header `Cache-Control: no-cache` (used after admin edits).
 *
 * Static frontend files (when Express serves the built SPA):
 *   - Content-hashed build files (/assets/name-<hash>.js|css|woff2…): 1 year, immutable.
 *   - HTML (index.html): `no-cache`, so it's always revalidated and new deploys show up immediately.
 *   - Other public files (logos, favicons): 1 day fresh + 7 days stale-while-revalidate.
 */
const path = require('path');
const { cache } = require('../config/env');

const noStore = (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};

/** Shared-cacheable, stale-while-revalidate policy for public catalog data. */
const pricingCache = (_req, res, next) => {
  const { maxAge, staleWhileRevalidate, staleIfError } = cache.pricing;
  res.set(
    'Cache-Control',
    `public, max-age=${maxAge}, s-maxage=${maxAge}, stale-while-revalidate=${staleWhileRevalidate}, stale-if-error=${staleIfError}`
  );
  next();
};

const IMMUTABLE = 'public, max-age=31536000, immutable';
const REVALIDATE_HTML = 'no-cache';
const PUBLIC_FILE = 'public, max-age=86400, stale-while-revalidate=604800';

/** Vite names build output like `index-Ch7ZwyQB.js` (8+ char content hash). */
const HASHED_FILE = /-[A-Za-z0-9_-]{8,}\.[a-z0-9]+$/i;

const staticCacheControlFor = (filePath) => {
  const p = filePath.replace(/\\/g, '/');
  const base = path.posix.basename(p);
  if (base.endsWith('.html')) return REVALIDATE_HTML;
  if (p.includes('/assets/') && HASHED_FILE.test(base)) return IMMUTABLE;
  return PUBLIC_FILE;
};

/** `setHeaders` hook for express.static. */
const setStaticCacheHeaders = (res, filePath) => {
  res.setHeader('Cache-Control', staticCacheControlFor(filePath));
};

module.exports = { noStore, pricingCache, setStaticCacheHeaders, staticCacheControlFor, IMMUTABLE, REVALIDATE_HTML, PUBLIC_FILE };
