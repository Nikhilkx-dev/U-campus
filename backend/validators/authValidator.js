'use strict';

const Joi = require('joi');

// ── Shared field definitions ───────────────────────────────────────────────
const email = Joi.string().email({ tlds: { allow: false } }).lowercase().trim().required()
  .messages({
    'string.email':   'Please provide a valid email address.',
    'any.required':   'Email is required.',
    'string.empty':   'Email cannot be empty.',
  });

const password = Joi.string()
  .min(8)
  .max(72)                   // bcrypt max
  .pattern(/[A-Z]/, 'uppercase')
  .pattern(/[0-9]/, 'number')
  .required()
  .messages({
    'string.min':             'Password must be at least 8 characters.',
    'string.max':             'Password must be at most 72 characters.',
    'string.pattern.name':    'Password must contain at least one {#name}.',
    'any.required':           'Password is required.',
    'string.empty':           'Password cannot be empty.',
  });

const otp = Joi.string().pattern(/^\d{6}$/).required()
  .messages({
    'string.pattern.base': 'OTP must be exactly 6 digits.',
    'any.required':        'OTP is required.',
  });

const role = Joi.string().valid('student', 'vendor', 'admin').default('student')
  .messages({ 'any.only': 'Role must be student, vendor, or admin.' });

// ── Schemas ────────────────────────────────────────────────────────────────
const registerSchema = Joi.object({
  email,
  password,
  name:           Joi.string().trim().min(2).max(60).optional(),
  role,
  outletName:     Joi.when('role', { is: 'vendor', then: Joi.string().trim().min(2).max(100).required(), otherwise: Joi.optional() }),
  outletCategory: Joi.when('role', { is: 'vendor', then: Joi.string().trim().min(2).max(50).required(),  otherwise: Joi.optional() }),
});

const loginSchema = Joi.object({
  email,
  password: Joi.string().required().messages({ 'any.required': 'Password is required.' }),
  rememberMe: Joi.boolean().default(false),
});

const sendOtpSchema = Joi.object({
  email,
  role,
  outletName:     Joi.string().trim().optional(),
  outletCategory: Joi.string().trim().optional(),
});

const verifyOtpSchema = Joi.object({ email, otp });

const forgotPasswordSchema = Joi.object({ email });

const resetPasswordSchema = Joi.object({
  token:    Joi.string().required().messages({ 'any.required': 'Reset token is required.' }),
  password,
});

const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().required().messages({ 'any.required': 'Current password is required.' }),
  newPassword:     password,
});

const updateMeSchema = Joi.object({
  name: Joi.string().trim().min(2).max(60).required()
    .messages({ 'any.required': 'Name is required.' }),
});

const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string().required()
    .messages({ 'any.required': 'Refresh token is required.' }),
});

module.exports = {
  registerSchema,
  loginSchema,
  sendOtpSchema,
  verifyOtpSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  updateMeSchema,
  refreshTokenSchema,
};
