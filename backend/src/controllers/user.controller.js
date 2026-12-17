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
  age: true,
  city: true,
  profession: true,
  bio: true,
  languages: true,
  interests: true,
  university: true,
  hasPlace: true,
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
const userSelect = {
  id: true,
  email: true,
  name: true,
  avatar: true,
  role: true,
  createdAt: true,
  updatedAt: true,
  ...profileSelect,
};

// Public select: used by the Roommates list. No email.
const publicUserSelect = {
  id: true,
  name: true,
  avatar: true,
  role: true,
  ...profileSelect,
};

const withPreferences = (user) => ({
  ...user,
  preferences: {
    cleanliness: user.preferences?.cleanliness ?? null,
    sociability: user.preferences?.sociability ?? null,
    atmosphere: user.preferences?.atmosphere ?? null,
    smoking: user.preferences?.smoking ?? null,
    guests: user.preferences?.guests ?? null,
    pets: user.preferences?.pets ?? null,
  },
});

const decorateUser = (user, savedIds = new Set()) => ({
  ...withPreferences(user),
  online: isUserOnline(user.id),
  saved: savedIds.has(user.id),
});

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

  const budget = Object.hasOwn(data, 'budget') ? data.budget : current.budget;
  const minBudget = Object.hasOwn(data, 'minBudget')
    ? data.minBudget
    : current.minBudget;

  return !(budget != null && minBudget != null && minBudget > budget);
};

const budgetRangeError = (res) =>
  res.status(400).json({
    error: 'Validation failed',
    details: [
      {
        path: ['minBudget'],
        message: 'minBudget cannot be greater than budget',
      },
    ],
  });

const createUser = async (req, res, next) => {
  try {
    const parsed = createUserSchema.safeParse({ body: req.body });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation failed', details: parsed.error.issues });
    }

    const { email, name, password, role } = parsed.data.body;
    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        email,
        name,
        password: hashedPassword,
        ...(role ? { role } : {}),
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

    const savedIds = new Set(savedRows.map((row) => row.savedUserId));

    return res.status(200).json(
      users.map((user) => decorateUser(user, savedIds)),
    );
  } catch (error) {
    return next(error);
  }
};

const getMe = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.userId },
      select: {
        ...userSelect,
        listings: {
          orderBy: { createdAt: 'desc' },
        },
      },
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

    const { preferences, ...data } = parsed.data.body;
    if (!(await hasValidBudgetRange(req.user.userId, data))) {
      return budgetRangeError(res);
    }
    if (data.password) {
      data.password = await bcrypt.hash(data.password, 10);
    }

    const updated = await prisma.user.update({
      where: { id: req.user.userId },
      data: {
        ...data,
        ...(preferences
          ? {
              preferences: {
                upsert: {
                  create: preferences,
                  update: preferences,
                },
              },
            }
          : {}),
      },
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
        select: {
          ...publicUserSelect,
          listings: {
            orderBy: { createdAt: 'desc' },
          },
        },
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

    return res.status(200).json(
      decorateUser(user, new Set(saved ? [targetId] : [])),
    );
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

    const { preferences, ...data } = parsedBody.data.body;
    if (!(await hasValidBudgetRange(targetId, data))) {
      return budgetRangeError(res);
    }
    if (data.password) {
      data.password = await bcrypt.hash(data.password, 10);
    }

    const updated = await prisma.user.update({
      where: { id: targetId },
      data: {
        ...data,
        ...(preferences
          ? {
              preferences: {
                upsert: {
                  create: preferences,
                  update: preferences,
                },
              },
            }
          : {}),
      },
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

    const savedIds = new Set(savedRows.map((row) => row.savedUserId));

    return res.status(200).json(
      savedRows.map((row) => decorateUser(row.savedUser, savedIds)),
    );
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
  getUserById,
  updateUser,
  deleteUser,
  updateUserRole,
  getSavedUsers,
  saveUser,
  unsaveUser,
};
