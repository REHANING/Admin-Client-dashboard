const { body } = require('express-validator');
const { PHP_VERSIONS, NODE_VERSIONS } = require('../config/constants');

const runtimeRules = [
  body('phpVersion').optional().isIn(PHP_VERSIONS).withMessage(`phpVersion must be one of: ${PHP_VERSIONS.join(', ')}`),
  body('nodeVersion').optional().isIn(NODE_VERSIONS).withMessage(`nodeVersion must be one of: ${NODE_VERSIONS.join(', ')}`),
  body('passwordProtected').optional().isBoolean().toBoolean(),
  body('stagingPassword')
    .optional()
    .isString()
    .isLength({ min: 8, max: 64 })
    .withMessage('stagingPassword must be 8-64 characters'),
];

const provisionRules = [
  body('subscriptionId').isMongoId().withMessage('A valid subscriptionId is required'),
  ...runtimeRules,
];

const settingsRules = runtimeRules;

const deployRules = [
  body('confirm')
    .equals('true')
    .withMessage('You must send { "confirm": true } to deploy staging to production')
    .bail()
    .toBoolean(),
  body('createBackup').optional().isBoolean().toBoolean(),
  body('scope').optional().isIn(['full', 'files']).withMessage('scope must be "full" (files + database) or "files"'),
];

module.exports = { provisionRules, settingsRules, deployRules };
