const express = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const { authorize } = require('../middlewares/role.middleware');
const { uploadAvatarMiddleware } = require('../middlewares/upload.middleware');
const {
  createUser,
  getUsers,
  getMe,
  updateMe,
  uploadAvatar,
  getUserById,
  updateUser,
  deleteUser,
  updateUserRole,
} = require('../controllers/user.controller');

const router = express.Router();

router.use(authenticate);

// Self-profile routes (declared before /:id so "me" is never parsed as a UUID)
router.get('/me', getMe);
router.patch('/me', updateMe);
router.post('/me/avatar', uploadAvatarMiddleware, uploadAvatar);

// Admin & standard user CRUD routes
router.get('/', getUsers);
router.post('/', authorize('ADMIN'), createUser);
router.get('/:id', getUserById);
router.patch('/:id', updateUser);
router.delete('/:id', deleteUser);
router.patch('/:id/role', authorize('ADMIN'), updateUserRole);

module.exports = router;