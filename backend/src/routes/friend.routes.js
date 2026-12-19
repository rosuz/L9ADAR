const express = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const { authorize } = require('../middlewares/role.middleware');
const {
  getFriends,
  getPendingRequests,
  getSentPendingRequests,
  sendFriendRequest,
  acceptFriendRequest,
  removeFriend,
} = require('../controllers/friend.controller');

const router = express.Router();

router.use(authenticate, authorize('USER', 'ADMIN'));

router.get('/', getFriends);
router.get('/requests', getPendingRequests);
router.get('/requests/sent', getSentPendingRequests);
router.post('/request/:userId', sendFriendRequest);
router.patch('/accept/:userId', acceptFriendRequest);
router.delete('/:userId', removeFriend);

module.exports = router;
