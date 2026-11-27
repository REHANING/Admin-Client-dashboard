const { body, param, query } = require('express-validator');
const {
  ROLES,
  SUBSCRIPTION_STATUS,
  STAGING_STATUS,
  CONFIG_TYPES,
} = require('../config/constants');

const configKeyParam = param('key')
  .matches(/^[a-zA-Z][a-zA-Z0-9_]{1,63}$/)
  .withMessage('Invalid config key');

const configUpsertRules = [
  configKeyParam,
  body('value').exists().withMessage('value is required (use null to clear)'),
  body('type').optional().isIn(CONFIG_TYPES).withMessage(`type must be one of: ${CONFIG_TYPES.join(', ')}`),
  body('section').optional().isString().trim().isLength({ min: 1, max: 40 }),
  body('label').optional().isString().trim().isLength({ max: 100 }),
  body('description').optional().isString().trim().isLength({ max: 300 }),
  body('isPublic').optional().isBoolean().toBoolean(),
];

const configBulkRules = [
  body('items').isArray({ min: 1, max: 100 }).withMessage('items must be a non-empty array'),
  body('items.*.key').matches(/^[a-zA-Z][a-zA-Z0-9_]{1,63}$/).withMessage('Invalid config key'),
  body('items.*.value').exists().withMessage('Each item needs a value'),
];

const userListRules = [
  query('role').optional().isIn(ROLES),
  query('isActive').optional().isBoolean().toBoolean(),
];

const userStatusRules = [body('isActive').isBoolean().withMessage('isActive must be true or false').toBoolean()];
const userRoleRules = [body('role').isIn(ROLES).withMessage(`role must be one of: ${ROLES.join(', ')}`)];

const subscriptionListRules = [
  query('status').optional().isIn(SUBSCRIPTION_STATUS),
  query('type').optional().isIn(['hosting', 'domain']),
  query('userId').optional().isMongoId(),
];

const subscriptionStatusRules = [
  body('status').isIn(SUBSCRIPTION_STATUS).withMessage(`status must be one of: ${SUBSCRIPTION_STATUS.join(', ')}`),
  body('reason').optional().isString().trim().isLength({ max: 300 }),
];

const stagingListRules = [
  query('status').optional().isIn(STAGING_STATUS),
  query('userId').optional().isMongoId(),
];

module.exports = {
  configKeyParam,
  configUpsertRules,
  configBulkRules,
  userListRules,
  userStatusRules,
  userRoleRules,
  subscriptionListRules,
  subscriptionStatusRules,
  stagingListRules,
};
