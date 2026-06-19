'use strict';

// ── HTTP Status Codes ──────────────────────────────────────────────────────
const HTTP = {
  OK:           200,
  CREATED:      201,
  NO_CONTENT:   204,
  BAD_REQUEST:  400,
  UNAUTHORIZED: 401,
  FORBIDDEN:    403,
  NOT_FOUND:    404,
  CONFLICT:     409,
  GONE:         410,
  TOO_MANY:     429,
  SERVER_ERROR: 500,
};

// ── Error Codes (machine-readable) ────────────────────────────────────────
const ERROR_CODES = {
  // Validation
  VALIDATION_ERROR:       'VALIDATION_ERROR',
  MISSING_FIELDS:         'MISSING_FIELDS',
  INVALID_EMAIL:          'INVALID_EMAIL',
  WEAK_PASSWORD:          'WEAK_PASSWORD',

  // Auth
  UNAUTHORIZED:           'UNAUTHORIZED',
  INVALID_CREDENTIALS:    'INVALID_CREDENTIALS',
  ACCOUNT_LOCKED:         'ACCOUNT_LOCKED',
  ACCOUNT_INACTIVE:       'ACCOUNT_INACTIVE',
  TOKEN_EXPIRED:          'TOKEN_EXPIRED',
  TOKEN_INVALID:          'TOKEN_INVALID',
  TOKEN_MISSING:          'TOKEN_MISSING',
  PASSWORD_NOT_SET:       'PASSWORD_NOT_SET',
  PASSWORD_INCORRECT:     'PASSWORD_INCORRECT',
  PASSWORD_CHANGED:       'PASSWORD_CHANGED',

  // OTP
  OTP_EXPIRED:            'OTP_EXPIRED',
  OTP_INVALID:            'OTP_INVALID',
  OTP_TOO_MANY_ATTEMPTS:  'OTP_TOO_MANY_ATTEMPTS',
  OTP_RESEND_TOO_SOON:    'OTP_RESEND_TOO_SOON',
  OTP_NOT_REQUESTED:      'OTP_NOT_REQUESTED',

  // Resource
  NOT_FOUND:              'NOT_FOUND',
  DUPLICATE_KEY:          'DUPLICATE_KEY',
  DUPLICATE_ORDER:        'DUPLICATE_ORDER',
  EMAIL_EXISTS:           'EMAIL_EXISTS',
  FORBIDDEN:              'FORBIDDEN',

  // Stock — Phase 3
  OUT_OF_STOCK:           'OUT_OF_STOCK',

  // Cancellation — Phase 3
  CANCELLATION_WINDOW_EXPIRED: 'CANCELLATION_WINDOW_EXPIRED',
  ORDER_NOT_CANCELLABLE:       'ORDER_NOT_CANCELLABLE',

  // Refund — Phase 3
  REFUND_NOT_ELIGIBLE:    'REFUND_NOT_ELIGIBLE',
  ALREADY_REFUNDED:       'ALREADY_REFUNDED',

  // Rate limiting
  TOO_MANY_REQUESTS:      'TOO_MANY_REQUESTS',

  // System
  INTERNAL_ERROR:         'INTERNAL_ERROR',
  EMAIL_FAILURE:          'EMAIL_FAILURE',
  DB_ERROR:               'DB_ERROR',
};

// ── User Roles ─────────────────────────────────────────────────────────────
const ROLES = {
  STUDENT: 'student',
  VENDOR:  'vendor',
  ADMIN:   'admin',
};

// ── Order Statuses ─────────────────────────────────────────────────────────
const ORDER_STATUSES = [
  'Payment Pending',
  'Preparing',
  'Ready',
  'Picked Up',
  'Cancelled',
];

// ── Payment Statuses ───────────────────────────────────────────────────────
// Phase 3: REFUND_PENDING + REFUNDED added for cancellation flow
// Phase 5: PAID added for PAY_AT_COUNTER cash-received confirmation
// SUCCESS = Razorpay/UPI/QR confirmed | PAID = counter cash received by vendor
const PAYMENT_STATUSES = ['SUCCESS', 'PAID', 'PENDING', 'FAILED', 'REFUND_PENDING', 'REFUNDED'];

// ── Payment Methods ────────────────────────────────────────────────────────
const PAYMENT_METHODS = ['UPI', 'QR Code', 'Cash on Delivery', 'PAY_AT_COUNTER'];

// ── Auth Methods ───────────────────────────────────────────────────────────
const AUTH_METHODS = ['password', 'otp'];

// ── Security ───────────────────────────────────────────────────────────────
const SECURITY = {
  MAX_LOGIN_ATTEMPTS:    5,
  LOCK_DURATION_MINS:    15,
  MAX_OTP_ATTEMPTS:      5,
  OTP_RESEND_COOLDOWN_S: 30,
};

// ── Order Business Rules ───────────────────────────────────────────────────
const ORDER_RULES = {
  /** Cancellation allowed within this many milliseconds of creation. */
  CANCEL_WINDOW_MS:     5 * 60 * 1000,   // 5 minutes

  /** Statuses from which a student may cancel. */
  CANCELLABLE_STATUSES: ['Payment Pending', 'Preparing'],

  /** Duplicate-order idempotency window. */
  DUPLICATE_WINDOW_MS:  10_000,           // 10 seconds

  /** Hard cap on item lines per order. */
  MAX_ITEM_LINES:       50,

  /** Payment webhook simulation delay range (ms). */
  WEBHOOK_DELAY_MIN_MS: 2_000,
  WEBHOOK_DELAY_MAX_MS: 5_000,

  /** Simulated payment success rate 0–1. */
  PAYMENT_SUCCESS_RATE: 0.85,
};

module.exports = {
  HTTP,
  ERROR_CODES,
  ROLES,
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  PAYMENT_METHODS,
  AUTH_METHODS,
  SECURITY,
  ORDER_RULES,
};
