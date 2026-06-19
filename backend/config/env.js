'use strict';

/**
 * Validate required env vars at startup.
 * Failing fast prevents silent misconfigurations in production.
 */
const REQUIRED = [
  'MONGO_URI',
  'JWT_SECRET',
  'JWT_REFRESH_SECRET',
  'EMAIL_HOST',
  'EMAIL_USER',
  'EMAIL_PASS',
];

const validateEnv = () => {
  const missing = REQUIRED.filter((key) => !process.env[key]);
  if (missing.length) {
    console.error(`\n❌ Missing required environment variables:\n  ${missing.join('\n  ')}\n`);
    console.error('Please copy .env.example → .env and fill in all values.\n');
    process.exit(1);
  }
};

module.exports = { validateEnv };
