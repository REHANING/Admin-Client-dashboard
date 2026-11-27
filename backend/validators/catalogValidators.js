const { body } = require('express-validator');
const { PLAN_CATEGORIES } = require('../config/constants');

/**
 * Builds rule sets for create (all required) or update (all optional) so both
 * share the exact same constraints.
 */
const opt = (chain, isUpdate) => (isUpdate ? chain.optional() : chain);

const price = (field, isUpdate, required = true) => {
  const chain = body(field).isFloat({ min: 0, max: 10000000 }).withMessage(`${field} must be a positive number`).toFloat();
  return isUpdate || !required ? chain.optional({ values: 'null' }) : chain;
};

const limit = (field) =>
  body(field).optional().isInt({ min: -1 }).withMessage(`${field} must be an integer (-1 = unlimited)`).toInt();

const planRules = (isUpdate = false) => [
  opt(body('name').isString().trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2-80 characters'), isUpdate),
  body('slug').optional().isString().trim().isLength({ min: 2, max: 80 }),
  opt(body('category').isIn(PLAN_CATEGORIES).withMessage(`Category must be one of: ${PLAN_CATEGORIES.join(', ')}`), isUpdate),
  body('tagline').optional().isString().trim().isLength({ max: 160 }),
  price('monthlyPricePKR', isUpdate),
  price('yearlyPricePKR', isUpdate),
  price('originalPricePKR', isUpdate, false),
  body('discountBadge').optional({ values: 'null' }).isString().trim().isLength({ max: 60 }),
  opt(body('specs').isObject().withMessage('specs must be an object'), isUpdate),
  limit('specs.websitesCount'),
  opt(
    body('specs.storageSSD').isInt({ min: -1 }).withMessage('specs.storageSSD (GB) is required, -1 = unlimited').toInt(),
    isUpdate
  ),
  limit('specs.bandwidth'),
  limit('specs.emailAccounts'),
  body('specs.backupRetentionDays').optional().isInt({ min: 0, max: 365 }).toInt(),
  body('specs.freeSSL').optional().isBoolean().toBoolean(),
  body('specs.freeDomain').optional().isBoolean().toBoolean(),
  body('specs.cpuCores').optional().isInt({ min: 1, max: 256 }).toInt(),
  body('specs.ramGB').optional().isFloat({ min: 0.5, max: 2048 }).toFloat(),
  body('features').optional().isArray({ max: 40 }).withMessage('features must be an array (max 40)'),
  body('features.*').isString().trim().isLength({ min: 1, max: 120 }).withMessage('Each feature must be 1-120 characters'),
  body('isPopular').optional().isBoolean().toBoolean(),
  body('isActive').optional().isBoolean().toBoolean(),
  body('sortOrder').optional().isInt().toInt(),
];

const domainExtensionRules = (isUpdate = false) => [
  opt(
    body('tld')
      .isString()
      .trim()
      .toLowerCase()
      .customSanitizer((v) => (v.startsWith('.') ? v : `.${v}`))
      .matches(/^\.[a-z]{2,}(\.[a-z]{2,})?$/)
      .withMessage('TLD must look like ".com" or ".com.pk"'),
    isUpdate
  ),
  price('registerPricePKR', isUpdate),
  price('renewPricePKR', isUpdate, false),
  price('originalPricePKR', isUpdate, false),
  body('billingCycleYears').optional().isIn([1, 2, '1', '2']).withMessage('billingCycleYears must be 1 or 2').toInt(),
  body('promoBadge').optional({ values: 'null' }).isString().trim().isLength({ max: 60 }),
  body('isActive').optional().isBoolean().toBoolean(),
  body('sortOrder').optional().isInt().toInt(),
];

module.exports = { planRules, domainExtensionRules };
