const router = require('express').Router();
const ctrl = require('../controllers/publicController');
const validate = require('../middleware/validate');
const { domainCheckRules } = require('../validators/clientValidators');

router.get('/plans', ctrl.getPlans);
router.get('/plans/:slug', ctrl.getPlanBySlug);
router.get('/domains', ctrl.getDomainExtensions);
router.get('/domains/check', domainCheckRules, validate, ctrl.checkDomain);
router.get('/site-config', ctrl.getSiteConfig);

module.exports = router;
