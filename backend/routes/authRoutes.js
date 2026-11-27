const router = require('express').Router();
const ctrl = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { authLimiter } = require('../middleware/rateLimiter');
const v = require('../validators/authValidators');

router.post('/register', authLimiter, v.registerRules, validate, ctrl.register);
router.post('/login', authLimiter, v.loginRules, validate, ctrl.login);

router.get('/me', protect, ctrl.getMe);
router.patch('/me', protect, v.updateMeRules, validate, ctrl.updateMe);
router.patch('/change-password', protect, v.changePasswordRules, validate, ctrl.changePassword);

module.exports = router;
