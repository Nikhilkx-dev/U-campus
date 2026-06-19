'use strict';

const mongoose = require('mongoose');
const logger   = require('../utils/logger');
const dns      = require('dns');

dns.setDefaultResultOrder('ipv4first');

const MONGO_OPTS = {
  serverSelectionTimeoutMS: 10000,
  socketTimeoutMS:          45000,
  connectTimeoutMS:         10000,
  maxPoolSize:              10,
  minPoolSize:              2,
  heartbeatFrequencyMS:     10000,
  family:                   4,
};

const connectDB = async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    logger.error('[DB] MONGO_URI is not set in environment.');
    process.exit(1);
  }

  try {
    await mongoose.connect(uri, MONGO_OPTS);
    logger.info(`[DB] Connected → ${mongoose.connection.host}`);
  } catch (err) {
    logger.error(`[DB] Initial connection failed: ${err.message}`);
    process.exit(1);
  }
};

// ── Connection events ──────────────────────────────────────────────────────
mongoose.connection.on('disconnected', () =>
  logger.warn('[DB] MongoDB disconnected. Attempting reconnect…')
);

mongoose.connection.on('reconnected', () =>
  logger.info('[DB] MongoDB reconnected ✅')
);

mongoose.connection.on('error', (err) =>
  logger.error(`[DB] Connection error: ${err.message}`)
);

// ── Graceful shutdown ──────────────────────────────────────────────────────
const gracefulDisconnect = async (signal) => {
  logger.info(`[DB] ${signal} received — closing MongoDB connection…`);
  await mongoose.connection.close();
  logger.info('[DB] MongoDB connection closed.');
};

process.on('SIGINT',  () => gracefulDisconnect('SIGINT').then(() => process.exit(0)));
process.on('SIGTERM', () => gracefulDisconnect('SIGTERM').then(() => process.exit(0)));

module.exports = connectDB;
