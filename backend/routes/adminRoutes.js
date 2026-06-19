'use strict';

const express = require('express');
const router  = express.Router();
const ac      = require('../controllers/adminController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

// --- Everything below this line requires Admin Login ---
router.use(protect, restrictTo('admin'));

router.get('/verify-vendor/:outletId', ac.verifyVendor);
router.get('/users',              ac.getAllUsers);
router.patch('/users/:id/toggle', ac.toggleUserStatus);
router.delete('/users/:id',       ac.deleteUser);
router.post('/seed',              ac.seedData);

module.exports = router;