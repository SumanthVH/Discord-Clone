import { io } from 'socket.io-client';
import { useStore } from '../store';

let socket;

export const initiateSocketConnection = () => {
  socket = io('http://localhost:5000', {
    // We could pass an auth token here if we implement middleware on the backend socket
  });

  socket.on('connect', () => {
    console.log('Connected to socket server:', socket.id);
    useStore.getState().setSocket(socket);
  });

  socket.on('disconnect', () => {
    console.log('Disconnected from socket server');
    useStore.getState().setSocket(null);
  });
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
  }
};

export const getSocket = () => {
  return socket;
}
