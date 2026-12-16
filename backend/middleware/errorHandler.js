const ApiError = require('../utils/ApiError');
const { isProduction } = require('../config/env');
const { reportError } = require('../monitoring/sentry');
const { serverErrors } = require('../monitoring/errorRate');

const notFound = (req, _res, next) => {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
};

/** Maps known library errors to clean ApiErrors. */
const normalizeError = (err) => {
  if (err instanceof ApiError) return err;

  // Mongoose: invalid ObjectId etc.
  if (err.name === 'CastError') {
    return ApiError.badRequest(`Invalid value for "${err.path}": ${JSON.stringify(err.value)}`);
  }
  // Mongoose schema validation
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return ApiError.unprocessable('Validation failed', errors);
  }
  // Mongo duplicate key
  if (err.code === 11000) {
    const fields = Object.keys(err.keyValue || {});
    const label = fields.join(', ') || 'field';
    return ApiError.conflict(`A record with this ${label} already exists`, err.keyValue);
  }
  // JWT
  if (err.name === 'JsonWebTokenError') return ApiError.unauthorized('Invalid token');
  if (err.name === 'TokenExpiredError') return ApiError.unauthorized('Token expired, please log in again');
  // Malformed JSON body
  if (err.type === 'entity.parse.failed') return ApiError.badRequest('Malformed JSON in request body');
  if (err.type === 'entity.too.large') return new ApiError(413, 'Request body too large');

  return null;
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, _next) => {
  const apiError = normalizeError(err);
  const statusCode = apiError ? apiError.statusCode : 500;

  if (!apiError || statusCode >= 500) {
    console.error(`✖ [${req.method} ${req.originalUrl}]`, err);
    // Unexpected server errors go to error monitoring and count towards the status page's error rate.
    serverErrors.record();
    reportError(err, { method: req.method, path: req.originalUrl.split('?')[0] });
  }

  const body = {
    success: false,
    message: apiError ? apiError.message : 'Internal server error',
  };
  if (apiError?.details) body.errors = apiError.details;
  if (!isProduction && !apiError) body.stack = err.stack;

  // Never let a browser or CDN cache an error (it would override a cacheable route's policy).
  res.set('Cache-Control', 'no-store');
  res.status(statusCode).json(body);
};

module.exports = { notFound, errorHandler };
