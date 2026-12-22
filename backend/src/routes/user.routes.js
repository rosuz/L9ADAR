const express = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const {
  uploadAvatarMiddleware,
  uploadHousingPhotoMiddleware,
} = require('../middlewares/upload.middleware');
const {
  getUsers,
  getMe,
  updateMe,
  uploadAvatar,
  uploadHousingPhoto,
  getUserById,
  updateUser,
  deleteUser,
  getSavedUsers,
  saveUser,
  unsaveUser,
} = require('../controllers/user.controller');

const router = express.Router();

router.use(authenticate);

router.get('/me', getMe);
router.patch('/me', updateMe);
router.post('/me/avatar', uploadAvatarMiddleware, uploadAvatar);
router.post('/me/housing-photo', uploadHousingPhotoMiddleware, uploadHousingPhoto);

router.get('/saved', getSavedUsers);
router.post('/:id/save', saveUser);
router.delete('/:id/save', unsaveUser);

router.get('/', getUsers);
router.get('/:id', getUserById);
router.patch('/:id', updateUser);
router.delete('/:id', deleteUser);

module.exports = router;
