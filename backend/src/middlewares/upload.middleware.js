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
  destination: (_req, file, cb) => {
    cb(null, file.uploadDirectory);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.png';
    const userId = req.user?.userId || 'user';
    cb(null, `${file.uploadPrefix}-${userId}-${Date.now()}${ext}`);
  },
});

const fileFilter = (_req, file, cb) => {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    const err = new multer.MulterError('LIMIT_UNEXPECTED_FILE', file.fieldname);
    err.message = 'Only JPEG, PNG, WEBP, and GIF images are allowed';
    return cb(err);
  }
  return cb(null, true);
};

const createImageUploadMiddleware = ({ directory, prefix, fieldName, maxCount }) => {
  const uploadDirectory = path.join(config.mediaDir, directory);
  fs.mkdirSync(uploadDirectory, { recursive: true });

  const upload = multer({
    storage,
    fileFilter: (_req, file, cb) => {
      file.uploadDirectory = uploadDirectory;
      file.uploadPrefix = prefix;
      return fileFilter(_req, file, cb);
    },
    limits: {
      fileSize: config.uploadMaxMb * 1024 * 1024,
    },
  });

  return maxCount ? upload.array(fieldName, maxCount) : upload.single(fieldName);
};

const uploadAvatarMiddleware = createImageUploadMiddleware({
  directory: 'avatars',
  prefix: 'avatar',
  fieldName: 'avatar',
});

const uploadHousingPhotoMiddleware = createImageUploadMiddleware({
  directory: 'housing',
  prefix: 'housing',
  fieldName: 'housingPhoto',
  maxCount: 3,
});

module.exports = {
  uploadAvatarMiddleware,
  uploadHousingPhotoMiddleware,
};
