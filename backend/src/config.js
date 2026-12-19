const { parseList, positiveInt } = require('./utils/env');

const config = {
  port: Number(process.env.PORT ?? 3000),
  publicOrigin: process.env.PUBLIC_ORIGIN ?? 'http://localhost:8080',
  mediaDir: process.env.MEDIA_DIR ?? '/app/media',
  uploadMaxMb: Number(process.env.UPLOAD_MAX_MB ?? 5),
  jwtSecret: process.env.JWT_SECRET ?? 'change-me-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
  googleCallbackUrl:
    process.env.GOOGLE_CALLBACK_URL ?? 'http://localhost:8080/api/auth/google/callback',
  publicApiKeys: parseList(process.env.PUBLIC_API_KEYS),
  publicApiRateLimitWindowMs: positiveInt(
    process.env.PUBLIC_API_RATE_LIMIT_WINDOW_MS,
    60000,
  ),
  publicApiRateLimitMax: positiveInt(
    process.env.PUBLIC_API_RATE_LIMIT_MAX,
    60,
  ),
  aiServiceUrl: process.env.AI_SERVICE_URL ?? '',
  aiServiceTimeoutMs: Number(process.env.AI_SERVICE_TIMEOUT_MS || 5000),
};

module.exports = config;
