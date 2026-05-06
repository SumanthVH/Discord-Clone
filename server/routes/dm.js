const express = require('express');
const router = express.Router();
const dmController = require('../controllers/dmController');
const auth = require('../middleware/authMiddleware');

// @route   GET /api/dm/:otherUserId
// @desc    Get direct messages with user
// @access  Private
router.get('/:otherUserId', auth, dmController.getDirectMessages);

// @route   POST /api/dm/:otherUserId
// @desc    Send direct message to user
// @access  Private
router.post('/:otherUserId', auth, dmController.sendDirectMessage);

module.exports = router;
