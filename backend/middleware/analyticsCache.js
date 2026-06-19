'use strict';

/**
 * middleware/analyticsCache.js
 *
 * Lightweight in-process response cache for analytics endpoints.
 *
 * Why in-process (not Redis)?
 *   • Zero dependencies — works without external infrastructure.
 *   • Analytics dashboards are expensive aggregations that barely change
 *     between requests made seconds apart.
 *   • Trade-off: cache is per-process (not shared across PM2 cluster
 *     workers). For clustered deployments, swap the store for ioredis.
 *
 * Usage (in routes):
 *   const { cacheAnalytics } = require('../middleware/analyticsCache');
 *   router.get('/admin', protect, restrictTo('admin'), cacheAnalytics(120), ac.getAdminAnalytics);
 */

const logger = require('../utils/logger');

// ── In-memory store ────────────────────────────────────────────────────────
const store = new Map();   // key → { body, headers, expiresAt }

/**
 * Evict expired entries on a regular schedule so the map doesn't grow
 * unboundedly in long-running processes.
 */
const SWEEP_INTERVAL_MS = 60_000;
setInterval(() => {
  const now = Date.now();
  let evicted = 0;
  for (const [key, entry] of store) {
    if (entry.expiresAt <= now) { store.delete(key); evicted++; }
  }
  if (evicted > 0) logger.debug(`[CACHE] Swept ${evicted} expired entr${evicted === 1 ? 'y' : 'ies'}`);
}, SWEEP_INTERVAL_MS).unref(); // .unref() prevents this timer from keeping the process alive

// ── Cache key builder ──────────────────────────────────────────────────────
/**
 * Key includes the path + sorted query string + authenticated user id
 * so that different users never share cached data.
 */
const buildKey = (req) => {
  const qs  = new URLSearchParams(req.query).toString();
  const uid = req.user?._id?.toString() || 'anon';
  return `${req.path}?${qs}|uid:${uid}`;
};

// ── Cache invalidation helper ──────────────────────────────────────────────
/**
 * Call this whenever underlying data changes (order placed, vendor updated…)
 * to proactively clear stale entries.
 *
 * @param {string} [pattern] - if provided, only keys that include this
 *   string are removed (e.g. 'admin' to clear only admin analytics).
 *   Omit to flush the entire cache.
 */
const invalidateCache = (pattern) => {
  if (!pattern) {
    const size = store.size;
    store.clear();
    logger.debug(`[CACHE] Full flush — removed ${size} entries`);
    return;
  }
  let removed = 0;
  for (const key of store.keys()) {
    if (key.includes(pattern)) { store.delete(key); removed++; }
  }
  logger.debug(`[CACHE] Pattern "${pattern}" flush — removed ${removed} entries`);
};

// ── Middleware factory ─────────────────────────────────────────────────────
/**
 * @param {number} ttlSeconds  Cache duration in seconds (default 120 s).
 * @returns {import('express').RequestHandler}
 */
const cacheAnalytics = (ttlSeconds = 120) => (req, res, next) => {
  // Only cache GET requests
  if (req.method !== 'GET') return next();

  const key   = buildKey(req);
  const entry = store.get(key);

  if (entry && entry.expiresAt > Date.now()) {
    logger.debug(`[CACHE] HIT  ${key}`);
    res.setHeader('X-Cache',   'HIT');
    res.setHeader('X-Cache-TTL', Math.ceil((entry.expiresAt - Date.now()) / 1000));
    // Restore original Content-Type and other cached headers
    Object.entries(entry.headers).forEach(([h, v]) => res.setHeader(h, v));
    return res.status(200).json(entry.body);
  }

  logger.debug(`[CACHE] MISS ${key}`);
  res.setHeader('X-Cache', 'MISS');

  // Intercept res.json to capture the response body
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    // Only cache successful 2xx responses
    if (res.statusCode >= 200 && res.statusCode < 300) {
      store.set(key, {
        body,
        headers: { 'Content-Type': 'application/json' },
        expiresAt: Date.now() + ttlSeconds * 1000,
      });
      logger.debug(`[CACHE] SET  ${key} (ttl ${ttlSeconds}s)`);
    }
    return originalJson(body);
  };

  next();
};

module.exports = { cacheAnalytics, invalidateCache };
