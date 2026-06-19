'use strict';

const { createLogger, format, transports } = require('winston');
const { combine, timestamp, printf, colorize, errors, json } = format;

// ── Custom console format ──────────────────────────────────────────────────
const devFormat = printf(({ level, message, timestamp: ts, stack, ...meta }) => {
  const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  return `${ts} [${level}] ${stack || message}${metaStr}`;
});

// ── Transport list ─────────────────────────────────────────────────────────
const buildTransports = () => {
  const list = [];

  if (process.env.NODE_ENV === 'production') {
    // In production: structured JSON to stdout (picked up by log aggregators)
    list.push(
      new transports.Console({ format: combine(timestamp(), errors({ stack: true }), json()) })
    );
  } else {
    // Development: readable coloured output
    list.push(
      new transports.Console({
        format: combine(
          colorize({ all: true }),
          timestamp({ format: 'HH:mm:ss' }),
          errors({ stack: true }),
          devFormat
        ),
      })
    );
  }

  return list;
};

// ── Logger instance ────────────────────────────────────────────────────────
const logger = createLogger({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'warn' : 'debug'),
  transports: buildTransports(),
  exitOnError: false,
});

// ── Convenience helpers ────────────────────────────────────────────────────
logger.http = (message, meta = {}) => logger.verbose(message, { type: 'http', ...meta });

logger.authEvent = (event, email, meta = {}) =>
  logger.info(`[AUTH] ${event}`, { email, ...meta });

logger.securityAlert = (event, meta = {}) =>
  logger.warn(`[SECURITY] ${event}`, meta);

module.exports = logger;
