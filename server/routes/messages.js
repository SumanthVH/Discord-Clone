const express = require('express');
const router = express.Router({ mergeParams: true });
const messageController = require('../controllers/messageController');
const auth = require('../middleware/authMiddleware');

// @route   GET /api/channels/:channelId/messages
// @desc    Get all messages in a channel
// @access  Private
router.get('/', auth, messageController.getMessages);

// @route   POST /api/channels/:channelId/messages
// @desc    Create a message in a channel
// @access  Private
router.post('/', auth, messageController.createMessage);

module.exports = router;
