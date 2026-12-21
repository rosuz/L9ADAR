const config = require('../config');

const buckets = new Map();

function publicRateLimit(req, res, next) {
  const now = Date.now();
  const key = req.apiKeyHash;

  let bucket = buckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    bucket = {
      count: 0,
      resetAt: now + config.publicApiRateLimitWindowMs,
    };
    buckets.set(key, bucket);
  }

  const limit = config.publicApiRateLimitMax;
  const remaining = Math.max(0, limit - bucket.count - 1);

  res.set('RateLimit-Limit', String(limit));
  res.set('RateLimit-Remaining', String(remaining));
  res.set('RateLimit-Reset', String(Math.ceil(bucket.resetAt / 1000)));

  bucket.count += 1;
  if (bucket.count > limit) {
    const retryAfter = Math.max(
      1,
      Math.ceil((bucket.resetAt - now) / 1000),
    );

    res.set('Retry-After', String(retryAfter));
    return res.status(429).json({ error: 'Rate limit exceeded' });
  }
  return next();
}

module.exports = { publicRateLimit };
