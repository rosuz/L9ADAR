const express = require('express');
const { requireApiKey } = require('../middlewares/apiKey.middleware.js');
const { publicRateLimit } = require('../middlewares/rateLimit.middleware.js');
const { 
  getPublicListingById,
  createPublicListing,
  updatePublicListing,
  deletePublicListing,
  listPublicListings,
} = require('../controllers/public.controller');

const router = express.Router();

router.use(requireApiKey);
router.use(publicRateLimit);

router.get('/listings', listPublicListings);

router.get('/listings/:id', getPublicListingById);
router.post('/listings', createPublicListing);

router.put('/listings/:id', updatePublicListing);
router.delete('/listings/:id', deletePublicListing);


module.exports = router;
