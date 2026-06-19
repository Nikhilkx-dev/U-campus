'use strict';

require('dotenv').config();
// Trigger restart

// ── 1. Validate env vars before anything else ──────────────────────────────
const { validateEnv }        = require('./config/env');
validateEnv();

const app                    = require('./app');
const connectDB              = require('./config/db');
const ensureIndexes          = require('./migrations/ensureIndexes');
const { verifyEmailConfig }  = require('./utils/sendEmail');
const logger                 = require('./utils/logger');
const { initSocket }         = require('./sockets/socketManager');

const PORT = process.env.PORT || 5000;
let server;

// ── 2. Boot sequence ───────────────────────────────────────────────────────
const start = async () => {
  // Connect to MongoDB
  await connectDB();

  // Ensure all performance indexes exist (idempotent, non-blocking)
  await ensureIndexes();

  // Start HTTP server
  server = app.listen(PORT, async () => {
    // Initialize Socket.IO on the HTTP server
    initSocket(server);

    logger.info(`\n🚀 UCampus API v3  →  http://localhost:${PORT}`);
    logger.info(`📋 Mode            →  ${process.env.NODE_ENV}`);
    logger.info(`🔗 Health          →  http://localhost:${PORT}/health`);
    logger.info(`🔌 Socket.IO       →  ws://localhost:${PORT}`);
    logger.info(`🌱 Seed data       →  POST /api/admin/seed  (admin JWT required)\n`);

    // Verify email config (non-blocking)
    await verifyEmailConfig();
  });
};

// ── 3. Graceful shutdown ────────────────────────────────────────────────────
const gracefulShutdown = (signal) => {
  logger.info(`[SERVER] ${signal} received — shutting down gracefully…`);
  if (server) {
    server.close(() => {
      logger.info('[SERVER] HTTP server closed.');
      process.exit(0);
    });
    // Force exit if shutdown takes > 10 seconds
    setTimeout(() => {
      logger.error('[SERVER] Forced exit after 10s timeout.');
      process.exit(1);
    }, 10_000);
  } else {
    process.exit(0);
  }
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT',  () => gracefulShutdown('SIGINT'));

// ── 4. Unhandled errors ─────────────────────────────────────────────────────
process.on('uncaughtException', (err) => {
  logger.error('[FATAL] Uncaught exception:', err);
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  logger.error('[FATAL] Unhandled promise rejection:', reason);
  process.exit(1);
});

start().catch((err) => {
  logger.error('[FATAL] Startup failed:', err);
  process.exit(1);
});
