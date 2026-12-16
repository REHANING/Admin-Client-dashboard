const router = require('express').Router();
const ctrl = require('../controllers/adminController');
const stagingCtrl = require('../controllers/stagingController');
const { protect, adminOnly } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { mongoIdParam, paginationQuery } = require('../validators/common');
const { planRules, domainExtensionRules } = require('../validators/catalogValidators');
const v = require('../validators/adminValidators');

router.use(protect, adminOnly);

const id = [mongoIdParam(), validate];

/** Mounts the standard catalog CRUD routes for a crudFactory controller. */
const mountCrud = (path, handlers, rules) => {
  router.route(path).get(handlers.list).post(rules(false), validate, handlers.create);
  router
    .route(`${path}/:id`)
    .get(id, handlers.getOne)
    .put(mongoIdParam(), rules(true), validate, handlers.update)
    .patch(mongoIdParam(), rules(true), validate, handlers.update)
    .delete(id, handlers.remove);
  router.patch(`${path}/:id/toggle`, id, handlers.toggleActive);
};

// Dashboard
router.get('/stats', ctrl.getStats);

// Catalog
mountCrud('/plans', ctrl.plans, planRules);
mountCrud('/domains', ctrl.domains, domainExtensionRules);

// Site config (CMS)
router
  .route('/site-config')
  .get(ctrl.listSiteConfig)
  .put(v.configBulkRules, validate, ctrl.bulkUpdateSiteConfig);
router.post('/site-config/reset', ctrl.resetSiteConfig);
router
  .route('/site-config/:key')
  .put(v.configUpsertRules, validate, ctrl.upsertSiteConfig)
  .delete(v.configKeyParam, validate, ctrl.deleteSiteConfig);

// Users
router.get('/users', paginationQuery, v.userListRules, validate, ctrl.listUsers);
router.get('/users/:id', id, ctrl.getUser);
router.patch('/users/:id/status', mongoIdParam(), v.userStatusRules, validate, ctrl.updateUserStatus);
router.patch('/users/:id/role', mongoIdParam(), v.userRoleRules, validate, ctrl.updateUserRole);

// Subscriptions
router.get('/subscriptions', paginationQuery, v.subscriptionListRules, validate, ctrl.listSubscriptions);
router.patch(
  '/subscriptions/:id/status',
  mongoIdParam(),
  v.subscriptionStatusRules,
  validate,
  ctrl.updateSubscriptionStatus
);

// Staging & deployments
router.get('/staging', paginationQuery, v.stagingListRules, validate, ctrl.listStaging);
// Per-environment actions reuse the staging controller (admins bypass ownership checks there).
router.get('/staging/:id', id, stagingCtrl.getStagingStatus);
router.get('/staging/:id/logs', id, stagingCtrl.getStagingLogs);
router.post('/staging/:id/reset', id, stagingCtrl.resetStaging);
router.get('/deployments', paginationQuery, ctrl.listDeployments);
router.get('/deployments/:logId', mongoIdParam('logId'), validate, stagingCtrl.getDeploymentLog);

// Error monitoring & uptime alerts overview (Task 4)
router.get('/monitoring', require('../monitoring/adminMonitoring').getMonitoring);

module.exports = router;
