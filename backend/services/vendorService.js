'use strict';

const Vendor    = require('../models/Vendor');
const MenuItem  = require('../models/MenuItem');
const AppError  = require('../utils/AppError');
const { HTTP, ERROR_CODES } = require('../constants');

// ── getAllVendors ──────────────────────────────────────────────────────────
const getAllVendors = async () => {
  return Vendor.find({ isActive: true, isOpen: true }).sort({ name: 1 });
  // isVerified removed — field doesn't exist in Vendor schema
};

// ── getVendor ──────────────────────────────────────────────────────────────
const getVendor = async (outletId) => {
  const vendor = await Vendor.findOne({ outletId });
  if (!vendor) throw new AppError('Vendor not found.', HTTP.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  return vendor;
};

// ── createVendor (admin) ───────────────────────────────────────────────────
const createVendor = async (data) => {
  const existing = await Vendor.findOne({ outletId: data.outletId });
  if (existing) throw new AppError('A vendor with this outletId already exists.', HTTP.CONFLICT, ERROR_CODES.DUPLICATE_KEY);
  return Vendor.create(data);
};

// ── updateVendor ───────────────────────────────────────────────────────────
const updateVendor = async (outletId, data, requestingUser) => {
  const vendor = await Vendor.findOne({ outletId });
  if (!vendor) throw new AppError('Vendor not found.', HTTP.NOT_FOUND, ERROR_CODES.NOT_FOUND);

  if (requestingUser.role === 'vendor' && requestingUser.outletId !== outletId) {
    throw new AppError('You can only update your own outlet.', HTTP.FORBIDDEN, ERROR_CODES.FORBIDDEN);
  }

  const allowed = ['name', 'icon', 'category', 'tag', 'isOpen', 'prepTimeMins', 'location'];
  allowed.forEach((f) => { if (data[f] !== undefined) vendor[f] = data[f]; });
  return vendor.save();
};

// ── toggleVendorStatus (Vendor Dashboard Toggle) ───────────────────────────
const toggleVendorStatus = async (outletId) => {
  const vendor = await Vendor.findOne({ outletId });
  if (!vendor) throw new AppError('Vendor not found.', HTTP.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  
  // UPGRADE: This now flips isOpen (Accepting Orders) instead of isActive (Account Banned)
  vendor.isOpen = !vendor.isOpen;
  return vendor.save();
};

// ── getMenu ────────────────────────────────────────────────────────────────
const getMenu = async (outletId) => {
  // UPGRADE: Removed 'isAvailable: true' so vendors can see ALL their items 
  // on their dashboard, even if they are currently out of stock.
  return MenuItem.find({ outletId }).sort({ isPopular: -1, name: 1 });
};

// ── addMenuItem ────────────────────────────────────────────────────────────
const addMenuItem = async (outletId, data, requestingUser) => {
  if (requestingUser.role === 'vendor' && requestingUser.outletId !== outletId) {
    throw new AppError('You can only add items to your own outlet.', HTTP.FORBIDDEN, ERROR_CODES.FORBIDDEN);
  }
  return MenuItem.create({ outletId, ...data });
};

// ── updateMenuItem ─────────────────────────────────────────────────────────
const updateMenuItem = async (outletId, itemId, data, requestingUser) => {
  if (requestingUser.role === 'vendor' && requestingUser.outletId !== outletId) {
    throw new AppError('You can only update your own items.', HTTP.FORBIDDEN, ERROR_CODES.FORBIDDEN);
  }

  const item = await MenuItem.findById(itemId);
  if (!item || item.outletId !== outletId) {
    throw new AppError('Menu item not found.', HTTP.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  }

  const allowed = ['name', 'emoji', 'price', 'type', 'description', 'isPopular', 'isAvailable', 'category', 'stock', 'isUnlimited'];
  allowed.forEach((f) => { if (data[f] !== undefined) item[f] = data[f]; });
  return item.save();
};

// ── deleteMenuItem ─────────────────────────────────────────────────────────
const deleteMenuItem = async (outletId, itemId, requestingUser) => {
  if (requestingUser.role === 'vendor' && requestingUser.outletId !== outletId) {
    throw new AppError('You can only delete your own items.', HTTP.FORBIDDEN, ERROR_CODES.FORBIDDEN);
  }

  const item = await MenuItem.findById(itemId);
  if (!item || item.outletId !== outletId) {
    throw new AppError('Menu item not found.', HTTP.NOT_FOUND, ERROR_CODES.NOT_FOUND);
  }

  await item.deleteOne();
  return { message: 'Menu item deleted successfully.' };
};

module.exports = { 
  getAllVendors, 
  getVendor, 
  createVendor, 
  updateVendor, 
  toggleVendorStatus, 
  getMenu, 
  addMenuItem, 
  updateMenuItem, 
  deleteMenuItem 
};