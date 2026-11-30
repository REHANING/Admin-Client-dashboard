const { matchedData } = require('express-validator');
const { User } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const generateToken = require('../utils/generateToken');
const { sendSuccess } = require('../utils/response');
const { getPolicyVersion } = require('./privacyController');

const authPayload = (user) => ({ user, token: generateToken(user) });

/**
 * @route   POST /api/auth/register
 * @access  Public
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, marketingOptIn } = matchedData(req, { locations: ['body'] });

  if (await User.exists({ email })) {
    throw ApiError.conflict('An account with this email already exists');
  }

  // role is never taken from the request body — new accounts are always clients.
  // Record which policy version was accepted, and when (GDPR Art. 7 proof).
  const now = new Date();
  const user = await User.create({
    name,
    email,
    password,
    phone,
    role: 'user',
    privacy: {
      termsAcceptedAt: now,
      policyVersion: await getPolicyVersion(),
      marketingOptIn: Boolean(marketingOptIn),
      marketingUpdatedAt: now,
    },
  });

  return sendSuccess(res, { statusCode: 201, message: 'Account created successfully', data: authPayload(user) });
});

/**
 * @route   POST /api/auth/login
 * @access  Public
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = matchedData(req, { locations: ['body'] });

  const user = await User.findOne({ email }).select('+password +tokenVersion');
  if (!user || !(await user.matchPassword(password))) {
    throw ApiError.unauthorized('Invalid email or password');
  }
  if (!user.isActive) throw ApiError.forbidden('Your account has been suspended. Contact support.');

  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  return sendSuccess(res, { message: 'Logged in successfully', data: authPayload(user) });
});

/**
 * @route   GET /api/auth/me
 * @access  Private
 */
const getMe = asyncHandler(async (req, res) => sendSuccess(res, { data: { user: req.user } }));

/**
 * @route   PATCH /api/auth/me
 * @access  Private
 */
const updateMe = asyncHandler(async (req, res) => {
  const updates = matchedData(req, { locations: ['body'] });
  Object.assign(req.user, updates);
  await req.user.save();
  return sendSuccess(res, { message: 'Profile updated', data: { user: req.user } });
});

/**
 * @route   PATCH /api/auth/change-password
 * @access  Private
 */
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = matchedData(req, { locations: ['body'] });

  const user = await User.findById(req.user._id).select('+password +tokenVersion');
  if (!(await user.matchPassword(currentPassword))) {
    throw ApiError.badRequest('Current password is incorrect');
  }
  if (currentPassword === newPassword) {
    throw ApiError.badRequest('New password must be different from the current password');
  }

  user.password = newPassword;
  await user.save();

  // Old tokens are now invalid (changedPasswordAfter), so issue a fresh one.
  return sendSuccess(res, { message: 'Password changed successfully', data: authPayload(user) });
});

module.exports = { register, login, getMe, updateMe, changePassword };
