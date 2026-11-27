const { param, query } = require('express-validator');

const mongoIdParam = (name = 'id') =>
  param(name).isMongoId().withMessage(`Invalid ${name}`);

const paginationQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('page must be a positive integer').toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be 1-100').toInt(),
  query('search').optional().isString().trim().isLength({ max: 100 }),
];

module.exports = { mongoIdParam, paginationQuery };
