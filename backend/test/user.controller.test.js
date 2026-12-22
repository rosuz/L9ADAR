const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const mediaDir = fs.mkdtempSync(path.join(os.tmpdir(), 'l9adar-user-tests-'));
process.env.MEDIA_DIR = mediaDir;

const express = require('express');
const multer = require('multer');
const prisma = require('../src/prisma');
const { uploadHousingPhotoMiddleware } = require('../src/middlewares/upload.middleware');
const { getUsers, getUserById, uploadHousingPhoto } = require('../src/controllers/user.controller');
const { MAX_HOUSING_PHOTOS } = require('../src/constants');
const { fakeResponse, stubMethod } = require('./helpers');

after(() => {
  fs.rmSync(mediaDir, { recursive: true, force: true });
});

const sampleUser = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'roommate@example.com',
  name: 'Roommate',
  avatar: null,
  role: 'USER',
  createdAt: new Date('2026-01-02T03:04:05.000Z'),
  gender: null,
  age: null,
  city: null,
  neighborhood: null,
  currentResidents: null,
  availableSpots: null,
  profession: null,
  bio: null,
  languages: [],
  hasPlace: false,
  roomType: null,
  housingDescription: null,
  housingPhoto: [],
  rent: null,
  availableFrom: null,
  budget: null,
  moveInDate: null,
  preferences: null,
};

function selectedUser(select) {
  return Object.fromEntries(Object.keys(select).map((field) => [field, sampleUser[field]]));
}

async function call(controller, req) {
  const res = fakeResponse();
  const errors = [];
  await controller(req, res, (error) => errors.push(error));
  return { res, errors };
}

test('ADMIN user lists include email and createdAt without changing profile fields', async (t) => {
  const operations = [];
  stubMethod(t, prisma.user, 'findMany', async ({ select }) => {
    operations.push('users:start');
    await Promise.resolve();
    operations.push('users:finish');
    return [selectedUser(select)];
  });
  stubMethod(t, prisma.savedRoommate, 'findMany', async () => {
    operations.push('saved');
    return [];
  });

  const { res, errors } = await call(getUsers, { user: { userId: 'admin-id', role: 'ADMIN' } });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body[0].email, sampleUser.email);
  assert.equal(res.body[0].createdAt.toISOString(), sampleUser.createdAt.toISOString());
  assert.equal(res.body[0].name, sampleUser.name);
  assert.equal(res.body[0].city, sampleUser.city);
  assert.deepEqual(operations, ['users:start', 'users:finish', 'saved']);
});

test('non-admin user lists omit email and createdAt', async (t) => {
  stubMethod(t, prisma.user, 'findMany', async ({ select }) => [selectedUser(select)]);
  stubMethod(t, prisma.savedRoommate, 'findMany', async () => []);

  const { res, errors } = await call(getUsers, { user: { userId: 'user-id', role: 'USER' } });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 200);
  assert.equal(Object.hasOwn(res.body[0], 'email'), false);
  assert.equal(Object.hasOwn(res.body[0], 'createdAt'), false);
  assert.equal(res.body[0].name, sampleUser.name);
  assert.equal(res.body[0].role, sampleUser.role);
});

test('getUserById performs user and saved lookups sequentially', async (t) => {
  const operations = [];
  stubMethod(t, prisma.user, 'findUnique', async ({ select }) => {
    operations.push('user:start');
    await Promise.resolve();
    operations.push('user:finish');
    return selectedUser(select);
  });
  stubMethod(t, prisma.savedRoommate, 'findUnique', async () => {
    operations.push('saved');
    return { id: 'saved-row' };
  });

  const { res, errors } = await call(getUserById, {
    user: { userId: 'viewer-id', role: 'USER' },
    params: { id: sampleUser.id },
  });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.saved, true);
  assert.equal(Object.hasOwn(res.body, 'email'), false);
  assert.deepEqual(operations, ['user:start', 'user:finish', 'saved']);
});

test('getUserById rejects invalid IDs before querying Prisma', async (t) => {
  let queryCount = 0;
  stubMethod(t, prisma.user, 'findUnique', async () => { queryCount++; });
  stubMethod(t, prisma.savedRoommate, 'findUnique', async () => { queryCount++; });

  const { res, errors } = await call(getUserById, {
    user: { userId: 'viewer-id', role: 'USER' },
    params: { id: 'not-a-uuid' },
  });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 400);
  assert.equal(queryCount, 0);
});

test('housing-photo handler rejects more than the shared maximum without writing', async (t) => {
  let writeCount = 0;
  stubMethod(t, prisma.user, 'update', async () => { writeCount++; });

  const { res, errors } = await call(uploadHousingPhoto, {
    user: { userId: 'user-id' },
    files: Array.from({ length: MAX_HOUSING_PHOTOS + 1 }, (_value, index) => ({ filename: `photo-${index}.png` })),
  });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /No more than 3/);
  assert.equal(writeCount, 0);
});

test('housing-photo handler requires at least one file', async (t) => {
  let writeCount = 0;
  stubMethod(t, prisma.user, 'update', async () => { writeCount++; });

  const { res, errors } = await call(uploadHousingPhoto, {
    user: { userId: 'user-id' },
    files: [],
  });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 400);
  assert.equal(writeCount, 0);
});

test('housing-photo handler stores up to three photo paths', async (t) => {
  let updateArgs;
  stubMethod(t, prisma.user, 'update', async (args) => {
    updateArgs = args;
    return Object.assign({}, sampleUser, args.data);
  });

  const files = Array.from({ length: MAX_HOUSING_PHOTOS }, (_value, index) => ({ filename: `photo-${index}.png` }));
  const { res, errors } = await call(uploadHousingPhoto, {
    user: { userId: sampleUser.id },
    files,
  });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 200);
  assert.equal(updateArgs.data.housingPhoto.length, MAX_HOUSING_PHOTOS);
  assert.deepEqual(updateArgs.data.housingPhoto, [
    '/media/housing/photo-0.png',
    '/media/housing/photo-1.png',
    '/media/housing/photo-2.png',
  ]);
});

async function startUploadServer(t) {
  const app = express();
  app.post('/api/users/me/housing-photo', function (req, _res, next) {
    req.user = { userId: sampleUser.id };
    next();
  }, uploadHousingPhotoMiddleware, uploadHousingPhoto);
  app.use(function (error, _req, res, _next) {
    if (error instanceof multer.MulterError) {
      return res.status(400).json({ error: error.message });
    }
    return res.status(500).json({ error: 'Internal server error' });
  });

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  return `http://127.0.0.1:${server.address().port}/api/users/me/housing-photo`;
}

function photoForm(count) {
  const form = new FormData();
  for (let i = 0; i < count; i++) {
    form.append('housingPhoto', new Blob([`photo-${i}`], { type: 'image/png' }), `photo-${i}.png`);
  }
  return form;
}

test('Multer rejects a fourth housing-photo upload', async (t) => {
  let writeCount = 0;
  stubMethod(t, prisma.user, 'update', async () => { writeCount++; });
  const url = await startUploadServer(t);
  const response = await fetch(url, { method: 'POST', body: photoForm(MAX_HOUSING_PHOTOS + 1) });

  assert.equal(response.status, 400);
  assert.equal(writeCount, 0);
});

test('Multer accepts three housing photos and the controller stores all three', async (t) => {
  let updateArgs;
  stubMethod(t, prisma.user, 'update', async (args) => {
    updateArgs = args;
    return Object.assign({}, sampleUser, args.data);
  });
  const url = await startUploadServer(t);
  const response = await fetch(url, { method: 'POST', body: photoForm(MAX_HOUSING_PHOTOS) });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.housingPhoto.length, MAX_HOUSING_PHOTOS);
  assert.equal(updateArgs.data.housingPhoto.length, MAX_HOUSING_PHOTOS);
});
