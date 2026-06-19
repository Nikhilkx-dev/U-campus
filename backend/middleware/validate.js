'use strict';

const { HTTP, ERROR_CODES } = require('../constants');

/**
 * validate(schema) — Express middleware factory.
 * Validates req.body against a Joi schema.
 * On failure: returns 400 with the first human-readable Joi message.
 * On success: replaces req.body with the cleaned/defaulted Joi output.
 */
const validate = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.body, {
    abortEarly:      true,   // stop at first error for clear messages
    stripUnknown:    true,   // drop any keys not in schema (sanitisation)
    allowUnknown:    false,
    convert:         true,   // coerce types (e.g. string "true" → boolean)
  });

  if (error) {
    return res.status(HTTP.BAD_REQUEST).json({
      success:   false,
      message:   error.details[0].message,
      errorCode: ERROR_CODES.VALIDATION_ERROR,
    });
  }

  req.body = value; // use sanitised + defaulted values
  next();
};

module.exports = validate;
