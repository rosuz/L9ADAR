const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const config = require('../config');
const prisma = require('../prisma');
const { sendMessageSchema } = require('../validations/message.validation');
const { activeWebSockets } = require('../metrics');
const { hashToken } = require('../utils/token');

let ioInstance = null;
const onlineUsers = new Map(); // Map<userId, Set<socketId>>

const isUserOnline = (userId) => {
  const sockets = onlineUsers.get(userId);
  return Boolean(sockets && sockets.size > 0);
};

const getIO = () => ioInstance;

const initSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  io.use(async (socket, next) => {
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
      socket.user = { userId: user.id, role: user.role };
      return next();
    } catch (_error) {
      return next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    activeWebSockets.inc();

    const userId = socket.user.userId;
    socket.join(userId);

    const wasOnline = isUserOnline(userId);
    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId).add(socket.id);

    if (!wasOnline) {
      io.emit('user_status', { userId, online: true });
    }
    socket.emit('online_users', Array.from(onlineUsers.keys()));

    socket.on('send_message', async (payload, callback) => {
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
        const listingId = messageData.listingId;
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

        let validListingId = null;
        if (listingId) {
          const listing = await prisma.listing.findUnique({
            where: { id: listingId },
            select: { id: true },
          });
          if (listing) validListingId = listing.id;
        }

        const message = await prisma.message.create({
          data: {
            content,
            senderId: userId,
            receiverId,
            listingId: validListingId,
          },
          include: {
            sender: {
              select: { id: true, name: true, avatar: true },
            },
            listing: {
              select: { id: true, title: true, price: true, city: true },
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

    socket.on('typing', (payload) => {
      if (!payload)
      {
        return;
      }

      const receiverId = payload.receiverId;
      if (receiverId && typeof receiverId === 'string') {
        io.to(receiverId).emit('typing', { senderId: userId });
      }
    });

    socket.on('stop_typing', (payload) => {
      if (!payload)
      {
        return;
      }

      const receiverId = payload.receiverId;
      if (receiverId && typeof receiverId === 'string') {
        io.to(receiverId).emit('stop_typing', { senderId: userId });
      }
    });

    socket.on('disconnect', () => {
      activeWebSockets.dec();

      const userSockets = onlineUsers.get(userId);
      if (userSockets) {
        userSockets.delete(socket.id);
        if (userSockets.size === 0) {
          onlineUsers.delete(userId);
          io.emit('user_status', { userId, online: false });
        }
      }
    });
  });

  ioInstance = io;
  return io;
};

module.exports = {
  initSocket,
  getIO,
  isUserOnline,
};
