'use strict';

const Joi = require('joi');

const createVendorSchema = Joi.object({
  outletId:     Joi.string().trim().min(2).max(50).required(),
  name:         Joi.string().trim().min(2).max(100).required(),
  icon:         Joi.string().trim().optional(),
  category:     Joi.string().trim().optional(),
  tag:          Joi.string().trim().optional(),
  location:     Joi.string().trim().optional(),
  prepTimeMins: Joi.number().integer().min(1).max(120).optional(),
});

const updateVendorSchema = Joi.object({
  name:         Joi.string().trim().min(2).max(100).optional(),
  icon:         Joi.string().trim().optional(),
  category:     Joi.string().trim().optional(),
  tag:          Joi.string().trim().optional(),
  isOpen:       Joi.boolean().optional(),
  prepTimeMins: Joi.number().integer().min(1).max(120).optional(),
  location:     Joi.string().trim().optional(),
}).min(1).messages({ 'object.min': 'Provide at least one field to update.' });

const menuItemSchema = Joi.object({
  name:        Joi.string().trim().min(2).max(100).required(),
  emoji:       Joi.string().trim().optional(),
  price:       Joi.number().min(0).required(),
  type:        Joi.string().valid('veg', 'nonveg').default('veg'),
  description: Joi.string().trim().max(300).optional(),
  isPopular:   Joi.boolean().optional(),
  category:    Joi.string().trim().optional(),
});

const updateMenuItemSchema = menuItemSchema
  .fork(['name', 'price'], (s) => s.optional())
  .keys({ isAvailable: Joi.boolean().optional() })
  .min(1)
  .messages({ 'object.min': 'Provide at least one field to update.' });

module.exports = { createVendorSchema, updateVendorSchema, menuItemSchema, updateMenuItemSchema };
