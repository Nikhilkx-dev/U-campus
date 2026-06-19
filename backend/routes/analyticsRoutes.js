'use strict';

/**
 * routes/analyticsRoutes.js — Phase 4 + Enterprise upgrade
 *
 * Routes:
 *   GET /api/analytics/admin                [admin]
 *   GET /api/analytics/vendor/:outletId     [vendor | admin]
 *
 * Cache TTL:
 *   • admin analytics   → 2 min  (platform-wide; slightly stale is fine)
 *   • vendor analytics  → 90 sec (per-outlet; fresher data)
 *
 * Cache is scoped to the full URL including query params so that
 * date-range queries are cached independently.
 */

const express = require('express');
const router  = express.Router();
const ac      = require('../controllers/analyticsController');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const { cache }               = require('../middleware/cache');

router.use(protect);

// Admin full-platform dashboard — cached 2 min
router.get('/admin',
  restrictTo('admin'),
  cache(120),
  ac.getAdminAnalytics
);

// Vendor (or admin) per-outlet dashboard — cached 90 sec
router.get('/vendor/:outletId',
  restrictTo('vendor', 'admin'),
  cache(90),
  ac.getVendorAnalytics
);

module.exports = router;
