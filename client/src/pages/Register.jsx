import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { useStore } from '../store';

const Register = () => {
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  
  const navigate = useNavigate();
  const setUser = useStore((state) => state.setUser);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    try {
      const response = await api.post('/auth/register', {
        username,
        email,
        password
      });

      const { token, user } = response.data;
      
      // Save global state (Zustand will also save token to localStorage)
      setUser(user, token);
      
      // Navigate to chat
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    }
  };

  return (
    <div className="flex h-screen items-center justify-center bg-[#313338] bg-cover bg-center" style={{ backgroundImage: "url('https://source.unsplash.com/1600x900/?milkyway,space')" }}>
      <div className="w-full max-w-[480px] p-8 rounded-md bg-[#313338] shadow-2xl">
        <div className="flex justify-center mb-6">
          <svg className="w-12 h-12 text-white" fill="currentColor" viewBox="0 0 127.14 96.36">
            <path d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.7,77.7,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1,105.25,105.25,0,0,0,32.19-16.14c2.64-27.38-4.51-51.11-19.32-72.15ZM42.61,65.39c-5.36,0-9.76-4.83-9.76-10.74s4.31-10.74,9.76-10.74,9.81,4.83,9.76,10.74C52.37,60.56,48.06,65.39,42.61,65.39Zm41.87,0c-5.36,0-9.76-4.83-9.76-10.74s4.31-10.74,9.76-10.74,9.81,4.83,9.76,10.74C94.24,60.56,89.93,65.39,84.48,65.39Z"/>
          </svg>
        </div>
        <h2 className="text-center text-2xl font-bold text-white mb-6">Create an account</h2>
        
        {error && <div className="bg-red-500/20 border border-red-500 p-3 rounded mb-4 text-red-500 text-sm font-medium text-center">{error}</div>}
        
        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="block text-xs font-bold text-[#b5bac1] uppercase mb-1">Email</label>
            <input 
              type="email" 
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-[#1e1f22] text-white rounded p-2.5 focus:outline-none focus:ring-1 focus:ring-indigo-500" 
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#b5bac1] uppercase mb-1">Username</label>
            <input 
              type="text" 
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full bg-[#1e1f22] text-white rounded p-2.5 focus:outline-none focus:ring-1 focus:ring-indigo-500" 
            />
          </div>
          <div>
             <label className="block text-xs font-bold text-[#b5bac1] uppercase mb-1">Password</label>
             <input 
               type="password" 
               required
               value={password}
               onChange={(e) => setPassword(e.target.value)}
               className="w-full bg-[#1e1f22] text-white rounded p-2.5 focus:outline-none focus:ring-1 focus:ring-indigo-500" 
             />
          </div>
          <button type="submit" className="w-full py-2.5 mt-2 text-white font-medium bg-[#5865F2] hover:bg-[#4752C4] rounded transition-colors">Continue</button>
        </form>
        <p className="text-sm text-[#949ba4] mt-4">
          <Link to="/login" className="text-[#00a8fc] hover:underline">Already have an account?</Link>
        </p>
      </div>
    </div>
  );
};

export default Register;
