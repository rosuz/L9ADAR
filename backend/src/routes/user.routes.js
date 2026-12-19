const express = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const { authorize } = require('../middlewares/role.middleware');
const {
  uploadAvatarMiddleware,
  uploadHousingPhotoMiddleware,
} = require('../middlewares/upload.middleware');
const {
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
} = require('../controllers/user.controller');
const { getRecommendations } = require('../controllers/recommendation.controller');

const router = express.Router();

router.use(authenticate);

// Self-profile routes (declared before /:id so "me" is never parsed as a UUID)
router.get('/me', getMe);
router.patch('/me', updateMe);
router.post('/me/avatar', uploadAvatarMiddleware, uploadAvatar);
router.post('/me/housing-photo', uploadHousingPhotoMiddleware, uploadHousingPhoto);

// Saved roommates (must be before /:id so "saved" is not parsed as a UUID)
router.get('/saved', getSavedUsers);
router.post('/:id/save', saveUser);
router.delete('/:id/save', unsaveUser);

router.get('/recommendations', getRecommendations);

// Admin & standard user CRUD routes
router.get('/', getUsers);
router.post('/', authorize('ADMIN'), createUser);
router.get('/:id', getUserById);
router.patch('/:id', updateUser);
router.delete('/:id', deleteUser);
router.patch('/:id/role', authorize('ADMIN'), updateUserRole);

module.exports = router;
