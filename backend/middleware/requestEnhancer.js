'use strict';

/**
 * middleware/requestEnhancer.js
 *
 * Bundles three lightweight production middleware in one module:
 *   1. requestId   — attaches a unique X-Request-ID to every request/response
 *   2. httpLogger  — structured Morgan logging via the Winston logger
 *   3. compression — gzip/brotli response compression
 */

const { randomUUID }  = require('crypto');
const morgan          = require('morgan');
const compression     = require('compression');
const logger          = require('../utils/logger');

// ── 1. Request-ID ──────────────────────────────────────────────────────────
/**
 * Reads X-Request-ID from the incoming header (useful when sitting behind a
 * proxy / API gateway that already stamps a correlation ID), or generates a
 * new UUID v4.  The ID is exposed on req.id and echoed in the response so
 * clients can correlate logs.
 */
const requestId = (req, res, next) => {
  const id = req.headers['x-request-id'] || randomUUID();
  req.id    = id;
  res.setHeader('X-Request-ID', id);
  next();
};

// ── 2. Morgan HTTP logger ──────────────────────────────────────────────────
// Custom token: forward the request-id we just stamped
morgan.token('id',             (req)       => req.id);
morgan.token('real-ip',        (req)       => req.headers['x-forwarded-for']?.split(',')[0].trim() || req.ip);
morgan.token('body-bytes',     (req, res)  => res.getHeader('content-length') || '0');
morgan.token('req-body-size',  (req)       => {
  const len = req.headers['content-length'];
  return len ? `${len}b` : '-';
});

// Production: structured JSON (picked up by log aggregators)
const productionFormat = (tokens, req, res) => {
  const log = {
    level:      'http',
    requestId:  tokens.id(req, res),
    method:     tokens.method(req, res),
    url:        tokens.url(req, res),
    status:     parseInt(tokens.status(req, res) || '0', 10),
    responseMs: parseFloat(tokens['response-time'](req, res)),
    bodyBytes:  parseInt(tokens['body-bytes'](req, res) || '0', 10),
    ip:         tokens['real-ip'](req, res),
    userAgent:  tokens['user-agent'](req, res),
  };
  return JSON.stringify(log);
};

// Development: readable one-liner
const devFormat =
  ':id :method :url :status :response-time ms - :body-bytes b [:real-ip]';

const httpLogger = morgan(
  process.env.NODE_ENV === 'production' ? productionFormat : devFormat,
  {
    stream: {
      // Route Morgan output through Winston so log level filtering works
      write: (message) => logger.http(message.trim()),
    },
    // Skip health-check pings to avoid noisy logs
    skip: (req) => req.path === '/health',
  }
);

// ── 3. Compression ──────────────────────────────────────────────────────────
/**
 * Compresses responses > 1 KB.
 * Skips Server-Sent Events streams (Content-Type: text/event-stream).
 */
const compressionMiddleware = compression({
  level:     6,       // zlib default — good balance of speed vs size
  threshold: 1024,    // only compress responses >= 1 KB
  filter: (req, res) => {
    // Never compress SSE streams
    if (res.getHeader('Content-Type')?.includes('text/event-stream')) return false;
    return compression.filter(req, res);
  },
});

module.exports = { requestId, httpLogger, compressionMiddleware };
