const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const prisma = require('../prisma');
const { signupSchema, loginSchema } = require('../validations/auth.validation');
const { loginAttemptsTotal } = require('../metrics');
const { hashToken } = require('../utils/token');
const { getIO } = require('../sockets');

const signToken = (user) =>
  jwt.sign({ userId: user.id, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
    jwtid: crypto.randomUUID(),
  });

const signup = async (req, res, next) => {
  try {
    const parsed = signupSchema.safeParse({ body: req.body });
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation failed', details: parsed.error.issues });
    }

    const { email, name, password } = parsed.data.body;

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

    const { password: _, ...userWithoutPassword } = user;
    const token = signToken(user);

    return res.status(201).json({ user: userWithoutPassword, token });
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

    const { email, password } = parsed.data.body;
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

    const { password: _, ...userWithoutPassword } = user;
    const token = signToken(user);

    loginAttemptsTotal.inc({ result: 'success' });
    return res.status(200).json({ user: userWithoutPassword, token });
  } catch (error) {
    loginAttemptsTotal.inc({ result: 'server_error' });
    return next(error);
  }
};

const logout = async (req, res, next) => {
  try {
    const tokenHash = hashToken(req.token);
    const expiresAt = new Date(
      (req.tokenExp ?? Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60) * 1000,
    );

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

const googleAuth = (_req, res) => {
  if (!config.googleClientId || !config.googleClientSecret) {
    return res.status(503).json({ error: 'Google OAuth is not configured on this server' });
  }

  const params = new URLSearchParams({
    client_id: config.googleClientId,
    redirect_uri: config.googleCallbackUrl,
    response_type: 'code',
    scope: 'openid email profile',
    prompt: 'select_account',
  });

  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
};

const googleCallback = async (req, res, next) => {
  try {
    const { code } = req.query;
    if (!code || typeof code !== 'string') {
      return res.status(400).json({ error: 'Missing Google authorization code' });
    }

    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: config.googleClientId,
        client_secret: config.googleClientSecret,
        redirect_uri: config.googleCallbackUrl,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenResponse.ok) {
      return res.status(401).json({ error: 'Failed to exchange Google authorization code' });
    }

    const tokenData = await tokenResponse.json();
    const profileResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!profileResponse.ok) {
      return res.status(401).json({ error: 'Failed to fetch Google user profile' });
    }

    const profile = await profileResponse.json();
    if (!profile.email) {
      return res.status(400).json({ error: 'Google account did not provide an email' });
    }

    const email = profile.email.toLowerCase();
    let user = await prisma.user.findFirst({
      where: {
        OR: [{ googleId: profile.id }, { email }],
      },
    });

    if (user) {
      if (!user.googleId) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            googleId: profile.id,
            avatar:
              user.avatar === '/media/default-avatar.png' && profile.picture
                ? profile.picture
                : user.avatar,
          },
        });
      }
    } else {
      const baseName = (profile.name || email.split('@')[0])
        .replace(/[^a-zA-Z0-9 _-]/g, '')
        .trim()
        .slice(0, 35) || 'user';
      const uniqueName = `${baseName}_${crypto.randomBytes(3).toString('hex')}`;
      const randomPassword = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);

      user = await prisma.user.create({
        data: {
          email,
          name: uniqueName,
          password: randomPassword,
          googleId: profile.id,
          avatar: profile.picture || '/media/default-avatar.png',
        },
      });
    }

    const token = signToken(user);
    return res.redirect(`${config.publicOrigin}/auth/callback?token=${encodeURIComponent(token)}`);
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  signup,
  login,
  logout,
  googleAuth,
  googleCallback,
};
