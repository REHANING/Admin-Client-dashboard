const jwt = require('jsonwebtoken');
const { User } = require('../models');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { jwtSecret } = require('../config/env');

/**
 * Requires a valid `Authorization: Bearer <token>` header. Attaches `req.user`.
 */
const protect = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) throw ApiError.unauthorized('Not authorized, no token provided');

  const decoded = jwt.verify(token, jwtSecret); // throws -> handled by errorHandler

  const user = await User.findById(decoded.id).select('+tokenVersion');
  if (!user) throw ApiError.unauthorized('User belonging to this token no longer exists');
  if (!user.isActive) throw ApiError.forbidden('Your account has been suspended. Contact support.');
  if ((decoded.tv || 0) !== (user.tokenVersion || 0)) {
    throw ApiError.unauthorized('Your session has expired (password changed). Please log in again.');
  }

  req.user = user;
  next();
});

/**
 * Like `protect`, but never rejects: attaches `req.user` when a valid token is
 * present, otherwise continues anonymously (used for consent logging).
 */
const optionalAuth = async (req, _res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return next();
  try {
    const decoded = jwt.verify(header.slice(7).trim(), jwtSecret);
    const user = await User.findById(decoded.id).select('+tokenVersion');
    if (user && user.isActive && (decoded.tv || 0) === (user.tokenVersion || 0)) req.user = user;
  } catch {
    /* invalid token → treat as anonymous */
  }
  return next();
};

/** Restricts a route to the given roles. Must run after `protect`. */
const authorize =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(ApiError.forbidden('You do not have permission to perform this action'));
    }
    return next();
  };

const adminOnly = authorize('admin');

module.exports = { protect, optionalAuth, authorize, adminOnly };
