const jwt = require('jsonwebtoken');
const config = require('../config');
const prisma = require('../prisma');
const { hashToken } = require('../utils/token');

const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication token required' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, config.jwtSecret);
    const tokenHash = hashToken(token);

    const revoked = await prisma.revokedToken.findUnique({
      where: { tokenHash },
      select: { id: true },
    });

    if (revoked) {
      return res.status(401).json({ error: 'Token has been revoked. Please log in again.' });
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, role: true },
    });

    if (!user) {
      return res.status(401).json({ error: 'User account no longer exists' });
    }

    req.user = { userId: user.id, role: user.role };
    req.token = token;
    req.tokenExp = decoded.exp;

    return next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

module.exports = { authenticate };
