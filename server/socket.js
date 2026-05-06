const { Server } = require('socket.io');

const initSocket = (server) => {
  const io = new Server(server, {
    cors: {
      origin: '*', 
      methods: ['GET', 'POST'],
    },
  });

  // Track socket state to handle disconnects in voice rooms
  const socketState = new Map();

  io.on('connection', (socket) => {
    // When user logs in, they join a private room with their own ID
    socket.on('registerUser', (userId) => {
       socket.join(userId);
       socketState.set(socket.id, { ...socketState.get(socket.id), userId });
    });

    // Join a specific room (e.g. server or channel)
    socket.on('joinRoom', (room) => {
      socket.join(room);
    });

    // Handle channel messages
    socket.on('sendMessage', (data) => {
      io.to(data.room).emit('newMessage', data.message);
    });
    
    // Handle typing indicator
    socket.on('typing', (data) => {
      socket.to(data.room).emit('typing', data);
    });

    // Handle Direct Messages
    socket.on('sendDirectMessage', (data) => {
      // data: { receiverId, message }
      io.to(data.receiverId).emit('newDirectMessage', data.message);
    });

    // === WebRTC Voice Signaling ===
    socket.on('join-voice', (data) => {
      // data: { roomId, user: { _id, username } }
      socket.join(data.roomId);
      socketState.set(socket.id, { ...socketState.get(socket.id), voiceRoomId: data.roomId });
      socket.to(data.roomId).emit('user-joined-voice', data.user);
    });

    socket.on('leave-voice', (data) => {
      // data: { roomId, userId }
      socket.leave(data.roomId);
      const state = socketState.get(socket.id) || {};
      delete state.voiceRoomId;
      socketState.set(socket.id, state);
      socket.to(data.roomId).emit('user-left-voice', data.userId);
    });

    socket.on('webrtc-offer', (data) => {
      // data: { targetUserId, callerId, offer, callerUsername }
      io.to(data.targetUserId).emit('webrtc-offer', data);
    });

    socket.on('webrtc-answer', (data) => {
      // data: { targetUserId, answererId, answer }
      io.to(data.targetUserId).emit('webrtc-answer', data);
    });

    socket.on('webrtc-ice-candidate', (data) => {
      // data: { targetUserId, senderId, candidate }
      io.to(data.targetUserId).emit('webrtc-ice-candidate', data);
    });

    socket.on('disconnect', () => {
      const state = socketState.get(socket.id);
      if (state && state.voiceRoomId && state.userId) {
        socket.to(state.voiceRoomId).emit('user-left-voice', state.userId);
      }
      socketState.delete(socket.id);
    });
  });

  return io;
};

module.exports = initSocket;
