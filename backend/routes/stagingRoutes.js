const router = require('express').Router();
const ctrl = require('../controllers/stagingController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { stagingActionLimiter } = require('../middleware/rateLimiter');
const { mongoIdParam } = require('../validators/common');
const v = require('../validators/stagingValidators');

router.use(protect);

const id = [mongoIdParam(), validate];

router
  .route('/')
  .get(ctrl.getMyStagingEnvironments)
  .post(stagingActionLimiter, v.provisionRules, validate, ctrl.provisionStaging);

// Alias: POST /api/staging/provision ≡ POST /api/staging
router.post('/provision', stagingActionLimiter, v.provisionRules, validate, ctrl.provisionStaging);

// Static paths must come before "/:id".
router.get('/provider', ctrl.getProviderInfo);
router.get('/deployments', ctrl.getMyDeployments);
router.get('/deployments/:logId', mongoIdParam('logId'), validate, ctrl.getDeploymentLog);

router
  .route('/:id')
  .get(id, ctrl.getStagingStatus)
  .delete(stagingActionLimiter, id, ctrl.deleteStaging);

router.patch('/:id/settings', mongoIdParam(), v.settingsRules, validate, ctrl.updateStagingSettings);
router.post('/:id/clone', stagingActionLimiter, id, ctrl.cloneStaging);
router.post('/:id/reset', stagingActionLimiter, id, ctrl.resetStaging);
router.post('/:id/deploy', stagingActionLimiter, mongoIdParam(), v.deployRules, validate, ctrl.deployToProduction);
router.get('/:id/logs', id, ctrl.getStagingLogs);

module.exports = router;
