import { create } from 'zustand';

export const useStore = create((set) => ({
  user: null,
  token: localStorage.getItem('token') || null,
  activeServer: null,
  activeChannel: null,
  socket: null,

  setUser: (user, token) => {
    localStorage.setItem('token', token);
    set({ user, token });
  },
  
  logout: () => {
    localStorage.removeItem('token');
    set({ user: null, token: null, activeServer: null, activeChannel: null });
  },

  setActiveServer: (server) => set({ activeServer: server }),
  setActiveChannel: (channel) => set({ activeChannel: channel }),
  setSocket: (socket) => set({ socket }),
}));
