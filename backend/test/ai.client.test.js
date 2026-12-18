const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const config = require('../src/config');
const {
  fetchRecommendations,
  AiServiceUnavailableError,
  IncompleteProfileError,
} = require('../src/recommendation/ai.client');

const USER_ID = 'user-secret-id';

function silenceLogs(t) {
  return t.mock.method(console, 'error', () => {});
}

function useConfig(t, url, timeoutMs = 1000) {
  const previous = { url: config.aiServiceUrl, timeoutMs: config.aiServiceTimeoutMs };
  config.aiServiceUrl = url;
  config.aiServiceTimeoutMs = timeoutMs;
  t.after(() => {
    config.aiServiceUrl = previous.url;
    config.aiServiceTimeoutMs = previous.timeoutMs;
  });
}

async function aiServer(t, handler, timeoutMs = 1000) {
  const requests = [];
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(chunk);
    }
    requests.push({
      method: req.method,
      url: req.url,
      contentType: req.headers['content-type'],
      body: Buffer.concat(chunks).toString(),
    });
    handler(req, res);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });

  useConfig(t, `http://127.0.0.1:${server.address().port}`, timeoutMs);
  return requests;
}

function reply(status, body) {
  return (_req, res) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(typeof body === 'string' ? body : JSON.stringify(body));
  };
}

async function rejectsWith(promise, reason) {
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof AiServiceUnavailableError);
    assert.equal(error.reason, reason);
    return true;
  });
}

test('sends only the user id and returns the recommendations as received', async (t) => {
  const recommendations = [
    { id: 'b', name: 'B', saved: true, score: 91.5 },
    { id: 'a', name: 'A', saved: false, score: 40 },
  ];
  const requests = await aiServer(t, reply(200, { recommendations }));

  const result = await fetchRecommendations(USER_ID);

  assert.equal(requests.length, 1);
  assert.equal(requests[0].method, 'POST');
  assert.equal(requests[0].url, '/recommendations');
  assert.equal(requests[0].contentType, 'application/json');
  assert.deepEqual(JSON.parse(requests[0].body), { user_id: USER_ID });
  assert.deepEqual(result, recommendations);
});

test('an empty ranking is a valid answer', async (t) => {
  await aiServer(t, reply(200, { recommendations: [] }));
  assert.deepEqual(await fetchRecommendations(USER_ID), []);
});

test('404 from the AI service means the user was not found', async (t) => {
  await aiServer(t, reply(404, { detail: 'User not found' }));
  assert.equal(await fetchRecommendations(USER_ID), null);
});

test('409 from the AI service is an incomplete profile with the missing fields', async (t) => {
  await aiServer(t, reply(409, { detail: 'Incomplete profile', missing: ['city', 'preferences.pets'] }));

  await assert.rejects(fetchRecommendations(USER_ID), (error) => {
    assert.ok(error instanceof IncompleteProfileError);
    assert.deepEqual(error.missing, ['city', 'preferences.pets']);
    return true;
  });
});

test('missing AI_SERVICE_URL makes the service unavailable without any request', async (t) => {
  silenceLogs(t);
  const fetchMock = t.mock.method(globalThis, 'fetch');
  useConfig(t, '');

  await rejectsWith(fetchRecommendations(USER_ID), 'not_configured');
  assert.equal(fetchMock.mock.callCount(), 0);
});

test('a refused connection is a connection failure', async (t) => {
  silenceLogs(t);
  const server = http.createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  useConfig(t, `http://127.0.0.1:${port}`);

  await rejectsWith(fetchRecommendations(USER_ID), 'connection');
});

test('a server that never answers times out', { timeout: 5000 }, async (t) => {
  silenceLogs(t);
  await aiServer(t, () => {}, 150);

  const started = Date.now();
  await rejectsWith(fetchRecommendations(USER_ID), 'timeout');
  assert.ok(Date.now() - started < 1500);
});

test('a server that stalls the response body times out', { timeout: 5000 }, async (t) => {
  silenceLogs(t);
  await aiServer(t, (_req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.write('{"recommendations": [');
  }, 150);

  await rejectsWith(fetchRecommendations(USER_ID), 'timeout');
});

test('other HTTP errors make the service unavailable', async (t) => {
  silenceLogs(t);
  for (const status of [422, 500, 503]) {
    await aiServer(t, reply(status, { detail: 'internal detail' }));
    await rejectsWith(fetchRecommendations(USER_ID), 'http_error');
  }
});

test('a 409 without a JSON body is not trusted', async (t) => {
  silenceLogs(t);
  await aiServer(t, reply(409, '<html>conflict</html>'));
  await rejectsWith(fetchRecommendations(USER_ID), 'http_error');
});

test('a 200 without a recommendations list is an invalid response', async (t) => {
  silenceLogs(t);
  for (const body of ['<html>bad gateway</html>', 'null', '[]', '{}', '{"recommendations": "a,b"}']) {
    await aiServer(t, reply(200, body));
    await rejectsWith(fetchRecommendations(USER_ID), 'invalid_response');
  }
});

test('failure logs never contain the user id or the response body', async (t) => {
  const errors = silenceLogs(t);

  await aiServer(t, reply(500, { detail: 'candidate-secret-id' }));
  await assert.rejects(fetchRecommendations(USER_ID));

  await aiServer(t, reply(200, { other: 'candidate-secret-id' }));
  await assert.rejects(fetchRecommendations(USER_ID));

  assert.equal(errors.mock.callCount(), 2);
  for (const call of errors.mock.calls) {
    const line = call.arguments.join(' ');
    assert.doesNotMatch(line, /secret-id/);
    assert.equal(JSON.parse(line).msg, 'ai-service request failed');
  }
});
