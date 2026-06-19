'use strict';

const crypto  = require('crypto');
const User    = require('../models/User');
const logger  = require('../utils/logger');
const Vendor   = require('../models/Vendor');
const AppError = require('../utils/AppError');
const { generateOtp, getOtpExpiry, isOtpExpired } = require('../utils/generateOtp');
const { sendOtpEmail, sendPasswordResetEmail, sendWelcomeEmail, sendEmail } = require('../utils/sendEmail');
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('../middleware/authMiddleware');
const { HTTP, ERROR_CODES, SECURITY } = require('../constants');

// ── Helpers ────────────────────────────────────────────────────────────────
const nameFromEmail = (email) =>
  email.split('@')[0].replace(/[._\-]/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());

const buildUserPayload = (user) => ({
  id:             user._id,
  email:          user.email,
  name:           user.name,
  role:           user.role,
  isVerified:     user.isVerified,
  authMethods:    user.authMethods,
  outletId:       user.outletId,
  outletName:     user.outletName,
  outletCategory: user.outletCategory,
  lastLogin:      user.lastLogin,
  createdAt:      user.createdAt,
});

const issueTokens = (userId, rememberMe = false) => ({
  accessToken:  signAccessToken(userId, rememberMe),
  refreshToken: signRefreshToken(userId),
});

// ═══════════════════════════════════════════════════════════════════════════
// register
// ═══════════════════════════════════════════════════════════════════════════
const register = async ({ email, password, name, role = 'student', outletName, outletCategory }) => {
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await User.findOne({ email: normalizedEmail });

  if (existing) {
    // Edge case: OTP-only user adding a password
    if (!existing.password && existing.authMethods.includes('otp')) {
      existing.password = password;
      if (!existing.authMethods.includes('password')) existing.authMethods.push('password');
      await existing.save();
      const tokens = issueTokens(existing._id);
      logger.authEvent('PASSWORD_ADDED_TO_OTP_ACCOUNT', normalizedEmail);
      return { tokens, user: buildUserPayload(existing), message: 'Password added. You can now log in with email & password.' };
    }
    throw new AppError(
      'An account with this email already exists. Please log in.',
      HTTP.CONFLICT,
      ERROR_CODES.EMAIL_EXISTS
    );
  }

  const user = new User({
    email:          normalizedEmail,
    password,
    name:           name?.trim() || nameFromEmail(normalizedEmail),
    role,
    authMethods:    ['password'],
    outletName:     role === 'vendor' ? outletName     : null,
    outletCategory: role === 'vendor' ? outletCategory : null,
    outletId:       role === 'vendor' ? `outlet-${Date.now()}` : null,
    isVerified:     false,
  });

  await user.save();
  logger.authEvent('REGISTER', normalizedEmail, { role });

  // 🔽 NEW CODE START: Vendor Creation & Admin Email 🔽
  if (role === 'vendor') {
    try {
      // 1. Create the Vendor Storefront automatically
      await Vendor.create({
        outletId: user.outletId,
        name: user.outletName,
        category: user.outletCategory,
        ownerId: user._id,
        isOpen: false,     // Hidden from students initially
        isVerified: false, // Waiting for Admin Approval
        icon: '🏪',
        prepTimeMins: 15
      });

      // 2. Send the One-Click Verification Email to the Admin
      const adminEmail = process.env.ADMIN_EMAIL;
      if (adminEmail && typeof sendEmail === 'function') {
        const verifyLink = `http://localhost:5000/api/admin/verify-vendor/${user.outletId}`;
        
        await sendEmail({
          email: adminEmail,
          subject: '🚨 Action Required: New UCampus Vendor Registration',
          message: `
            A new vendor wants to join UCampus!
            
            Owner Name: ${user.name}
            Outlet Name: ${user.outletName}
            Category: ${user.outletCategory}
            Email: ${user.email}
            
            Click the link below to verify and make this outlet live on the app:
            ${verifyLink}
          `
        });
      }
    } catch (err) {
      logger.warn(`[AUTH] Vendor creation or Admin email failed: ${err.message}`);
    }
  }

  // 🔽 OTP GENERATION 🔽
  const otpLen     = parseInt(process.env.OTP_LENGTH         || '6');
  const expiryMins = parseInt(process.env.OTP_EXPIRY_MINUTES || '10');
  const otp = generateOtp(otpLen);

  user.otp         = otp;
  user.otpExpiry   = getOtpExpiry(expiryMins);
  user.otpAttempts = 0;
  user.lastOtpSent = new Date();
  
  await user.save({ validateBeforeSave: false });

  // Send OTP Email
  await sendOtpEmail(normalizedEmail, otp, expiryMins).catch((err) =>
    logger.warn(`[AUTH] OTP email failed for ${normalizedEmail}: ${err.message}`)
  );

  // Non-blocking welcome email (optional, keeping it)
  sendWelcomeEmail(normalizedEmail, user.name, role).catch((err) =>
    logger.warn(`[AUTH] Welcome email failed for ${normalizedEmail}: ${err.message}`)
  );

  logger.authEvent('REGISTER_OTP_SENT', normalizedEmail);

  return { 
    user: buildUserPayload(user), 
    message: `Account created! Please verify your email with the OTP sent to ${normalizedEmail}.`,
    ...(process.env.NODE_ENV === 'development' && { _devOtp: otp }),
  };
};

// ═══════════════════════════════════════════════════════════════════════════
// login
// ═══════════════════════════════════════════════════════════════════════════
const login = async ({ email, password, rememberMe = false }) => {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail })
    .select('+password +loginAttempts +lockUntil +authMethods');

  if (!user) {
    // Timing-safe: hash a dummy to prevent user-enumeration via timing
    await User.prototype.verifyPassword.call({ password: '$2a$12$dummy' }, password).catch(() => {});
    throw new AppError('Invalid email or password.', HTTP.UNAUTHORIZED, ERROR_CODES.INVALID_CREDENTIALS);
  }

  if (!user.password) {
    throw new AppError(
      'This account uses OTP login. Use "Login with OTP" or set a password via Forgot Password.',
      HTTP.BAD_REQUEST,
      ERROR_CODES.PASSWORD_NOT_SET,
      { useOtp: true }
    );
  }

  if (user.isLocked()) {
    const waitMins = Math.ceil((user.lockUntil - Date.now()) / 60000);
    logger.securityAlert('LOGIN_LOCKED', { email: normalizedEmail });
    throw new AppError(
      `Account locked. Try again in ${waitMins} minute${waitMins !== 1 ? 's' : ''}.`,
      HTTP.TOO_MANY,
      ERROR_CODES.ACCOUNT_LOCKED,
      { lockedUntil: user.lockUntil }
    );
  }

  if (!user.isActive) {
    throw new AppError('Account deactivated. Contact support.', HTTP.FORBIDDEN, ERROR_CODES.ACCOUNT_INACTIVE);
  }

  const isValid = await user.verifyPassword(password);
  if (!isValid) {
    await user.incrementLoginAttempts();
    const remaining = Math.max(0, SECURITY.MAX_LOGIN_ATTEMPTS - user.loginAttempts);
    logger.securityAlert('LOGIN_FAILED', { email: normalizedEmail, attemptsLeft: remaining });
    throw new AppError(
      remaining > 0
        ? `Incorrect password. ${remaining} attempt${remaining !== 1 ? 's' : ''} remaining before account lock.`
        : 'Account locked for 15 minutes due to too many failed attempts.',
      HTTP.UNAUTHORIZED,
      ERROR_CODES.PASSWORD_INCORRECT,
      { attemptsRemaining: remaining }
    );
  }

  await user.resetLoginAttempts();
  user.lastLogin  = new Date();
  user.rememberMe = rememberMe;
  await user.save({ validateBeforeSave: false });

  logger.authEvent('LOGIN_SUCCESS', normalizedEmail, { role: user.role });
  const tokens = issueTokens(user._id, rememberMe);
  return { tokens, user: buildUserPayload(user), message: 'Login successful! Welcome back.' };
};

// ═══════════════════════════════════════════════════════════════════════════
// sendOtp
// ═══════════════════════════════════════════════════════════════════════════
const sendOtp = async ({ email, role = 'student', outletName, outletCategory }) => {
  const normalizedEmail = email.toLowerCase().trim();
  let user = await User.findOne({ email: normalizedEmail })
    .select('+otp +otpExpiry +otpAttempts +lastOtpSent');

  if (user) {
    if (!user.canRequestOtp()) {
      const cooldown = parseInt(process.env.OTP_RESEND_COOLDOWN_SECONDS || String(SECURITY.OTP_RESEND_COOLDOWN_S));
      const wait = Math.ceil(cooldown - (Date.now() - user.lastOtpSent.getTime()) / 1000);
      throw new AppError(
        `Please wait ${wait} second${wait !== 1 ? 's' : ''} before requesting a new OTP.`,
        HTTP.TOO_MANY,
        ERROR_CODES.OTP_RESEND_TOO_SOON,
        { waitSeconds: wait }
      );
    }
  } else {
    user = new User({
      email: normalizedEmail,
      name:  nameFromEmail(normalizedEmail),
      role,
      authMethods: ['otp'],
      outletName:     role === 'vendor' ? outletName     : null,
      outletCategory: role === 'vendor' ? outletCategory : null,
      outletId:       role === 'vendor' ? `outlet-${Date.now()}` : null,
    });
  }

  if (!user.authMethods.includes('otp')) user.authMethods.push('otp');

  const otpLen     = parseInt(process.env.OTP_LENGTH         || '6');
  const expiryMins = parseInt(process.env.OTP_EXPIRY_MINUTES || '10');
  const otp = generateOtp(otpLen);

  user.otp         = otp;
  user.otpExpiry   = getOtpExpiry(expiryMins);
  user.otpAttempts = 0;
  user.lastOtpSent = new Date();
  await user.save({ validateBeforeSave: false });

  const result = await sendOtpEmail(normalizedEmail, otp, expiryMins);
  if (!result.success) {
    // Roll back OTP on email failure
    user.clearOtp();
    await user.save({ validateBeforeSave: false });
    throw new AppError('Failed to send OTP email. Please check your email address and try again.', HTTP.SERVER_ERROR, ERROR_CODES.EMAIL_FAILURE);
  }

  logger.authEvent('OTP_SENT', normalizedEmail);
  return {
    message:   `OTP sent to ${normalizedEmail}. Valid for ${expiryMins} minutes.`,
    email:     normalizedEmail,
    expiresIn: expiryMins * 60,
    ...(process.env.NODE_ENV === 'development' && { _devOtp: otp }),
  };
};

// ═══════════════════════════════════════════════════════════════════════════
// verifyOtp
// ═══════════════════════════════════════════════════════════════════════════
const verifyOtp = async ({ email, otp }) => {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail })
    .select('+otp +otpExpiry +otpAttempts');

  if (!user || !user.otp) {
    throw new AppError('No OTP was requested for this email. Please request a new OTP.', HTTP.BAD_REQUEST, ERROR_CODES.OTP_NOT_REQUESTED);
  }

  const maxAttempts = parseInt(process.env.OTP_MAX_ATTEMPTS || String(SECURITY.MAX_OTP_ATTEMPTS));

  if (user.otpAttempts >= maxAttempts) {
    user.clearOtp();
    await user.save({ validateBeforeSave: false });
    throw new AppError('Too many incorrect attempts. Please request a new OTP.', HTTP.TOO_MANY, ERROR_CODES.OTP_TOO_MANY_ATTEMPTS, { requireResend: true });
  }

  if (isOtpExpired(user.otpExpiry)) {
    user.clearOtp();
    await user.save({ validateBeforeSave: false });
    throw new AppError('OTP has expired. Please request a new one.', HTTP.GONE, ERROR_CODES.OTP_EXPIRED, { requireResend: true });
  }

  if (!user.isOtpValid(otp)) {
    user.otpAttempts += 1;
    await user.save({ validateBeforeSave: false });
    const remaining = maxAttempts - user.otpAttempts;
    logger.authEvent('OTP_WRONG', normalizedEmail, { attemptsLeft: remaining });
    throw new AppError(
      `Incorrect OTP. ${remaining} attempt${remaining !== 1 ? 's' : ''} remaining.`,
      HTTP.UNAUTHORIZED,
      ERROR_CODES.OTP_INVALID,
      { attemptsRemaining: remaining }
    );
  }

  user.clearOtp();
  user.isVerified = true;
  user.lastLogin  = new Date();
  await user.save({ validateBeforeSave: false });

  logger.authEvent('OTP_VERIFIED', normalizedEmail);
  const tokens = issueTokens(user._id);
  return { tokens, user: buildUserPayload(user), message: 'Login successful! Welcome to UCampus.' };
};

// ═══════════════════════════════════════════════════════════════════════════
// forgotPassword
// ═══════════════════════════════════════════════════════════════════════════
const forgotPassword = async ({ email }) => {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail });

  // Always return same response — do not leak user existence
  const generic = 'If an account with that email exists, a password reset link has been sent.';
  if (!user) return { message: generic };

  const rawToken = user.createPasswordResetToken();
  await user.save({ validateBeforeSave: false });

  const expiryMins = parseInt(process.env.PASSWORD_RESET_EXPIRY_MINUTES || '30');
  const resetUrl   = `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password?token=${rawToken}`;

  const result = await sendPasswordResetEmail(normalizedEmail, resetUrl, expiryMins);
  if (!result.success) {
    user.passwordResetToken  = null;
    user.passwordResetExpiry = null;
    await user.save({ validateBeforeSave: false });
    throw new AppError('Failed to send reset email. Please try again.', HTTP.SERVER_ERROR, ERROR_CODES.EMAIL_FAILURE);
  }

  logger.authEvent('PASSWORD_RESET_REQUESTED', normalizedEmail);
  return { message: generic };
};

// ═══════════════════════════════════════════════════════════════════════════
// resetPassword
// ═══════════════════════════════════════════════════════════════════════════
const resetPassword = async ({ token, password }) => {
  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
  const user = await User.findOne({
    passwordResetToken:  hashedToken,
    passwordResetExpiry: { $gt: Date.now() },
  }).select('+password +passwordResetToken +passwordResetExpiry +loginAttempts +lockUntil');

  if (!user) {
    throw new AppError('Invalid or expired password reset link. Please request a new one.', HTTP.BAD_REQUEST, ERROR_CODES.TOKEN_INVALID);
  }

  user.password = password;
  if (!user.authMethods.includes('password')) user.authMethods.push('password');
  user.passwordResetToken  = null;
  user.passwordResetExpiry = null;
  user.loginAttempts       = 0;
  user.lockUntil           = null;
  user.lastLogin           = new Date();
  await user.save();

  logger.authEvent('PASSWORD_RESET_SUCCESS', user.email);
  const tokens = issueTokens(user._id);
  return { tokens, user: buildUserPayload(user), message: 'Password reset successfully. You are now logged in.' };
};

// ═══════════════════════════════════════════════════════════════════════════
// changePassword (protected)
// ═══════════════════════════════════════════════════════════════════════════
const changePassword = async (userId, { currentPassword, newPassword }) => {
  const user = await User.findById(userId).select('+password');
  if (!user) throw new AppError('User not found.', HTTP.NOT_FOUND, ERROR_CODES.NOT_FOUND);

  if (!user.password) {
    throw new AppError('No password set on this account. Use Forgot Password to set one.', HTTP.BAD_REQUEST, ERROR_CODES.PASSWORD_NOT_SET);
  }

  const valid = await user.verifyPassword(currentPassword);
  if (!valid) {
    throw new AppError('Current password is incorrect.', HTTP.UNAUTHORIZED, ERROR_CODES.PASSWORD_INCORRECT);
  }

  user.password = newPassword;
  await user.save();

  logger.authEvent('PASSWORD_CHANGED', user.email);
  const tokens = issueTokens(user._id);
  return { tokens, message: 'Password changed successfully.' };
};

// ═══════════════════════════════════════════════════════════════════════════
// refreshAccessToken
// ═══════════════════════════════════════════════════════════════════════════
const refreshAccessToken = async ({ refreshToken }) => {
  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError('Invalid or expired refresh token. Please log in again.', HTTP.UNAUTHORIZED, ERROR_CODES.TOKEN_INVALID);
  }

  const user = await User.findById(decoded.id);
  if (!user || !user.isActive) {
    throw new AppError('User not found or inactive.', HTTP.UNAUTHORIZED, ERROR_CODES.UNAUTHORIZED);
  }

  const newAccessToken  = signAccessToken(user._id);
  const newRefreshToken = signRefreshToken(user._id);
  logger.authEvent('TOKEN_REFRESHED', user.email);
  return { accessToken: newAccessToken, refreshToken: newRefreshToken };
};

// ═══════════════════════════════════════════════════════════════════════════
// getMe / updateMe (protected)
// ═══════════════════════════════════════════════════════════════════════════
const getMe = async (userId) => {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found.', HTTP.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  return buildUserPayload(user);
};

const updateMe = async (userId, { name }) => {
  const user = await User.findByIdAndUpdate(
    userId,
    { name: name.trim() },
    { new: true, runValidators: true }
  );
  if (!user) throw new AppError('User not found.', HTTP.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  return buildUserPayload(user);
};

module.exports = {
  register,
  login,
  sendOtp,
  verifyOtp,
  forgotPassword,
  resetPassword,
  changePassword,
  refreshAccessToken,
  getMe,
  updateMe,
};
