const prisma = require('../prisma');
const { isUserOnline } = require('../sockets');
const { getMessagesSchema } = require('../validations/message.validation');

const getConversations = async (req, res, next) => {
  try {
    const myId = req.user.userId;

    const messages = await prisma.message.findMany({
      where: {
        OR: [{ senderId: myId }, { receiverId: myId }],
      },
      include: {
        sender: { select: { id: true, name: true, avatar: true } },
        receiver: { select: { id: true, name: true, avatar: true } },
        listing: { select: { id: true, title: true, price: true, city: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const conversationMap = new Map();
    for (const msg of messages) {
      const isSender = msg.senderId === myId;
      const partner = isSender ? msg.receiver : msg.sender;

      if (!conversationMap.has(partner.id)) {
        conversationMap.set(partner.id, {
          user: {
            ...partner,
            online: isUserOnline(partner.id),
          },
          lastMessage: msg,
          unreadCount: !isSender && !msg.read ? 1 : 0,
        });
      } else if (!isSender && !msg.read) {
        conversationMap.get(partner.id).unreadCount += 1;
      }
    }

    return res.status(200).json(Array.from(conversationMap.values()));
  } catch (error) {
    return next(error);
  }
};

const getMessagesWithUser = async (req, res, next) => {
  try {
    const parsed = getMessagesSchema.safeParse({ params: req.params });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const myId = req.user.userId;
    const partnerId = parsed.data.params.userId;

    await prisma.message.updateMany({
      where: {
        senderId: partnerId,
        receiverId: myId,
        read: false,
      },
      data: { read: true },
    });

    const messages = await prisma.message.findMany({
      where: {
        OR: [
          { senderId: myId, receiverId: partnerId },
          { senderId: partnerId, receiverId: myId },
        ],
      },
      include: {
        sender: { select: { id: true, name: true, avatar: true } },
        listing: { select: { id: true, title: true, price: true, city: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    return res.status(200).json(messages);
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getConversations,
  getMessagesWithUser,
};