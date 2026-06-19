'use strict';

/**
 * AppError — operational errors with statusCode + errorCode attached.
 * All thrown AppErrors are treated as "expected" by the global handler.
 * Anything else (programming errors) gets logged as a 500.
 */
class AppError extends Error {
  /**
   * @param {string}  message   - Human-readable message sent to client
   * @param {number}  statusCode - HTTP status code
   * @param {string}  errorCode  - Machine-readable code (from constants/index.js)
   * @param {object}  [extra]    - Optional extra fields merged into response
   */
  constructor(message, statusCode, errorCode, extra = {}) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode  = errorCode;
    this.extra      = extra;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
