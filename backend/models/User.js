'use strict';

const mongoose  = require('mongoose');
const bcrypt    = require('bcryptjs');
const crypto    = require('crypto');
const validator = require('validator');
const { ROLES, SECURITY } = require('../constants');

const userSchema = new mongoose.Schema(
  {
    // ── Identity ──────────────────────────────────────────────────────────
    email: {
      type:      String,
      required:  [true, 'Email is required'],
      unique:    true,
      lowercase: true,
      trim:      true,
      validate:  [validator.isEmail, 'Please provide a valid email address'],
      index:     true,
    },
    name: {
      type:    String,
      trim:    true,
      default: function () {
        return this.email
          .split('@')[0]
          .replace(/[._\-]/g, ' ')
          .replace(/\b\w/g, (l) => l.toUpperCase());
      },
    },

    // ── Password Auth ─────────────────────────────────────────────────────
    password: {
      type:     String,
      minlength: [8, 'Password must be at least 8 characters'],
      select:   false,
    },
    passwordChangedAt: { type: Date, select: false },

    // ── Auth Methods ──────────────────────────────────────────────────────
    authMethods: {
      type:    [String],
      enum:    ['password', 'otp'],
      default: [],
    },

    // ── Role & Permissions ────────────────────────────────────────────────
    role: {
      type:    String,
      enum:    { values: Object.values(ROLES), message: 'Invalid role: {VALUE}' },
      default: ROLES.STUDENT,
    },

    // ── Vendor Fields ─────────────────────────────────────────────────────
    outletId:       { type: String, default: null },
    outletName:     { type: String, default: null, trim: true },
    outletCategory: { type: String, default: null, trim: true },

    // ── OTP (always excluded from default queries) ────────────────────────
    otp:         { type: String,  default: null, select: false },
    otpExpiry:   { type: Date,    default: null, select: false },
    otpAttempts: { type: Number,  default: 0,    select: false },
    lastOtpSent: { type: Date,    default: null, select: false },

    // ── Password Reset ────────────────────────────────────────────────────
    passwordResetToken:  { type: String, default: null, select: false },
    passwordResetExpiry: { type: Date,   default: null, select: false },

    // ── Email Verification ────────────────────────────────────────────────
    isVerified: { type: Boolean, default: false },

    // ── Account Security ──────────────────────────────────────────────────
    isActive:      { type: Boolean, default: true },
    loginAttempts: { type: Number,  default: 0,    select: false },
    lockUntil:     { type: Date,    default: null, select: false },
    lastLogin:     { type: Date,    default: null },
    rememberMe:    { type: Boolean, default: false },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_, ret) {
        // Strip all sensitive fields from JSON output
        const STRIP = [
          'password', 'otp', 'otpExpiry', 'otpAttempts',
          'passwordResetToken', 'passwordResetExpiry',
          'loginAttempts', 'lockUntil', '__v',
        ];
        STRIP.forEach((k) => delete ret[k]);
        return ret;
      },
    },
  }
);

// ── Indexes ────────────────────────────────────────────────────────────────
userSchema.index({ role: 1 });
userSchema.index({ passwordResetToken: 1 }, { sparse: true });

// ── Pre-save: hash password ────────────────────────────────────────────────
userSchema.pre('save', async function (next) {
  if (!this.isModified('password') || !this.password) return next();
  const rounds = parseInt(process.env.BCRYPT_ROUNDS || '12');
  this.password = await bcrypt.hash(this.password, rounds);
  if (!this.isNew) this.passwordChangedAt = new Date(Date.now() - 1000);
  next();
});

// ── Instance: verify password ──────────────────────────────────────────────
userSchema.methods.verifyPassword = async function (candidate) {
  if (!this.password) return false;
  return bcrypt.compare(candidate, this.password);
};

// ── Instance: account locked? ──────────────────────────────────────────────
userSchema.methods.isLocked = function () {
  return !!(this.lockUntil && this.lockUntil > Date.now());
};

// ── Instance: increment failed login ──────────────────────────────────────
userSchema.methods.incrementLoginAttempts = async function () {
  this.loginAttempts = (this.loginAttempts || 0) + 1;
  if (this.loginAttempts >= SECURITY.MAX_LOGIN_ATTEMPTS) {
    this.lockUntil = new Date(Date.now() + SECURITY.LOCK_DURATION_MINS * 60 * 1000);
  }
  return this.save({ validateBeforeSave: false });
};

// ── Instance: reset login attempts ────────────────────────────────────────
userSchema.methods.resetLoginAttempts = async function () {
  if (this.loginAttempts === 0 && !this.lockUntil) return this; // avoid unnecessary write
  this.loginAttempts = 0;
  this.lockUntil = null;
  return this.save({ validateBeforeSave: false });
};

// ── Instance: OTP helpers ──────────────────────────────────────────────────
userSchema.methods.isOtpValid = function (inputOtp) {
  if (!this.otp || !this.otpExpiry) return false;
  if (new Date() > new Date(this.otpExpiry)) return false;
  return this.otp === inputOtp;
};

userSchema.methods.canRequestOtp = function () {
  if (!this.lastOtpSent) return true;
  const cooldown = parseInt(process.env.OTP_RESEND_COOLDOWN_SECONDS || String(SECURITY.OTP_RESEND_COOLDOWN_S));
  return (Date.now() - this.lastOtpSent.getTime()) / 1000 >= cooldown;
};

userSchema.methods.clearOtp = function () {
  this.otp = null;
  this.otpExpiry = null;
  this.otpAttempts = 0;
};

// ── Instance: password reset token ────────────────────────────────────────
userSchema.methods.createPasswordResetToken = function () {
  const rawToken = crypto.randomBytes(32).toString('hex');
  this.passwordResetToken  = crypto.createHash('sha256').update(rawToken).digest('hex');
  const mins = parseInt(process.env.PASSWORD_RESET_EXPIRY_MINUTES || '30');
  this.passwordResetExpiry = new Date(Date.now() + mins * 60 * 1000);
  return rawToken;
};

// ── Instance: was password changed after JWT was issued? ──────────────────
userSchema.methods.changedPasswordAfter = function (jwtTimestamp) {
  if (!this.passwordChangedAt) return false;
  return Math.floor(this.passwordChangedAt.getTime() / 1000) > jwtTimestamp;
};

module.exports = mongoose.model('User', userSchema);
