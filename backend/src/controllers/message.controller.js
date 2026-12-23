const prisma = require('../prisma');
const { isUserOnline } = require('../sockets');
const { getMessagesSchema } = require('../validations/message.validation');

async function getConversations(req, res, next) {
  try {
    const myId = req.user.userId;
    const friendships = await prisma.friendship.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [{ requesterId: myId }, { addresseeId: myId }],
      },
      select: {
        requesterId: true,
        addresseeId: true,
      },
    });

    const friendIds = [];
    for (let i = 0; i < friendships.length; i++) {
      const friendship = friendships[i];
      friendIds.push(
        friendship.requesterId === myId
          ? friendship.addresseeId
          : friendship.requesterId,
      );
    }

    if (friendIds.length === 0) {
      return res.status(200).json([]);
    }

    const messages = await prisma.message.findMany({
      where: {
        OR: [
          { senderId: myId, receiverId: { in: friendIds } },
          { receiverId: myId, senderId: { in: friendIds } },
        ],
      },
      include: {
        sender: { select: { id: true, name: true, avatar: true } },
        receiver: { select: { id: true, name: true, avatar: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const conversationMap = {};
    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i];
      const isSender = msg.senderId === myId;
      let partner;

      if (isSender)
      {
        partner = msg.receiver;
      }
      else
      {
        partner = msg.sender;
      }

      if (!conversationMap[partner.id]) {
        const partnerUser = Object.assign({}, partner);
        partnerUser.online = isUserOnline(partner.id);

        let unreadCount = 0;

        if (!isSender && !msg.read)
        {
          unreadCount = 1;
        }

        conversationMap[partner.id] = {
          user: partnerUser,
          lastMessage: msg,
          unreadCount,
        };
      } else if (!isSender && !msg.read) {
        conversationMap[partner.id].unreadCount += 1;
      }
    }

    const conversations = [];
    const partnerIds = Object.keys(conversationMap);
    for (let i = 0; i < partnerIds.length; i++) {
      conversations.push(conversationMap[partnerIds[i]]);
    }

    return res.status(200).json(conversations);
  } catch (error) {
    return next(error);
  }
};

async function getMessagesWithUser(req, res, next) {
  try {
    const parsed = getMessagesSchema.safeParse({ params: req.params });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const myId = req.user.userId;
    const partnerId = parsed.data.params.userId;

    const friendship = await prisma.friendship.findFirst({
      where: {
        status: 'ACCEPTED',
        OR: [
          { requesterId: myId, addresseeId: partnerId },
          { requesterId: partnerId, addresseeId: myId },
        ],
      },
      select: { id: true },
    });

    if (!friendship) {
      return res.status(403).json({
        error: 'Messaging is limited to accepted friends',
      });
    }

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
