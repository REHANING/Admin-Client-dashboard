const router = require('express').Router();
const ctrl = require('../controllers/clientController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { mongoIdParam } = require('../validators/common');
const v = require('../validators/clientValidators');

router.use(protect);

router.get('/dashboard', ctrl.getDashboard);

router
  .route('/subscriptions')
  .get(ctrl.getMySubscriptions)
  .post(v.purchaseRules, validate, ctrl.purchaseSubscription);

router.get('/subscriptions/:id', mongoIdParam(), validate, ctrl.getSubscription);
router.patch('/subscriptions/:id/ssl', mongoIdParam(), v.toggleRules, validate, ctrl.toggleSsl);
router.patch('/subscriptions/:id/auto-renew', mongoIdParam(), v.toggleRules, validate, ctrl.toggleAutoRenew);

router
  .route('/subscriptions/:id/backups')
  .get(mongoIdParam(), validate, ctrl.listBackups)
  .post(mongoIdParam(), v.createBackupRules, validate, ctrl.createBackup);

router.post(
  '/subscriptions/:id/backups/:backupId/restore',
  mongoIdParam(),
  mongoIdParam('backupId'),
  validate,
  ctrl.restoreBackup
);
router.delete(
  '/subscriptions/:id/backups/:backupId',
  mongoIdParam(),
  mongoIdParam('backupId'),
  validate,
  ctrl.deleteBackup
);

module.exports = router;
