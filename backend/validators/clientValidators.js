const { body, query } = require('express-validator');
const { SUBSCRIPTION_TYPES, BILLING_CYCLES } = require('../config/constants');
const { normalizeDomain, isValidDomain } = require('../utils/domain');

const purchaseRules = [
  body('type').optional().isIn(SUBSCRIPTION_TYPES).withMessage(`type must be one of: ${SUBSCRIPTION_TYPES.join(', ')}`),
  body('planId')
    .if(body('type').not().equals('domain'))
    .isMongoId()
    .withMessage('A valid planId is required for hosting'),
  body('domainName')
    .isString()
    .customSanitizer(normalizeDomain)
    .custom(isValidDomain)
    .withMessage('Please provide a valid domain, e.g. mystore.pk'),
  body('billingCycle').optional().isIn(BILLING_CYCLES).withMessage('billingCycle must be monthly or yearly'),
  body('years').optional().isInt({ min: 1, max: 10 }).withMessage('years must be 1-10').toInt(),
  body('autoRenew').optional().isBoolean().toBoolean(),
];

const toggleRules = [body('enabled').isBoolean().withMessage('enabled must be true or false').toBoolean()];

const createBackupRules = [body('label').optional().isString().trim().isLength({ max: 100 })];

const domainCheckRules = [
  query('domain')
    .isString()
    .trim()
    .isLength({ min: 1, max: 253 })
    .withMessage('Query parameter "domain" is required'),
];

module.exports = { purchaseRules, toggleRules, createBackupRules, domainCheckRules };
