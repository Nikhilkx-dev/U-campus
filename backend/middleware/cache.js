'use strict';

/**
 * middleware/cache.js
 *
 * Lightweight in-process response cache backed by node-cache.
 *
 * Usage (in routes):
 *   router.get('/admin', protect, cache(60), ac.getAdminAnalytics);
 *
 * Only caches successful (2xx) GET responses.
 * Cache key = req.originalUrl (includes query string).
 * Per-route TTL in seconds is passed as argument (default: 60 s).
 *
 * invalidateCache(prefix) can be called from controllers to bust
 * related keys when underlying data changes.
 */

const NodeCache = require('node-cache');

// Single shared cache instance; stdTTL is the fall-back default
const _cache = new NodeCache({ stdTTL: 60, checkperiod: 120, useClones: false });

/**
 * cache(ttlSeconds) → Express middleware
 * @param {number} ttl  Cache TTL in seconds (default 60)
 */
const cache = (ttl = 60) => (req, res, next) => {
  // Only cache GET requests
  if (req.method !== 'GET') return next();

  const key = req.originalUrl;
  const hit = _cache.get(key);

  if (hit) {
    res.setHeader('X-Cache', 'HIT');
    return res.status(200).json(hit);
  }

  // Intercept res.json to store the body before it is sent
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode >= 200 && res.statusCode < 300) {
      _cache.set(key, body, ttl);
      res.setHeader('X-Cache', 'MISS');
    }
    return originalJson(body);
  };

  next();
};

/**
 * Bust all cache keys that start with `prefix`.
 * Useful after writes that affect a cached resource.
 *
 * @param {string} prefix  e.g. '/api/analytics'
 */
const invalidateCache = (prefix) => {
  const keys = _cache.keys().filter((k) => k.startsWith(prefix));
  if (keys.length) _cache.del(keys);
};

/** Expose the raw cache instance for metrics / health checks */
const getCacheStats = () => _cache.getStats();

module.exports = { cache, invalidateCache, getCacheStats };
