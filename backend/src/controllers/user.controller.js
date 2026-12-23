const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const config = require('../config');
const { MAX_HOUSING_PHOTOS } = require('../constants');
const prisma = require('../prisma');
const { isUserOnline } = require('../sockets');
const {
  idSchema,
  createUserSchema,
  updateUserSchema,
  updateRoleSchema,
  profileCompletionSchema,
} = require('../validations/user.validation');

const profileSelect = {
  gender: true,
  age: true,
  city: true,
  neighborhood: true,
  currentResidents: true,
  availableSpots: true,
  profession: true,
  bio: true,
  languages: true,
  hasPlace: true,
  roomType: true,
  housingDescription: true,
  housingPhoto: true,
  rent: true,
  availableFrom: true,
  budget: true,
  moveInDate: true,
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

const userSelect = Object.assign(
  {
    id: true,
    email: true,
    name: true,
    avatar: true,
    role: true,
    createdAt: true,
    updatedAt: true,
  },
  profileSelect,
);

const publicUserSelect = Object.assign(
  {
    id: true,
    name: true,
    avatar: true,
    role: true,
  },
  profileSelect,
);

const adminUserListSelect = Object.assign({}, publicUserSelect, {
  email: true,
  createdAt: true,
});

function preferenceValue(preferences, name)
{
  if (!preferences)
  {
    return null;
  }

  if (preferences[name] === null || preferences[name] === undefined)
  {
    return null;
  }

  return preferences[name];
}

function copyWithoutPreferences(body)
{
  const result = {};
  const keys = Object.keys(body);

  for (let i = 0; i < keys.length; i++)
  {
    const key = keys[i];
    if (key !== 'preferences')
    {
      result[key] = body[key];
    }
  }

  return result;
}

function withPreferences(user)
{
  const result = Object.assign({}, user);

  result.preferences = {
    cleanliness: preferenceValue(user.preferences, 'cleanliness'),
    sociability: preferenceValue(user.preferences, 'sociability'),
    atmosphere: preferenceValue(user.preferences, 'atmosphere'),
    smoking: preferenceValue(user.preferences, 'smoking'),
    guests: preferenceValue(user.preferences, 'guests'),
    pets: preferenceValue(user.preferences, 'pets'),
  };

  return result;
}

function decorateUser(user, savedIds)
{
  const result = withPreferences(user);

  if (!savedIds)
  {
    savedIds = {};
  }

  result.online = isUserOnline(user.id);
  result.saved = savedIds[user.id] === true;
  return result;
}

async function deleteUserMediaFiles(userId) {
  const folders = [
    ['avatars', `avatar-${userId}-`],
    ['housing', `housing-${userId}-`],
  ];

  for (let i = 0; i < folders.length; i++) {
    const folder = folders[i][0];
    const prefix = folders[i][1];
    const directory = path.join(config.mediaDir, folder);
    const filenames = await fs.promises.readdir(directory);

    for (let j = 0; j < filenames.length; j++) {
      const filename = filenames[j];
      if (filename.startsWith(prefix)) {
        await fs.promises.rm(path.join(directory, filename), { force: true });
      }
    }
  }
}

async function createUser(req, res, next) {
  try {
    const parsed = createUserSchema.safeParse({ body: req.body });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation failed', details: parsed.error.issues });
    }

    const body = parsed.data.body;
    const hashedPassword = await bcrypt.hash(body.password, 10);
    const user = await prisma.user.create({
      data: {
        email: body.email,
        name: body.name,
        password: hashedPassword,
        role: body.role,
      },
      select: userSelect,
    });

    return res.status(201).json(withPreferences(user));
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Email or username already exists' });
    }
    return next(error);
  }
};

async function getUsers(req, res, next) {
  try {
    const select = req.user.role === 'ADMIN' ? adminUserListSelect : publicUserSelect;
    const users = await prisma.user.findMany({
      select,
      orderBy: { createdAt: 'desc' },
    });
    const savedRows = await prisma.savedRoommate.findMany({
      where: { saverId: req.user.userId },
      select: { savedUserId: true },
    });

    const savedIds = {};
    for (let i = 0; i < savedRows.length; i++) {
      savedIds[savedRows[i].savedUserId] = true;
    }

    const decoratedUsers = [];
    for (let i = 0; i < users.length; i++) {
      decoratedUsers.push(decorateUser(users[i], savedIds));
    }

    return res.status(200).json(decoratedUsers);
  } catch (error) {
    return next(error);
  }
};

async function getMe(req, res, next) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: userSelect,
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const result = Object.assign({}, withPreferences(user));
    result.online = isUserOnline(user.id);

    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

async function updateMe(req, res, next) {
  try {
    const parsed = updateUserSchema.safeParse({ body: req.body });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation failed', details: parsed.error.issues });
    }

    const body = parsed.data.body;

    const current = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: userSelect,
    });

    if (!current) {
      return res.status(404).json({ error: 'User not found' });
    }

    const mergedPreferences = {};

    if (current.preferences)
    {
      Object.assign(mergedPreferences, current.preferences);
    }

    if (body.preferences)
    {
      Object.assign(mergedPreferences, body.preferences);
    }

    const mergedProfile = {
      age: current.age,
      city: current.city,
      preferences: mergedPreferences,
    };

    if (body.age !== undefined)
    {
      mergedProfile.age = body.age;
    }

    if (body.city !== undefined)
    {
      mergedProfile.city = body.city;
    }

    const completed = profileCompletionSchema.safeParse(mergedProfile);

    if (!completed.success) {
      return res.status(400).json({
        error: 'Profile is incomplete',
        details: completed.error.issues,
      });
    }

    const preferences = body.preferences;
    const updateData = copyWithoutPreferences(body);

    if (preferences)
    {
      updateData.preferences = {
        upsert: {
          create: preferences,
          update: preferences,
        },
      };
    }

    const updated = await prisma.user.update({
      where: { id: req.user.userId },
      data: updateData,
      select: userSelect,
    });

    return res.status(200).json(withPreferences(updated));
  } catch (error) {
    return next(error);
  }
};

async function uploadAvatar(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Avatar image file is required (field name: avatar)' });
    }

    const avatarPath = `/media/avatars/${req.file.filename}`;
    const updated = await prisma.user.update({
      where: { id: req.user.userId },
      data: { avatar: avatarPath },
      select: userSelect,
    });

    return res.status(200).json(withPreferences(updated));
  } catch (error) {
    return next(error);
  }
};

async function uploadHousingPhoto(req, res, next) {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        error: 'At least one housing photo is required (field name: housingPhoto)',
      });
    }

    if (req.files.length > MAX_HOUSING_PHOTOS) {
      return res.status(400).json({
        error: `No more than ${MAX_HOUSING_PHOTOS} housing photos are allowed`,
      });
    }

    const housingPhotoPaths = [];
    for (let i = 0; i < req.files.length; i++) {
      housingPhotoPaths.push(`/media/housing/${req.files[i].filename}`);
    }
    const updated = await prisma.user.update({
      where: { id: req.user.userId },
      data: { housingPhoto: housingPhotoPaths },
      select: userSelect,
    });

    return res.status(200).json(withPreferences(updated));
  } catch (error) {
    return next(error);
  }
};

async function getUserById(req, res, next) {
  try {
    const parsed = idSchema.safeParse({ params: req.params });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const targetId = parsed.data.params.id;

    const user = await prisma.user.findUnique({
      where: { id: targetId },
      select: publicUserSelect,
    });
    const saved = await prisma.savedRoommate.findUnique({
      where: {
        saverId_savedUserId: {
          saverId: req.user.userId,
          savedUserId: targetId,
        },
      },
      select: { id: true },
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const savedIds = {};

    if (saved)
    {
      savedIds[targetId] = true;
    }

    return res.status(200).json(decorateUser(user, savedIds));
  } catch (error) {
    return next(error);
  }
};

async function updateUser(req, res, next) {
  try {
    const parsedParams = idSchema.safeParse({ params: req.params });
    if (!parsedParams.success) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const targetId = parsedParams.data.params.id;
    if (req.user.userId !== targetId && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'You can only update your own account' });
    }

    const parsedBody = updateUserSchema.safeParse({ body: req.body });
    if (!parsedBody.success) {
      return res.status(400).json({ error: 'Validation failed', details: parsedBody.error.issues });
    }

    const body = parsedBody.data.body;
    const preferences = body.preferences;
    const updateData = copyWithoutPreferences(body);

    if (preferences)
    {
      updateData.preferences = {
        upsert: {
          create: preferences,
          update: preferences,
        },
      };
    }

    const updated = await prisma.user.update({
      where: { id: targetId },
      data: updateData,
      select: userSelect,
    });

    return res.status(200).json(withPreferences(updated));
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'User not found' });
    }
    return next(error);
  }
};

async function deleteUser(req, res, next) {
  try {
    const parsed = idSchema.safeParse({ params: req.params });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const targetId = parsed.data.params.id;
    if (req.user.userId !== targetId && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'You can only delete your own account' });
    }
    if (req.user.role === 'ADMIN' && req.user.userId === targetId) {
      return res.status(403).json({ error: 'Administrators cannot delete their own accounts' });
    }

    const target = await prisma.user.findUnique({
      where: { id: targetId },
      select: { role: true },
    });
    if (!target) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (target.role === 'ADMIN') {
      const adminCount = await prisma.user.count({
        where: { role: 'ADMIN' },
      });
      if (adminCount <= 1) {
        return res.status(409).json({ error: 'The last administrator cannot be deleted' });
      }
    }

    await deleteUserMediaFiles(targetId);
    await prisma.user.delete({ where: { id: targetId } });
    return res.status(204).send();
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'User not found' });
    }
    return next(error);
  }
};

async function updateUserRole(req, res, next) {
  try {
    const parsedParams = idSchema.safeParse({ params: req.params });
    if (!parsedParams.success) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const parsedBody = updateRoleSchema.safeParse({ body: req.body });
    if (!parsedBody.success) {
      return res.status(400).json({ error: 'Validation failed', details: parsedBody.error.issues });
    }

    const targetId = parsedParams.data.params.id;
    const requestedRole = parsedBody.data.body.role;
    if (targetId === req.user.userId) {
      return res.status(403).json({ error: 'Administrators cannot change their own role' });
    }

    const target = await prisma.user.findUnique({
      where: { id: targetId },
      select: { role: true },
    });
    if (!target) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (target.role === 'ADMIN' && requestedRole === 'USER') {
      const adminCount = await prisma.user.count({
        where: { role: 'ADMIN' },
      });
      if (adminCount <= 1) {
        return res.status(409).json({ error: 'The last administrator cannot be demoted' });
      }
    }

    const updated = await prisma.user.update({
      where: { id: targetId },
      data: { role: requestedRole },
      select: userSelect,
    });

    return res.status(200).json(withPreferences(updated));
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'User not found' });
    }
    return next(error);
  }
};

async function getSavedUsers(req, res, next) {
  try {
    const savedRows = await prisma.savedRoommate.findMany({
      where: { saverId: req.user.userId },
      include: {
        savedUser: { select: publicUserSelect },
      },
      orderBy: { createdAt: 'desc' },
    });

    const savedIds = {};
    for (let i = 0; i < savedRows.length; i++) {
      savedIds[savedRows[i].savedUserId] = true;
    }

    const decoratedUsers = [];
    for (let i = 0; i < savedRows.length; i++) {
      decoratedUsers.push(decorateUser(savedRows[i].savedUser, savedIds));
    }

    return res.status(200).json(decoratedUsers);
  } catch (error) {
    return next(error);
  }
};

async function saveUser(req, res, next) {
  try {
    const parsed = idSchema.safeParse({ params: req.params });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const targetId = parsed.data.params.id;
    if (targetId === req.user.userId) {
      return res.status(400).json({ error: 'You cannot save your own profile' });
    }

    const target = await prisma.user.findUnique({
      where: { id: targetId },
      select: { id: true },
    });
    if (!target) {
      return res.status(404).json({ error: 'User not found' });
    }

    await prisma.savedRoommate.upsert({
      where: {
        saverId_savedUserId: {
          saverId: req.user.userId,
          savedUserId: targetId,
        },
      },
      update: {},
      create: {
        saverId: req.user.userId,
        savedUserId: targetId,
      },
    });

    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
};

async function unsaveUser(req, res, next) {
  try {
    const parsed = idSchema.safeParse({ params: req.params });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    await prisma.savedRoommate.deleteMany({
      where: {
        saverId: req.user.userId,
        savedUserId: parsed.data.params.id,
      },
    });

    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createUser,
  getUsers,
  getMe,
  updateMe,
  uploadAvatar,
  uploadHousingPhoto,
  getUserById,
  updateUser,
  deleteUser,
  updateUserRole,
  getSavedUsers,
  saveUser,
  unsaveUser,
};
