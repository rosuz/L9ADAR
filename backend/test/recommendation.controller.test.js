const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.MEDIA_DIR ??= fs.mkdtempSync(path.join(os.tmpdir(), 'l9adar-media-'));

const aiClient = require('../src/recommendation/ai.client');
const { getRecommendations } = require('../src/controllers/recommendation.controller');
const userRouter = require('../src/routes/user.routes');
const createApp = require('../src/app');

function fakeResponse() {
  return {
    statusCode: null,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

async function call(t, implementation, req = {}) {
  const client = t.mock.method(aiClient, 'fetchRecommendations', implementation);
  const res = fakeResponse();
  const next = t.mock.fn();
  await getRecommendations({ user: { userId: 'me', role: 'USER' }, query: {}, params: {}, body: {}, ...req }, res, next);
  return { res, next, client };
}

test('the current user id comes from the auth middleware only', async (t) => {
  const { client } = await call(t, async () => [], {
    query: { userId: 'someone-else', user_id: 'someone-else' },
    params: { id: 'someone-else' },
    body: { userId: 'someone-else', user_id: 'someone-else' },
  });

  assert.equal(client.mock.callCount(), 1);
  assert.deepEqual(client.mock.calls[0].arguments, ['me']);
});

test('recommendations keep the AI order and get an online flag', async (t) => {
  const users = [
    { id: 'b', name: 'B', saved: true, score: 91.5 },
    { id: 'a', name: 'A', saved: false, score: 40 },
  ];
  const { res } = await call(t, async () => users);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, [
    { id: 'b', name: 'B', saved: true, score: 91.5, online: false },
    { id: 'a', name: 'A', saved: false, score: 40, online: false },
  ]);
});

test('an empty list is a successful response', async (t) => {
  const { res } = await call(t, async () => []);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, []);
});

test('a missing current user is a 404', async (t) => {
  const { res } = await call(t, async () => null);
  assert.equal(res.statusCode, 404);
  assert.deepEqual(res.body, { error: 'User not found' });
});

test('an incomplete profile is a 409 that lists the missing fields', async (t) => {
  const { res } = await call(t, async () => {
    throw new aiClient.IncompleteProfileError(['city', 'preferences.pets']);
  });
  assert.equal(res.statusCode, 409);
  assert.deepEqual(res.body, {
    error: 'Complete your city and living preferences to get recommendations',
    missing: ['city', 'preferences.pets'],
  });
});

test('every AI failure is a 503 without internal details', async (t) => {
  for (const reason of ['not_configured', 'connection', 'timeout', 'http_error', 'invalid_response']) {
    const { res, next } = await call(t, async () => {
      throw new aiClient.AiServiceUnavailableError(reason);
    });
    assert.equal(res.statusCode, 503);
    assert.deepEqual(res.body, { error: 'Recommendations are temporarily unavailable' });
    assert.equal(next.mock.callCount(), 0);
    t.mock.restoreAll();
  }
});

test('unexpected errors go to the global error handler', async (t) => {
  const failure = new Error('unexpected');
  const { res, next } = await call(t, async () => {
    throw failure;
  });
  assert.equal(res.statusCode, null);
  assert.equal(next.mock.callCount(), 1);
  assert.equal(next.mock.calls[0].arguments[0], failure);
});

test('the route is declared before /:id so it is not parsed as a user id', () => {
  const paths = userRouter.stack
    .filter((layer) => layer.route?.methods?.get)
    .map((layer) => layer.route.path);
  assert.ok(paths.includes('/recommendations'));
  assert.ok(paths.indexOf('/recommendations') < paths.indexOf('/:id'));
});

test('the endpoint requires authentication', async (t) => {
  const client = t.mock.method(aiClient, 'fetchRecommendations', async () => []);
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}/api/users/recommendations`;

  const missing = await fetch(url);
  assert.equal(missing.status, 401);
  assert.deepEqual(await missing.json(), { error: 'Authentication token required' });

  const forged = await fetch(url, { headers: { Authorization: 'Bearer not-a-jwt' } });
  assert.equal(forged.status, 401);
  assert.deepEqual(await forged.json(), { error: 'Invalid or expired token' });

  assert.equal(client.mock.callCount(), 0);
});
