'use strict';

const express  = require('express');
const router   = express.Router();

const ctrl     = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const {
  loginLimiter,
  registerLimiter,
  otpSendLimiter,
  otpVerifyLimiter,
  resetLimiter,
} = require('../middleware/rateLimiter');
const {
  registerSchema,
  loginSchema,
  sendOtpSchema,
  verifyOtpSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  updateMeSchema,
  refreshTokenSchema,
} = require('../validators/authValidator');

// ── Public ─────────────────────────────────────────────────────────────────
router.post('/register',
  registerLimiter,
  validate(registerSchema),
  ctrl.register
);

router.post('/login',
  loginLimiter,
  validate(loginSchema),
  ctrl.login
);

router.post('/send-otp',
  otpSendLimiter,
  validate(sendOtpSchema),
  ctrl.sendOtp
);

router.post('/verify-otp',
  otpVerifyLimiter,
  validate(verifyOtpSchema),
  ctrl.verifyOtp
);

router.post('/resend-otp',
  otpSendLimiter,
  validate(sendOtpSchema),
  ctrl.resendOtp
);

router.post('/forgot-password',
  resetLimiter,
  validate(forgotPasswordSchema),
  ctrl.forgotPassword
);

router.post('/reset-password',
  resetLimiter,
  validate(resetPasswordSchema),
  ctrl.resetPassword
);

router.post('/refresh-token',
  validate(refreshTokenSchema),
  ctrl.refreshToken
);

router.post('/logout', ctrl.logout);

// ── Protected ──────────────────────────────────────────────────────────────
router.get('/me',               protect, ctrl.getMe);
router.patch('/me',             protect, validate(updateMeSchema),       ctrl.updateMe);
router.patch('/change-password',protect, validate(changePasswordSchema), ctrl.changePassword);

module.exports = router;
