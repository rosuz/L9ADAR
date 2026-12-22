const { test } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const prisma = require('../src/prisma');
const { signup, login, logout } = require('../src/controllers/auth.controller');
const { fakeResponse, stubMethod } = require('./helpers');

async function call(controller, req) {
  const res = fakeResponse();
  const errors = [];
  await controller(req, res, (error) => errors.push(error));
  return { res, errors };
}

test('signup lowercases email, stores a password hash, and returns no password', async (t) => {
  let createArgs;
  stubMethod(t, prisma.user, 'findFirst', async () => null);
  stubMethod(t, prisma.user, 'create', async (args) => {
    createArgs = args;
    return {
      id: 'user-1',
      email: args.data.email,
      name: args.data.name,
      password: args.data.password,
      role: 'USER',
      avatar: null,
      languages: [],
      housingPhoto: [],
    };
  });

  const { res, errors } = await call(signup, {
    body: { email: 'NEW@EXAMPLE.COM', name: 'New User', password: 'valid-password' },
  });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 201);
  assert.equal(createArgs.data.email, 'new@example.com');
  assert.equal(await bcrypt.compare('valid-password', createArgs.data.password), true);
  assert.equal(typeof res.body.token, 'string');
  assert.equal(Object.hasOwn(res.body.user, 'password'), false);
});

test('signup returns conflict when the email or name already exists', async (t) => {
  let createCount = 0;
  stubMethod(t, prisma.user, 'findFirst', async () => ({ id: 'existing' }));
  stubMethod(t, prisma.user, 'create', async () => { createCount++; });

  const { res, errors } = await call(signup, {
    body: { email: 'existing@example.com', name: 'Existing', password: 'valid-password' },
  });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 409);
  assert.equal(createCount, 0);
});

test('login returns a token for valid credentials', async (t) => {
  const password = 'valid-password';
  const passwordHash = await bcrypt.hash(password, 4);
  stubMethod(t, prisma.user, 'findUnique', async () => ({
    id: 'user-1',
    email: 'user@example.com',
    name: 'User',
    password: passwordHash,
    role: 'USER',
    avatar: null,
    languages: [],
    housingPhoto: [],
  }));

  const { res, errors } = await call(login, {
    body: { email: 'USER@EXAMPLE.COM', password },
  });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 200);
  assert.equal(typeof res.body.token, 'string');
  assert.equal(res.body.user.email, 'user@example.com');
  assert.equal(Object.hasOwn(res.body.user, 'password'), false);
});

test('logout succeeds if best-effort expired-token cleanup fails', async (t) => {
  let revokedArgs;
  let cleanupAttempted = false;
  stubMethod(t, prisma.revokedToken, 'upsert', async (args) => { revokedArgs = args; });
  stubMethod(t, prisma.revokedToken, 'deleteMany', async () => {
    cleanupAttempted = true;
    throw new Error('cleanup unavailable');
  });

  const { res, errors } = await call(logout, {
    token: 'signed-token',
    tokenExp: 2_000_000_000,
    user: { userId: 'user-1', role: 'USER' },
  });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 204);
  assert.equal(cleanupAttempted, true);
  assert.equal(revokedArgs.create.userId, 'user-1');
  assert.equal(revokedArgs.create.expiresAt.toISOString(), new Date(2_000_000_000_000).toISOString());
});
