const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const prisma = require('../prisma');
const { signupSchema, loginSchema } = require('../validations/auth.validation');
const { loginAttemptsTotal } = require('../metrics');
const { hashToken } = require('../utils/token');
const { getIO } = require('../sockets');

function signToken(user)
{
  return jwt.sign({ userId: user.id, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
    jwtid: crypto.randomUUID(),
  });
}

function userWithoutPassword(user)
{
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatar: user.avatar,
    gender: user.gender,
    role: user.role,
    age: user.age,
    city: user.city,
    profession: user.profession,
    bio: user.bio,
    languages: user.languages,
    interests: user.interests,
    university: user.university,
    hasPlace: user.hasPlace,
    roomType: user.roomType,
    housingDescription: user.housingDescription,
    housingPhoto: user.housingPhoto,
    rent: user.rent,
    availableFrom: user.availableFrom,
    budget: user.budget,
    minBudget: user.minBudget,
    moveInDate: user.moveInDate,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

const signup = async (req, res, next) => {
  try {
    const parsed = signupSchema.safeParse({ body: req.body });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation failed', details: parsed.error.issues });
    }

    const email = parsed.data.body.email;
    const name = parsed.data.body.name;
    const password = parsed.data.body.password;

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { name }] },
    });
    if (existing) {
      return res.status(409).json({ error: 'Email or username already in use' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        email,
        name,
        password: hashedPassword,
      },
    });

    const token = signToken(user);

    return res.status(201).json({ user: userWithoutPassword(user), token });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'Email or username already in use' });
    }
    return next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse({ body: req.body });
    if (!parsed.success) {
      loginAttemptsTotal.inc({ result: 'validation_error' });
      return res.status(400).json({ error: 'Validation failed', details: parsed.error.issues });
    }

    const email = parsed.data.body.email;
    const password = parsed.data.body.password;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      loginAttemptsTotal.inc({ result: 'invalid_credentials' });
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      loginAttemptsTotal.inc({ result: 'invalid_credentials' });
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = signToken(user);

    loginAttemptsTotal.inc({ result: 'success' });
    return res.status(200).json({ user: userWithoutPassword(user), token });
  } catch (error) {
    loginAttemptsTotal.inc({ result: 'server_error' });
    return next(error);
  }
};

const logout = async (req, res, next) => {
  try {
    const tokenHash = hashToken(req.token);
    let tokenExp = req.tokenExp;

    if (tokenExp === null || tokenExp === undefined)
    {
      tokenExp = Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60;
    }

    const expiresAt = new Date(tokenExp * 1000);

    await prisma.revokedToken.upsert({
      where: { tokenHash },
      update: {},
      create: {
        tokenHash,
        userId: req.user.userId,
        expiresAt,
      },
    });

    // Opportunistic cleanup: remove hashes of already-expired tokens.
    prisma.revokedToken
      .deleteMany({ where: { expiresAt: { lt: new Date() } } })
      .catch(() => {});

    // Disconnect any live socket that authenticated with this exact token.
    const io = getIO();
    if (io) {
      for (const socket of io.sockets.sockets.values()) {
        if (socket.tokenHash === tokenHash) {
          socket.disconnect(true);
        }
      }
    }

    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  signup,
  login,
  logout,
};
