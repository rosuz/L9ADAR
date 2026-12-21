const crypto = require('crypto');
const config = require('../config');

function hashKey(value) {
  const hash = crypto.createHash('sha256');
  hash.update(value);
  return hash.digest();
}

function precomputeHashes(keys) {
  const hashes = [];
  
  for (let i = 0; i < keys.length; i++)
    hashes.push(hashKey(keys[i]));

  return hashes;
}

const configuredKeyHashes = precomputeHashes(config.publicApiKeys);

function requireApiKey(req, res, next) {
  if (configuredKeyHashes.length === 0)
    return res.status(503).json({ error: 'Public API is not configured' });
  
  const provided = req.get('X-API-Key');
  if (!provided)
    return res.status(401).json({ error: 'API key required' });

  const providedHash = hashKey(provided);
  
  for (let i = 0; i < configuredKeyHashes.length; i++)
  {
    if (crypto.timingSafeEqual(configuredKeyHashes[i], providedHash)) {
      req.apiKeyHash = providedHash.toString('hex');
      return next();
    }
  }
  return res.status(401).json({ error: 'Invalid API key' });
}

module.exports = { requireApiKey };
