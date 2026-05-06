const express = require('express');
const router = express.Router({ mergeParams: true }); // Important because we mount it like /api/servers/:serverId/channels
const channelController = require('../controllers/channelController');
const auth = require('../middleware/authMiddleware');

// @route   POST /api/servers/:serverId/channels
// @desc    Create a channel in a server
// @access  Private
router.post('/', auth, channelController.createChannel);

// @route   GET /api/servers/:serverId/channels
// @desc    Get all channels in a server
// @access  Private
router.get('/', auth, channelController.getChannels);

// @route   DELETE /api/servers/:serverId/channels/:channelId
// @desc    Delete a channel
// @access  Private
router.delete('/:channelId', auth, channelController.deleteChannel);

// @route   PUT /api/servers/:serverId/channels/:channelId
// @desc    Update a channel
// @access  Private
router.put('/:channelId', auth, channelController.updateChannel);

module.exports = router;
