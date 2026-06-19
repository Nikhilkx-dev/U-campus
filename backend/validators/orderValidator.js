'use strict';

const Joi = require('joi');
const { PAYMENT_METHODS, ORDER_STATUSES } = require('../constants');

const cartItemSchema = Joi.object({
  menuItemId: Joi.string().required().messages({
    'any.required': 'Each cart item must include a menuItemId.',
    'string.empty':  'menuItemId cannot be empty.',
  }),
  qty: Joi.number().integer().min(1).max(20).required().messages({
    'number.min':   'Quantity must be at least 1.',
    'number.max':   'Quantity cannot exceed 20.',
    'any.required': 'Quantity is required.',
  }),
}).required();

const placeOrderSchema = Joi.object({
  cartByOutlet: Joi.object()
    .pattern(Joi.string(), Joi.array().items(cartItemSchema).min(1))
    .min(1)
    .required()
    .messages({
      'object.min': 'Cart cannot be empty.',
      'any.required': 'cartByOutlet is required.',
    }),
  paymentMethod: Joi.string().valid(...PAYMENT_METHODS).required()
    .messages({
      'any.only':    `Payment method must be one of: ${PAYMENT_METHODS.join(', ')}.`,
      'any.required': 'Payment method is required.',
    }),
  transactionId: Joi.string().optional(),
});

const updateOrderStatusSchema = Joi.object({
  status:   Joi.string().valid(...ORDER_STATUSES).required()
    .messages({ 'any.only': `Status must be one of: ${ORDER_STATUSES.join(', ')}.` }),
  outletId: Joi.string().optional(),
});

module.exports = { placeOrderSchema, updateOrderStatusSchema };
