const Channel = require('../models/Channel');
const Server = require('../models/Server');

exports.createChannel = async (req, res) => {
  const { channelName, type, isPrivate } = req.body;
  const { serverId } = req.params;

  try {
    const server = await Server.findById(serverId);
    if (!server) {
      return res.status(404).json({ message: 'Server not found' });
    }

    const member = server.members.find(m => m.userId.toString() === req.user.id);
    const isOwner = server.ownerId.toString() === req.user.id;
    const canManageChannels =
      isOwner || (member && member.role === 'admin');
    if (!canManageChannels) {
      return res
        .status(403)
        .json({ message: 'Not authorized to create channels (admin only)' });
    }

    const channel = new Channel({
      serverId,
      channelName,
      type: type || 'text',
      isPrivate: isPrivate || false
    });

    await channel.save();
    server.channels.push(channel._id);
    await server.save();

    res.json(channel);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.getChannels = async (req, res) => {
    const { serverId } = req.params;
  
    try {
      const server = await Server.findById(serverId);
      if (!server) {
        return res.status(404).json({ message: 'Server not found' });
      }
  
      // Ensure user is in server (members are { userId, role } objects, not raw ids)
      const member = server.members.find(
        (m) => m.userId.toString() === req.user.id
      );
      if (!member) {
        return res.status(403).json({ message: 'Not a member of this server' });
      }
      
      const isOwner = server.ownerId.toString() === req.user.id;
      const isAdmin = member.role === 'admin';
      const canSeePrivate = isOwner || isAdmin;
  
      let channels = await Channel.find({ serverId });
      
      if (!canSeePrivate) {
        channels = channels.filter(ch => !ch.isPrivate);
      }

      res.json(channels);
    } catch (err) {
      console.error(err.message);
      res.status(500).send('Server error');
    }
};

exports.deleteChannel = async (req, res) => {
  const { serverId, channelId } = req.params;

  try {
    const server = await Server.findById(serverId);
    if (!server) {
       return res.status(404).json({ message: 'Server not found' });
    }

    const member = server.members.find(m => m.userId.toString() === req.user.id);
    const isOwner = server.ownerId.toString() === req.user.id;
    const canManageChannels =
      isOwner || (member && member.role === 'admin');
    if (!canManageChannels) {
      return res
        .status(403)
        .json({ message: 'Not authorized to delete channels (admin only)' });
    }

    await Channel.findByIdAndDelete(channelId);
    
    // Remove from server channels array
    server.channels = server.channels.filter(ch => ch.toString() !== channelId);
    await server.save();

    res.json({ message: 'Channel deleted successfully' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.updateChannel = async (req, res) => {
  const { serverId, channelId } = req.params;
  const { channelName, isPrivate } = req.body;

  try {
    const server = await Server.findById(serverId);
    if (!server) {
       return res.status(404).json({ message: 'Server not found' });
    }

    const member = server.members.find(m => m.userId.toString() === req.user.id);
    const isOwner = server.ownerId.toString() === req.user.id;
    const canManageChannels = isOwner || (member && member.role === 'admin');
    
    if (!canManageChannels) {
      return res.status(403).json({ message: 'Not authorized to edit channels (admin only)' });
    }

    const updateData = {};
    if (channelName !== undefined) updateData.channelName = channelName;
    if (isPrivate !== undefined) updateData.isPrivate = isPrivate;

    const channel = await Channel.findByIdAndUpdate(
      channelId,
      { $set: updateData },
      { new: true }
    );

    if (!channel) {
      return res.status(404).json({ message: 'Channel not found' });
    }

    res.json(channel);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};
