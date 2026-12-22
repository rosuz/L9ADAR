const config = {
  port: Number(process.env.PORT || 3000),
  mediaDir: process.env.MEDIA_DIR || '/app/media',
  uploadMaxMb: Number(process.env.UPLOAD_MAX_MB || 5),
  jwtSecret: process.env.JWT_SECRET || 'change-me-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  aiServiceUrl: process.env.AI_SERVICE_URL ?? '',
  aiServiceTimeoutMs: Number(process.env.AI_SERVICE_TIMEOUT_MS || 5000),
};

module.exports = config;
