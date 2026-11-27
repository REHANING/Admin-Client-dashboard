const jwt = require('jsonwebtoken');
const { jwtSecret, jwtExpiresIn } = require('../config/env');

const generateToken = (user) =>
  jwt.sign({ id: user._id.toString(), role: user.role, tv: user.tokenVersion || 0 }, jwtSecret, {
    expiresIn: jwtExpiresIn,
  });

module.exports = generateToken;
