const bcrypt = require('bcryptjs');
const prisma = require('../prisma');
const { isUserOnline } = require('../sockets');
const {
  idSchema,
  createUserSchema,
  updateUserSchema,
  updateRoleSchema,
} = require('../validations/user.validation');

const userSelect = {
  id: true,
  email: true,
  name: true,
  avatar: true,
  role: true,
  createdAt: true,
  updatedAt: true,
};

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

    return res.status(201).json(user);
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Email or username already exists' });
    }
    return next(error);
  }
};

const getUsers = async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: userSelect,
      orderBy: { createdAt: 'desc' },
    });

    const enriched = users.map((u) => ({
      ...u,
      online: isUserOnline(u.id),
    }));

    return res.status(200).json(enriched);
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
      ...user,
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

    const data = { ...parsed.data.body };
    if (data.password) {
      data.password = await bcrypt.hash(data.password, 10);
    }

    const updated = await prisma.user.update({
      where: { id: req.user.userId },
      data,
      select: userSelect,
    });

    return res.status(200).json(updated);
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

    return res.status(200).json(updated);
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

    const user = await prisma.user.findUnique({
      where: { id: parsed.data.params.id },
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
      ...user,
      online: isUserOnline(user.id),
    });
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

    const data = { ...parsedBody.data.body };
    if (data.password) {
      data.password = await bcrypt.hash(data.password, 10);
    }

    const updated = await prisma.user.update({
      where: { id: targetId },
      data,
      select: userSelect,
    });

    return res.status(200).json(updated);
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

    return res.status(200).json(updated);
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'User not found' });
    }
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
};