'use strict';

const authService = require('../services/authService');
const { HTTP } = require('../constants');

// ── Wrapper to keep controllers DRY ───────────────────────────────────────
const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res, next);
  } catch (err) {
    next(err);
  }
};

const sendTokenResponse = (res, result, statusCode = HTTP.OK) => {
  if (result.tokens) {
    const { accessToken, refreshToken } = result.tokens;
    res.cookie('token', accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
    });
    // Optional: Set refresh token as a separate cookie if needed, but for now we just rely on `token`
  }
  
  // Remove tokens from the JSON payload so they don't get stored in localStorage
  const responseData = { ...result };
  delete responseData.tokens;
  
  res.status(statusCode).json({ success: true, ...responseData });
};

// POST /api/auth/register
exports.register = handle(async (req, res) => {
  const result = await authService.register(req.body);
  sendTokenResponse(res, result, HTTP.CREATED);
});

// POST /api/auth/login
exports.login = handle(async (req, res) => {
  const result = await authService.login(req.body);
  sendTokenResponse(res, result, HTTP.OK);
});

// POST /api/auth/send-otp
exports.sendOtp = handle(async (req, res) => {
  const result = await authService.sendOtp(req.body);
  res.status(HTTP.OK).json({ success: true, ...result });
});

// POST /api/auth/verify-otp
exports.verifyOtp = handle(async (req, res) => {
  const result = await authService.verifyOtp(req.body);
  sendTokenResponse(res, result, HTTP.OK);
});

// POST /api/auth/resend-otp  (alias for sendOtp)
exports.resendOtp = (req, res, next) => exports.sendOtp(req, res, next);

// POST /api/auth/forgot-password
exports.forgotPassword = handle(async (req, res) => {
  const result = await authService.forgotPassword(req.body);
  res.status(HTTP.OK).json({ success: true, ...result });
});

// POST /api/auth/reset-password
exports.resetPassword = handle(async (req, res) => {
  const result = await authService.resetPassword(req.body);
  sendTokenResponse(res, result, HTTP.OK);
});

// PATCH /api/auth/change-password  [protected]
exports.changePassword = handle(async (req, res) => {
  const result = await authService.changePassword(req.user._id, req.body);
  sendTokenResponse(res, result, HTTP.OK);
});

// POST /api/auth/refresh-token
exports.refreshToken = handle(async (req, res) => {
  const result = await authService.refreshAccessToken(req.body);
  sendTokenResponse(res, result, HTTP.OK);
});

// POST /api/auth/logout
exports.logout = handle(async (req, res) => {
  res.cookie('token', 'none', {
    expires: new Date(Date.now() + 10 * 1000), // expire in 10 seconds
    httpOnly: true,
  });
  res.status(HTTP.OK).json({ success: true, message: 'Logged out successfully.' });
});

// GET /api/auth/me  [protected]
exports.getMe = handle(async (req, res) => {
  const user = await authService.getMe(req.user._id);
  res.status(HTTP.OK).json({ success: true, user });
});

// PATCH /api/auth/me  [protected]
exports.updateMe = handle(async (req, res) => {
  const user = await authService.updateMe(req.user._id, req.body);
  res.status(HTTP.OK).json({ success: true, user });
});
