const Message = require('../models/Message');
const Channel = require('../models/Channel');
const Server = require('../models/Server');

const checkChannelAccess = async (channelId, userId) => {
  const channel = await Channel.findById(channelId);
  if (!channel) return false;
  if (channel.isPrivate) {
    const server = await Server.findById(channel.serverId);
    const member = server.members.find(m => m.userId.toString() === userId);
    const isOwner = server.ownerId.toString() === userId;
    if (!isOwner && (!member || member.role !== 'admin')) {
      return false;
    }
  }
  return true;
};

exports.getMessages = async (req, res) => {
  const { channelId } = req.params;

  try {
    const hasAccess = await checkChannelAccess(channelId, req.user.id);
    if (!hasAccess) return res.status(403).json({ message: 'Access denied' });

    const messages = await Message.find({ channelId }).populate('senderId', 'username avatar').sort({ createdAt: 1 });
    res.json(messages);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.createMessage = async (req, res) => {
  const { channelId } = req.params;
  const { message } = req.body;

  try {
    const hasAccess = await checkChannelAccess(channelId, req.user.id);
    if (!hasAccess) return res.status(403).json({ message: 'Access denied' });

    const newMessage = new Message({
      channelId,
      senderId: req.user.id,
      message
    });

    const savedMessage = await newMessage.save();

    // We populate sender before returning so it can be correctly shown on UI
    await savedMessage.populate('senderId', 'username avatar');

    res.json(savedMessage);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};
