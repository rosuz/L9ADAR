const { test } = require('node:test');
const assert = require('node:assert/strict');
const prisma = require('../src/prisma');
const { getConversations, getMessagesWithUser } = require('../src/controllers/message.controller');
const { fakeResponse, stubMethod } = require('./helpers');

const userId = '00000000-0000-4000-8000-000000000001';
const peerId = '00000000-0000-4000-8000-000000000002';

async function call(controller, req) {
  const res = fakeResponse();
  const errors = [];
  await controller(req, res, (error) => errors.push(error));
  return { res, errors };
}

test('getConversations groups messages by peer and counts incoming unread messages', async (t) => {
  const messages = [
    {
      id: 'latest-incoming', senderId: peerId, receiverId: userId, read: false,
      sender: { id: peerId, name: 'Peer', avatar: null },
      receiver: { id: userId, name: 'Me', avatar: null },
    },
    {
      id: 'sent', senderId: userId, receiverId: peerId, read: false,
      sender: { id: userId, name: 'Me', avatar: null },
      receiver: { id: peerId, name: 'Peer', avatar: null },
    },
    {
      id: 'older-incoming', senderId: peerId, receiverId: userId, read: false,
      sender: { id: peerId, name: 'Peer', avatar: null },
      receiver: { id: userId, name: 'Me', avatar: null },
    },
  ];
  stubMethod(t, prisma.message, 'findMany', async () => messages);

  const { res, errors } = await call(getConversations, { user: { userId, role: 'USER' } });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.length, 1);
  assert.equal(res.body[0].user.id, peerId);
  assert.equal(res.body[0].lastMessage.id, 'latest-incoming');
  assert.equal(res.body[0].unreadCount, 2);
});

test('getMessagesWithUser marks incoming unread messages read before querying history', async (t) => {
  const operations = [];
  let readArgs;
  let historyArgs;
  const messages = [{ id: 'message-1' }];
  stubMethod(t, prisma.message, 'updateMany', async (args) => {
    operations.push('mark-read');
    readArgs = args;
  });
  stubMethod(t, prisma.message, 'findMany', async (args) => {
    operations.push('load-history');
    historyArgs = args;
    return messages;
  });

  const { res, errors } = await call(getMessagesWithUser, {
    user: { userId, role: 'USER' },
    params: { userId: peerId },
  });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body, messages);
  assert.deepEqual(operations, ['mark-read', 'load-history']);
  assert.deepEqual(readArgs, {
    where: { senderId: peerId, receiverId: userId, read: false },
    data: { read: true },
  });
  assert.deepEqual(historyArgs.orderBy, { createdAt: 'asc' });
});

test('getMessagesWithUser rejects invalid peer IDs without database calls', async (t) => {
  let queryCount = 0;
  stubMethod(t, prisma.message, 'updateMany', async () => { queryCount++; });
  stubMethod(t, prisma.message, 'findMany', async () => { queryCount++; });

  const { res, errors } = await call(getMessagesWithUser, {
    user: { userId, role: 'USER' },
    params: { userId: 'invalid' },
  });

  assert.deepEqual(errors, []);
  assert.equal(res.statusCode, 400);
  assert.equal(queryCount, 0);
});
