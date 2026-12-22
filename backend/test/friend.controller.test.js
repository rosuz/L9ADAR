const { test } = require('node:test');
const assert = require('node:assert/strict');
const prisma = require('../src/prisma');
const {
  getPendingRequests,
  getSentPendingRequests,
  sendFriendRequest,
  acceptFriendRequest,
  removeFriend,
} = require('../src/controllers/friend.controller');
const { fakeResponse, stubMethod } = require('./helpers');

const userId = '00000000-0000-4000-8000-000000000001';
const peerId = '00000000-0000-4000-8000-000000000002';

async function call(controller, req) {
  const res = fakeResponse();
  const errors = [];
  await controller(req, res, (error) => errors.push(error));
  return { res, errors };
}

test('sendFriendRequest rejects self-requests before querying Prisma', async (t) => {
  let queryCount = 0;
  stubMethod(t, prisma.user, 'findUnique', async () => { queryCount++; });
  stubMethod(t, prisma.friendship, 'findFirst', async () => { queryCount++; });

  const { res, errors } = await call(sendFriendRequest, {
    user: { userId, role: 'USER' },
    params: { userId },
  });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.error, 'Cannot send a friend request to yourself');
  assert.equal(queryCount, 0);
});

test('sendFriendRequest creates a pending request for a valid target', async (t) => {
  let createArgs;
  stubMethod(t, prisma.user, 'findUnique', async () => ({ id: peerId }));
  stubMethod(t, prisma.friendship, 'findFirst', async () => null);
  stubMethod(t, prisma.friendship, 'create', async (args) => {
    createArgs = args;
    return { id: 'friendship-1', ...args.data };
  });

  const { res, errors } = await call(sendFriendRequest, {
    user: { userId, role: 'USER' },
    params: { userId: peerId },
  });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 201);
  assert.deepEqual(createArgs.data, { requesterId: userId, addresseeId: peerId, status: 'PENDING' });
});

test('sendFriendRequest reports an existing friendship as conflict', async (t) => {
  let createCount = 0;
  stubMethod(t, prisma.user, 'findUnique', async () => ({ id: peerId }));
  stubMethod(t, prisma.friendship, 'findFirst', async () => ({ status: 'ACCEPTED' }));
  stubMethod(t, prisma.friendship, 'create', async () => { createCount++; });

  const { res, errors } = await call(sendFriendRequest, {
    user: { userId, role: 'USER' },
    params: { userId: peerId },
  });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 409);
  assert.equal(res.body.error, 'You are already friends');
  assert.equal(createCount, 0);
});

test('acceptFriendRequest updates the pending request addressed to the caller', async (t) => {
  let updateArgs;
  stubMethod(t, prisma.friendship, 'findUnique', async () => ({ id: 'friendship-1', status: 'PENDING' }));
  stubMethod(t, prisma.friendship, 'update', async (args) => {
    updateArgs = args;
    return { id: args.where.id, status: args.data.status };
  });

  const { res, errors } = await call(acceptFriendRequest, {
    user: { userId, role: 'USER' },
    params: { userId: peerId },
  });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(updateArgs, {
    where: { id: 'friendship-1' },
    data: { status: 'ACCEPTED' },
    include: {
      requester: { select: { id: true, name: true, avatar: true, role: true } },
      addressee: { select: { id: true, name: true, avatar: true, role: true } },
    },
  });
});

test('acceptFriendRequest returns not found when there is no incoming request', async (t) => {
  stubMethod(t, prisma.friendship, 'findUnique', async () => null);
  let updateCount = 0;
  stubMethod(t, prisma.friendship, 'update', async () => { updateCount++; });

  const { res, errors } = await call(acceptFriendRequest, {
    user: { userId, role: 'USER' },
    params: { userId: peerId },
  });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 404);
  assert.equal(updateCount, 0);
});

test('removeFriend deletes an existing friendship and returns no content', async (t) => {
  let deleteArgs;
  stubMethod(t, prisma.friendship, 'findFirst', async () => ({ id: 'friendship-1' }));
  stubMethod(t, prisma.friendship, 'delete', async (args) => { deleteArgs = args; });

  const { res, errors } = await call(removeFriend, {
    user: { userId, role: 'USER' },
    params: { userId: peerId },
  });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 204);
  assert.deepEqual(deleteArgs, { where: { id: 'friendship-1' } });
});

test('getPendingRequests scopes results to incoming requests and sorts newest first', async (t) => {
  let queryArgs;
  const rows = [{ id: 'request-1' }];
  stubMethod(t, prisma.friendship, 'findMany', async (args) => {
    queryArgs = args;
    return rows;
  });

  const { res, errors } = await call(getPendingRequests, { user: { userId, role: 'USER' } });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body, rows);
  assert.deepEqual(queryArgs.where, { addresseeId: userId, status: 'PENDING' });
  assert.deepEqual(queryArgs.orderBy, { createdAt: 'desc' });
});

test('getSentPendingRequests scopes results to the authenticated requester', async (t) => {
  let queryArgs;
  stubMethod(t, prisma.friendship, 'findMany', async (args) => {
    queryArgs = args;
    return [];
  });

  const { res, errors } = await call(getSentPendingRequests, { user: { userId, role: 'USER' } });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(queryArgs.where, { requesterId: userId, status: 'PENDING' });
  assert.deepEqual(queryArgs.orderBy, { createdAt: 'desc' });
});
