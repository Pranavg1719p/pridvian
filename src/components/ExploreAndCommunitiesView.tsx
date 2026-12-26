import { useEffect, useState } from 'react';
import {
  Ban,
  Check,
  Compass,
  ExternalLink,
  Flag,
  MessageSquare,
  Search,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { CommunityItem, PublicStudentCard } from '../shared/types';
import { formatCompactCount } from '../utils/pridvianRules';
import { Avatar } from './Avatar';
import { CommunityIcon } from './CommunityIcon';

interface ExploreViewProps {
  onOpenDirectMessage: (userId: number, fullName?: string) => void;
  onOpenProfile: (userId: number) => void;
  onReportItem: (targetType: 'user', targetId: number, label: string) => void;
}

export function ExploreView({ onOpenDirectMessage, onOpenProfile, onReportItem }: ExploreViewProps) {
  const [students, setStudents] = useState<PublicStudentCard[]>([]);
  const [query, setQuery] = useState('');
  const [skill, setSkill] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ students: PublicStudentCard[] }>(
        `/api/explore?q=${encodeURIComponent(query)}&skill=${encodeURIComponent(skill)}`
      );
      setStudents(res.students);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load students.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [skill]);

  const toggleFollow = async (targetId: number) => {
    const res = await apiFetch<{ following: boolean }>(`/api/users/${targetId}/follow`, {
      method: 'POST',
    });
    setStudents((prev) =>
      prev.map((s) => (s.userId === targetId ? { ...s, isFollowing: res.following } : s))
    );
  };

  const toggleBlock = async (targetId: number) => {
    const res = await apiFetch<{ blocked: boolean }>(`/api/users/${targetId}/block`, {
      method: 'POST',
    });
    setStudents((prev) =>
      prev.map((s) => (s.userId === targetId ? { ...s, isBlocked: res.blocked } : s))
    );
  };

  const skillFilters = ['all', 'TypeScript', 'React', 'Python', 'ROS2', 'Three.js', 'Figma'];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-[#F8FAFC] flex items-center gap-2.5">
            <Compass className="w-6 h-6 text-[#F59E08]" />
            <span>Explore Students</span>
          </h1>
          <p className="text-sm text-[#B8ABA0] mt-0.5">
            Discover builders by skills, interests, and active collaboration goals.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
          className="flex items-center gap-2"
        >
          <div className="relative">
            <Search className="w-4 h-4 text-[#F59E08] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search skills, college, name..."
              className="pl-9 pr-3.5 py-2 rounded-xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.1] text-sm text-[#F8FAFC] placeholder-[#9CA3AF] focus:outline-none focus:border-[#F59E08]"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#F59E08] text-[#140D07] font-semibold text-xs hover:bg-[#FF6B00]"
          >
            Search
          </button>
        </form>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        {skillFilters.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setSkill(f)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              skill === f
                ? 'bg-[#F59E08] text-[#140D07]'
                : 'bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] text-[#B8ABA0] hover:text-[#F8FAFC]'
            }`}
          >
            {f === 'all' ? 'All Skills' : f}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/30 text-sm text-[#FCA5A5]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-56 rounded-2xl bg-[#1C1510]/55 backdrop-blur-md animate-pulse border border-white/[0.06]" />
          ))}
        </div>
      ) : students.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] text-center text-sm text-[#B8ABA0]">
          No students matched your current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {students.map((s) => (
            <div
              key={s.userId}
              className="rounded-2xl p-5 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] hover:border-[#F59E08]/35 transition-colors flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenProfile(s.userId)}
                    className="flex items-center gap-3 min-w-0 text-left group/profile"
                  >
                    <Avatar src={s.avatarUrl} name={s.fullName} size="lg" online={s.isOnline} />
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-base text-[#F8FAFC] truncate group-hover/profile:text-[#F59E08] transition-colors">
                        {s.fullName}
                      </h3>
                      <div className="text-xs text-[#B8ABA0] truncate">
                        {s.course} · {s.college}
                      </div>
                      <div className="text-[11px] text-[#F59E08] mt-0.5 truncate">
                        {s.collaborationStatus}
                      </div>
                    </div>
                  </button>
                </div>

                <p className="text-xs text-[#D1D5DB] leading-relaxed line-clamp-2">
                  {s.bio || 'Collaborating across student engineering teams.'}
                </p>

                <div className="text-xs text-[#B8ABA0]">
                  {s.skills.slice(0, 5).join(' · ') || 'Generalist'}
                </div>

                <div className="flex items-center gap-3 text-[11px] text-[#B8ABA0] tabular-nums">
                  <span>{s.projectCount} projects</span>
                  <span aria-hidden="true">·</span>
                  <span>{s.communityCount} communities</span>
                  {s.githubUrl && (
                    <>
                      <span aria-hidden="true">·</span>
                      <a
                        href={s.githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#F59E08] hover:underline inline-flex items-center gap-0.5"
                      >
                        GitHub <ExternalLink className="w-3 h-3" />
                      </a>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/[0.06]">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleFollow(s.userId)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                      s.isFollowing
                        ? 'bg-[#F59E08]/20 text-[#F59E08] border border-[#F59E08]/35'
                        : 'bg-[#F59E08] text-[#140D07] hover:bg-[#FF6B00]'
                    }`}
                  >
                    {s.isFollowing ? (
                      <>
                        <UserCheck className="w-3.5 h-3.5" />
                        Following
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" />
                        Follow
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenProfile(s.userId)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-xs font-medium text-[#F8FAFC] border border-white/[0.1]"
                  >
                    Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenDirectMessage(s.userId, s.fullName)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2A1F17]/80 hover:bg-[#252B38] text-xs font-medium text-[#F8FAFC] border border-white/[0.1]"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[#F59E08]" />
                    Connect
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggleBlock(s.userId)}
                    title={s.isBlocked ? 'Unblock user' : 'Block user'}
                    aria-label={s.isBlocked ? `Unblock ${s.fullName}` : `Block ${s.fullName}`}
                    className={`p-1.5 rounded-lg text-xs transition-colors ${
                      s.isBlocked
                        ? 'bg-[#EF4444]/20 text-[#F87171]'
                        : 'text-[#B8ABA0] hover:text-[#F87171] hover:bg-[#2A1F17]/80'
                    }`}
                  >
                    <Ban className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onReportItem('user', s.userId, s.fullName)}
                    title="Report user"
                    aria-label={`Report ${s.fullName}`}
                    className="p-1.5 rounded-lg text-[#B8ABA0] hover:text-[#F59E08] hover:bg-[#2A1F17]/80"
                  >
                    <Flag className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface CommunitiesViewProps {
  onCommunitiesChanged: () => void;
}

export function CommunitiesView({ onCommunitiesChanged }: CommunitiesViewProps) {
  const [communities, setCommunities] = useState<CommunityItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ communities: CommunityItem[] }>('/api/communities');
      setCommunities(res.communities);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleJoin = async (id: number) => {
    const res = await apiFetch<{ joined: boolean }>(`/api/communities/${id}/toggle-join`, {
      method: 'POST',
    });
    setCommunities((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              isJoined: res.joined,
              memberCount: c.memberCount + (res.joined ? 1 : -1),
            }
          : c
      )
    );
    onCommunitiesChanged();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl text-[#F8FAFC] flex items-center gap-2.5">
          <Users className="w-6 h-6 text-[#F59E08]" />
          <span>Communities</span>
        </h1>
        <p className="text-sm text-[#B8ABA0] mt-0.5">
          Join specialized student hubs to share builds, critiques, and research milestones.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-[#1C1510]/55 backdrop-blur-md animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {communities.map((c) => (
            <div
              key={c.id}
              className="rounded-2xl p-5 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] hover:border-[#F59E08]/40 transition-colors flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <CommunityIcon iconKey={c.iconKey} />
                  <button
                    type="button"
                    onClick={() => toggleJoin(c.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                      c.isJoined
                        ? 'bg-[#F59E08]/20 text-[#F59E08] border border-[#F59E08]/35'
                        : 'bg-[#F59E08] text-[#140D07] hover:bg-[#FF6B00]'
                    }`}
                  >
                    {c.isJoined && <Check className="w-3.5 h-3.5" />}
                    {c.isJoined ? 'Joined' : 'Join Community'}
                  </button>
                </div>
                <div>
                  <h2 className="font-display font-bold text-lg text-[#F8FAFC]">{c.name}</h2>
                  <p className="text-xs text-[#D1D5DB] mt-1 leading-relaxed">{c.description}</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-white/[0.06] text-xs text-[#B8ABA0] tabular-nums">
                <span>{formatCompactCount(c.memberCount)} members</span>
                <span className="text-[#F59E08]">{c.activitySummary}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
