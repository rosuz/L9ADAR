const bcrypt = require('bcryptjs');
const prisma = require('../prisma');
const { isUserOnline } = require('../sockets');
const {
  idSchema,
  createUserSchema,
  updateUserSchema,
  updateRoleSchema,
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
  interests: true,
  university: true,
  hasPlace: true,
  roomType: true,
  housingDescription: true,
  housingPhoto: true,
  rent: true,
  availableFrom: true,
  budget: true,
  minBudget: true,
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

// Full select: only for yourself / admin actions (includes email).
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

// Public select: used by the Roommates list. No email.
const publicUserSelect = Object.assign(
  {
    id: true,
    name: true,
    avatar: true,
    role: true,
  },
  profileSelect,
);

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
    savedIds = new Set();
  }

  result.online = isUserOnline(user.id);
  result.saved = savedIds.has(user.id);
  return result;
}

// The body-level check only compares values sent in one request. A client could
// set `budget` in one PATCH and a larger `minBudget` in the next, so compare the
// incoming values against what is already stored.
const hasValidBudgetRange = async (userId, data) => {
  const touchesBudget =
    Object.hasOwn(data, 'budget') || Object.hasOwn(data, 'minBudget');
  if (!touchesBudget) return true;

  const current = await prisma.user.findUnique({
    where: { id: userId },
    select: { budget: true, minBudget: true },
  });
  if (!current) return true; // let prisma.update report the missing user

  let budget = current.budget;
  let minBudget = current.minBudget;

  if (Object.hasOwn(data, 'budget'))
  {
    budget = data.budget;
  }

  if (Object.hasOwn(data, 'minBudget'))
  {
    minBudget = data.minBudget;
  }

  return !(budget != null && minBudget != null && minBudget > budget);
};

function budgetRangeError(res) {
  return res.status(400).json({
    error: 'Validation failed',
    details: [
      {
        path: ['minBudget'],
        message: 'minBudget cannot be greater than budget',
      },
    ],
  });
}

const createUser = async (req, res, next) => {
  try {
    const parsed = createUserSchema.safeParse({ body: req.body });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation failed', details: parsed.error.issues });
    }

    const body = parsed.data.body;
    const email = body.email;
    const name = body.name;
    const password = body.password;
    const role = body.role;
    const hashedPassword = await bcrypt.hash(password, 10);

    const userData = {
      email,
      name,
      password: hashedPassword,
    };

    if (role)
    {
      userData.role = role;
    }

    const user = await prisma.user.create({
      data: userData,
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

const getUsers = async (req, res, next) => {
  try {
    const [users, savedRows] = await Promise.all([
      prisma.user.findMany({
        select: publicUserSelect,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.savedRoommate.findMany({
        where: { saverId: req.user.userId },
        select: { savedUserId: true },
      }),
    ]);

    const savedIds = new Set();
    for (let i = 0; i < savedRows.length; i++) {
      savedIds.add(savedRows[i].savedUserId);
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

const getMe = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: userSelect,
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    return res.status(200).json({
      ...withPreferences(user),
      online: isUserOnline(user.id),
    });
  } catch (error) {
    return next(error);
  }
};

const updateMe = async (req, res, next) => {
  try {
    const parsed = updateUserSchema.safeParse({ body: req.body });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation failed', details: parsed.error.issues });
    }

    const body = parsed.data.body;
    const data = Object.assign({}, body);
    const preferences = body.preferences;
    delete data.preferences;

    if (!(await hasValidBudgetRange(req.user.userId, data))) {
      return budgetRangeError(res);
    }
    if (data.password) {
      data.password = await bcrypt.hash(data.password, 10);
    }

    const updateData = Object.assign({}, data);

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
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Email or username already in use' });
    }
    return next(error);
  }
};

const uploadAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Avatar image file is required (field name: avatar)' });
    }

    const avatarPath = `/media/${req.file.filename}`;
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

const uploadHousingPhoto = async (req, res, next) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        error: 'At least one housing photo is required (field name: housingPhoto)',
      });
    }

    const housingPhotoPaths = [];
    let photoLimit = req.files.length;

    if (photoLimit > 3) {
      photoLimit = 3;
    }

    for (let i = 0; i < photoLimit; i++) {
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

const getUserById = async (req, res, next) => {
  try {
    const parsed = idSchema.safeParse({ params: req.params });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const targetId = parsed.data.params.id;

    const [user, saved] = await Promise.all([
      prisma.user.findUnique({
        where: { id: targetId },
        select: publicUserSelect,
      }),
      prisma.savedRoommate.findUnique({
        where: {
          saverId_savedUserId: {
            saverId: req.user.userId,
            savedUserId: targetId,
          },
        },
        select: { id: true },
      }),
    ]);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const savedIds = new Set();

    if (saved)
    {
      savedIds.add(targetId);
    }

    return res.status(200).json(decorateUser(user, savedIds));
  } catch (error) {
    return next(error);
  }
};

const updateUser = async (req, res, next) => {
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
    const data = Object.assign({}, body);
    const preferences = body.preferences;
    delete data.preferences;

    if (!(await hasValidBudgetRange(targetId, data))) {
      return budgetRangeError(res);
    }
    if (data.password) {
      data.password = await bcrypt.hash(data.password, 10);
    }

    const updateData = Object.assign({}, data);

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
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Email or username already in use' });
    }
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'User not found' });
    }
    return next(error);
  }
};

const deleteUser = async (req, res, next) => {
  try {
    const parsed = idSchema.safeParse({ params: req.params });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const targetId = parsed.data.params.id;
    if (req.user.userId !== targetId && req.user.role !== 'ADMIN') {
      return res.status(403).json({ error: 'You can only delete your own account' });
    }

    await prisma.user.delete({ where: { id: targetId } });
    return res.status(204).send();
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'User not found' });
    }
    return next(error);
  }
};

const updateUserRole = async (req, res, next) => {
  try {
    const parsedParams = idSchema.safeParse({ params: req.params });
    if (!parsedParams.success) {
      return res.status(400).json({ error: 'Invalid user ID' });
    }

    const parsedBody = updateRoleSchema.safeParse({ body: req.body });
    if (!parsedBody.success) {
      return res.status(400).json({ error: 'Validation failed', details: parsedBody.error.issues });
    }

    const updated = await prisma.user.update({
      where: { id: parsedParams.data.params.id },
      data: { role: parsedBody.data.body.role },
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

const getSavedUsers = async (req, res, next) => {
  try {
    const savedRows = await prisma.savedRoommate.findMany({
      where: { saverId: req.user.userId },
      include: {
        savedUser: { select: publicUserSelect },
      },
      orderBy: { createdAt: 'desc' },
    });

    const savedIds = new Set();
    for (let i = 0; i < savedRows.length; i++) {
      savedIds.add(savedRows[i].savedUserId);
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

const saveUser = async (req, res, next) => {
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

const unsaveUser = async (req, res, next) => {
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
