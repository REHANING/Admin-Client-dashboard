const router = require('express').Router();
const ctrl = require('../controllers/publicController');
const validate = require('../middleware/validate');
const { domainCheckRules } = require('../validators/clientValidators');
const { body } = require('express-validator');
const { optionalAuth } = require('../middleware/auth');
const { recordConsent } = require('../controllers/privacyController');
const rateLimit = require('express-rate-limit');
const { pricingCache } = require('../middleware/cacheControl');

const consentLimiter = rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false });

// Pricing & catalog data: cacheable with stale-while-revalidate (see middleware/cacheControl.js).
router.get('/plans', pricingCache, ctrl.getPlans);
router.get('/plans/:slug', pricingCache, ctrl.getPlanBySlug);
router.get('/domains', pricingCache, ctrl.getDomainExtensions);
router.get('/site-config', pricingCache, ctrl.getSiteConfig);
// Status page: stored checks and incidents (inherits no-store, always fresh).
router.get('/status', require('../status').getStatus);
// Live availability must never be cached (inherits no-store).
router.get('/domains/check', domainCheckRules, validate, ctrl.checkDomain);

// Cookie-banner consent records (anonymous; linked to the account if logged in)
router.post(
  '/consent',
  consentLimiter,
  optionalAuth,
  body('consentId').isString().matches(/^[a-zA-Z0-9-]{8,64}$/).withMessage('Invalid consentId'),
  body('action').isIn(['accept_all', 'reject_all', 'custom', 'withdraw']).withMessage('Invalid action'),
  body('categories').optional().isObject(),
  body('categories.preferences').optional().isBoolean().toBoolean(),
  body('categories.analytics').optional().isBoolean().toBoolean(),
  body('categories.marketing').optional().isBoolean().toBoolean(),
  validate,
  recordConsent
);

module.exports = router;
