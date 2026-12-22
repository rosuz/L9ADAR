const config = require('../config');

class AiServiceUnavailableError extends Error {
  constructor(reason) {
    super('AI service unavailable: ' + reason);
    this.name = 'AiServiceUnavailableError';
    this.reason = reason;
  }
}

class IncompleteProfileError extends Error {
  constructor(missing) {
    super('Profile is incomplete');
    this.name = 'IncompleteProfileError';
    this.missing = missing;
  }
}

function unavailable(reason, status) {
  if (status === undefined) {
    status = null;
  }

  console.error(JSON.stringify({
    level: 'error',
    msg: 'ai-service request failed',
    reason: reason,
    status: status,
  }));
  return new AiServiceUnavailableError(reason);
}

// city is optional: when it is null, the AI service uses the user's own city.
async function fetchRecommendations(userId, city) {
  if (!config.aiServiceUrl) {
    throw unavailable('not_configured');
  }

  const requestBody = { user_id: userId };

  if (city) {
    requestBody.city = city;
  }

  const signal = AbortSignal.timeout(config.aiServiceTimeoutMs);

  let response;
  try {
    response = await fetch(config.aiServiceUrl + '/recommendations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
      signal: signal,
    });
  } catch (error) {
    if (signal.aborted) {
      throw unavailable('timeout');
    }
    throw unavailable('connection');
  }

  let body = null;
  try {
    body = await response.json();
  } catch (error) {
    if (signal.aborted) {
      throw unavailable('timeout');
    }
  }

  if (response.status === 404) {
    return null;
  }

  if (response.status === 409 && body !== null) {
    throw new IncompleteProfileError(body.missing);
  }

  if (response.status !== 200) {
    throw unavailable('http_error', response.status);
  }

  if (body === null || !Array.isArray(body.recommendations)) {
    throw unavailable('invalid_response', response.status);
  }

  return body.recommendations;
}

module.exports = { fetchRecommendations, AiServiceUnavailableError, IncompleteProfileError };
