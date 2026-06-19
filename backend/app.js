'use strict';

const express       = require('express');
const helmet        = require('helmet');
const cors          = require('cors');
const morgan        = require('morgan');
const compression   = require('compression');
const mongoSanitize = require('express-mongo-sanitize');

const { globalLimiter }                = require('./middleware/rateLimiter');
const { errorHandler, notFound }       = require('./middleware/errorHandler');
const requestId                        = require('./middleware/requestId');
const logger                           = require('./utils/logger');

const app = express();

// ── 1. Request ID (must be FIRST so all downstream middleware can use req.id)
app.use(requestId);

// ── 2. Compression ──────────────────────────────────────────────────────────
// Gzip/deflate responses > 1KB; skip for SSE/WebSocket streams.
app.use(compression({
  level:  6,
  filter: (req, res) => {
    if (req.headers['x-no-compression']) return false;
    return compression.filter(req, res);
  },
}));

// ── 3. Security Headers (Helmet + advanced CSP) ─────────────────────────────
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  // Content-Security-Policy — always active; stricter in production
  contentSecurityPolicy: {
    directives: {
      defaultSrc:     ["'self'"],
      scriptSrc:      ["'self'"],
      styleSrc:       ["'self'", "'unsafe-inline'"],   // allow inline styles (API docs/health UI)
      imgSrc:         ["'self'", 'data:'],
      fontSrc:        ["'self'"],
      connectSrc:     ["'self'"],
      objectSrc:      ["'none'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null,
    },
    // In development, log CSP violations instead of blocking
    reportOnly: process.env.NODE_ENV !== 'production',
  },
  // Additional hardening
  hsts:                    { maxAge: 31_536_000, includeSubDomains: true, preload: true },
  referrerPolicy:          { policy: 'no-referrer' },
  permittedCrossDomainPolicies: false,
  xPoweredBy:              false,         // remove X-Powered-By
}));

// ── 4. CORS ─────────────────────────────────────────────────────────────────
const allowedOrigins = [
  process.env.CLIENT_URL || 'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:4173',
].filter(Boolean);

app.use(cors({
  origin: (origin, cb) => {
    if (!origin && process.env.NODE_ENV !== 'production') return cb(null, true);
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    logger.warn(`[CORS] Blocked origin: ${origin}`);
    cb(new Error(`CORS: ${origin} is not allowed`));
  },
  credentials:    true,
  methods:        ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
  exposedHeaders: ['X-Request-ID', 'X-Cache'],
}));

// ── 5. HTTP Request Logging (morgan → winston) ───────────────────────────────
// Include req.id in every HTTP log line for request correlation.
morgan.token('id',            (req)       => req.id);
morgan.token('user-email',    (req)       => req.user?.email || '-');

const morganFormat = process.env.NODE_ENV === 'production'
  // Production: machine-readable JSON (forwarded to log aggregator)
  ? (tokens, req, res) => JSON.stringify({
      ts:       tokens.date(req, res, 'iso'),
      id:       tokens.id(req, res),
      method:   tokens.method(req, res),
      url:      tokens.url(req, res),
      status:   parseInt(tokens.status(req, res), 10),
      ms:       parseFloat(tokens['response-time'](req, res)),
      bytes:    tokens.res(req, res, 'content-length'),
      referrer: tokens.referrer(req, res),
      ua:       tokens['user-agent'](req, res),
      user:     tokens['user-email'](req, res),
    })
  // Development: coloured, concise
  : ':id :method :url :status :response-time ms - :res[content-length]';

app.use(morgan(morganFormat, {
  stream: {
    write: (msg) => {
      const trimmed = msg.trim();
      if (process.env.NODE_ENV === 'production') {
        try { logger.http(JSON.parse(trimmed)); } catch { logger.http(trimmed); }
      } else {
        logger.http(trimmed);
      }
    },
  },
  // Skip health-check endpoint to avoid log noise
  skip: (req) => req.path === '/health',
}));

// ── 6. Global Rate Limiter ──────────────────────────────────────────────────
app.use(globalLimiter);

// ── 7. Body Parsers & Cookies ─────────────────────────────────────────────────────────
// Capture raw body for Razorpay webhook HMAC signature verification
app.use(express.json({
  limit: '10kb',
  verify: (req, _res, buf) => {
    // Store raw body for webhook signature verification
    if (req.originalUrl === '/api/payment/webhook') {
      req.rawBody = buf.toString('utf8');
    }
  },
}));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

const cookieParser = require('cookie-parser');
app.use(cookieParser());

// ── 8. NoSQL Injection Prevention ───────────────────────────────────────────
app.use(mongoSanitize());

// ── 9. XSS Prevention — strip HTML tags from string inputs ──────────────────
app.use((req, _res, next) => {
  const sanitizeValue = (val) =>
    typeof val === 'string' ? val.replace(/<[^>]*>?/gm, '') : val;
  const sanitizeObj = (obj) => {
    if (!obj || typeof obj !== 'object') return;
    for (const key of Object.keys(obj)) {
      if (typeof obj[key] === 'string') obj[key] = sanitizeValue(obj[key]);
      else if (typeof obj[key] === 'object') sanitizeObj(obj[key]);
    }
  };
  sanitizeObj(req.body);
  sanitizeObj(req.query);
  next();
});

// ── 10. Health Check (with DB status) ───────────────────────────────────────
const mongoose = require('mongoose');
const { getCacheStats } = require('./middleware/cache');

app.get('/health', (_req, res) => {
  const dbState  = mongoose.connection.readyState;
  const dbStatus = ['disconnected', 'connected', 'connecting', 'disconnecting'][dbState] || 'unknown';
  const healthy  = dbState === 1;

  const payload = {
    status:      healthy ? 'ok' : 'degraded',
    service:     'UCampus API v3',
    timestamp:   new Date().toISOString(),
    env:         process.env.NODE_ENV,
    uptime:      Math.floor(process.uptime()),
    db:          { status: dbStatus },
    cache:       getCacheStats(),
    memory:      process.memoryUsage(),
  };

  res.status(healthy ? 200 : 503).json(payload);
});

// ── 11. API Routes ───────────────────────────────────────────────────────────
app.use('/api/auth',         require('./routes/authRoutes'));
app.use('/api/vendors',      require('./routes/vendorRoutes'));
app.use('/api/orders',       require('./routes/orderRoutes'));
app.use('/api/admin',        require('./routes/adminRoutes'));
app.use('/api/admin/orders', require('./routes/adminOrderRoutes'));
app.use('/api/analytics',    require('./routes/analyticsRoutes'));
app.use('/api/payment', require('./routes/paymentRoutes'));

// ── 12. 404 Handler ──────────────────────────────────────────────────────────
app.use(notFound);

// ── 13. Global Error Handler ─────────────────────────────────────────────────
app.use(errorHandler);

module.exports = app;
