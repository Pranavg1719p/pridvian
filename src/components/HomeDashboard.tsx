import { useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Flame,
  FolderGit2,
  HardDrive,
  Headphones,
  Lock,
  Play,
  Star,
  Trophy,
  UsersRound,
  Youtube,
} from 'lucide-react';
import type {
  ActivityFeedItem,
  CommunityItem,
  LeaderboardEntry,
  NavTab,
  ProjectItem,
  UserProfile,
} from '../shared/types';
import { formatCompactCount } from '../utils/pridvianRules';
import { Avatar } from './Avatar';
import { CommunityIcon } from './CommunityIcon';

export interface DashboardPayload {
  communities: CommunityItem[];
  topProjects: ProjectItem[];
  trendingProjects: ProjectItem[];
  driveLinks: Array<{
    id: number;
    title: string;
    category: string;
    driveUrl: string;
    fileType: string;
    createdAt: string;
  }>;
  playlists: Array<{
    id: number;
    title: string;
    topic: string;
    thumbnailUrl: string;
    videoCount: number;
    playlistUrl: string;
  }>;
  onlineMembers: Array<{
    userId: number;
    fullName: string;
    avatarUrl: string;
    course: string;
  }>;
  onlineCount: number;
  recentActivity: ActivityFeedItem[];
}

interface HomeDashboardProps {
  user: UserProfile;
  isLocked: boolean;
  data: DashboardPayload | null;
  leaderboards: {
    bestProjects: LeaderboardEntry[];
    topLearners: LeaderboardEntry[];
    topTeamBuilders: LeaderboardEntry[];
    topContributors: LeaderboardEntry[];
  } | null;
  onSelectTab: (tab: NavTab) => void;
  onToggleJoinCommunity: (communityId: number) => void;
  onQuickRateProject: (project: ProjectItem) => void;
  onOpenProject: (projectId: number) => void;
  onOpenCreateTeam: () => void;
  onOpenDirectMessage: (userId: number, fullName?: string) => void;
  onToggleHideWatchStats?: () => void;
  discordInviteUrl?: string;
}

export function HomeDashboard({
  user,
  isLocked,
  data,
  leaderboards,
  onSelectTab,
  onToggleJoinCommunity,
  onQuickRateProject,
  onOpenProject,
  onOpenCreateTeam,
  onOpenDirectMessage,
  onToggleHideWatchStats,
  discordInviteUrl,
}: HomeDashboardProps) {
  const [lbTab, setLbTab] = useState<
    'bestProjects' | 'topLearners' | 'topTeamBuilders' | 'topContributors'
  >('bestProjects');
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const lbList =
    (lbTab === 'bestProjects'
      ? leaderboards?.bestProjects
      : lbTab === 'topLearners'
        ? leaderboards?.topLearners
        : lbTab === 'topTeamBuilders'
          ? leaderboards?.topTeamBuilders
          : leaderboards?.topContributors) || [];

  const handleCopyDrive = async (id: number, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  // Fallback placeholders rendered behind blur ONLY when Newcomer is locked
  const communitiesToShow = data?.communities || [
    {
      id: 1,
      slug: 'ai-robotics',
      name: 'AI & Robotics',
      description: 'Connect with students building autonomous systems, vision models, and robotics.',
      iconKey: 'bot',
      memberCount: 12500,
      activitySummary: '42 active builds',
      isJoined: false,
    },
    {
      id: 2,
      slug: 'open-source',
      name: 'Open Source',
      description: 'Share codebases, collaborate on repositories, and earn peer project stars.',
      iconKey: 'lightbulb',
      memberCount: 8700,
      activitySummary: '19 trending repos',
      isJoined: false,
    },
    {
      id: 3,
      slug: 'design-hub',
      name: 'Design & Game Dev',
      description: 'Build interactive experiences, UI design systems, and study together.',
      iconKey: 'gamepad',
      memberCount: 7300,
      activitySummary: '14 UI reviews',
      isJoined: false,
    },
  ];

  // 3x2 Feature Topics Grid matching exact reference layout & user feature requests
  const popularTopics: Array<{
    title: string;
    subtitle: string;
    tab: NavTab;
    icon: typeof FolderGit2;
  }> = [
    {
      title: 'Star Projects',
      subtitle: 'Rate student builds 1–5 ★ & give feedback',
      tab: 'projects',
      icon: Star,
    },
    {
      title: 'Drive Links',
      subtitle: 'Share roadmaps, notes & study materials',
      tab: 'drive-links',
      icon: HardDrive,
    },
    {
      title: 'YouTube Playlists',
      subtitle: 'Add study playlists & watch inside app',
      tab: 'youtube-playlists',
      icon: Youtube,
    },
    {
      title: 'Best Projects Board',
      subtitle: 'Top-rated & most-starred student projects',
      tab: 'leaderboards',
      icon: Trophy,
    },
    {
      title: 'Video Watch Board',
      subtitle: 'In-app study leaderboard (hide anytime)',
      tab: 'leaderboards',
      icon: Play,
    },
    {
      title: 'Form Teams',
      subtitle: 'Create squads, recruit roles & ship ideas',
      tab: 'teams',
      icon: UsersRound,
    },
  ];

  const relativeTime = (iso: string) => {
    const mins = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_300px] gap-5 items-start">
      {/* CENTER MAIN COLUMN */}
      <div className="space-y-6 min-w-0">
        {/* HERO BANNER — Luminous Golden Amber Flowing Waves on Deep Obsidian */}
        <section className="relative rounded-2xl overflow-hidden border border-[#F59E08]/35 bg-gradient-to-r from-[#1A120C] via-[#3A1E0A] to-[#8C4510] min-h-[214px] flex items-center shadow-2xl shadow-black/40">
          {/* Flowing golden-orange sine wave ribbons matching reference hero */}
          <svg
            viewBox="0 0 900 280"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full opacity-95"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="heroAmberGlow" cx="72%" cy="48%" r="55%">
                <stop offset="0%" stopColor="#F59E08" stopOpacity="0.65" />
                <stop offset="45%" stopColor="#EA580C" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#140D08" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="waveStroke1" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#F59E08" stopOpacity="0.04" />
                <stop offset="45%" stopColor="#FBBF24" stopOpacity="0.55" />
                <stop offset="85%" stopColor="#FDE68A" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#FF6B00" stopOpacity="0.25" />
              </linearGradient>
              <linearGradient id="waveFill1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F59E08" stopOpacity="0.02" />
                <stop offset="60%" stopColor="#F59E08" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#FF6B00" stopOpacity="0.38" />
              </linearGradient>
            </defs>
            <rect width="900" height="280" fill="url(#heroAmberGlow)" />
            <path
              d="M280,260 C420,170 490,235 640,145 C740,85 810,165 920,75 L920,280 L280,280 Z"
              fill="url(#waveFill1)"
            />
            {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
              <path
                key={idx}
                d={`M${240 + idx * 14},${248 - idx * 8} C${410 + idx * 8},${140 + idx * 9} ${530 - idx * 10},${235 - idx * 12} ${670 + idx * 5},${120 + idx * 10} C${770 + idx * 6},${55 + idx * 8} ${840},${145 - idx * 9} 920,${40 + idx * 14}`}
                fill="none"
                stroke="url(#waveStroke1)"
                strokeOpacity={0.28 + idx * 0.07}
                strokeWidth={idx === 4 ? '2' : '1.15'}
              />
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#140E0A]/92 via-[#1A110B]/65 to-transparent" />

          <div className="relative z-10 w-full p-4 sm:p-8 flex flex-col justify-center gap-4">
            <div className="max-w-lg">
              <h1 className="font-display font-bold text-xl sm:text-[32px] leading-[1.15] text-[#F8FAFC] text-balance">
                Join the next-gen
                <br />
                student{' '}
                <span className="bg-gradient-to-r from-[#FBBF24] via-[#F59E08] to-[#FF6B00] bg-clip-text text-transparent">
                  Community
                </span>
              </h1>
              <p className="mt-2.5 text-sm text-[#D6CBC2] leading-relaxed max-w-md">
                Connect with brilliant minds, build projects, share Drive roadmaps, and form teams together.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onSelectTab('communities')}
                className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#F59E08] to-[#FF7A00] hover:brightness-110 text-[#140D07] font-semibold text-xs sm:text-sm transition-all shadow-lg shadow-[#F59E08]/25 whitespace-nowrap shrink-0"
              >
                <span>Explore Community</span>
              </button>
              <button
                type="button"
                onClick={onOpenCreateTeam}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black/35 hover:bg-black/55 border border-white/15 text-[#F8FAFC] font-medium text-xs sm:text-sm backdrop-blur-sm transition-colors whitespace-nowrap shrink-0"
              >
                <UsersRound className="w-4 h-4 text-[#F59E08]" />
                <span>Form a Team</span>
              </button>
            </div>
          </div>
        </section>

        {/* Discord Community Quick Banner */}
        {!isLocked && (
          <section className="rounded-2xl px-4 py-3.5 bg-gradient-to-r from-[#5865F2]/15 via-[#1C1510]/80 to-[#1C1510]/60 border border-[#5865F2]/30 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#5865F2]/20 border border-[#5865F2]/35 flex items-center justify-center shrink-0">
                <Headphones className="w-4.5 h-4.5 text-[#A5B4FC]" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F8FAFC]">
                  Voice Rooms have moved to Discord
                </div>
                <p className="text-[11px] text-[#B8ABA0] truncate">
                  Free unlimited voice chat, study rooms & instant community help.
                </p>
              </div>
            </div>
            {discordInviteUrl ? (
              <a
                href={discordInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <span>Join Discord</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            ) : (
              <button
                type="button"
                onClick={() => onSelectTab('discord')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F59E08] hover:bg-[#FF6B00] text-[#140D07] text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <span>Open Discord Hub</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </section>
        )}

        {/* FEATURED COMMUNITIES — Exact 3-Column Frosted Glass Cards with Full-Width Amber Join Buttons */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-semibold text-base text-[#F8FAFC] flex items-center gap-2">
              <span>Featured Communities</span>
              {isLocked && <Lock className="w-3.5 h-3.5 text-[#8C7F75]" />}
            </h2>
            <button
              type="button"
              onClick={() => onSelectTab('communities')}
              className="text-xs font-medium text-[#F59E08] hover:text-[#FF6B00] hover:underline whitespace-nowrap"
            >
              See all
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {communitiesToShow.slice(0, 3).map((comm) => (
              <div
                key={comm.id}
                className="rounded-2xl p-4 pridvian-glass hover:border-[#F59E08]/40 transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <CommunityIcon iconKey={comm.iconKey} />
                    <span className="text-[11px] text-[#B8ABA0] tabular-nums">
                      {formatCompactCount(comm.memberCount)} members
                    </span>
                  </div>
                  <div>
                    <h3 className="font-display font-semibold text-[15px] text-[#F8FAFC]">
                      {comm.name}
                    </h3>
                    <p className="text-xs text-[#C7B9AE] mt-1 line-clamp-2 leading-relaxed">
                      {comm.description || comm.activitySummary}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleJoinCommunity(comm.id)}
                  className={`w-full py-2 rounded-xl text-xs font-semibold transition-all ${
                    comm.isJoined
                      ? 'bg-[#F59E08]/12 text-[#FBBF24] border border-[#F59E08]/45 hover:bg-[#F59E08]/20'
                      : 'bg-gradient-to-r from-[#F59E08] to-[#FF7A00] hover:brightness-110 text-[#140D07] shadow-md shadow-[#F59E08]/15'
                  }`}
                >
                  {comm.isJoined ? 'Joined' : 'Join'}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* POPULAR TOPICS / CORE HUB FEATURES — Unified Smoked Glass Frame + 3x2 Grid matching Reference */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-semibold text-base text-[#F8FAFC] flex items-center gap-2">
              <span>Popular Features</span>
              {isLocked && <Lock className="w-3.5 h-3.5 text-[#8C7F75]" />}
            </h2>
            <button
              type="button"
              onClick={() => onSelectTab('explore')}
              className="text-xs font-medium text-[#F59E08] hover:text-[#FF6B00] hover:underline whitespace-nowrap"
            >
              See all
            </button>
          </div>

          <div className="rounded-2xl p-3 pridvian-glass">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {popularTopics.map((topic) => {
                const Icon = topic.icon;
                return (
                  <button
                    key={topic.title}
                    type="button"
                    onClick={() => onSelectTab(topic.tab)}
                    className="p-3.5 rounded-xl bg-black/25 hover:bg-black/40 border border-white/[0.08] hover:border-[#F59E08]/45 transition-all flex items-center justify-between gap-3 text-left"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F8FAFC] truncate">
                        {topic.title}
                      </div>
                      <div className="text-[11px] text-[#B8ABA0] truncate mt-0.5">
                        {topic.subtitle}
                      </div>
                    </div>
                    <div className="w-8 h-8 rounded-full bg-[#F59E08]/12 border border-[#F59E08]/30 flex items-center justify-center text-[#F59E08] shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* ACTIONABLE WORKSPACE BENTO: STAR PROJECTS | DRIVE LINKS | YOUTUBE PLAYLISTS */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Star Projects */}
          <div className="rounded-2xl p-4 pridvian-glass flex flex-col justify-start gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-sm text-[#F8FAFC] flex items-center gap-2">
                <Star className="w-4 h-4 text-[#F59E08] fill-[#F59E08]" />
                <span>Star Projects</span>
              </h2>
              <button
                type="button"
                onClick={() => onSelectTab('projects')}
                className="text-xs font-medium text-[#F59E08] hover:underline inline-flex items-center gap-1"
              >
                <span>See all</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="space-y-2.5">
              {(data?.topProjects || []).slice(0, 3).map((proj) => (
                <div
                  key={proj.id}
                  className="flex items-center gap-2.5 p-2 rounded-xl bg-black/25 border border-white/[0.07] hover:border-[#F59E08]/40 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProject(proj.id)}
                    className="w-13 h-11 rounded-lg overflow-hidden shrink-0 bg-black/40"
                  >
                    <img
                      src={proj.thumbnailUrl}
                      alt={proj.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onOpenProject(proj.id)}
                      className="text-xs font-semibold text-[#F8FAFC] hover:text-[#F59E08] truncate block text-left w-full"
                    >
                      {proj.title}
                    </button>
                    <div className="flex items-center justify-between gap-2 mt-1">
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#F59E08] font-medium tabular-nums">
                        <Star className="w-3 h-3 fill-[#F59E08]" />
                        {proj.averageRating.toFixed(1)}
                        <span className="text-[#B8ABA0]">({proj.ratingCount})</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onQuickRateProject(proj)}
                        className="px-2 py-0.5 rounded-md bg-[#F59E08]/18 hover:bg-[#F59E08]/30 border border-[#F59E08]/35 text-[10px] font-semibold text-[#FBBF24] whitespace-nowrap"
                      >
                        ★ Give Star
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              {(!data || data.topProjects.length === 0) && (
                <div className="py-6 text-center text-xs text-[#B8ABA0]">
                  {isLocked ? 'Protected project showcase' : 'No projects published yet.'}
                </div>
              )}
            </div>
          </div>

          {/* Drive Links (Roadmaps & Study Materials) */}
          <div className="rounded-2xl p-4 pridvian-glass flex flex-col justify-start gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-sm text-[#F8FAFC] flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-[#F59E08]" />
                <span>Drive Links</span>
              </h2>
              <button
                type="button"
                onClick={() => onSelectTab('drive-links')}
                className="text-xs font-medium text-[#F59E08] hover:underline inline-flex items-center gap-1"
              >
                <span>Share</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="space-y-2.5">
              {(data?.driveLinks || []).slice(0, 3).map((res) => (
                <div
                  key={res.id}
                  className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-black/25 border border-white/[0.07] hover:border-[#F59E08]/40 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectTab('drive-links')}
                    className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                  >
                    <div className="w-9 h-9 rounded-lg bg-[#F59E08]/15 border border-[#F59E08]/30 flex items-center justify-center shrink-0">
                      <HardDrive className="w-4 h-4 text-[#F59E08]" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#F8FAFC] truncate">{res.title}</div>
                      <div className="text-[11px] text-[#B8ABA0] truncate">
                        {res.category} · {relativeTime(res.createdAt)}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyDrive(res.id, res.driveUrl)}
                    aria-label={`Copy link for ${res.title}`}
                    className="p-2 rounded-lg bg-white/[0.06] hover:bg-[#F59E08]/20 text-[#B8ABA0] hover:text-[#F59E08] transition-colors shrink-0"
                  >
                    {copiedId === res.id ? (
                      <Check className="w-3.5 h-3.5 text-[#F59E08]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              ))}
              {(!data || data.driveLinks.length === 0) && (
                <div className="py-6 text-center text-xs text-[#B8ABA0]">
                  {isLocked ? 'Protected Drive library' : 'No Drive links shared yet.'}
                </div>
              )}
            </div>
          </div>

          {/* YouTube Playlists */}
          <div className="rounded-2xl p-4 pridvian-glass flex flex-col justify-start gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-sm text-[#F8FAFC] flex items-center gap-2">
                <Youtube className="w-4 h-4 text-[#FF6B00]" />
                <span>YouTube Playlists</span>
              </h2>
              <button
                type="button"
                onClick={() => onSelectTab('youtube-playlists')}
                className="text-xs font-medium text-[#F59E08] hover:underline inline-flex items-center gap-1"
              >
                <span>Add</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="space-y-2.5">
              {(data?.playlists || []).slice(0, 3).map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => onSelectTab('youtube-playlists')}
                  className="w-full flex items-center justify-between gap-2.5 p-2 rounded-xl bg-black/25 border border-white/[0.07] hover:border-[#F59E08]/40 transition-colors text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative w-13 h-10 rounded-lg overflow-hidden shrink-0 bg-black/40">
                      <img
                        src={pl.thumbnailUrl}
                        alt={pl.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                        <Play className="w-3.5 h-3.5 text-[#F59E08] fill-[#F59E08]" />
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#F8FAFC] truncate">{pl.title}</div>
                      <div className="text-[11px] text-[#B8ABA0] tabular-nums">
                        {pl.videoCount} videos
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#B8ABA0] shrink-0" />
                </button>
              ))}
              {(!data || data.playlists.length === 0) && (
                <div className="py-6 text-center text-xs text-[#B8ABA0]">
                  {isLocked ? 'Protected playlists' : 'No playlists added yet.'}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* LEADERBOARDS (BEST PROJECTS + IN-APP VIDEO WATCH BOARD WITH HIDE OPTION) & FORM TEAMS */}
        <section className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-4">
          <div className="rounded-2xl p-4 pridvian-glass space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="font-display font-semibold text-sm text-[#F8FAFC] flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#F59E08]" />
                  <span>Leaderboards</span>
                </h2>
                <div className="flex items-center gap-1 bg-black/30 p-1 rounded-lg border border-white/[0.08] flex-wrap">
                  {[
                    { id: 'bestProjects' as const, label: 'Best Projects' },
                    { id: 'topLearners' as const, label: 'Video Watchers' },
                    { id: 'topTeamBuilders' as const, label: 'Team Builders' },
                    { id: 'topContributors' as const, label: 'Drive Sharers' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setLbTab(t.id)}
                      className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                        lbTab === t.id
                          ? 'bg-[#F59E08] text-[#140D07] font-semibold'
                          : 'text-[#B8ABA0] hover:text-[#F8FAFC]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {lbTab === 'topLearners' && onToggleHideWatchStats && !isLocked && (
                  <button
                    type="button"
                    onClick={onToggleHideWatchStats}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors whitespace-nowrap ${
                      user.privacy.optOutLearningLeaderboard
                        ? 'bg-[#F59E08]/15 border-[#F59E08]/40 text-[#FBBF24]'
                        : 'bg-black/30 border-white/[0.1] text-[#B8ABA0] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {user.privacy.optOutLearningLeaderboard ? (
                      <>
                        <EyeOff className="w-3 h-3" />
                        <span>Hidden</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3 h-3" />
                        <span>Hide Me</span>
                      </>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSelectTab('leaderboards')}
                  className="text-xs font-medium text-[#F59E08] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>See all</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {lbList.slice(0, 5).map((entry) => (
                <button
                  key={`${lbTab}-${entry.id}`}
                  type="button"
                  onClick={() => onSelectTab('leaderboards')}
                  className="p-3 rounded-xl bg-black/25 border border-white/[0.07] hover:border-[#F59E08]/45 flex flex-col items-center text-center gap-2 transition-colors relative"
                >
                  <span className="absolute top-2 left-2.5 text-[11px] font-bold tabular-nums">
                    {entry.rank <= 3 ? (
                      <Crown
                        className={`w-3.5 h-3.5 ${
                          entry.rank === 1
                            ? 'text-[#F59E08]'
                            : entry.rank === 2
                              ? 'text-[#E5E7EB]'
                              : 'text-[#D97706]'
                        }`}
                      />
                    ) : (
                      <span className="text-[#B8ABA0]">{entry.rank}</span>
                    )}
                  </span>
                  <Avatar src={entry.avatarUrl} name={entry.name} size="md" />
                  <div className="w-full min-w-0">
                    <div className="text-xs font-semibold text-[#F8FAFC] truncate">{entry.name}</div>
                    <div className="text-[11px] font-semibold text-[#F59E08] mt-0.5 tabular-nums">
                      {entry.score} ★
                    </div>
                  </div>
                </button>
              ))}
              {lbList.length === 0 && (
                <div className="col-span-full py-6 text-center text-xs text-[#B8ABA0]">
                  {isLocked ? 'Protected rankings' : 'Rankings will populate as members contribute.'}
                </div>
              )}
            </div>
          </div>

          {/* Make & Form Teams Card */}
          <div className="rounded-2xl p-4 pridvian-glass flex items-center justify-between gap-3 relative overflow-hidden">
            <div className="space-y-2.5 relative z-10 max-w-[60%]">
              <div className="flex items-center gap-2 font-display font-semibold text-sm text-[#F8FAFC]">
                <UsersRound className="w-4 h-4 text-[#F59E08]" />
                <span>Make & Form Teams</span>
              </div>
              <p className="text-xs text-[#C7B9AE] leading-relaxed">
                Find teammates, pitch project ideas, and build your squad together.
              </p>
              <button
                type="button"
                onClick={onOpenCreateTeam}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#F59E08] to-[#FF7A00] hover:brightness-110 text-[#140D07] font-semibold text-xs transition-all whitespace-nowrap"
              >
                <span>Create Team</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="w-28 h-28 rounded-xl overflow-hidden border border-white/10 shrink-0 hidden sm:block">
              <img
                src="/src/assets/images/team_collaboration_studio_1797794373856.jpg"
                alt="Students collaborating around laptops"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover sepia-[0.25] saturate-125"
              />
            </div>
          </div>
        </section>
      </div>

      {/* RIGHT PANEL — Exact Match to Reference Structure */}
      <aside className="space-y-4">
        {/* User Profile Card */}
        <div className="rounded-2xl p-4 pridvian-glass space-y-3">
          <div className="flex items-start gap-3">
            <Avatar src={user.avatarUrl} name={user.fullName} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h2 className="font-display font-bold text-sm text-[#F8FAFC] truncate">
                  {user.fullName}
                </h2>
                {user.membershipStatus === 'selected' && (
                  <BadgeCheck className="w-4 h-4 text-[#3B82F6] shrink-0" />
                )}
              </div>
              <div className="text-xs text-[#B8ABA0] truncate">
                {user.course || user.college || 'Student Builder'}
              </div>
              <p className="text-xs text-[#D6CBC2] mt-1 line-clamp-2">
                {user.bio || 'Complete your bio to help collaborators discover your work.'}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSelectTab('profile')}
                  className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-[11px] font-medium text-[#F8FAFC] inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>View Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab('academic-form')}
                  className="px-3 py-1.5 rounded-lg bg-[#F59E08]/15 hover:bg-[#F59E08]/25 border border-[#F59E08]/35 text-[11px] font-medium text-[#FBBF24] inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>Student Form</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Online Members */}
        <div className="rounded-2xl p-4 pridvian-glass space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-sm text-[#F8FAFC]">Online Members</h3>
            <span className="text-xs font-medium text-[#F59E08] tabular-nums">
              {data ? `${data.onlineCount} online` : '—'}
            </span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {(data?.onlineMembers || []).slice(0, 5).map((m) => (
              <button
                key={m.userId}
                type="button"
                title={`Message ${m.fullName}`}
                onClick={() =>
                  m.userId === user.userId
                    ? onSelectTab('profile')
                    : onOpenDirectMessage(m.userId, m.fullName)
                }
                className="rounded-full hover:scale-105 transition-transform"
              >
                <Avatar src={m.avatarUrl} name={m.fullName} size="md" online />
              </button>
            ))}
            {data && data.onlineCount > 5 && (
              <button
                type="button"
                onClick={() => onSelectTab('explore')}
                className="w-10 h-10 rounded-full bg-white/[0.07] border border-white/[0.1] text-xs font-semibold text-[#F8FAFC] flex items-center justify-center hover:border-[#F59E08]"
              >
                +{data.onlineCount - 5}
              </button>
            )}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="rounded-2xl p-4 pridvian-glass space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-sm text-[#F8FAFC]">Recent Activity</h3>
            <button
              type="button"
              onClick={() => onSelectTab('explore')}
              className="text-xs font-medium text-[#F59E08] hover:underline"
            >
              See all
            </button>
          </div>
          <div className="space-y-2">
            {(data?.recentActivity || []).slice(0, 4).map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => onSelectTab(act.targetTab)}
                className="w-full flex items-center justify-between gap-2.5 text-left p-1.5 rounded-xl hover:bg-white/[0.06] transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar src={act.actorAvatar} name={act.actorName} size="xs" />
                  <p className="text-xs text-[#E5E7EB] leading-snug line-clamp-2">{act.summary}</p>
                </div>
                <span className="text-[10.5px] text-[#B8ABA0] shrink-0 tabular-nums">
                  {relativeTime(act.createdAt)}
                </span>
              </button>
            ))}
            {(!data || data.recentActivity.length === 0) && (
              <div className="py-4 text-center text-xs text-[#B8ABA0]">
                {isLocked ? 'Locked until selection' : 'No recent activity yet.'}
              </div>
            )}
          </div>
        </div>

        {/* Trending & Community */}
        <div className="rounded-2xl p-4 pridvian-glass space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-sm text-[#F8FAFC] flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-[#F59E08]" />
              <span>Trending & Community</span>
            </h3>
            <button
              type="button"
              onClick={() => onSelectTab('projects')}
              className="text-xs font-medium text-[#F59E08] hover:underline"
            >
              See all
            </button>
          </div>
          <div className="space-y-2">
            {(data?.trendingProjects || []).slice(0, 2).map((proj) => (
              <button
                key={proj.id}
                type="button"
                onClick={() => onOpenProject(proj.id)}
                className="w-full flex items-center gap-3 p-2 rounded-xl bg-black/25 border border-white/[0.07] hover:border-[#F59E08]/45 transition-colors text-left"
              >
                <div className="w-12 h-10 rounded-lg overflow-hidden shrink-0 bg-black/40">
                  <img
                    src={proj.thumbnailUrl}
                    alt={proj.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#F8FAFC] truncate">{proj.title}</div>
                  <div className="text-[11px] text-[#B8ABA0] flex items-center gap-1.5 tabular-nums">
                    <span>{formatCompactCount(proj.viewCount)} views</span>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {discordInviteUrl ? (
            <a
              href={discordInviteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#5865F2] to-[#7C8CFF] hover:brightness-110 text-white font-semibold text-xs transition-all flex items-center justify-center gap-2 shadow-md shadow-[#5865F2]/20"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>Join Discord Community</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => onSelectTab('discord')}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#F59E08] to-[#FF7A00] hover:brightness-110 text-[#140D07] font-semibold text-xs transition-all flex items-center justify-center gap-2 shadow-md shadow-[#F59E08]/20"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>Join Discord Community</span>
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
