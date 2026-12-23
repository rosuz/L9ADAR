const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const config = require('../config');
const { MAX_HOUSING_PHOTOS } = require('../constants');

fs.mkdirSync(config.mediaDir, { recursive: true });

const EXTENSIONS_BY_MIME_TYPE = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};
const ALLOWED_MIME_TYPES = Object.keys(EXTENSIONS_BY_MIME_TYPE);

const storage = multer.diskStorage({
  destination: function (_req, file, cb) {
    cb(null, file.uploadDirectory);
  },
  filename: function (req, file, cb) {
    let userId = 'user';

    if (req.user && req.user.userId) {
      userId = req.user.userId;
    }

    const filenameExtension = EXTENSIONS_BY_MIME_TYPE[file.mimetype];
    if (!filenameExtension) {
      return cb(new multer.MulterError('LIMIT_UNEXPECTED_FILE', file.fieldname));
    }

    cb(null, `${file.uploadPrefix}-${userId}-${Date.now()}-${crypto.randomUUID()}${filenameExtension}`);
  },
});

function fileFilter(_req, file, cb) {
  let mimeTypeAllowed = false;
  for (let i = 0; i < ALLOWED_MIME_TYPES.length; i++) {
    if (ALLOWED_MIME_TYPES[i] === file.mimetype) {
      mimeTypeAllowed = true;
      break;
    }
  }

  if (!mimeTypeAllowed) {
    const err = new multer.MulterError('LIMIT_UNEXPECTED_FILE', file.fieldname);
    err.message = 'Only JPEG, PNG, WEBP, and GIF images are allowed';
    return cb(err);
  }
  return cb(null, true);
}

function createImageUploadMiddleware(options) {
  const directory = options.directory;
  const prefix = options.prefix;
  const fieldName = options.fieldName;
  const maxCount = options.maxCount;
  const uploadDirectory = path.join(config.mediaDir, directory);
  fs.mkdirSync(uploadDirectory, { recursive: true });

  const upload = multer({
    storage,
    fileFilter: function (_req, file, cb) {
      file.uploadDirectory = uploadDirectory;
      file.uploadPrefix = prefix;
      return fileFilter(_req, file, cb);
    },
    limits: {
      fileSize: config.uploadMaxMb * 1024 * 1024,
    },
  });

  if (maxCount) {
    return upload.array(fieldName, maxCount);
  }

  return upload.single(fieldName);
}

const uploadAvatarMiddleware = createImageUploadMiddleware({
  directory: 'avatars',
  prefix: 'avatar',
  fieldName: 'avatar',
});

const uploadHousingPhotoMiddleware = createImageUploadMiddleware({
  directory: 'housing',
  prefix: 'housing',
  fieldName: 'housingPhoto',
  maxCount: MAX_HOUSING_PHOTOS,
});

module.exports = {
  uploadAvatarMiddleware,
  uploadHousingPhotoMiddleware,
};
