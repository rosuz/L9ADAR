const express = require('express');
const {
  signup,
  login,
  logout,
  googleAuth,
  googleCallback,
} = require('../controllers/auth.controller');
const { authenticate } = require('../middlewares/auth.middleware');

const router = express.Router();

router.post('/signup', signup);
router.post('/login', login);
router.post('/logout', authenticate, logout);
router.get('/google', googleAuth);
router.get('/google/callback', googleCallback);

module.exports = router;
