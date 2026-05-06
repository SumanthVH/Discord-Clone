import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { getSocket } from '../api/socket';
import { Mic, MicOff, PhoneOff, Volume2 } from 'lucide-react';

const rtcConfig = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

const VoiceRoom = ({ channel, server }) => {
  const { user } = useStore();
  const [localStream, setLocalStream] = useState(null);
  const [peers, setPeers] = useState({}); // userId -> { stream, username }
  const [micMuted, setMicMuted] = useState(false);
  const [error, setError] = useState('');

  // Refs for state accessed inside callbacks
  const localStreamRef = useRef(null);
  const peersRef = useRef({}); // userId -> RTCPeerConnection

  // To track audio elements and attach streams
  const audioRefs = useRef({}); 

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !channel) return;

    let mounted = true;

    // 1. Get Microphone Access
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError("WebRTC or Microphone is not supported in this browser/context.");
      return;
    }

    navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      .then((stream) => {
        if (!mounted) return;
        setLocalStream(stream);
        localStreamRef.current = stream;

        // Emit that we joined
        socket.emit('join-voice', { 
          roomId: channel._id, 
          user: { _id: user?._id, username: user?.username || 'User' } 
        });
      })
      .catch((err) => {
        console.error("Error accessing microphone:", err);
        setError("Microphone access denied or not available.");
      });

    // Helper: Create Peer Connection
    const createPeerConnection = (targetUserId, targetUsername) => {
      const pc = new RTCPeerConnection(rtcConfig);
      
      // Add local tracks to pc
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(track => {
          pc.addTrack(track, localStreamRef.current);
        });
      }

      // Handle ICE candidates
      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socket.emit('webrtc-ice-candidate', {
            targetUserId,
            senderId: user._id,
            candidate: event.candidate
          });
        }
      };

      // Handle incoming streams
      pc.ontrack = (event) => {
        const remoteStream = event.streams[0];
        setPeers(prev => ({
          ...prev,
          [targetUserId]: { stream: remoteStream, username: targetUsername }
        }));
      };

      peersRef.current[targetUserId] = pc;
      return pc;
    };

    // 2. Set up Socket Listeners
    
    // Someone else joined -> we create the offer
    const handleUserJoined = async (joinedUser) => {
      if (joinedUser._id === user._id) return;
      
      const pc = createPeerConnection(joinedUser._id, joinedUser.username);
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket.emit('webrtc-offer', {
          targetUserId: joinedUser._id,
          callerId: user._id,
          callerUsername: user.username,
          offer
        });
      } catch (err) {
        console.error("Error creating offer:", err);
      }
    };

    // We received an offer -> we create the answer
    const handleOffer = async ({ callerId, callerUsername, offer }) => {
      const pc = createPeerConnection(callerId, callerUsername);
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('webrtc-answer', {
          targetUserId: callerId,
          answererId: user._id,
          answer
        });
      } catch (err) {
        console.error("Error handling offer:", err);
      }
    };

    // We received an answer -> we set it as remote description
    const handleAnswer = async ({ answererId, answer }) => {
      const pc = peersRef.current[answererId];
      if (pc) {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(answer));
        } catch (err) {
          console.error("Error setting remote description from answer:", err);
        }
      }
    };

    // We received an ICE candidate -> we add it
    const handleIceCandidate = async ({ senderId, candidate }) => {
      const pc = peersRef.current[senderId];
      if (pc) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (err) {
          console.error("Error adding ice candidate:", err);
        }
      }
    };

    // A user left -> we close the connection and remove them from state
    const handleUserLeft = (leftUserId) => {
      const pc = peersRef.current[leftUserId];
      if (pc) {
        pc.close();
        delete peersRef.current[leftUserId];
      }
      setPeers(prev => {
        const newPeers = { ...prev };
        delete newPeers[leftUserId];
        return newPeers;
      });
    };

    socket.on('user-joined-voice', handleUserJoined);
    socket.on('webrtc-offer', handleOffer);
    socket.on('webrtc-answer', handleAnswer);
    socket.on('webrtc-ice-candidate', handleIceCandidate);
    socket.on('user-left-voice', handleUserLeft);

    // 3. Cleanup on unmount
    return () => {
      mounted = false;
      socket.emit('leave-voice', { roomId: channel._id, userId: user._id });
      
      socket.off('user-joined-voice', handleUserJoined);
      socket.off('webrtc-offer', handleOffer);
      socket.off('webrtc-answer', handleAnswer);
      socket.off('webrtc-ice-candidate', handleIceCandidate);
      socket.off('user-left-voice', handleUserLeft);

      // Close all peer connections
      Object.values(peersRef.current).forEach(pc => pc.close());
      peersRef.current = {};

      // Stop local microphone
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, [channel, user]);

  // Handle attaching remote streams to audio elements when 'peers' state changes
  useEffect(() => {
    Object.entries(peers).forEach(([userId, peerData]) => {
      const audioEl = audioRefs.current[userId];
      if (audioEl && audioEl.srcObject !== peerData.stream) {
        audioEl.srcObject = peerData.stream;
      }
    });
  }, [peers]);

  const toggleMute = () => {
    if (localStream) {
      const audioTracks = localStream.getAudioTracks();
      if (audioTracks.length > 0) {
        audioTracks.forEach(track => {
          track.enabled = !track.enabled;
        });
        setMicMuted(!audioTracks[0].enabled);
      }
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#313338]">
      {/* Header */}
      <div className="h-12 border-b border-[#1e1f22] flex items-center px-4 flex-shrink-0 shadow-sm">
        <Volume2 className="w-6 h-6 text-[#80848e] mr-2" />
        <h3 className="font-semibold text-white truncate">{channel?.channelName}</h3>
      </div>

      <div className="flex-1 p-6 overflow-y-auto">
        {error ? (
          <div className="text-red-400 bg-red-400/10 p-4 rounded-lg text-center">
            {error}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            
            {/* Local User Tile */}
            <div className="bg-[#2b2d31] rounded-xl overflow-hidden shadow-lg aspect-square flex flex-col relative border-2 border-transparent">
              <div className="flex-1 flex items-center justify-center relative">
                 <div className="w-24 h-24 rounded-full bg-[#5865F2] flex items-center justify-center text-4xl font-bold text-white shadow-md">
                    {user?.username?.charAt(0)?.toUpperCase() || 'U'}
                 </div>
                 {micMuted && (
                   <div className="absolute top-3 right-3 bg-[#1e1f22] rounded-full p-1.5">
                     <MicOff className="w-5 h-5 text-red-500" />
                   </div>
                 )}
              </div>
              <div className="bg-[#1e1f22]/80 px-4 py-2 absolute bottom-0 left-0 right-0 flex items-center">
                 <span className="font-semibold text-white truncate text-sm">{user?.username} (You)</span>
              </div>
            </div>

            {/* Remote Peer Tiles */}
            {Object.entries(peers).map(([userId, peerData]) => (
              <div key={userId} className="bg-[#2b2d31] rounded-xl overflow-hidden shadow-lg aspect-square flex flex-col relative border-2 border-transparent">
                <div className="flex-1 flex items-center justify-center relative">
                   <div className="w-24 h-24 rounded-full bg-indigo-500 flex items-center justify-center text-4xl font-bold text-white shadow-md">
                      {peerData.username?.charAt(0)?.toUpperCase() || 'U'}
                   </div>
                </div>
                <div className="bg-[#1e1f22]/80 px-4 py-2 absolute bottom-0 left-0 right-0 flex items-center">
                   <span className="font-semibold text-white truncate text-sm">{peerData.username}</span>
                </div>
                {/* Hidden audio element to play remote stream */}
                <audio 
                  ref={el => audioRefs.current[userId] = el}
                  autoPlay
                  playsInline
                />
              </div>
            ))}

          </div>
        )}
      </div>

      {/* Voice Controls */}
      <div className="px-4 py-4 bg-[#2b2d31] flex items-center justify-center space-x-4 flex-shrink-0">
        <button 
          onClick={toggleMute}
          className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${micMuted ? 'bg-[#1e1f22] text-red-500' : 'bg-[#1e1f22] text-[#dbdee1] hover:bg-[#3f4147]'}`}
          title={micMuted ? "Unmute" : "Mute"}
        >
          {micMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        </button>
        <button 
          onClick={() => {
            // Re-trigger re-rendering with another channel or null to leave
            // In Dashboard, we just unmount this component, so this could call a prop
            // But we don't have a prop to leave channel yet, so it just serves as a visual button
          }}
          className="w-12 h-12 bg-red-500 hover:bg-red-600 rounded-full flex items-center justify-center text-white transition-colors cursor-not-allowed opacity-50"
          title="Disconnect (Select another channel to leave)"
          disabled
        >
          <PhoneOff className="w-5 h-5" />
        </button>
      </div>

    </div>
  );
};

export default VoiceRoom;
