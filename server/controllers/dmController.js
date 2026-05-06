const DirectMessage = require('../models/DirectMessage');

exports.getDirectMessages = async (req, res) => {
  const { otherUserId } = req.params;

  try {
    const messages = await DirectMessage.find({
      $or: [
        { senderId: req.user.id, receiverId: otherUserId },
        { senderId: otherUserId, receiverId: req.user.id }
      ]
    }).populate('senderId', 'username avatar').sort({ createdAt: 1 });
    
    res.json(messages);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};

exports.sendDirectMessage = async (req, res) => {
  const { otherUserId } = req.params;
  const { message } = req.body;

  try {
    const newMsg = new DirectMessage({
      senderId: req.user.id,
      receiverId: otherUserId,
      message
    });

    const savedMsg = await newMsg.save();
    await savedMsg.populate('senderId', 'username avatar');
    
    res.json(savedMsg);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
};
