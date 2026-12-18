const express = require('express');
const { requireApiKey } = require('../middlewares/apiKey.middleware.js');
const { publicRateLimit } = require('../middlewares/rateLimit.middleware.js');
const { getPublicListingById } = require('../controllers/public.controller');

const router = express.Router();

router.use(requireApiKey);
router.use(publicRateLimit);

router.get('/listings/:id', getPublicListingById);

module.exports = router;
