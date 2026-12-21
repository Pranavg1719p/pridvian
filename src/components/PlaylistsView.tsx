import { useEffect, useState, type FormEvent } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Eye,
  EyeOff,
  Pencil,
  Play,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  UserPlus,
  X,
  Youtube,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { PlaylistItem, UserProfile } from '../shared/types';
import { Avatar } from './Avatar';

interface PlaylistsViewProps {
  user: UserProfile;
  onToggleHideWatchStats: () => Promise<void>;
  onChanged: () => void;
}

const TOPICS = [
  'all',
  'AI & Machine Learning',
  'Web Development',
  'Data Structures and Algorithms',
  'Robotics',
  'Mathematics',
  'Entrepreneurship',
  'Competitive Programming',
];

export function PlaylistsView({ user, onToggleHideWatchStats, onChanged }: PlaylistsViewProps) {
  const [playlists, setPlaylists] = useState<PlaylistItem[]>([]);
  const [topic, setTopic] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [activePlaylist, setActivePlaylist] = useState<PlaylistItem | null>(null);
  const [activeWatchSeconds, setActiveWatchSeconds] = useState(0);
  const [trackingMessage, setTrackingMessage] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [newTopic, setNewTopic] = useState('AI & Machine Learning');
  const [playlistUrl, setPlaylistUrl] = useState('');
  const [videoCount, setVideoCount] = useState(20);
  const [formError, setFormError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ playlists: PlaylistItem[] }>(
        `/api/playlists?topic=${encodeURIComponent(topic)}&q=${encodeURIComponent(query)}`
      );
      setPlaylists(res.playlists);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [topic]);

  // Genuine active-tab engagement timer when studying inside the YouTube embed
  useEffect(() => {
    if (!activePlaylist) {
      setActiveWatchSeconds(0);
      return;
    }
    const interval = setInterval(() => {
      if (!document.hidden) {
        setActiveWatchSeconds((s) => s + 1);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [activePlaylist]);

  const openPlayer = async (pl: PlaylistItem) => {
    setActivePlaylist(pl);
    setActiveWatchSeconds(0);
    setTrackingMessage('');
    try {
      const res = await apiFetch<{ recorded: boolean; reason?: string }>(
        `/api/playlists/${pl.id}/learning-event`,
        {
          method: 'POST',
          body: JSON.stringify({
            eventType: 'playlist_open',
            activeSeconds: 0,
            tabVisible: !document.hidden,
          }),
        }
      );
      if (!res.recorded && res.reason) {
        setTrackingMessage(res.reason);
      }
    } catch {
      // ignore
    }
  };

  const markLessonCompleted = async () => {
    if (!activePlaylist) return;
    const res = await apiFetch<{ recorded: boolean; reason?: string }>(
      `/api/playlists/${activePlaylist.id}/learning-event`,
      {
        method: 'POST',
        body: JSON.stringify({
          eventType: 'video_completed',
          activeSeconds: activeWatchSeconds,
          tabVisible: !document.hidden,
          videoId: `${activePlaylist.youtubePlaylistId}:lesson`,
        }),
      }
    );
    if (res.recorded) {
      setTrackingMessage('Verified lesson completion recorded.');
      setActiveWatchSeconds(0);
      await load();
      onChanged();
    } else {
      setTrackingMessage(
        res.reason || 'Stay engaged in this lesson for at least 20 active seconds before marking complete.'
      );
    }
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setNewTopic('AI & Machine Learning');
    setPlaylistUrl('');
    setVideoCount(20);
    setFormError('');
    setEditingId(null);
  };

  const openCreate = () => {
    resetForm();
    setShowAdd(true);
  };

  const openEdit = (pl: PlaylistItem) => {
    setEditingId(pl.id);
    setTitle(pl.title);
    setDescription(pl.description);
    setNewTopic(TOPICS.includes(pl.topic) && pl.topic !== 'all' ? pl.topic : 'AI & Machine Learning');
    setPlaylistUrl(pl.playlistUrl);
    setVideoCount(pl.videoCount);
    setFormError('');
    setShowAdd(true);
  };

  const closeModal = () => {
    setShowAdd(false);
    resetForm();
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    try {
      const payload = JSON.stringify({
        title,
        description,
        topic: newTopic,
        playlistUrl,
        videoCount: Number(videoCount),
      });
      if (editingId) {
        await apiFetch(`/api/playlists/${editingId}`, { method: 'PATCH', body: payload });
      } else {
        await apiFetch('/api/playlists', { method: 'POST', body: payload });
      }
      closeModal();
      await load();
      onChanged();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : editingId
            ? 'Unable to update playlist.'
            : 'Unable to add playlist.'
      );
    }
  };

  const handleDelete = async (pl: PlaylistItem) => {
    if (!window.confirm(`Delete playlist "${pl.title}"? This cannot be undone.`)) return;
    await apiFetch(`/api/playlists/${pl.id}`, { method: 'DELETE' });
    if (activePlaylist?.id === pl.id) setActivePlaylist(null);
    await load();
    onChanged();
  };

  const toggleSave = async (id: number) => {
    const res = await apiFetch<{ saved: boolean }>(`/api/playlists/${id}/save`, {
      method: 'POST',
    });
    setPlaylists((prev) => prev.map((p) => (p.id === id ? { ...p, isSaved: res.saved } : p)));
  };

  const toggleFollowCreator = async (creatorId: number) => {
    const res = await apiFetch<{ following: boolean }>(`/api/users/${creatorId}/follow`, {
      method: 'POST',
    });
    setPlaylists((prev) =>
      prev.map((p) => (p.userId === creatorId ? { ...p, isFollowingCreator: res.following } : p))
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-[#F8FAFC] flex items-center gap-2.5">
            <Youtube className="w-6 h-6 text-[#EF4444]" />
            <span>YouTube Playlists</span>
          </h1>
          <p className="text-sm text-[#B8ABA0] mt-0.5">
            Curated study playlists embedded cleanly inside PRIDVIAN with verifiable active learning
            <span className="text-[#F59E08]"> · {playlists.length} playlists</span>
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F59E08] hover:bg-[#FF6B00] text-[#140D07] font-semibold text-xs self-start md:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Playlist</span>
        </button>
      </div>

      {/* Privacy & Verifiable Learning Notice + 1-click Hide Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl pridvian-glass text-xs text-[#B8ABA0]">
        <span className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-[#F59E08] shrink-0" />
          Only active in-app watch sessions are counted toward the Video Watch Leaderboard.
        </span>
        <button
          type="button"
          onClick={onToggleHideWatchStats}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
            user.privacy.optOutLearningLeaderboard || user.privacy.hideViewingHistory
              ? 'bg-[#F59E08]/15 border-[#F59E08]/40 text-[#FBBF24]'
              : 'bg-black/30 border-white/[0.1] text-[#F8FAFC] hover:border-[#F59E08]/40'
          }`}
        >
          {user.privacy.optOutLearningLeaderboard || user.privacy.hideViewingHistory ? (
            <>
              <EyeOff className="w-3.5 h-3.5" />
              <span>Watch Activity Hidden (Click to Show)</span>
            </>
          ) : (
            <>
              <Eye className="w-3.5 h-3.5 text-[#F59E08]" />
              <span>Hide My Watch Activity</span>
            </>
          )}
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#1C1510]/75 backdrop-blur-md p-3.5 rounded-2xl border border-white/[0.08]">
        <div className="flex items-center gap-1.5 flex-wrap">
          {TOPICS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTopic(t)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                topic === t
                  ? 'bg-[#F59E08] text-[#140D07]'
                  : 'bg-[#15100C]/85 text-[#B8ABA0] hover:text-[#F8FAFC]'
              }`}
            >
              {t === 'all' ? 'All Topics' : t}
            </button>
          ))}
        </div>

        <div className="relative sm:w-56">
          <Search className="w-3.5 h-3.5 text-[#F59E08] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Search playlists..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC]"
          />
        </div>
      </div>

      {/* Embedded Player Area */}
      {activePlaylist && (
        <div className="rounded-2xl p-5 bg-[#1C1510]/75 backdrop-blur-md border border-[#F59E08]/35 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs text-[#F59E08]">{activePlaylist.topic}</div>
              <h2 className="font-display font-bold text-lg text-[#F8FAFC]">
                {activePlaylist.title}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#B8ABA0] font-mono tabular-nums">
                Active study: {activeWatchSeconds}s
              </span>
              <button
                type="button"
                onClick={markLessonCompleted}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F59E08] text-[#140D07] text-xs font-semibold hover:bg-[#FF6B00]"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Mark Video Completed</span>
              </button>
              <button
                type="button"
                onClick={() => setActivePlaylist(null)}
                aria-label="Close player"
                className="p-2 rounded-xl bg-[#15100C]/85 text-[#B8ABA0] hover:text-[#F8FAFC]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {trackingMessage && (
            <div className="px-3.5 py-2 rounded-xl bg-[#15100C]/85 border border-white/[0.1] text-xs text-[#F59E08]">
              {trackingMessage}
            </div>
          )}

          <div className="aspect-video w-full rounded-xl overflow-hidden bg-black border border-white/[0.1]">
            <iframe
              title={activePlaylist.title}
              src={`https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(
                activePlaylist.youtubePlaylistId
              )}`}
              className="w-full h-full"
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}

      {/* Playlists Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 rounded-2xl bg-[#1C1510]/55 backdrop-blur-md animate-pulse" />
          ))}
        </div>
      ) : playlists.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] text-center text-sm text-[#B8ABA0]">
          No playlists found. Share a study playlist to get started.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {playlists.map((pl) => (
            <div
              key={pl.id}
              className="rounded-2xl overflow-hidden bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] hover:border-[#F59E08]/40 transition-colors flex flex-col justify-between"
            >
              <div>
                <button
                  type="button"
                  onClick={() => openPlayer(pl)}
                  className="relative w-full h-40 overflow-hidden bg-[#15100C]/85 block group"
                >
                  <img
                    src={pl.thumbnailUrl}
                    alt={pl.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/40 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                    <div className="w-12 h-12 rounded-full bg-[#F59E08] text-[#140D07] flex items-center justify-center shadow-lg">
                      <Play className="w-5 h-5 fill-[#0F1115] ml-0.5" />
                    </div>
                  </div>
                </button>
                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-[#B8ABA0]">
                    <span>{pl.topic}</span>
                    <span className="tabular-nums">
                      {pl.videoCount} videos · {pl.completedVideos} completed
                    </span>
                  </div>
                  <div className="text-[10.5px] text-[#8C7F75]">
                    Added{' '}
                    {new Date(pl.createdAt).toLocaleDateString([], {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </div>
                  <h3 className="font-display font-bold text-base text-[#F8FAFC]">{pl.title}</h3>
                  <p className="text-xs text-[#D1D5DB] line-clamp-2">{pl.description}</p>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-white/[0.06] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Avatar src={pl.creatorAvatar} name={pl.creatorName} size="xs" />
                  <span className="text-xs text-[#B8ABA0] truncate">{pl.creatorName}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {pl.userId !== user.userId && (
                    <button
                      type="button"
                      onClick={() => toggleFollowCreator(pl.userId)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-medium border ${
                        pl.isFollowingCreator
                          ? 'bg-[#F59E08]/15 border-[#F59E08]/35 text-[#F59E08]'
                          : 'bg-[#15100C]/85 border-white/[0.08] text-[#B8ABA0]'
                      }`}
                    >
                      <UserPlus className="w-3 h-3" />
                      {pl.isFollowingCreator ? 'Following' : 'Follow'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => toggleSave(pl.id)}
                    aria-label={pl.isSaved ? 'Unsave playlist' : 'Save playlist'}
                    className={`p-2 rounded-xl border ${
                      pl.isSaved
                        ? 'bg-[#F59E08]/15 border-[#F59E08]/40 text-[#F59E08]'
                        : 'bg-[#15100C]/85 border-white/[0.08] text-[#B8ABA0]'
                    }`}
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${pl.isSaved ? 'fill-[#F59E08]' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => openPlayer(pl)}
                    className="px-3 py-1.5 rounded-xl bg-[#F59E08] text-[#140D07] text-xs font-semibold"
                  >
                    Watch
                  </button>
                  {(pl.userId === user.userId || user.role !== 'student') && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEdit(pl)}
                        aria-label={`Edit ${pl.title}`}
                        title="Edit playlist"
                        className="p-2 rounded-xl bg-[#15100C]/85 border border-white/[0.08] text-[#B8ABA0] hover:text-[#F59E08]"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(pl)}
                        aria-label={`Delete ${pl.title}`}
                        title="Delete playlist"
                        className="p-2 rounded-xl bg-[#15100C]/85 border border-white/[0.08] text-[#F87171] hover:bg-[#EF4444]/15"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ADD PLAYLIST MODAL */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#120D0A]/85 backdrop-blur-sm">
          <div className="w-full max-w-md max-h-[90dvh] rounded-3xl bg-[#15100C]/85 border border-[#F59E08]/25 shadow-2xl overflow-hidden flex flex-col">
            <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
              <h2 className="font-display font-bold text-base text-[#F8FAFC]">
                {editingId ? 'Edit YouTube Playlist' : 'Add YouTube Playlist'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 rounded-lg text-[#B8ABA0] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAdd} className="p-4 sm:p-6 space-y-3.5 overflow-y-auto">
              {formError && (
                <div className="p-3 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/35 text-xs text-[#FCA5A5]">
                  {formError}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Playlist Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Neural Networks: Zero to Hero"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
                />
                <div className="text-right text-[10px] text-[#8C7F75] mt-0.5 tabular-nums">
                  {title.length}/120
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Topic</label>
                  <select
                    value={newTopic}
                    onChange={(e) => setNewTopic(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC]"
                  >
                    {TOPICS.filter((t) => t !== 'all').map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Video Count</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={videoCount}
                    onChange={(e) => setVideoCount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  YouTube Playlist URL (must contain ?list=...)
                </label>
                <input
                  type="url"
                  required
                  value={playlistUrl}
                  onChange={(e) => setPlaylistUrl(e.target.value)}
                  placeholder="https://www.youtube.com/playlist?list=PL..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Description</label>
                <textarea
                  required
                  rows={3}
                  maxLength={600}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Summarize what students will learn..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
                />
                <div className="text-right text-[10px] text-[#8C7F75] mt-0.5 tabular-nums">
                  {description.length}/600
                </div>
              </div>
              <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-xl bg-[#1C1510]/75 backdrop-blur-md text-xs font-medium text-[#B8ABA0]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#F59E08] text-[#140D07] text-xs font-semibold hover:bg-[#FF6B00]"
                >
                  {editingId ? 'Save Changes' : 'Share Playlist'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
