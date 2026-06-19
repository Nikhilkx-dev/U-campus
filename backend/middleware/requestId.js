'use strict';

/**
 * middleware/requestId.js
 *
 * Assigns a unique X-Request-ID header to every incoming request.
 * - Accepts a client-supplied X-Request-ID (useful for distributed tracing).
 * - Generates a UUID v4 when none is provided.
 * - Attaches the ID to `req.id` for use in logs / error responses.
 * - Echoes it back in the response header so clients can correlate.
 */

const { v4: uuidv4 } = require('uuid');

const requestId = (req, res, next) => {
  const id = req.headers['x-request-id'] || uuidv4();
  req.id = id;
  res.setHeader('X-Request-ID', id);
  next();
};

module.exports = requestId;
