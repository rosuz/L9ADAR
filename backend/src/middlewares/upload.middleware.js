const fs = require('fs');
const path = require('path');
const multer = require('multer');
const config = require('../config');

fs.mkdirSync(config.mediaDir, { recursive: true });

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, config.mediaDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.png';
    const userId = req.user?.userId || 'user';
    cb(null, `avatar-${userId}-${Date.now()}${ext}`);
  },
});

const fileFilter = (_req, file, cb) => {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    const err = new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'avatar');
    err.message = 'Only JPEG, PNG, WEBP, and GIF images are allowed';
    return cb(err);
  }
  return cb(null, true);
};

const uploadAvatarMiddleware = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: config.uploadMaxMb * 1024 * 1024,
  },
}).single('avatar');

module.exports = { uploadAvatarMiddleware };