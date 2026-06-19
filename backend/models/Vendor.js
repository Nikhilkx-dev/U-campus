'use strict';

const mongoose = require('mongoose');

const vendorSchema = new mongoose.Schema(
  {
    outletId:     { type: String, required: [true, 'outletId required'], unique: true, trim: true },
    name:         { type: String, required: [true, 'Vendor name required'], trim: true },
    icon:         { type: String, default: '🍽️' },
    category:     { type: String, default: 'General', trim: true },
    tag:          { type: String, default: '', trim: true },
    isOpen:       { type: Boolean, default: true },
    isActive:     { type: Boolean, default: true },
    prepTimeMins: { type: Number, default: 10, min: 1, max: 120 },
    location:     { type: String, default: 'Square 1', trim: true },
    rating:       { type: Number, default: 4.5, min: 1, max: 5 },
    ownerId:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    isVerified: { type: Boolean, default: false },
  },
  { timestamps: true }
);

vendorSchema.index({ isActive: 1, isOpen: 1 });

module.exports = mongoose.model('Vendor', vendorSchema);
