const express = require('express');
const router = express.Router();
const serverController = require('../controllers/serverController');
const auth = require('../middleware/authMiddleware');

// @route   POST /api/servers
// @desc    Create a server
// @access  Private
router.post('/', auth, serverController.createServer);

// @route   GET /api/servers
// @desc    Get user's servers
// @access  Private
router.get('/', auth, serverController.getServers);

// @route   POST /api/servers/join/:inviteCode
// @desc    Join a server by invite code
// @access  Private
router.post('/join/:inviteCode', auth, serverController.joinServerByInvite);

module.exports = router;
