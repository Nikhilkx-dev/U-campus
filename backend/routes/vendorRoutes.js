'use strict';
const express  = require('express');
const router   = express.Router();
const vc       = require('../controllers/vendorController');
const { protect, restrictTo } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const {
  createVendorSchema, updateVendorSchema,
  menuItemSchema, updateMenuItemSchema,
} = require('../validators/vendorValidator');

// ── Public ──────────────────────────────────────────────────────────────────
router.get('/',                 vc.getAllVendors);
router.get('/:outletId',        vc.getVendor);
router.get('/:outletId/menu',   vc.getMenu);

// ── Protected ───────────────────────────────────────────────────────────────
router.post('/',
  protect, restrictTo('admin'),
  validate(createVendorSchema),
  vc.createVendor
);
router.patch('/:outletId',
  protect, restrictTo('vendor', 'admin'),
  validate(updateVendorSchema),
  vc.updateVendor
);
router.patch('/:outletId/toggle',
  protect, restrictTo('admin'),
  vc.toggleVendorStatus
);
router.patch('/:outletId/toggle-status',
  protect,
  vc.toggleVendorStatus
);
router.post('/:outletId/menu',
  protect, restrictTo('vendor', 'admin'),
  validate(menuItemSchema),
  vc.addMenuItem
);
router.patch('/:outletId/menu/:itemId',
  protect, restrictTo('vendor', 'admin'),
  validate(updateMenuItemSchema),
  vc.updateMenuItem
);
router.delete('/:outletId/menu/:itemId',
  protect, restrictTo('vendor', 'admin'),
  vc.deleteMenuItem
);

module.exports = router;