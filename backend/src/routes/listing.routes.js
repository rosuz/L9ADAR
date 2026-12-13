const express = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const { authorize } = require('../middlewares/role.middleware');
const {
  getListings,
  getMyListings,
  getListingById,
  createListing,
  updateListing,
  deleteListing,
} = require('../controllers/listing.controller');

const router = express.Router();

// Public browsing (GUEST and unauthenticated visitors included)
router.get('/', getListings);

// Authenticated user's own listings (declared before /:id)
router.get('/me', authenticate, getMyListings);

router.get('/:id', getListingById);

// Authenticated non-guest mutations
router.post('/', authenticate, authorize('USER', 'ADMIN'), createListing);
router.patch('/:id', authenticate, authorize('USER', 'ADMIN'), updateListing);
router.delete('/:id', authenticate, authorize('USER', 'ADMIN'), deleteListing);

module.exports = router;