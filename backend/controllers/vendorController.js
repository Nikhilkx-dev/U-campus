'use strict';

const vendorService = require('../services/vendorService');
const { HTTP } = require('../constants');

const handle = (fn) => async (req, res, next) => {
  try { await fn(req, res, next); } catch (err) { next(err); }
};

exports.getAllVendors    = handle(async (req, res) => {
  const vendors = await vendorService.getAllVendors();
  res.status(HTTP.OK).json({ success: true, count: vendors.length, vendors });
});

exports.getVendor       = handle(async (req, res) => {
  const vendor = await vendorService.getVendor(req.params.outletId);
  res.status(HTTP.OK).json({ success: true, vendor });
});

exports.createVendor    = handle(async (req, res) => {
  const vendor = await vendorService.createVendor(req.body);
  res.status(HTTP.CREATED).json({ success: true, vendor });
});

exports.updateVendor    = handle(async (req, res) => {
  const vendor = await vendorService.updateVendor(req.params.outletId, req.body, req.user);
  res.status(HTTP.OK).json({ success: true, vendor });
});

exports.toggleVendorStatus = handle(async (req, res) => {
  const vendor = await vendorService.toggleVendorStatus(req.params.outletId);
  res.status(HTTP.OK).json({ success: true, vendor });
});

exports.getMenu         = handle(async (req, res) => {
  const items = await vendorService.getMenu(req.params.outletId);
  res.status(HTTP.OK).json({ success: true, count: items.length, items });
});

exports.addMenuItem     = handle(async (req, res) => {
  const item = await vendorService.addMenuItem(req.params.outletId, req.body, req.user);
  res.status(HTTP.CREATED).json({ success: true, item });
});

exports.updateMenuItem  = handle(async (req, res) => {
  const item = await vendorService.updateMenuItem(req.params.outletId, req.params.itemId, req.body, req.user);
  res.status(HTTP.OK).json({ success: true, item });
});

exports.deleteMenuItem  = handle(async (req, res) => {
  const result = await vendorService.deleteMenuItem(req.params.outletId, req.params.itemId, req.user);
  res.status(HTTP.OK).json({ success: true, ...result });
});
