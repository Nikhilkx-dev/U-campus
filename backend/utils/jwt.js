'use strict';

/**
 * utils/jwt.js
 * Thin wrapper around jsonwebtoken for consistent sign/verify across the app.
 */

const jwt = require('jsonwebtoken');

/**
 * Signs a payload and returns a JWT.
 * @param {object} payload
 * @param {string} [expiresIn] — default from env JWT_EXPIRES_IN or '7d'
 * @returns {string}
 */
const signToken = (payload, expiresIn) =>
  jwt.sign(
    payload,
    process.env.JWT_SECRET,
    { expiresIn: expiresIn || process.env.JWT_EXPIRES_IN || '7d' }
  );

/**
 * Verifies a JWT and returns the decoded payload.
 * Throws JsonWebTokenError / TokenExpiredError on failure.
 * @param {string} token
 * @returns {object}
 */
const verifyToken = (token) =>
  jwt.verify(token, process.env.JWT_SECRET);

module.exports = { signToken, verifyToken };
