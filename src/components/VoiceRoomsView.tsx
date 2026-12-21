import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Crown,
  Lock,
  Mic,
  MicOff,
  PhoneOff,
  Plus,
  Radio,
  Unlock,
  Volume2,
  X,
} from 'lucide-react';
import type { Socket } from 'socket.io-client';
import { apiFetch } from '../lib/api';
import type { UserProfile, VoiceRoomItem } from '../shared/types';
import { Avatar } from './Avatar';

interface VoiceRoomsViewProps {
  user: UserProfile;
  socket: Socket | null;
}

export function VoiceRoomsView({ user, socket }: VoiceRoomsViewProps) {
  const [rooms, setRooms] = useState<VoiceRoomItem[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<number | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [micStatus, setMicStatus] = useState<'idle' | 'active' | 'fallback'>('idle');
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('AI & Robotics');
  const [isPublic, setIsPublic] = useState(true);

  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  const loadRooms = async () => {
    const res = await apiFetch<{ rooms: VoiceRoomItem[] }>('/api/voice-rooms');
    setRooms(res.rooms);
  };

  useEffect(() => {
    loadRooms();
  }, []);

  useEffect(() => {
    if (!socket) {
      const timer = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          loadRooms().catch(() => {});
        }
      }, 15000);
      return () => window.clearInterval(timer);
    }
    const onUpdated = () => loadRooms();
    socket.on('voice:rooms-updated', onUpdated);
    return () => {
      socket.off('voice:rooms-updated', onUpdated);
    };
  }, [socket]);

  const cleanupWebRTC = () => {
    for (const pc of peersRef.current.values()) {
      pc.close();
    }
    peersRef.current.clear();
    for (const el of audioElsRef.current.values()) {
      el.srcObject = null;
      el.remove();
    }
    audioElsRef.current.clear();
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    setMicStatus('idle');
  };

  const createPeerConnection = (remoteSocketId: string, roomId: number, initiator: boolean) => {
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });
    }
    pc.onicecandidate = (e) => {
      if (e.candidate && socket) {
        socket.emit('voice:signal', {
          targetSocketId: remoteSocketId,
          roomId,
          signal: { candidate: e.candidate },
        });
      }
    };
    pc.ontrack = (e) => {
      let audio = audioElsRef.current.get(remoteSocketId);
      if (!audio) {
        audio = new Audio();
        audio.autoplay = true;
        audioElsRef.current.set(remoteSocketId, audio);
      }
      audio.srcObject = e.streams[0];
    };
    peersRef.current.set(remoteSocketId, pc);

    if (initiator && socket) {
      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .then(() => {
          socket.emit('voice:signal', {
            targetSocketId: remoteSocketId,
            roomId,
            signal: { sdp: pc.localDescription },
          });
        })
        .catch(() => {});
    }
    return pc;
  };

  useEffect(() => {
    if (!socket || !activeRoomId) return;

    const onExistingPeers = async (payload: {
      roomId: number;
      peers: Array<{ userId: number; socketId: string }>;
    }) => {
      if (payload.roomId !== activeRoomId) return;
      for (const peer of payload.peers) {
        createPeerConnection(peer.socketId, activeRoomId, true);
      }
    };

    const onSignal = async (payload: {
      fromSocketId: string;
      roomId: number;
      signal: { sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };
    }) => {
      if (payload.roomId !== activeRoomId) return;
      let pc = peersRef.current.get(payload.fromSocketId);
      if (!pc) {
        pc = createPeerConnection(payload.fromSocketId, activeRoomId, false);
      }
      if (payload.signal.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription(payload.signal.sdp));
        if (payload.signal.sdp.type === 'offer') {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit('voice:signal', {
            targetSocketId: payload.fromSocketId,
            roomId: activeRoomId,
            signal: { sdp: pc.localDescription },
          });
        }
      } else if (payload.signal.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(payload.signal.candidate));
      }
    };

    const onPeerLeft = (payload: { socketId: string }) => {
      const pc = peersRef.current.get(payload.socketId);
      if (pc) pc.close();
      peersRef.current.delete(payload.socketId);
      audioElsRef.current.get(payload.socketId)?.remove();
      audioElsRef.current.delete(payload.socketId);
    };

    socket.on('voice:existing-peers', onExistingPeers);
    socket.on('voice:signal', onSignal);
    socket.on('voice:peer-left', onPeerLeft);
    return () => {
      socket.off('voice:existing-peers', onExistingPeers);
      socket.off('voice:signal', onSignal);
      socket.off('voice:peer-left', onPeerLeft);
    };
  }, [socket, activeRoomId]);

  useEffect(() => {
    return () => cleanupWebRTC();
  }, []);

  const joinRoom = async (roomId: number) => {
    if (activeRoomId && activeRoomId !== roomId) {
      await leaveRoom();
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStreamRef.current = stream;
      setMicStatus('active');
    } catch {
      setMicStatus('fallback');
    }

    await apiFetch(`/api/voice-rooms/${roomId}/join`, { method: 'POST' });
    setActiveRoomId(roomId);
    setIsMuted(false);
    socket?.emit('voice:join-room', roomId);
    await loadRooms();
  };

  const leaveRoom = async () => {
    if (!activeRoomId) return;
    socket?.emit('voice:leave-room', activeRoomId);
    await apiFetch(`/api/voice-rooms/${activeRoomId}/leave`, { method: 'POST' });
    cleanupWebRTC();
    setActiveRoomId(null);
    await loadRooms();
  };

  const toggleMute = async (targetUserId = user.userId, nextMute = !isMuted) => {
    if (!activeRoomId) return;
    if (targetUserId === user.userId) {
      setIsMuted(nextMute);
      if (localStreamRef.current) {
        localStreamRef.current.getAudioTracks().forEach((t) => {
          t.enabled = !nextMute;
        });
      }
    }
    await apiFetch(`/api/voice-rooms/${activeRoomId}/mute`, {
      method: 'POST',
      body: JSON.stringify({ targetUserId, isMuted: nextMute }),
    });
    await loadRooms();
  };

  const handleCreateRoom = async (e: FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ roomId: number }>('/api/voice-rooms', {
      method: 'POST',
      body: JSON.stringify({ title, topic, isPublic }),
    });
    setTitle('');
    setShowCreate(false);
    await joinRoom(res.roomId);
  };

  const activeRoom = rooms.find((r) => r.id === activeRoomId) || null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-[#F8FAFC] flex items-center gap-2.5">
            <Radio className="w-6 h-6 text-[#F59E08]" />
            <span>Voice Rooms</span>
          </h1>
          <p className="text-sm text-[#B8ABA0] mt-0.5">
            Peer-to-peer WebRTC audio rooms for study syncs, design critiques, and team standups.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F59E08] hover:bg-[#FF6B00] text-[#140D07] font-semibold text-xs self-start md:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Create Audio Room</span>
        </button>
      </div>

      {/* Active Audio Room Dock */}
      {activeRoom && (
        <div className="rounded-2xl p-5 bg-gradient-to-r from-[#1C1F28] to-[#161920] border border-[#F59E08]/35 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-[#F59E08] font-medium">
                Connected · {activeRoom.topic}{' '}
                {micStatus === 'fallback' && '(Listener mode — microphone unavailable)'}
              </div>
              <h2 className="font-display font-bold text-lg text-[#F8FAFC]">{activeRoom.title}</h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleMute(user.userId, !isMuted)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold ${
                  isMuted
                    ? 'bg-[#F59E08]/20 text-[#F59E08] border border-[#F59E08]/40'
                    : 'bg-[#F59E08] text-[#140D07]'
                }`}
              >
                {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{isMuted ? 'Unmute' : 'Mute Mic'}</span>
              </button>
              <button
                type="button"
                onClick={leaveRoom}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EF4444]/20 border border-[#EF4444]/40 text-[#FCA5A5] text-xs font-semibold"
              >
                <PhoneOff className="w-4 h-4" />
                <span>Leave Room</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {activeRoom.participants.map((p) => {
              const canModerate =
                (activeRoom.hostId === user.userId || user.role !== 'student') &&
                p.userId !== user.userId;
              return (
                <div
                  key={p.userId}
                  className="p-3 rounded-xl bg-[#15100C]/85 border border-white/[0.1] flex flex-col items-center text-center gap-2"
                >
                  <Avatar src={p.avatarUrl} name={p.fullName} size="md" />
                  <div className="text-xs font-semibold text-[#F8FAFC] truncate w-full">
                    {p.fullName}
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-[#B8ABA0]">
                    {p.isHost && <Crown className="w-3 h-3 text-[#F59E08]" />}
                    {p.isMuted ? (
                      <MicOff className="w-3 h-3 text-[#F87171]" />
                    ) : (
                      <Volume2 className="w-3 h-3 text-[#F59E08]" />
                    )}
                    <span>{p.isMuted ? 'Muted' : 'Speaking'}</span>
                  </div>
                  {canModerate && (
                    <button
                      type="button"
                      onClick={() => toggleMute(p.userId, !p.isMuted)}
                      className="text-[10px] px-2 py-0.5 rounded bg-[#1C1510]/75 backdrop-blur-md text-[#F59E08] border border-white/[0.1]"
                    >
                      {p.isMuted ? 'Unmute' : 'Mod Mute'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Rooms Directory */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {rooms.map((r) => (
          <div
            key={r.id}
            className="rounded-2xl p-5 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] flex flex-col justify-between gap-4"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#B8ABA0]">
                <span>{r.topic}</span>
                <span className="inline-flex items-center gap-1">
                  {r.isPublic ? (
                    <Unlock className="w-3.5 h-3.5 text-[#F59E08]" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-[#F59E08]" />
                  )}
                  {r.isPublic ? 'Public' : 'Private'}
                </span>
              </div>
              <h3 className="font-display font-bold text-base text-[#F8FAFC]">{r.title}</h3>
              <div className="text-xs text-[#B8ABA0]">Hosted by {r.hostName}</div>
              <div className="flex items-center gap-1.5 pt-1">
                {r.participants.slice(0, 5).map((p) => (
                  <Avatar key={p.userId} src={p.avatarUrl} name={p.fullName} size="xs" />
                ))}
                <span className="text-xs text-[#B8ABA0] ml-1 tabular-nums">
                  {r.participants.length}/{r.maxParticipants} listening
                </span>
              </div>
            </div>

            {activeRoomId === r.id ? (
              <button
                type="button"
                onClick={leaveRoom}
                className="w-full py-2 rounded-xl bg-[#EF4444]/20 text-[#FCA5A5] text-xs font-semibold"
              >
                Leave Audio Room
              </button>
            ) : (
              <button
                type="button"
                onClick={() => joinRoom(r.id)}
                className="w-full py-2 rounded-xl bg-[#F59E08] hover:bg-[#FF6B00] text-[#140D07] text-xs font-semibold"
              >
                Join Voice Room
              </button>
            )}
          </div>
        ))}
      </div>

      {/* CREATE VOICE ROOM MODAL */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#120D0A]/85 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-[#15100C]/85 border border-[#F59E08]/25 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-[#F8FAFC]">
                Start a Voice Room
              </h2>
              <button type="button" onClick={() => setShowCreate(false)} className="text-[#B8ABA0]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateRoom} className="p-6 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Room Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Weekend Hackathon Sync"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Topic</label>
                <input
                  type="text"
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-[#F8FAFC]">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                />
                <span>Public room (visible to all selected members)</span>
              </label>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-xl bg-[#1C1510]/75 backdrop-blur-md text-xs font-medium text-[#B8ABA0]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#F59E08] text-[#140D07] text-xs font-semibold"
                >
                  Start & Join
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
