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

router.get('/me', getMe);
router.patch('/me', updateMe);
router.post('/me/avatar', uploadAvatarMiddleware, uploadAvatar);
router.post('/me/housing-photo', uploadHousingPhotoMiddleware, uploadHousingPhoto);

router.get('/saved', getSavedUsers);
router.post('/:id/save', saveUser);
router.delete('/:id/save', unsaveUser);

router.get('/recommendations', getRecommendations);

router.get('/', getUsers);
router.post('/', authorize('ADMIN'), createUser);
router.get('/:id', getUserById);
router.patch('/:id', updateUser);
router.delete('/:id', deleteUser);
router.patch('/:id/role', authorize('ADMIN'), updateUserRole);

module.exports = router;
