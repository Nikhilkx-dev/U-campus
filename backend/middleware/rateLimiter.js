'use strict';

const rateLimit = require('express-rate-limit');
const { HTTP, ERROR_CODES } = require('../constants');

const makeReply = (message) => ({
  success:   false,
  message,
  errorCode: ERROR_CODES.TOO_MANY_REQUESTS,
});

// ── Generic handler ────────────────────────────────────────────────────────
const handler = (message) => (req, res) =>
  res.status(HTTP.TOO_MANY).json(makeReply(message));

// ── Global limiter (safety net) ────────────────────────────────────────────
const globalLimiter = rateLimit({
  windowMs:       parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 min
  max:            parseInt(process.env.RATE_LIMIT_MAX       || '1000'),
  standardHeaders: true,
  legacyHeaders:  false,
  handler:        handler('Too many requests from this IP. Please try again later.'),
});

// ── Auth-specific limiters ─────────────────────────────────────────────────
const loginLimiter = rateLimit({
  windowMs:        15 * 60 * 1000,   // 15 min
  max:             10,
  skipSuccessfulRequests: true,       // only count failed attempts
  standardHeaders: true,
  legacyHeaders:   false,
  handler:         handler('Too many login attempts. Please try again in 15 minutes.'),
});

const registerLimiter = rateLimit({
  windowMs:        60 * 60 * 1000,   // 1 hour
  max:             5,
  standardHeaders: true,
  legacyHeaders:   false,
  handler:         handler('Too many registrations from this IP. Try again in 1 hour.'),
});

const otpSendLimiter = rateLimit({
  windowMs:        15 * 60 * 1000,   // 15 min
  max:             5,
  standardHeaders: true,
  legacyHeaders:   false,
  handler:         handler('Too many OTP requests. Please try again in 15 minutes.'),
});

const otpVerifyLimiter = rateLimit({
  windowMs:        15 * 60 * 1000,
  max:             15,
  standardHeaders: true,
  legacyHeaders:   false,
  handler:         handler('Too many OTP verification attempts. Please try again later.'),
});

const resetLimiter = rateLimit({
  windowMs:        60 * 60 * 1000,   // 1 hour
  max:             3,
  standardHeaders: true,
  legacyHeaders:   false,
  handler:         handler('Too many password reset requests. Try again in 1 hour.'),
});

module.exports = {
  globalLimiter,
  loginLimiter,
  registerLimiter,
  otpSendLimiter,
  otpVerifyLimiter,
  resetLimiter,
};
