const prisma = require('../prisma');
const { isUserOnline, getIO } = require('../sockets');
const { friendParamSchema } = require('../validations/friend.validation');

const publicUserSelect = {
  id: true,
  name: true,
  avatar: true,
  role: true,
};

const friendProfileSelect = {
  id: true,
  name: true,
  avatar: true,
  role: true,
  age: true,
  gender: true,
  city: true,
  profession: true,
  university: true,
  bio: true,
  languages: true,
  interests: true,
  hasPlace: true,
  roomType: true,
  budget: true,
  minBudget: true,
  moveInDate: true,
  rent: true,
  availableFrom: true,
  neighborhood: true,
  currentResidents: true,
  availableSpots: true,
  housingDescription: true,
  housingPhoto: true,
  preferences: {
    select: {
      cleanliness: true,
      sociability: true,
      atmosphere: true,
      smoking: true,
      guests: true,
      pets: true,
    },
  },
};

const preferenceNames = [
  'cleanliness',
  'sociability',
  'atmosphere',
  'smoking',
  'guests',
  'pets',
];

const getFriends = async (req, res, next) => {
  try {
    const myId = req.user.userId;

    const friendships = await prisma.friendship.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [{ requesterId: myId }, { addresseeId: myId }],
      },
      include: {
        requester: { select: friendProfileSelect },
        addressee: { select: friendProfileSelect },
      },
    });

    const friendRows = [];
    for (let i = 0; i < friendships.length; i++) {
      const friendship = friendships[i];
      let friend;

      if (friendship.requesterId === myId)
      {
        friend = friendship.addressee;
      }
      else
      {
        friend = friendship.requester;
      }

      friendRows.push({ friendshipId: friendship.id, friend });
    }

    const friendIds = [];
    for (let i = 0; i < friendRows.length; i++) {
      friendIds.push(friendRows[i].friend.id);
    }
    const savedRows = friendIds.length
      ? await prisma.savedRoommate.findMany({
        where: {
          saverId: myId,
          savedUserId: { in: friendIds },
        },
        select: { savedUserId: true },
      })
      : [];
    const savedIds = new Set();
    for (let i = 0; i < savedRows.length; i++) {
      savedIds.add(savedRows[i].savedUserId);
    }

    const friends = [];
    for (let i = 0; i < friendRows.length; i++) {
      const friendshipId = friendRows[i].friendshipId;
      const friend = friendRows[i].friend;
      const preferences = {};

      for (let j = 0; j < preferenceNames.length; j++) {
        const name = preferenceNames[j];
        let value = null;

        if (friend.preferences && friend.preferences[name] !== undefined && friend.preferences[name] !== null) {
          value = friend.preferences[name];
        }

        preferences[name] = value;
      }

      const result = Object.assign({}, friend);
      result.friendshipId = friendshipId;
      result.online = isUserOnline(friend.id);
      result.saved = savedIds.has(friend.id);
      result.preferences = preferences;
      friends.push(result);
    }

    return res.status(200).json(friends);
  } catch (error) {
    return next(error);
  }
};

const getPendingRequests = async (req, res, next) => {
  try {
    const myId = req.user.userId;

    const requests = await prisma.friendship.findMany({
      where: {
        addresseeId: myId,
        status: 'PENDING',
      },
      include: {
        requester: { select: publicUserSelect },
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.status(200).json(requests);
  } catch (error) {
    return next(error);
  }
};

const getSentPendingRequests = async (req, res, next) => {
  try {
    const requests = await prisma.friendship.findMany({
      where: {
        requesterId: req.user.userId,
        status: 'PENDING',
      },
      include: {
        addressee: { select: publicUserSelect },
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.status(200).json(requests);
  } catch (error) {
    return next(error);
  }
};

const sendFriendRequest = async (req, res, next) => {
  try {
    const parsed = friendParamSchema.safeParse({ params: req.params });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid target user ID' });
    }

    const myId = req.user.userId;
    const targetId = parsed.data.params.userId;

    if (myId === targetId) {
      return res.status(400).json({ error: 'Cannot send a friend request to yourself' });
    }

    const targetUser = await prisma.user.findUnique({ where: { id: targetId } });
    if (!targetUser) {
      return res.status(404).json({ error: 'Target user not found' });
    }

    const existing = await prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId: myId, addresseeId: targetId },
          { requesterId: targetId, addresseeId: myId },
        ],
      },
    });

    if (existing)
    {
      let errorMessage;

      if (existing.status === 'ACCEPTED')
      {
        errorMessage = 'You are already friends';
      }
      else
      {
        errorMessage = 'A pending friend request already exists between you';
      }

      return res.status(409).json({ error: errorMessage });
    }

    const friendship = await prisma.friendship.create({
      data: {
        requesterId: myId,
        addresseeId: targetId,
        status: 'PENDING',
      },
      include: {
        requester: { select: publicUserSelect },
      },
    });

    const io = getIO();
    if (io) {
      io.to(targetId).emit('friend_request', friendship);
    }

    return res.status(201).json(friendship);
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Friend request already exists' });
    }
    return next(error);
  }
};

const acceptFriendRequest = async (req, res, next) => {
  try {
    const parsed = friendParamSchema.safeParse({ params: req.params });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid requester user ID' });
    }

    const myId = req.user.userId;
    const requesterId = parsed.data.params.userId;

    const request = await prisma.friendship.findUnique({
      where: {
        requesterId_addresseeId: {
          requesterId,
          addresseeId: myId,
        },
      },
    });

    if (!request) {
      return res.status(404).json({ error: 'Friend request not found' });
    }
    if (request.status === 'ACCEPTED') {
      return res.status(400).json({ error: 'Friend request already accepted' });
    }

    const updated = await prisma.friendship.update({
      where: { id: request.id },
      data: { status: 'ACCEPTED' },
      include: {
        requester: { select: publicUserSelect },
        addressee: { select: publicUserSelect },
      },
    });

    const io = getIO();
    if (io) {
      io.to(requesterId).emit('friend_accepted', updated);
    }

    return res.status(200).json(updated);
  } catch (error) {
    return next(error);
  }
};

const removeFriend = async (req, res, next) => {
  try {
    const parsed = friendParamSchema.safeParse({ params: req.params });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const myId = req.user.userId;
    const otherId = parsed.data.params.userId;

    const existing = await prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId: myId, addresseeId: otherId },
          { requesterId: otherId, addresseeId: myId },
        ],
      },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Friendship or request not found' });
    }

    await prisma.friendship.delete({ where: { id: existing.id } });
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getFriends,
  getPendingRequests,
  getSentPendingRequests,
  sendFriendRequest,
  acceptFriendRequest,
  removeFriend,
};
