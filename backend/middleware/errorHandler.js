'use strict';

const logger   = require('../utils/logger');
const AppError = require('../utils/AppError');
const { HTTP, ERROR_CODES } = require('../constants');

// ── Translate Mongoose/JWT errors into AppErrors ───────────────────────────
const handleMongooseDuplicate = (err) => {
  const field = Object.keys(err.keyValue || {})[0] || 'field';
  const value = err.keyValue?.[field];
  return new AppError(
    `${field.charAt(0).toUpperCase() + field.slice(1)} '${value}' is already taken.`,
    HTTP.CONFLICT,
    ERROR_CODES.DUPLICATE_KEY
  );
};

const handleMongooseValidation = (err) => {
  const message = Object.values(err.errors)
    .map((e) => e.message)
    .join(', ');
  return new AppError(message, HTTP.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
};

const handleMongooseCastError = (err) =>
  new AppError(`Invalid value for field '${err.path}'.`, HTTP.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);

const handleJWTError = () =>
  new AppError('Invalid token. Please log in again.', HTTP.UNAUTHORIZED, ERROR_CODES.TOKEN_INVALID);

const handleJWTExpired = () =>
  new AppError('Your session has expired. Please log in again.', HTTP.UNAUTHORIZED, ERROR_CODES.TOKEN_EXPIRED);

// ── Development response (full stack) ─────────────────────────────────────
const sendDevError = (err, req, res) => {
  res.status(err.statusCode || HTTP.SERVER_ERROR).json({
    success:   false,
    requestId: req.id,
    message:   err.message,
    errorCode: err.errorCode || ERROR_CODES.INTERNAL_ERROR,
    stack:     err.stack,
    ...err.extra,
  });
};

// ── Production response (clean) ────────────────────────────────────────────
const sendProdError = (err, req, res) => {
  if (err.isOperational) {
    res.status(err.statusCode).json({
      success:   false,
      requestId: req.id,
      message:   err.message,
      errorCode: err.errorCode,
      ...err.extra,
    });
  } else {
    // Programming or unknown error — don't leak details
    logger.error('[ERROR] Unexpected error:', err);
    res.status(HTTP.SERVER_ERROR).json({
      success:   false,
      requestId: req.id,
      message:   'Something went wrong. Please try again later.',
      errorCode: ERROR_CODES.INTERNAL_ERROR,
    });
  }
};

// ── Global error handler middleware ───────────────────────────────────────
const errorHandler = (err, req, res, next) => {   // eslint-disable-line no-unused-vars
  let error = err;

  // Normalize known error types
  if (err.code === 11000)              error = handleMongooseDuplicate(err);
  else if (err.name === 'ValidationError') error = handleMongooseValidation(err);
  else if (err.name === 'CastError')       error = handleMongooseCastError(err);
  else if (err.name === 'JsonWebTokenError')  error = handleJWTError();
  else if (err.name === 'TokenExpiredError')  error = handleJWTExpired();

  // Ensure statusCode is always set
  error.statusCode = error.statusCode || HTTP.SERVER_ERROR;

  // Log server errors
  if (error.statusCode >= 500) {
    logger.error(`[ERROR] ${req.method} ${req.originalUrl} — ${error.message}`, {
      stack: error.stack,
      body:  req.body,
      user:  req.user?._id,
    });
  }

  if (process.env.NODE_ENV === 'development') {
    sendDevError(error, req, res);
  } else {
    sendProdError(error, req, res);
  }
};

// ── 404 handler ────────────────────────────────────────────────────────────
const notFound = (req, res) => {
  res.status(HTTP.NOT_FOUND).json({
    success:   false,
    requestId: req.id,
    message:   `Cannot ${req.method} ${req.originalUrl}`,
    errorCode: ERROR_CODES.NOT_FOUND,
  });
};

module.exports = { errorHandler, notFound };
