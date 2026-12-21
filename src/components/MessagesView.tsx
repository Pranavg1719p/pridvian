import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Ban,
  CheckCheck,
  ExternalLink,
  Flag,
  Link2,
  MessageSquare,
  Send,
  Smile,
} from 'lucide-react';
import type { Socket } from 'socket.io-client';
import { apiFetch } from '../lib/api';
import type { ConversationItem, MessageItem, UserProfile } from '../shared/types';
import { Avatar } from './Avatar';

interface MessagesViewProps {
  user: UserProfile;
  socket: Socket | null;
  initialConversationId?: number | null;
  onReportItem: (targetType: 'message' | 'user', targetId: number, label: string) => void;
  onUnreadChanged: () => void;
}

const EMOJI_CHOICES = ['🚀', '🔥', '👏', '💡', '✅', '⚡', '🎯', '🤝'];

export function MessagesView({
  user,
  socket,
  initialConversationId,
  onReportItem,
  onUnreadChanged,
}: MessagesViewProps) {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeId, setActiveId] = useState<number | null>(initialConversationId ?? null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [draft, setDraft] = useState('');
  const [attachUrl, setAttachUrl] = useState('');
  const [showAttach, setShowAttach] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [typingUser, setTypingUser] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const loadConversations = async () => {
    const res = await apiFetch<{ conversations: ConversationItem[] }>('/api/conversations');
    setConversations(res.conversations);
    if (
      !activeId &&
      res.conversations.length > 0 &&
      typeof window !== 'undefined' &&
      window.matchMedia('(min-width: 768px)').matches
    ) {
      setActiveId(res.conversations[0].id);
    }
  };

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    if (initialConversationId) {
      setActiveId(initialConversationId);
      loadConversations();
    }
  }, [initialConversationId]);

  useEffect(() => {
    if (!activeId) return;
    apiFetch<{ messages: MessageItem[] }>(`/api/conversations/${activeId}/messages`).then((res) => {
      setMessages(res.messages);
      onUnreadChanged();
      setConversations((prev) =>
        prev.map((c) => (c.id === activeId ? { ...c, unreadCount: 0 } : c))
      );
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    });

    socket?.emit('conv:join', activeId);

    // Lightweight polling fallback when Socket.IO is unavailable (e.g. Vercel serverless)
    const pollTimer = !socket
      ? window.setInterval(() => {
          if (document.visibilityState !== 'visible') return;
          apiFetch<{ messages: MessageItem[] }>(`/api/conversations/${activeId}/messages`)
            .then((res) => setMessages(res.messages))
            .catch(() => {});
        }, 5000)
      : null;

    return () => {
      socket?.emit('conv:leave', activeId);
      if (pollTimer) window.clearInterval(pollTimer);
    };
  }, [activeId, socket]);

  useEffect(() => {
    if (!socket) return;
    const onMessage = (msg: MessageItem) => {
      if (msg.conversationId === activeId) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
      }
      loadConversations();
      onUnreadChanged();
    };
    const onTyping = (payload: { conversationId: number; userId: number; fullName: string; isTyping: boolean }) => {
      if (payload.conversationId === activeId && payload.userId !== user.userId) {
        setTypingUser(payload.isTyping ? payload.fullName : null);
      }
    };
    socket.on('chat:message', onMessage);
    socket.on('chat:typing', onTyping);
    return () => {
      socket.off('chat:message', onMessage);
      socket.off('chat:typing', onTyping);
    };
  }, [socket, activeId, user.userId]);

  const activeConv = conversations.find((c) => c.id === activeId) || null;

  const sendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeId || (!draft.trim() && !attachUrl.trim())) return;
    const res = await apiFetch<{ message: MessageItem }>(`/api/conversations/${activeId}/messages`, {
      method: 'POST',
      body: JSON.stringify({
        content: draft.trim(),
        attachmentUrl: attachUrl.trim(),
        attachmentLabel: attachUrl.trim() ? 'Shared Link' : '',
      }),
    });
    setDraft('');
    setAttachUrl('');
    setShowAttach(false);
    setMessages((prev) => (prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]));
    socket?.emit('chat:typing', { conversationId: activeId, isTyping: false });
    setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
    loadConversations();
  };

  const handleBlockOther = async () => {
    if (!activeConv?.otherUserId) return;
    await apiFetch(`/api/users/${activeConv.otherUserId}/block`, { method: 'POST' });
    await loadConversations();
  };

  return (
    <div className="h-[calc(100dvh-130px)] sm:h-[calc(100dvh-128px)] min-h-[460px] sm:min-h-[520px] rounded-2xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] overflow-hidden grid grid-cols-1 md:grid-cols-[290px_minmax(0,1fr)]">
      {/* Left Conversation List */}
      <div className={`${activeId ? 'hidden md:flex' : 'flex'} border-r border-white/[0.08] bg-[#15100C]/85 flex-col min-h-0 min-w-0`}>
        <div className="px-4 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
          <h1 className="font-display font-bold text-base text-[#F8FAFC] flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#F59E08]" />
            <span>Messages</span>
          </h1>
          <span className="text-[11px] text-[#B8ABA0] tabular-nums">
            {conversations.length} chats
          </span>
        </div>
        <div className="px-4 py-2 border-b border-white/[0.06] text-[10.5px] text-[#B8ABA0] bg-[#1C1510]/40">
          Chats auto-reset daily at 12:00 AM IST
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
          {conversations.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setActiveId(c.id)}
              className={`w-full px-4 py-3 flex items-center gap-3 text-left transition-colors ${
                activeId === c.id ? 'bg-[#F59E08]/15' : 'hover:bg-[#1C1510]/75 backdrop-blur-md'
              }`}
            >
              <Avatar src={c.avatarUrl} name={c.title} size="md" online={c.isOnline} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F8FAFC] truncate">{c.title}</span>
                  {c.unreadCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#F59E08] text-[#140D07] text-[10px] font-bold tabular-nums">
                      {c.unreadCount}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#B8ABA0] truncate mt-0.5">{c.lastMessage}</p>
              </div>
            </button>
          ))}
          {conversations.length === 0 && (
            <div className="p-6 text-center text-xs text-[#B8ABA0]">
              Connect with students in Explore to start a conversation.
            </div>
          )}
        </div>
      </div>

      {/* Right Active Thread */}
      <div className={`${activeId ? 'flex' : 'hidden md:flex'} flex-col min-h-0 min-w-0`}>
        {activeConv ? (
          <>
            <div className="px-3 sm:px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2 sm:gap-3 bg-[#14171E]">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveId(null)}
                  aria-label="Back to conversations"
                  className="md:hidden p-2 -ml-1 rounded-xl text-[#B8ABA0] hover:text-[#F8FAFC] hover:bg-white/[0.06] shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <Avatar
                  src={activeConv.avatarUrl}
                  name={activeConv.title}
                  size="sm"
                  online={activeConv.isOnline}
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#F8FAFC] truncate">
                    {activeConv.title}
                  </div>
                  <div className="text-[11px] text-[#F59E08]">
                    {typingUser
                      ? `${typingUser} is typing...`
                      : activeConv.type === 'team'
                        ? 'Team Channel'
                        : activeConv.isOnline
                          ? 'Online'
                          : 'Offline'}
                  </div>
                </div>
              </div>

              {activeConv.otherUserId && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleBlockOther}
                    title="Block user"
                    aria-label="Block user"
                    className="p-2 rounded-xl bg-[#15100C]/85 text-[#B8ABA0] hover:text-[#F87171]"
                  >
                    <Ban className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onReportItem('user', activeConv.otherUserId!, activeConv.title)}
                    title="Report conversation"
                    aria-label="Report conversation"
                    className="p-2 rounded-xl bg-[#15100C]/85 text-[#B8ABA0] hover:text-[#F59E08]"
                  >
                    <Flag className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-3">
              {messages.map((m) => {
                const mine = m.senderId === user.userId;
                return (
                  <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[86%] sm:max-w-[78%] rounded-2xl px-3.5 sm:px-4 py-2.5 space-y-1 break-words ${
                        mine
                          ? 'bg-[#F59E08] text-[#140D07]'
                          : 'bg-[#15100C]/85 border border-white/[0.08] text-[#F8FAFC]'
                      }`}
                    >
                      {!mine && (
                        <div className="text-[10.5px] font-semibold text-[#F59E08]">
                          {m.senderName}
                        </div>
                      )}
                      <p className="text-xs leading-relaxed whitespace-pre-wrap">{m.content}</p>
                      {m.attachmentUrl && (
                        <a
                          href={m.attachmentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold underline ${
                            mine ? 'text-[#140D07]' : 'text-[#F59E08]'
                          }`}
                        >
                          <ExternalLink className="w-3 h-3" />
                          {m.attachmentLabel || m.attachmentUrl}
                        </a>
                      )}
                      <div
                        className={`flex items-center justify-end gap-1 text-[10px] ${
                          mine ? 'text-[#140D07]/75' : 'text-[#B8ABA0]'
                        }`}
                      >
                        <span>
                          {new Date(m.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {mine && <CheckCheck className="w-3 h-3" />}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>

            <form
              onSubmit={sendMessage}
              className="p-2.5 sm:p-3.5 border-t border-white/[0.08] bg-[#15100C]/85 space-y-2"
            >
              {showAttach && (
                <input
                  type="url"
                  value={attachUrl}
                  onChange={(e) => setAttachUrl(e.target.value)}
                  placeholder="Paste https:// link to share..."
                  className="w-full px-3 py-1.5 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC]"
                />
              )}

              {showEmoji && (
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-[#140F0C] border border-white/[0.08] w-fit">
                  {EMOJI_CHOICES.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => {
                        setDraft((d) => `${d}${em}`);
                        setShowEmoji(false);
                      }}
                      className="p-1 hover:bg-[#1C1510]/75 backdrop-blur-md rounded text-sm"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowEmoji((v) => !v)}
                  aria-label="Insert emoji"
                  className="p-2 rounded-xl bg-[#1C1510]/75 backdrop-blur-md text-[#B8ABA0] hover:text-[#F59E08]"
                >
                  <Smile className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowAttach((v) => !v)}
                  aria-label="Attach link"
                  className="p-2 rounded-xl bg-[#1C1510]/75 backdrop-blur-md text-[#B8ABA0] hover:text-[#F59E08]"
                >
                  <Link2 className="w-4 h-4" />
                </button>
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    socket?.emit('chat:typing', {
                      conversationId: activeConv.id,
                      isTyping: e.target.value.length > 0,
                    });
                  }}
                  placeholder="Write a message..."
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#F59E08]"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  className="px-3 sm:px-4 py-2 rounded-xl bg-[#F59E08] hover:bg-[#FF6B00] text-[#140D07] font-semibold text-xs inline-flex items-center gap-1.5 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </div>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-sm text-[#B8ABA0]">
            Select a conversation to start messaging.
          </div>
        )}
      </div>
    </div>
  );
}
