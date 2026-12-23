const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const config = require('../config');
const prisma = require('../prisma');
const { sendMessageSchema } = require('../validations/message.validation');
const { activeWebSockets } = require('../metrics');
const { hashToken } = require('../utils/token');

let ioInstance = null;
let onlineUsers = {};

function isUserOnline(userId) {
  const sockets = onlineUsers[userId];
  return Boolean(sockets && sockets.length > 0);
}

function removeOnlineUser(userId) {
  const remainingUsers = {};
  const userIds = Object.keys(onlineUsers);

  for (let i = 0; i < userIds.length; i++) {
    if (userIds[i] !== userId) {
      remainingUsers[userIds[i]] = onlineUsers[userIds[i]];
    }
  }

  onlineUsers = remainingUsers;
}

function getIO() { return ioInstance; }

function initSocket(httpServer) {
  const io = new Server(httpServer);

  io.use(async function (socket, next) {
    try {
      let rawToken = null;

      if (socket.handshake.auth && socket.handshake.auth.token)
      {
        rawToken = socket.handshake.auth.token;
      }
      else if (
        socket.handshake.headers &&
        socket.handshake.headers.authorization
      )
      {
        rawToken = socket.handshake.headers.authorization.replace(
          /^Bearer\s+/i,
          '',
        );
      }

      if (!rawToken) {
        return next(new Error('Authentication token required'));
      }

      const decoded = jwt.verify(rawToken, config.jwtSecret);
      const tokenHash = hashToken(rawToken);

      const revoked = await prisma.revokedToken.findUnique({
        where: { tokenHash },
        select: { id: true },
      });

      if (revoked) {
        return next(new Error('Token has been revoked'));
      }

      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: { id: true, role: true },
      });

      if (!user) {
        return next(new Error('User not found'));
      }

      socket.tokenHash = tokenHash;
      socket.tokenExp = decoded.exp;
      socket.user = { userId: user.id, role: user.role };
      return next();
    } catch (_error) {
      return next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', function (socket) {
    socket.use(async function (_packet, next) {
      try {
        if (!socket.tokenExp || socket.tokenExp * 1000 <= Date.now()) {
          socket.disconnect(true);
          return next(new Error('Token expired'));
        }

        const revoked = await prisma.revokedToken.findUnique({
          where: { tokenHash: socket.tokenHash },
          select: { id: true },
        });

        if (revoked) {
          socket.disconnect(true);
          return next(new Error('Token revoked'));
        }

        const user = await prisma.user.findUnique({
          where: { id: socket.user.userId },
          select: { id: true, role: true },
        });

        if (!user) {
          socket.disconnect(true);
          return next(new Error('User no longer exists'));
        }

        socket.user.role = user.role;
        return next();
      } catch (_error) {
        socket.disconnect(true);
        return next(new Error('Socket authentication failed'));
      }
    });

    activeWebSockets.inc();

    const userId = socket.user.userId;
    socket.join(userId);

    const wasOnline = isUserOnline(userId);
    if (!onlineUsers[userId]) {
      onlineUsers[userId] = [];
    }
    onlineUsers[userId].push(socket.id);

    if (!wasOnline) {
      io.emit('user_status', { userId, online: true });
    }

    const onlineUserIds = Object.keys(onlineUsers);
    socket.emit('online_users', onlineUserIds);

    socket.on('send_message', async function (payload, callback) {
      try {
        const parsed = sendMessageSchema.safeParse({ body: payload });
        if (!parsed.success) {
          const err = { error: 'Validation failed', details: parsed.error.issues };
          if (typeof callback === 'function') callback(err);
          return;
        }

        const messageData = parsed.data.body;
        const receiverId = messageData.receiverId;
        const content = messageData.content;
        if (receiverId === userId) {
          const err = { error: 'Cannot send a message to yourself' };
          if (typeof callback === 'function') callback(err);
          return;
        }

        const receiver = await prisma.user.findUnique({
          where: { id: receiverId },
          select: { id: true },
        });
        if (!receiver) {
          const err = { error: 'Recipient user not found' };
          if (typeof callback === 'function') callback(err);
          return;
        }

        const friendship = await prisma.friendship.findFirst({
          where: {
            status: 'ACCEPTED',
            OR: [
              { requesterId: userId, addresseeId: receiverId },
              { requesterId: receiverId, addresseeId: userId },
            ],
          },
          select: { id: true },
        });

        if (!friendship) {
          const err = { error: 'Messaging is limited to accepted friends' };
          if (typeof callback === 'function') callback(err);
          return;
        }

        const message = await prisma.message.create({
          data: {
            content,
            senderId: userId,
            receiverId,
          },
          include: {
            sender: {
              select: { id: true, name: true, avatar: true },
            },
          },
        });

        io.to(receiverId).emit('receive_message', message);
        socket.emit('message_sent', message);

        if (typeof callback === 'function') {
          callback({ ok: true, message });
        }
      } catch (_error) {
        if (typeof callback === 'function') {
          callback({ error: 'Failed to send message' });
        }
      }
    });

    socket.on('disconnect', function () {
      activeWebSockets.dec();

      const userSockets = onlineUsers[userId];
      if (userSockets) {
        let socketIndex = -1;
        for (let i = 0; i < userSockets.length; i++) {
          if (userSockets[i] === socket.id) {
            socketIndex = i;
            break;
          }
        }

        if (socketIndex !== -1) {
          userSockets.splice(socketIndex, 1);
        }

        if (userSockets.length === 0) {
          removeOnlineUser(userId);
          io.emit('user_status', { userId, online: false });
        }
      }
    });
  });

  ioInstance = io;
  return io;
}

module.exports = {
  initSocket,
  getIO,
  isUserOnline,
};
