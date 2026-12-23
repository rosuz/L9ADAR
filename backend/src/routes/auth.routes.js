const express = require('express');
const {
  signup,
  login,
  logout,
} = require('../controllers/auth.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { rateLimit } = require('express-rate-limit');

const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: { error: 'Too many login attempts. Please try again later.' },
});

const router = express.Router();

router.post('/signup', signup);
router.post('/login', loginRateLimiter, login);
router.post('/logout', authenticate, logout);

module.exports = router;
