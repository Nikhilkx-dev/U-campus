'use strict';

const adminService = require('../services/adminService');
const Vendor = require('../models/Vendor');
const User = require('../models/User');
const { HTTP } = require('../constants');

const handle = (fn) => async (req, res, next) => {
  try { await fn(req, res, next); } catch (err) { next(err); }
};

exports.getAllUsers = handle(async (req, res) => {
  const page  = Math.max(1, parseInt(req.query.page  || '1'));
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '50')));
  const role  = req.query.role || undefined;
  const data  = await adminService.getAllUsers({ page, limit, role });
  res.status(HTTP.OK).json({ success: true, ...data });
});

exports.toggleUserStatus = handle(async (req, res) => {
  const result = await adminService.toggleUserStatus(req.params.id);
  res.status(HTTP.OK).json({ success: true, ...result });
});

exports.deleteUser = handle(async (req, res) => {
  const result = await adminService.deleteUser(req.params.id);
  res.status(HTTP.OK).json({ success: true, ...result });
});

exports.seedData = handle(async (req, res) => {
  const result = await adminService.seedData();
  res.status(HTTP.OK).json({ success: true, ...result });
});

// ── Verify vendor (admin-only, called from email link) ─────────────────────
const escapeHtml = (str) =>
  String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

exports.verifyVendor = handle(async (req, res) => {
  const { outletId } = req.params;

  const vendor = await Vendor.findOneAndUpdate(
    { outletId },
    { isVerified: true, isOpen: true },
    { new: true }
  );

  if (!vendor) {
    return res.status(404).json({ success: false, message: 'Vendor not found.' });
  }

  await User.findOneAndUpdate(
    { outletId },
    { isVerified: true }
  );

  const safeName = escapeHtml(vendor.name);

  res.send(`
    <div style="text-align: center; font-family: 'Plus Jakarta Sans', sans-serif; padding: 50px; max-width: 500px; margin: 0 auto;">
      <div style="font-size: 64px; margin-bottom: 16px;">✅</div>
      <h1 style="color: #0a8f3c; font-size: 24px; font-weight: 800; margin: 0 0 8px;">Vendor Verified!</h1>
      <p style="color: #4a4a4a; font-size: 15px; margin: 0 0 24px;">
        <strong>${safeName}</strong> is now live on the UCampus app.
      </p>
      <a href="${process.env.FRONTEND_URL || 'http://localhost:3000'}/"
         style="display: inline-block; background: linear-gradient(135deg,#C8102E,#e8431a);
                color: #fff; text-decoration: none; padding: 12px 32px; border-radius: 12px;
                font-weight: 800; font-size: 14px;">
        Go to UCampus →
      </a>
    </div>
  `);
});