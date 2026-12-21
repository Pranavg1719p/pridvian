import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCheck,
  ExternalLink,
  Headphones,
  Link2,
  Lock,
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
  prefillDraft?: string;
  onConsumePrefill?: () => void;
  discordInviteUrl: string;
  onOpenDiscord: () => void;
  onUnreadChanged: () => void;
}

interface ChatMember {
  userId: number;
  fullName: string;
  avatarUrl: string;
}

const EMOJI_CHOICES = ['🚀', '🔥', '👏', '💡', '✅', '⚡', '🎯', '🤝'];

export function MessagesView({
  user,
  socket,
  initialConversationId,
  prefillDraft,
  onConsumePrefill,
  discordInviteUrl,
  onOpenDiscord,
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
  const [members, setMembers] = useState<ChatMember[]>([]);
  const [mention, setMention] = useState<{
    start: number;
    end: number;
    query: string;
  } | null>(null);
  const [sendError, setSendError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastMessageIdRef = useRef(0);
  const pendingGlobalRef = useRef(false);

  const loadConversations = async () => {
    const res = await apiFetch<{ conversations: ConversationItem[] }>('/api/conversations');
    setConversations(res.conversations);
    if (pendingGlobalRef.current) {
      const globalConv = res.conversations.find((c) => c.type === 'global');
      if (globalConv) {
        pendingGlobalRef.current = false;
        setActiveId(globalConv.id);
        return;
      }
    }
    setActiveId((prev) => {
      if (prev && res.conversations.some((c) => c.id === prev)) return prev;
      const preferred =
        res.conversations.find((c) => c.type === 'global') || res.conversations[0];
      return preferred ? preferred.id : prev;
    });
  };

  useEffect(() => {
    loadConversations().catch(() => {});
  }, []);

  useEffect(() => {
    apiFetch<{ members: ChatMember[] }>('/api/chat/members')
      .then((res) => setMembers(res.members))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (initialConversationId) {
      setActiveId(initialConversationId);
      loadConversations().catch(() => {});
    }
  }, [initialConversationId]);

  useEffect(() => {
    if (!prefillDraft) return;
    setDraft(prefillDraft);
    setMention(null);
    const globalConv = conversations.find((c) => c.type === 'global');
    if (globalConv) {
      setActiveId(globalConv.id);
    } else {
      pendingGlobalRef.current = true;
    }
    onConsumePrefill?.();
  }, [prefillDraft]);

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      lastMessageIdRef.current = 0;
      return;
    }
    let cancelled = false;
    lastMessageIdRef.current = 0;
    setMessages([]);
    setSendError('');

    const loadInitial = async () => {
      try {
        const res = await apiFetch<{ messages: MessageItem[] }>(
          `/api/conversations/${activeId}/messages`
        );
        if (cancelled) return;
        setMessages(res.messages);
        lastMessageIdRef.current = res.messages.length
          ? res.messages[res.messages.length - 1].id
          : 0;
        onUnreadChanged();
        setConversations((prev) =>
          prev.map((c) => (c.id === activeId ? { ...c, unreadCount: 0 } : c))
        );
        setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'auto' }), 50);
      } catch {
        // ignore load errors; polling/socket will retry
      }
    };
    loadInitial();

    socket?.emit('conv:join', activeId);

    // Lightweight incremental polling fallback when Socket.IO is unavailable (e.g. Vercel serverless)
    const pollTimer = !socket
      ? window.setInterval(async () => {
          if (document.visibilityState !== 'visible') return;
          try {
            const afterId = lastMessageIdRef.current;
            const res = await apiFetch<{ messages: MessageItem[] }>(
              `/api/conversations/${activeId}/messages${afterId ? `?afterId=${afterId}` : ''}`
            );
            if (cancelled || res.messages.length === 0) return;
            lastMessageIdRef.current = Math.max(
              lastMessageIdRef.current,
              res.messages[res.messages.length - 1].id
            );
            setMessages((prev) => {
              const seen = new Set(prev.map((m) => m.id));
              const fresh = res.messages.filter((m) => !seen.has(m.id));
              if (fresh.length === 0) return prev;
              return [...prev, ...fresh].slice(-500);
            });
            setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
            loadConversations().catch(() => {});
          } catch {
            // ignore transient poll failures
          }
        }, 4000)
      : null;

    return () => {
      cancelled = true;
      socket?.emit('conv:leave', activeId);
      if (pollTimer) window.clearInterval(pollTimer);
    };
  }, [activeId, socket]);

  useEffect(() => {
    if (!socket) return;
    const onMessage = (msg: MessageItem) => {
      if (msg.conversationId === activeId) {
        lastMessageIdRef.current = Math.max(lastMessageIdRef.current, msg.id);
        setMessages((prev) =>
          prev.some((m) => m.id === msg.id) ? prev : [...prev, msg].slice(-500)
        );
        setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
      }
      loadConversations().catch(() => {});
      onUnreadChanged();
    };
    const onTyping = (payload: {
      conversationId: number;
      userId: number;
      fullName: string;
      isTyping: boolean;
    }) => {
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

  const updateMentionFromInput = (value: string, cursor: number) => {
    setDraft(value);
    if (activeId) {
      socket?.emit('chat:typing', { conversationId: activeId, isTyping: value.length > 0 });
    }
    const before = value.slice(0, cursor);
    const at = before.lastIndexOf('@');
    if (at === -1) {
      setMention(null);
      return;
    }
    if (at > 0 && !/\s/.test(before[at - 1])) {
      setMention(null);
      return;
    }
    const query = before.slice(at + 1);
    if (/\s/.test(query) || query.length > 40) {
      setMention(null);
      return;
    }
    setMention({ start: at, end: cursor, query });
  };

  const mentionSuggestions = mention
    ? members
        .filter((m) => m.userId !== user.userId)
        .filter(
          (m) =>
            String(m.userId).startsWith(mention.query) ||
            m.fullName.toLowerCase().includes(mention.query.toLowerCase()) ||
            m.fullName.toLowerCase().split(/\s+/)[0].startsWith(mention.query.toLowerCase())
        )
        .slice(0, 6)
    : [];

  const insertMention = (member: ChatMember) => {
    if (!mention) return;
    const next = `${draft.slice(0, mention.start)}@${member.fullName} ${draft.slice(mention.end)}`;
    setDraft(next);
    setMention(null);
    inputRef.current?.focus();
  };

  const sendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeId || (!draft.trim() && !attachUrl.trim())) return;
    setSendError('');
    try {
      const res = await apiFetch<{ message: MessageItem }>(
        `/api/conversations/${activeId}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({
            content: draft.trim(),
            attachmentUrl: attachUrl.trim(),
            attachmentLabel: attachUrl.trim() ? 'Shared Link' : '',
          }),
        }
      );
      setDraft('');
      setAttachUrl('');
      setShowAttach(false);
      setMention(null);
      lastMessageIdRef.current = Math.max(lastMessageIdRef.current, res.message.id);
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message].slice(-500)
      );
      socket?.emit('chat:typing', { conversationId: activeId, isTyping: false });
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
      loadConversations().catch(() => {});
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Unable to send message.');
    }
  };

  return (
    <div className="h-[calc(100dvh-130px)] sm:h-[calc(100dvh-128px)] min-h-[460px] sm:min-h-[520px] rounded-2xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] overflow-hidden grid grid-cols-1 md:grid-cols-[290px_minmax(0,1fr)]">
      {/* Left Conversation List */}
      <div
        className={`${activeId ? 'hidden md:flex' : 'flex'} border-r border-white/[0.08] bg-[#15100C]/85 flex-col min-h-0 min-w-0`}
      >
        <div className="px-4 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
          <h1 className="font-display font-bold text-base text-[#F8FAFC] flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#F59E08]" />
            <span>Chats</span>
          </h1>
          <span className="text-[11px] text-[#B8ABA0] tabular-nums">
            {conversations.length} rooms
          </span>
        </div>
        <div className="px-4 py-2 border-b border-white/[0.06] text-[10.5px] text-[#B8ABA0] bg-[#1C1510]/40 leading-relaxed">
          All Chats is public. Start with <span className="text-[#F59E08]">@Name</span> or{' '}
          <span className="text-[#F59E08]">@ID</span> to send a private message. Latest 500 messages
          auto-delete.
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
          {conversations.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setActiveId(c.id)}
              className={`w-full px-4 py-3 flex items-center gap-3 text-left transition-colors ${
                activeId === c.id
                  ? 'bg-[#F59E08]/15'
                  : 'hover:bg-[#1C1510]/75 backdrop-blur-md'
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
              Loading community chat...
            </div>
          )}
        </div>

        {/* Community Discord */}
        <div className="p-3 border-t border-white/[0.08] bg-[#14171E]/70">
          {discordInviteUrl ? (
            <a
              href={discordInviteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs font-semibold transition-colors"
            >
              <Headphones className="w-3.5 h-3.5" />
              Join Community Discord
              <ExternalLink className="w-3 h-3" />
            </a>
          ) : (
            <button
              type="button"
              onClick={onOpenDiscord}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#5865F2]/20 border border-[#5865F2]/40 hover:bg-[#5865F2]/30 text-[#C7D2FE] text-xs font-semibold transition-colors"
            >
              <Headphones className="w-3.5 h-3.5" />
              Community Discord
            </button>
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
                  aria-label="Back to chats"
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
                  <div className="text-[11px] text-[#F59E08] truncate">
                    {typingUser
                      ? `${typingUser} is typing...`
                      : activeConv.type === 'team'
                        ? 'Team Channel'
                        : 'All Chats · Public room for everyone'}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-3">
              {messages.map((m) => {
                const mine = m.senderId === user.userId;
                const isPrivate = Boolean(m.isPrivate || m.recipientId);
                return (
                  <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[86%] sm:max-w-[78%] rounded-2xl px-3.5 sm:px-4 py-2.5 space-y-1 break-words ${
                        mine
                          ? 'bg-[#F59E08] text-[#140D07]'
                          : 'bg-[#15100C]/85 border border-white/[0.08] text-[#F8FAFC]'
                      } ${isPrivate ? (mine ? 'ring-1 ring-[#4F46E5]/50' : '!border-[#5865F2]/50') : ''}`}
                    >
                      {!mine && (
                        <div className="text-[10.5px] font-semibold text-[#F59E08]">
                          {m.senderName}
                        </div>
                      )}
                      {isPrivate && (
                        <div
                          className={`inline-flex items-center gap-1 text-[10px] font-semibold ${
                            mine ? 'text-[#140D07]/80' : 'text-[#A5B4FC]'
                          }`}
                        >
                          <Lock className="w-3 h-3" />
                          <span>
                            {mine
                              ? `Private → ${m.recipientName || 'member'}`
                              : 'Private message to you'}
                          </span>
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
              {sendError && (
                <div className="px-3 py-2 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/35 text-[11px] text-[#FCA5A5]">
                  {sendError}
                </div>
              )}

              {mention && (
                <div className="rounded-xl bg-[#140F0C] border border-white/[0.1] overflow-hidden">
                  <div className="px-3 py-1.5 text-[10px] text-[#B8ABA0] border-b border-white/[0.06]">
                    Send privately to... (or type full name / user ID)
                  </div>
                  <div className="max-h-40 overflow-y-auto divide-y divide-white/[0.06]">
                    {mentionSuggestions.map((m) => (
                      <button
                        key={m.userId}
                        type="button"
                        onClick={() => insertMention(m)}
                        className="w-full px-3 py-2 flex items-center gap-2 text-left hover:bg-white/[0.05]"
                      >
                        <Avatar src={m.avatarUrl} name={m.fullName} size="xs" />
                        <span className="text-xs text-[#F8FAFC]">{m.fullName}</span>
                        <span className="ml-auto text-[10px] text-[#8C7F75] tabular-nums">
                          @{m.userId}
                        </span>
                      </button>
                    ))}
                    {mentionSuggestions.length === 0 && (
                      <div className="px-3 py-2 text-[11px] text-[#B8ABA0]">
                        No matching selected member. Use @Full Name or @UserID.
                      </div>
                    )}
                  </div>
                </div>
              )}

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
                  ref={inputRef}
                  type="text"
                  value={draft}
                  onChange={(e) => {
                    const el = e.currentTarget;
                    updateMentionFromInput(el.value, el.selectionStart ?? el.value.length);
                  }}
                  placeholder={
                    activeConv.type === 'global'
                      ? 'Message everyone... use @Name or @ID for private'
                      : 'Write a message...'
                  }
                  className="flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC] focus:outline-none focus:border-[#F59E08]"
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
              {activeConv.type === 'global' && (
                <p className="text-[10px] text-[#8C7F75] px-1">
                  Public messages are visible to all selected members. Starting with{' '}
                  <span className="text-[#F59E08]">@Name</span> or{' '}
                  <span className="text-[#F59E08]">@ID</span> delivers it privately to that
                  member only.
                </p>
              )}
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-sm text-[#B8ABA0]">
            Select a chat to start messaging.
          </div>
        )}
      </div>
    </div>
  );
}
