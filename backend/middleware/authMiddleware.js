'use strict';

const jwt    = require('jsonwebtoken');
const User   = require('../models/User');
const logger = require('../utils/logger');
const { HTTP, ERROR_CODES } = require('../constants');

// ── Token signing ──────────────────────────────────────────────────────────
const signAccessToken = (userId, rememberMe = false) =>
  jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: rememberMe ? '30d' : (process.env.JWT_EXPIRES_IN || '15m'),
  });

const signRefreshToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  });

// ── protect — verify access token ─────────────────────────────────────────
const protect = async (req, res, next) => {
  try {
    let token;

    if (req.headers.authorization?.startsWith('Bearer '))
      token = req.headers.authorization.split(' ')[1];
    else if (req.cookies?.token)
      token = req.cookies.token;

    if (!token) {
      return res.status(HTTP.UNAUTHORIZED).json({
        success:   false,
        message:   'Authentication required. Please log in.',
        errorCode: ERROR_CODES.TOKEN_MISSING,
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id)
      .select('+passwordChangedAt +loginAttempts +lockUntil');

    if (!user) {
      return res.status(HTTP.UNAUTHORIZED).json({
        success:   false,
        message:   'The user belonging to this token no longer exists.',
        errorCode: ERROR_CODES.UNAUTHORIZED,
      });
    }

    if (!user.isActive) {
      return res.status(HTTP.FORBIDDEN).json({
        success:   false,
        message:   'Your account has been deactivated. Please contact support.',
        errorCode: ERROR_CODES.ACCOUNT_INACTIVE,
      });
    }

    if (user.changedPasswordAfter(decoded.iat)) {
      return res.status(HTTP.UNAUTHORIZED).json({
        success:   false,
        message:   'Your password was recently changed. Please log in again.',
        errorCode: ERROR_CODES.PASSWORD_CHANGED,
      });
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError') {
      return res.status(HTTP.UNAUTHORIZED).json({
        success:   false,
        message:   'Invalid token. Please log in again.',
        errorCode: ERROR_CODES.TOKEN_INVALID,
      });
    }
    if (err.name === 'TokenExpiredError') {
      return res.status(HTTP.UNAUTHORIZED).json({
        success:   false,
        message:   'Your session has expired. Please log in again.',
        errorCode: ERROR_CODES.TOKEN_EXPIRED,
      });
    }
    logger.error('[AUTH] protect middleware error:', err);
    return res.status(HTTP.SERVER_ERROR).json({
      success:   false,
      message:   'Authentication error.',
      errorCode: ERROR_CODES.INTERNAL_ERROR,
    });
  }
};

// ── restrictTo — role-based access guard ──────────────────────────────────
const restrictTo = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role)) {
    return res.status(HTTP.FORBIDDEN).json({
      success:   false,
      message:   `Access denied. Required role: ${roles.join(' or ')}.`,
      errorCode: ERROR_CODES.FORBIDDEN,
    });
  }
  next();
};

// ── verifyRefreshToken ─────────────────────────────────────────────────────
const verifyRefreshToken = (token) =>
  jwt.verify(token, process.env.JWT_REFRESH_SECRET);

module.exports = { protect, restrictTo, signAccessToken, signRefreshToken, verifyRefreshToken };
