import axios from 'axios';
import { useStore } from '../store';

const api = axios.create({
  baseURL: 'http://localhost:5000/api', // Backend server URL
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = useStore.getState().token;
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export default api;
