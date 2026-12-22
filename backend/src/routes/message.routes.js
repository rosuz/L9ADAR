const express = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const { authorize } = require('../middlewares/role.middleware');
const {
  getConversations,
  getMessagesWithUser,
} = require('../controllers/message.controller');

const router = express.Router();

router.use(authenticate, authorize('USER', 'ADMIN'));

router.get('/conversations', getConversations);
router.get('/:userId', getMessagesWithUser);

module.exports = router;
