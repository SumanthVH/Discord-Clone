const Server = require('../models/Server');
const Channel = require('../models/Channel');

exports.createServer = async (req, res) => {
  const { serverName } = req.body;

  try {
    const inviteCode = Math.random().toString(36).substring(2, 8); // simple 6 char string
    
    const server = new Server({
      serverName,
      ownerId: req.user.id,
      inviteCode,
      members: [{ userId: req.user.id, role: 'admin' }],
    });

    await server.save();

    // Create a default 'general' channel
    const defaultChannel = new Channel({
      serverId: server._id,
      channelName: 'general',
      type: 'text',
    });

    await defaultChannel.save();

    server.channels.push(defaultChannel._id);
    await server.save();

    res.json(server);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.getServers = async (req, res) => {
  try {
    // Get all servers where the user is a member
    const servers = await Server.find({ "members.userId": req.user.id }).populate('channels');
    res.json(servers);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.joinServerByInvite = async (req, res) => {
  const { inviteCode } = req.params;

  try {
    const server = await Server.findOne({ inviteCode });

    if (!server) {
      return res.status(404).json({ message: 'Invalid invite link' });
    }

    const isMember = server.members.some(m => m.userId.toString() === req.user.id);
    
    if (isMember) {
      return res.status(400).json({ message: 'User already in server' });
    }

    server.members.push({ userId: req.user.id, role: 'member' });
    await server.save();

    res.json(server);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};
