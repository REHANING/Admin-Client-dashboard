const { body } = require('express-validator');

const strongPassword = (field) =>
  body(field)
    .isString()
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be 8-128 characters')
    .matches(/[a-z]/)
    .withMessage('Password must contain a lowercase letter')
    .matches(/[A-Z]/)
    .withMessage('Password must contain an uppercase letter')
    .matches(/[0-9]/)
    .withMessage('Password must contain a number');

const name = () => body('name').isString().trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2-80 characters');
const phone = () =>
  body('phone')
    .optional({ values: 'falsy' })
    .isString()
    .trim()
    .matches(/^\+?[0-9\s-]{7,20}$/)
    .withMessage('Please provide a valid phone number');

const registerRules = [
  name(),
  body('email').isEmail().withMessage('Please provide a valid email').normalizeEmail({ gmail_remove_dots: false }),
  strongPassword('password'),
  phone(),
  // GDPR/PECA: explicit, informed acceptance is required; marketing is a separate, optional opt-in.
  body('acceptTerms')
    .custom((v) => v === true || v === 'true')
    .withMessage('You must accept the Terms of Service and Privacy Policy')
    .toBoolean(),
  body('marketingOptIn').optional().isBoolean().toBoolean(),
];

const privacyRules = [body('marketingOptIn').isBoolean().withMessage('marketingOptIn must be true or false').toBoolean()];

const deleteAccountRules = [
  body('password').isString().notEmpty().withMessage('Enter your password to confirm'),
  body('confirm').equals('DELETE').withMessage('Type DELETE to confirm'),
];

const loginRules = [
  body('email').isEmail().withMessage('Please provide a valid email').normalizeEmail({ gmail_remove_dots: false }),
  body('password').isString().notEmpty().withMessage('Password is required'),
];

const updateMeRules = [name().optional(), phone()];

const changePasswordRules = [
  body('currentPassword').isString().notEmpty().withMessage('Current password is required'),
  strongPassword('newPassword'),
];

module.exports = { registerRules, loginRules, updateMeRules, changePasswordRules, privacyRules, deleteAccountRules };
