/**
 * Single source of truth for every enum used across models, validators and
 * controllers. Change a value here and it propagates everywhere.
 */
module.exports = Object.freeze({
  ROLES: ['user', 'admin'],

  PLAN_CATEGORIES: ['shared', 'wordpress', 'vps', 'reseller'],

  SUBSCRIPTION_TYPES: ['hosting', 'domain'],
  SUBSCRIPTION_STATUS: ['active', 'suspended', 'pending'],
  BILLING_CYCLES: ['monthly', 'yearly'],

  BACKUP_TYPES: ['manual', 'automatic', 'pre_deploy'],
  MAX_BACKUPS_PER_SUBSCRIPTION: 20,

  STAGING_STATUS: ['provisioning', 'cloning', 'ready', 'deploying', 'failed'],
  DEPLOY_ACTIONS: ['provision', 'clone', 'deploy_to_live', 'reset', 'delete'],
  DEPLOY_STATUS: ['success', 'in_progress', 'failed'],
  LOG_LEVELS: ['info', 'success', 'warn', 'error'],

  PHP_VERSIONS: ['7.4', '8.0', '8.1', '8.2', '8.3'],
  NODE_VERSIONS: ['18', '20', '22'],
  DEFAULT_PHP_VERSION: '8.2',
  DEFAULT_NODE_VERSION: '20',

  /** Demo support tickets (the demo has no real helpdesk). */
  TICKET_STATUS: ['open', 'answered', 'closed'],
  TICKET_PRIORITY: ['low', 'normal', 'high'],
  TICKET_DEPARTMENTS: ['technical', 'billing', 'sales'],

  CONFIG_TYPES: ['string', 'text', 'boolean', 'number', 'json', 'url', 'email', 'phone'],

  /** -1 is used in numeric spec fields to represent "Unlimited". */
  UNLIMITED: -1,
});
