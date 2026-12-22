const { test } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const config = require('../src/config');
const prisma = require('../src/prisma');
const { hashToken } = require('../src/utils/token');
const { authenticate } = require('../src/middlewares/auth.middleware');
const { fakeResponse, stubMethod } = require('./helpers');

const userId = '00000000-0000-4000-8000-000000000001';

async function call(req) {
  const res = fakeResponse();
  const nextCalls = [];
  await authenticate(req, res, (...args) => nextCalls.push(args));
  return { res, nextCalls };
}

function token(role = 'USER') {
  return jwt.sign({ userId, role }, config.jwtSecret, { expiresIn: '1h' });
}

test('authenticate rejects a missing bearer token before database access', async (t) => {
  let queryCount = 0;
  stubMethod(t, prisma.revokedToken, 'findUnique', async () => { queryCount++; });
  stubMethod(t, prisma.user, 'findUnique', async () => { queryCount++; });

  const { res, nextCalls } = await call({ headers: {} });

  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.body, { error: 'Authentication token required' });
  assert.deepEqual(nextCalls, []);
  assert.equal(queryCount, 0);
});

test('authenticate rejects revoked tokens and does not load the user', async (t) => {
  const signedToken = token();
  let userQueryCount = 0;
  stubMethod(t, prisma.revokedToken, 'findUnique', async (args) => {
    assert.equal(args.where.tokenHash, hashToken(signedToken));
    return { id: 'revoked-1' };
  });
  stubMethod(t, prisma.user, 'findUnique', async () => { userQueryCount++; });

  const { res, nextCalls } = await call({
    headers: { authorization: `Bearer ${signedToken}` },
  });

  assert.equal(res.statusCode, 401);
  assert.match(res.body.error, /revoked/);
  assert.deepEqual(nextCalls, []);
  assert.equal(userQueryCount, 0);
});

test('authenticate attaches the current database identity and role', async (t) => {
  const signedToken = token('USER');
  stubMethod(t, prisma.revokedToken, 'findUnique', async () => null);
  stubMethod(t, prisma.user, 'findUnique', async (args) => {
    assert.equal(args.where.id, userId);
    return { id: userId, role: 'ADMIN' };
  });
  const req = { headers: { authorization: `Bearer ${signedToken}` } };

  const { res, nextCalls } = await call(req);

  assert.equal(res.statusCode, null);
  assert.deepEqual(nextCalls, [[]]);
  assert.deepEqual(req.user, { userId, role: 'ADMIN' });
  assert.equal(req.token, signedToken);
  assert.equal(typeof req.tokenExp, 'number');
});

test('authenticate rejects a valid token when the user no longer exists', async (t) => {
  stubMethod(t, prisma.revokedToken, 'findUnique', async () => null);
  stubMethod(t, prisma.user, 'findUnique', async () => null);

  const { res, nextCalls } = await call({
    headers: { authorization: `Bearer ${token()}` },
  });

  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.body, { error: 'User account no longer exists' });
  assert.deepEqual(nextCalls, []);
});

test('authenticate rejects malformed and expired tokens', async (t) => {
  let queryCount = 0;
  stubMethod(t, prisma.revokedToken, 'findUnique', async () => { queryCount++; });
  stubMethod(t, prisma.user, 'findUnique', async () => { queryCount++; });
  const expiredToken = jwt.sign({ userId }, config.jwtSecret, { expiresIn: -1 });

  for (const invalidToken of ['malformed', expiredToken]) {
    const { res, nextCalls } = await call({
      headers: { authorization: `Bearer ${invalidToken}` },
    });

    assert.equal(res.statusCode, 401);
    assert.deepEqual(res.body, { error: 'Invalid or expired token' });
    assert.deepEqual(nextCalls, []);
  }

  assert.equal(queryCount, 0);
});
