import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../store';
import { Hash, Plus, MessageSquare, Settings, Mic, Headphones, LogOut, Volume2, Trash2, User as UserIcon, Bell, Lock } from 'lucide-react';
import api from '../api/axios';
import { initiateSocketConnection, disconnectSocket, getSocket } from '../api/socket';
import VoiceRoom from '../components/VoiceRoom';

const Dashboard = () => {
  const { user, logout } = useStore();
  
  // Data State
  const [servers, setServers] = useState([]);
  const [activeServer, setActiveServer] = useState(null); // null means DM mode
  
  const [channels, setChannels] = useState([]);
  const [activeChannel, setActiveChannel] = useState(null);
  
  const [allUsers, setAllUsers] = useState([]);
  const [activeDMUser, setActiveDMUser] = useState(null);

  const [messages, setMessages] = useState([]);
  const [newMessageText, setNewMessageText] = useState('');
  
  // Notifications state
  const [unreadServers, setUnreadServers] = useState([]);
  const [unreadDMs, setUnreadDMs] = useState([]);

  const messagesEndRef = useRef(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState('text'); // text, voice, join, new_server, edit_channel
  const [newChannelName, setNewChannelName] = useState('');
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [newServerName, setNewServerName] = useState('');
  const [editChannelData, setEditChannelData] = useState(null);
  const [editChannelName, setEditChannelName] = useState('');
  const [editChannelSubTab, setEditChannelSubTab] = useState('overview'); // overview, permissions
  const [editChannelIsPrivate, setEditChannelIsPrivate] = useState(false);
  const [newChannelIsPrivate, setNewChannelIsPrivate] = useState(false);

  useEffect(() => {
    initiateSocketConnection();
    
    // Register current user to socket to receive DMs
    const socket = getSocket();
    if (socket && user?._id) {
       socket.emit('registerUser', user._id);
    }

    fetchServers();
    fetchAllUsers();

    return () => {
      disconnectSocket();
    };
  }, [user]);

  // Handle incoming socket messages globally
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    
    const handleNewMessage = (message) => {
      if (activeChannel && message.channelId === activeChannel._id) {
        setMessages((prev) => [...prev, message]);
      } else {
        // Notification for server channel
        if (!unreadServers.includes(message.serverId)) { // if we passed serverId
           setUnreadServers(prev => [...prev, message.channelId]); 
        }
      }
    };

    const handleNewDM = (message) => {
      // If we are currently chatting with this sender
      if (!activeServer && activeDMUser && message.senderId._id === activeDMUser._id) {
        setMessages((prev) => [...prev, message]);
      } else {
        // Add notification
        if (!unreadDMs.includes(message.senderId._id)) {
           setUnreadDMs(prev => [...prev, message.senderId._id]);
        }
      }
    };

    socket.on('newMessage', handleNewMessage);
    socket.on('newDirectMessage', handleNewDM);

    return () => {
      socket.off('newMessage', handleNewMessage);
      socket.off('newDirectMessage', handleNewDM);
    }
  }, [activeChannel, activeDMUser, activeServer, unreadDMs, unreadServers]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const fetchServers = async () => {
    try {
      const res = await api.get('/servers');
      setServers(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchAllUsers = async () => {
    try {
      const res = await api.get('/auth/users');
      setAllUsers(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const loadDMMessages = async (otherUser) => {
    try {
      const res = await api.get(`/dm/${otherUser._id}`);
      setMessages(res.data);
    } catch (err) {
      console.error(err);
    }
  }

  const handleServerClick = async (server) => {
    setActiveServer(server);
    setActiveDMUser(null);
    setUnreadServers(prev => prev.filter(id => id !== server._id)); // clear unread

    try {
      const res = await api.get(`/servers/${server._id}/channels`);
      setChannels(res.data);
      if (res.data.length > 0) {
        handleChannelClick(res.data[0]);
      } else {
        setActiveChannel(null);
        setMessages([]);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDMClick = (targetUser) => {
    setActiveDMUser(targetUser);
    setActiveChannel(null);
    setUnreadDMs(prev => prev.filter(id => id !== targetUser._id));
    loadDMMessages(targetUser);
  };

  const handleChannelClick = async (channel) => {
    setActiveChannel(channel);
    setUnreadServers(prev => prev.filter(id => id !== channel._id)); // clear channel unread badge
    
    if (channel.type === 'text') {
      try {
        const res = await api.get(`/channels/${channel._id}/messages`);
        setMessages(res.data);
        const socket = getSocket();
        if (socket) {
          socket.emit('joinRoom', channel._id);
        }
      } catch (err) {
        console.error(err);
      }
    } else {
      setMessages([]);
    }
  };

  const openCreateServerModal = () => {
    setModalTab('new_server');
    setIsModalOpen(true);
  }

  const handleModalSubmit = async (e) => {
    e.preventDefault();
    try {
      if (modalTab === 'text' || modalTab === 'voice') {
        if (!activeServer || !newChannelName.trim()) return;
        await api.post(`/servers/${activeServer._id}/channels`, { 
          channelName: newChannelName.toLowerCase().replace(/\s+/g, '-'), 
          type: modalTab,
          isPrivate: newChannelIsPrivate
        });
        handleServerClick(activeServer); 
      } 
      else if (modalTab === 'join') {
        if (!inviteCodeInput.trim()) return;
        await api.post(`/servers/join/${inviteCodeInput}`);
        fetchServers();
      }
      else if (modalTab === 'new_server') {
        if (!newServerName.trim()) return;
        await api.post('/servers', { serverName: newServerName });
        fetchServers();
      }
      else if (modalTab === 'edit_channel') {
        if (!editChannelName.trim() || !editChannelData) return;
        await api.put(`/servers/${activeServer._id}/channels/${editChannelData._id}`, {
          channelName: editChannelName.toLowerCase().replace(/\s+/g, '-'),
          isPrivate: editChannelIsPrivate
        });
        handleServerClick(activeServer);
      }
      setIsModalOpen(false);
      setNewChannelName('');
      setInviteCodeInput('');
      setNewServerName('');
    } catch (err) {
      alert(err.response?.data?.message || 'Error executing action');
    }
  };

  const copyInviteLink = () => {
    if (!activeServer) return;
    navigator.clipboard.writeText(activeServer.inviteCode);
    alert(`Invite code copied: ${activeServer.inviteCode}\n(Send this to a friend to paste in the Join Server menu!)`);
  };

  const deleteChannel = async (channelId) => {
    if (!window.confirm("Are you sure you want to delete this channel?")) return;
    try {
      await api.delete(`/servers/${activeServer._id}/channels/${channelId}`);
      setIsModalOpen(false);
      handleServerClick(activeServer);
    } catch (err) {
      alert('Error deleting channel. Are you the owner?');
    }
  }

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!newMessageText.trim()) return;

    try {
      if (activeServer && activeChannel && activeChannel.type === 'text') {
        // Channel Message
        const res = await api.post(`/channels/${activeChannel._id}/messages`, { message: newMessageText });
        const socket = getSocket();
        if (socket) {
          socket.emit('sendMessage', { room: activeChannel._id, message: res.data });
        }
        setMessages((prev) => [...prev, res.data]);
      } else if (!activeServer && activeDMUser) {
        // Direct Message
        const res = await api.post(`/dm/${activeDMUser._id}`, { message: newMessageText });
        const socket = getSocket();
        if (socket) {
          socket.emit('sendDirectMessage', { receiverId: activeDMUser._id, message: res.data });
        }
        setMessages((prev) => [...prev, res.data]);
      }
      setNewMessageText('');
    } catch (err) {
      console.error(err);
    }
  };

  const textChannels = channels.filter(c => c.type === 'text');
  const voiceChannels = channels.filter(c => c.type === 'voice');

  return (
    <div className="flex h-screen bg-[#313338] text-gray-100 font-sans overflow-hidden">
      
      {/* 1. Server Sidebar */}
      <div className="w-[72px] bg-[#1e1f22] flex flex-col items-center py-3 space-y-2 flex-shrink-0 z-20 overflow-y-auto custom-scrollbar">
        {/* Direct Messages Icon */}
        <div 
          onClick={() => { setActiveServer(null); setActiveChannel(null); }}
          className={`w-12 h-12 flex items-center justify-center cursor-pointer transition-all duration-200 ${
             !activeServer ? 'rounded-xl bg-[#5865F2] text-white' : 'rounded-[24px] bg-[#313338] hover:rounded-xl hover:bg-[#5865F2]'
          }`}
        >
          <svg className="w-7 h-7 text-white" fill="currentColor" viewBox="0 0 127.14 96.36">
            <path d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.7,77.7,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1,105.25,105.25,0,0,0,32.19-16.14c2.64-27.38-4.51-51.11-19.32-72.15ZM42.61,65.39c-5.36,0-9.76-4.83-9.76-10.74s4.31-10.74,9.76-10.74,9.81,4.83,9.76,10.74C52.37,60.56,48.06,65.39,42.61,65.39Zm41.87,0c-5.36,0-9.76-4.83-9.76-10.74s4.31-10.74,9.76-10.74,9.81,4.83,9.76,10.74C94.24,60.56,89.93,65.39,84.48,65.39Z"/>
          </svg>
        </div>
        <div className="w-8 h-[2px] bg-[#313338] rounded-full mx-auto" />
        
        {/* Server List */}
        {servers.map(server => (
          <div 
            key={server._id}
            onClick={() => handleServerClick(server)}
            className={`w-12 h-12 flex items-center justify-center font-bold text-lg cursor-pointer transition-all duration-200 relative ${
               activeServer?._id === server._id 
                 ? 'rounded-xl bg-[#5865F2] text-white' 
                 : 'rounded-[24px] bg-[#313338] text-gray-300 hover:rounded-xl hover:bg-[#5865F2]'
            }`}
          >
            {server.serverName.charAt(0).toUpperCase()}
            {unreadServers.includes(server._id) && (
               <div className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full border-4 border-[#1e1f22]" />
            )}
          </div>
        ))}
        
        {/* Create/Join Server Button */}
        <div onClick={openCreateServerModal} className="w-12 h-12 rounded-[24px] bg-[#313338] hover:bg-[#23a559] flex items-center justify-center text-[#23a559] hover:text-white cursor-pointer hover:rounded-xl transition-all duration-200">
          <Plus className="w-6 h-6 transition-transform hover:rotate-90 duration-200" />
        </div>
      </div>

      {/* 2. Channel/DM Sidebar */}
      <div className="w-60 bg-[#2b2d31] flex flex-col flex-shrink-0">
        
        {activeServer ? (
          <>
            <div className="flex flex-col py-3 border-b border-[#1e1f22] px-4 shadow-sm hover:bg-[#35373c] cursor-pointer transition-colors group">
              <span className="font-bold text-[15px] truncate">{activeServer.serverName}</span>
              <span onClick={(e) => { e.stopPropagation(); copyInviteLink(); }} className="text-xs text-[#b5bac1] group-hover:text-white hover:underline mt-0.5 inline-block">
                 Click to copy invite code
              </span>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-2 custom-scrollbar">
              {/* TEXT CHANNELS */}
              <div>
                <div onClick={() => { setModalTab('text'); setIsModalOpen(true); }} className="px-2 pt-2 pb-1 text-[11px] font-bold text-[#b5bac1] uppercase tracking-wider flex items-center justify-between hover:text-[#dbdee1] cursor-pointer group">
                   <span>Text Channels</span>
                   <Plus className="w-4 h-4 opacity-0 group-hover:opacity-100" />
                </div>
                <div className="space-y-0.5">
                  {textChannels.map(channel => (
                     <div 
                       key={channel._id} 
                       onClick={() => handleChannelClick(channel)}
                       className={`flex items-center px-2 py-1.5 rounded group cursor-pointer transition-colors ${activeChannel?._id === channel._id ? 'bg-[#404249] text-white' : 'text-[#949ba4] hover:bg-[#35373c] hover:text-[#dbdee1]'}`}
                     >
                       <Hash className="w-5 h-5 mr-1.5 opacity-60 flex-shrink-0" />
                       <span className="font-medium truncate text-[15px] flex-1">{channel.channelName}</span>
                       <div className="opacity-0 group-hover:opacity-100">
                         {activeServer.ownerId === user?._id && (
                            <Settings 
                              onClick={(e) => { 
                                e.stopPropagation(); 
                                setEditChannelData(channel); 
                                setEditChannelName(channel.channelName); 
                                setEditChannelIsPrivate(channel.isPrivate || false);
                                setEditChannelSubTab('overview');
                                setModalTab('edit_channel'); 
                                setIsModalOpen(true); 
                              }} 
                              className="w-4 h-4 text-[#b5bac1] hover:text-white transition-colors" 
                            />
                         )}
                       </div>
                     </div>
                  ))}
                </div>
              </div>
              {/* VOICE CHANNELS */}
              <div className="mt-4">
                <div onClick={() => { setModalTab('voice'); setIsModalOpen(true); }} className="px-2 pt-2 pb-1 text-[11px] font-bold text-[#b5bac1] uppercase tracking-wider flex items-center justify-between hover:text-[#dbdee1] cursor-pointer group">
                   <span>Voice Channels</span>
                   <Plus className="w-4 h-4 opacity-0 group-hover:opacity-100" />
                </div>
                <div className="space-y-0.5">
                  {voiceChannels.map(channel => (
                     <div 
                       key={channel._id} 
                       onClick={() => handleChannelClick(channel)}
                       className={`flex items-center justify-between px-2 py-1.5 rounded group cursor-pointer transition-colors ${activeChannel?._id === channel._id ? 'bg-[#404249] text-white' : 'text-[#949ba4] hover:bg-[#35373c] hover:text-[#dbdee1]'}`}
                     >
                       <div className="flex items-center truncate">
                         <Volume2 className="w-4 h-4 mr-2 opacity-60 flex-shrink-0" />
                         <span className="font-medium truncate text-[15px]">{channel.channelName}</span>
                       </div>
                       <div className="opacity-0 group-hover:opacity-100 flex-shrink-0 pl-1">
                         {activeServer.ownerId === user?._id && (
                            <Settings 
                              onClick={(e) => { 
                                e.stopPropagation(); 
                                setEditChannelData(channel); 
                                setEditChannelName(channel.channelName); 
                                setEditChannelIsPrivate(channel.isPrivate || false);
                                setEditChannelSubTab('overview');
                                setModalTab('edit_channel'); 
                                setIsModalOpen(true); 
                              }} 
                              className="w-4 h-4 text-[#b5bac1] hover:text-white transition-colors" 
                            />
                         )}
                       </div>
                     </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        ) : (
          /* DIRECT MESSAGES SIDEBAR */
          <>
            <div className="h-12 border-b border-[#1e1f22] flex items-center px-4 shadow-sm transition-colors">
              <span className="font-bold text-[15px] truncate text-[#dbdee1]">Direct Messages</span>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-0.5 custom-scrollbar">
               {allUsers.length === 0 ? <div className="p-2 text-xs text-[#949ba4]">No other users found.</div> : null}
               {allUsers.map(u => (
                  <div 
                    key={u._id}
                    onClick={() => handleDMClick(u)}
                    className={`flex items-center px-2 py-2 rounded group cursor-pointer transition-colors ${activeDMUser?._id === u._id ? 'bg-[#404249] text-white' : 'text-[#949ba4] hover:bg-[#35373c] hover:text-[#dbdee1]'}`}
                  >
                     <div className="w-8 h-8 rounded-full bg-indigo-500 relative flex items-center justify-center mr-3 flex-shrink-0">
                        <span className="text-white text-xs font-bold">{u.username.charAt(0).toUpperCase()}</span>
                        {unreadDMs.includes(u._id) && (
                           <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-[#2b2d31]" />
                        )}
                     </div>
                     <span className="font-medium truncate flex-1">{u.username}</span>
                  </div>
               ))}
            </div>
          </>
        )}

        {/* User Card */}
        <div className="h-[52px] bg-[#232428] px-2 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center space-x-2 py-1 px-1 hover:bg-[#3f4147] rounded cursor-pointer transition-colors overflow-hidden max-w-[130px]">
            <div className="w-8 h-8 rounded-full bg-[#23a559] flex items-center justify-center relative flex-shrink-0">
               <span className="text-white text-xs font-bold">{user?.username?.charAt(0).toUpperCase()}</span>
               <div className="absolute bottom-0 right-0 w-3 h-3 bg-[#23a559] border-2 border-[#232428] rounded-full" />
            </div>
            <div className="flex flex-col truncate pr-1">
              <span className="text-sm font-semibold leading-none text-white truncate">{user?.username}</span>
              <span className="text-[11px] text-[#b5bac1] leading-none mt-1 truncate">Online</span>
            </div>
          </div>
          <div className="flex items-center text-[#b5bac1]">
            <button onClick={logout} className="p-1.5 hover:bg-[#3f4147] hover:text-red-400 rounded transition-colors" title="Log Out">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 3. Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#313338]">
        {/* If NO server and NO DM selected */}
        {!activeServer && !activeDMUser ? (
            <div className="flex-1 flex items-center justify-center flex-col text-[#949ba4]">
               <UserIcon className="w-16 h-16 mb-4 opacity-50" />
               <h2 className="text-xl font-bold text-white mb-2">Friends</h2>
               <p>Select a user from the left to start a Direct Message.</p>
            </div>
        ) : activeServer && !activeChannel ? (
            <div className="flex-1 flex items-center justify-center flex-col text-[#949ba4]">
              <Hash className="w-16 h-16 mb-4 opacity-50" />
              <h2 className="text-xl font-bold text-white mb-2">No Channel Selected</h2>
              <p>Select a channel on the left to start chatting!</p>
            </div>
        ) : activeServer && activeChannel && activeChannel.type === 'voice' ? (
           <VoiceRoom channel={activeChannel} server={activeServer} />
        ) : (
          <>
            {/* Header */}
            <div className="h-12 border-b border-[#1e1f22] flex items-center px-4 flex-shrink-0 shadow-sm">
              {activeDMUser ? (
                 <UserIcon className="w-6 h-6 text-[#80848e] mr-2" />
              ) : (
                 <Hash className="w-6 h-6 text-[#80848e] mr-2" />
              )}
              <h3 className="font-semibold text-white truncate">
                 {activeDMUser ? activeDMUser.username : activeChannel?.channelName}
              </h3>
            </div>

            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.length === 0 ? (
                 <div className="flex flex-col items-center justify-center h-full text-[#949ba4]">
                    <div className="w-[68px] h-[68px] rounded-full bg-[#404249] flex items-center justify-center mb-4">
                       {activeDMUser ? <UserIcon className="w-10 h-10 text-white" /> : <Hash className="w-10 h-10 text-white" />}
                    </div>
                    <h1 className="text-3xl items-center font-bold text-white mb-2">
                       {activeDMUser ? `Conversation started with ${activeDMUser.username}` : `Welcome to #${activeChannel.channelName}!`}
                    </h1>
                 </div>
              ) : (
                messages.map((msg, i) => {
                  const isConsecutive = i > 0 && messages[i-1].senderId?._id === msg.senderId?._id;
                  
                  return (
                    <div key={msg._id} className={`flex group hover:bg-[#2e3035] -mx-4 px-4 py-0.5 transition-colors ${!isConsecutive ? 'mt-4' : ''}`}>
                      {isConsecutive ? (
                         <div className="w-10 flex-shrink-0 mr-4 opacity-0 group-hover:opacity-100 flex justify-end text-[10px] text-[#949ba4] items-center">
                           {new Date(msg.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                         </div>
                      ) : (
                         <div className="w-10 flex-shrink-0 mr-4 cursor-pointer">
                           <div className="w-10 h-10 rounded-full bg-indigo-500 hover:shadow-lg transition-shadow flex items-center justify-center font-bold text-white text-lg">
                              {msg.senderId?.username?.charAt(0).toUpperCase()}
                           </div>
                         </div>
                      )}
                      
                      <div>
                        {!isConsecutive && (
                          <div className="flex items-baseline space-x-2">
                            <span className="font-medium text-white hover:underline cursor-pointer">{msg.senderId?.username}</span>
                            <span className="text-xs text-[#949ba4]">
                              {new Date(msg.createdAt).toLocaleString()}
                            </span>
                          </div>
                        )}
                        <p className="text-[#dbdee1] leading-relaxed break-words whitespace-pre-wrap">{msg.message}</p>
                      </div>
                    </div>
                  )
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Message Input Box */}
            <div className="px-4 pb-6 pt-2 bg-[#313338] flex-shrink-0">
              <form onSubmit={sendMessage} className="bg-[#383a40] rounded-lg p-3 flex items-center">
                <button type="button" className="w-6 h-6 bg-[#b5bac1] hover:bg-[#dbdee1] rounded-full flex items-center justify-center mr-4 transition-colors flex-shrink-0">
                  <Plus className="w-4 h-4 text-[#383a40]" />
                </button>
                <input 
                  type="text"
                  value={newMessageText}
                  onChange={(e) => setNewMessageText(e.target.value)}
                  placeholder={`Message ${activeDMUser ? `@${activeDMUser.username}` : `#${activeChannel?.channelName}`}`} 
                  className="bg-transparent w-full focus:outline-none text-[#dbdee1] placeholder-[#80848e]"
                />
              </form>
            </div>
          </>
        )}
      </div>

      {/* MULTI-PURPOSE MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className={`bg-[#313338] ${modalTab === 'edit_channel' ? 'w-[600px] overflow-hidden' : 'w-[460px]'} rounded p-6 shadow-2xl relative border border-[#1e1f22]`}>
            {modalTab !== 'edit_channel' && (
              <>
                <h2 className="text-xl font-bold text-white mb-2">
                  {modalTab === 'join' || modalTab === 'new_server' ? 'Server Options' : 'Create Channel'}
                </h2>
                <p className="text-sm text-[#b5bac1] mb-6">
                  {modalTab === 'text' || modalTab === 'voice' ? `in ${activeServer?.serverName}` : 'Expand your communities.'}
                </p>
              </>
            )}
            
            <form onSubmit={handleModalSubmit}>
              {/* Add/Join Server Form Data */}
              {(modalTab === 'join' || modalTab === 'new_server') && (
                <div className="mb-6 space-y-3">
                  <div className="flex border border-[#1e1f22] rounded overflow-hidden">
                     <button type="button" onClick={() => setModalTab('new_server')} className={`flex-1 py-2 text-sm font-bold transition-colors ${modalTab === 'new_server' ? 'bg-[#5865F2] text-white' : 'bg-[#2b2d31] text-[#b5bac1] hover:bg-[#404249]'}`}>Create Server</button>
                     <button type="button" onClick={() => setModalTab('join')} className={`flex-1 py-2 text-sm font-bold transition-colors ${modalTab === 'join' ? 'bg-[#5865F2] text-white' : 'bg-[#2b2d31] text-[#b5bac1] hover:bg-[#404249]'}`}>Join Server</button>
                  </div>
                  
                  {modalTab === 'new_server' && (
                     <div className="mt-4">
                       <h3 className="text-xs font-bold text-[#b5bac1] uppercase tracking-wider mb-2">Server Name</h3>
                       <input 
                         type="text" 
                         value={newServerName}
                         onChange={e => setNewServerName(e.target.value)}
                         className="w-full bg-[#1e1f22] text-[#dbdee1] rounded p-2 focus:outline-none" 
                         placeholder="My Awesome Server"
                       />
                     </div>
                  )}

                  {modalTab === 'join' && (
                     <div className="mt-4">
                       <h3 className="text-xs font-bold text-[#b5bac1] uppercase tracking-wider mb-2">Invite Code</h3>
                       <input 
                         type="text" 
                         value={inviteCodeInput}
                         onChange={e => setInviteCodeInput(e.target.value)}
                         className="w-full bg-[#1e1f22] text-[#dbdee1] rounded p-2 focus:outline-none" 
                         placeholder="e.g. x8p1qz"
                       />
                       <p className="text-xs text-[#949ba4] mt-2">Ask a server Admin to click on their server name and give you their 6-digit Invite Code.</p>
                     </div>
                  )}
                </div>
              )}

              {/* Create Channel Form Data */}
              {(modalTab === 'text' || modalTab === 'voice') && (
                <>
                  <div className="mb-6 space-y-3">
                    <h3 className="text-xs font-bold text-[#b5bac1] uppercase tracking-wider">Channel Type</h3>
                    
                    {/* Text Radio */}
                    <label className={`block border ${modalTab === 'text' ? 'border-[#5865F2] bg-[#404249]' : 'border-[#1e1f22] bg-[#2b2d31]'} hover:bg-[#404249] p-3 rounded cursor-pointer transition-colors`}>
                      <div className="flex items-center">
                        <Hash className="w-6 h-6 text-[#949ba4] mr-3" />
                        <div className="flex-1">
                          <div className="font-semibold text-[#dbdee1]">Text Note</div>
                          <div className="text-xs text-[#949ba4]">Send messages, images, GIFs, and opinions.</div>
                        </div>
                        <input type="radio" value="text" checked={modalTab === 'text'} onChange={() => setModalTab('text')} className="hidden" />
                      </div>
                    </label>

                    {/* Voice Radio */}
                    <label className={`block border ${modalTab === 'voice' ? 'border-[#5865F2] bg-[#404249]' : 'border-[#1e1f22] bg-[#2b2d31]'} hover:bg-[#404249] p-3 rounded cursor-pointer transition-colors`}>
                      <div className="flex items-center">
                        <Volume2 className="w-6 h-6 text-[#949ba4] mr-3" />
                        <div className="flex-1">
                          <div className="font-semibold text-[#dbdee1]">Voice Room</div>
                          <div className="text-xs text-[#949ba4]">Hang out together with voice, video, and screen share.</div>
                        </div>
                        <input type="radio" value="voice" checked={modalTab === 'voice'} onChange={() => setModalTab('voice')} className="hidden" />
                      </div>
                    </label>
                  </div>
                  <div className="mb-8">
                     <h3 className="text-xs font-bold text-[#b5bac1] uppercase tracking-wider mb-2">Channel Name</h3>
                     <div className="relative mb-6">
                       <Hash className="absolute left-3 top-3 w-4 h-4 text-[#949ba4]" />
                       <input 
                         type="text" 
                         value={newChannelName}
                         onChange={e => setNewChannelName(e.target.value)}
                         className="w-full bg-[#1e1f22] text-[#dbdee1] rounded p-2 pl-9 focus:outline-none" 
                         placeholder="new-channel"
                       />
                     </div>
                     <div className="flex items-center justify-between bg-[#2b2d31] p-3 rounded border border-[#1e1f22]">
                        <div className="flex items-center">
                           <Lock className="w-5 h-5 text-[#949ba4] mr-3" />
                           <div>
                              <div className="font-semibold text-[#dbdee1]">Private Channel</div>
                              <div className="text-[11px] text-[#949ba4]">Only selected members and roles will be able to view this channel.</div>
                           </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer">
                           <input type="checkbox" className="sr-only peer" checked={newChannelIsPrivate} onChange={e => setNewChannelIsPrivate(e.target.checked)} />
                           <div className="w-10 h-6 bg-[#80848e] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#23a559]"></div>
                        </label>
                     </div>
                  </div>
                </>
              )}

              {modalTab === 'edit_channel' && (
                <div className="flex -m-6 h-[400px]">
                  {/* Sidebar */}
                  <div className="w-[180px] bg-[#2b2d31] p-4 flex flex-col space-y-1">
                    <button type="button" onClick={() => setEditChannelSubTab('overview')} className={`text-left px-3 py-1.5 rounded text-sm font-medium transition-colors ${editChannelSubTab === 'overview' ? 'bg-[#404249] text-white' : 'text-[#b5bac1] hover:bg-[#35373c] hover:text-[#dbdee1]'}`}>Overview</button>
                    <button type="button" onClick={() => setEditChannelSubTab('permissions')} className={`text-left px-3 py-1.5 rounded text-sm font-medium transition-colors ${editChannelSubTab === 'permissions' ? 'bg-[#404249] text-white' : 'text-[#b5bac1] hover:bg-[#35373c] hover:text-[#dbdee1]'}`}>Permissions</button>
                    <div className="flex-1" />
                    <div className="w-full h-[1px] bg-[#1e1f22] my-2" />
                    <button type="button" onClick={() => deleteChannel(editChannelData._id)} className="text-left px-3 py-1.5 rounded text-sm font-medium text-red-400 hover:bg-[#35373c] hover:text-red-500 transition-colors">
                      Delete Channel
                    </button>
                  </div>
                  {/* Content */}
                  <div className="flex-1 p-6 bg-[#313338] flex flex-col">
                    <h2 className="text-xl font-bold text-white mb-6">
                      {editChannelSubTab === 'overview' ? 'Overview' : 'Permissions'}
                    </h2>
                    
                    <div className="flex-1">
                      {editChannelSubTab === 'overview' && (
                        <div>
                           <h3 className="text-xs font-bold text-[#b5bac1] uppercase tracking-wider mb-2">Channel Name</h3>
                           <div className="relative">
                             <Hash className="absolute left-3 top-3 w-4 h-4 text-[#949ba4]" />
                             <input 
                               type="text" 
                               value={editChannelName}
                               onChange={e => setEditChannelName(e.target.value)}
                               className="w-full bg-[#1e1f22] text-[#dbdee1] rounded p-2 pl-9 focus:outline-none" 
                               placeholder="channel-name"
                             />
                           </div>
                        </div>
                      )}
                      
                      {editChannelSubTab === 'permissions' && (
                        <div>
                           <div className="flex items-center justify-between bg-[#2b2d31] p-4 rounded border border-[#1e1f22]">
                              <div className="flex items-center pr-4">
                                 <Lock className="w-5 h-5 text-[#949ba4] mr-3 flex-shrink-0" />
                                 <div>
                                    <div className="font-semibold text-[#dbdee1] text-sm">Private Channel</div>
                                    <div className="text-[11px] text-[#949ba4] mt-1 leading-tight">By making a channel private, only the Server Owner and Admins can view and join it.</div>
                                 </div>
                              </div>
                              <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
                                 <input type="checkbox" className="sr-only peer" checked={editChannelIsPrivate} onChange={e => setEditChannelIsPrivate(e.target.checked)} />
                                 <div className="w-10 h-6 bg-[#80848e] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#23a559]"></div>
                              </label>
                           </div>
                        </div>
                      )}
                    </div>
                    
                    {/* Action Bar */}
                    <div className="flex justify-end space-x-4 pt-4 mt-4 border-t border-[#1e1f22]">
                       <button type="button" onClick={() => setIsModalOpen(false)} className="text-white hover:underline text-sm font-medium">Cancel</button>
                       <button type="submit" className="bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-50 text-white px-4 py-2 rounded text-sm font-medium transition-colors">
                          Save Changes
                       </button>
                    </div>
                  </div>
                </div>
              )}

              {modalTab !== 'edit_channel' && (
                <div className="flex justify-end space-x-4 bg-[#2b2d31] -mx-6 -mb-6 p-4 rounded-b">
                   <button type="button" onClick={() => setIsModalOpen(false)} className="text-white hover:underline text-sm font-medium">Cancel</button>
                   <button type="submit" className="bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-50 text-white px-4 py-2 rounded text-sm font-medium transition-colors">
                      {(modalTab === 'join') ? 'Join Server' : (modalTab === 'new_server') ? 'Create Server' : 'Create Channel'}
                   </button>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default Dashboard;
