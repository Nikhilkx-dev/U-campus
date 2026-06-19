'use strict';

const crypto = require('crypto');

/**
 * Cryptographically secure OTP generation.
 * Uses crypto.randomInt (uniform distribution, no modulo bias).
 */
const generateOtp = (length = 6) => {
  const min = Math.pow(10, length - 1);
  const max = Math.pow(10, length);
  return crypto.randomInt(min, max).toString().padStart(length, '0');
};

const getOtpExpiry = (minutes = 10) =>
  new Date(Date.now() + minutes * 60 * 1000);

const isOtpExpired = (expiryDate) => {
  if (!expiryDate) return true;
  return new Date() > new Date(expiryDate);
};

module.exports = { generateOtp, getOtpExpiry, isOtpExpired };
