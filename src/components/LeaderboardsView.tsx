import { useEffect, useState } from 'react';
import { Award, Crown, Eye, EyeOff, Info, Play, Sparkles, Trophy, Users } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { LeaderboardEntry, NavTab, UserProfile } from '../shared/types';
import { Avatar } from './Avatar';

interface LeaderboardsViewProps {
  user: UserProfile;
  onSelectTab: (tab: NavTab) => void;
  onOpenDirectMessage: (userId: number, fullName?: string) => void;
  onToggleHideWatchStats: () => Promise<void>;
}

interface LeaderboardResponse {
  bestProjects: LeaderboardEntry[];
  topLearners: LeaderboardEntry[];
  topTeamBuilders: LeaderboardEntry[];
  topContributors: LeaderboardEntry[];
  risingTalent: LeaderboardEntry[];
  disclaimer: string;
}

const TABS = [
  { id: 'bestProjects' as const, label: 'Best Projects', icon: Trophy },
  { id: 'topLearners' as const, label: 'Video Watchers', icon: Play },
  { id: 'topTeamBuilders' as const, label: 'Team Builders', icon: Users },
  { id: 'topContributors' as const, label: 'Drive Sharers', icon: Award },
  { id: 'risingTalent' as const, label: 'Rising Talent', icon: Sparkles },
];

export function LeaderboardsView({
  user,
  onSelectTab,
  onOpenDirectMessage,
  onToggleHideWatchStats,
}: LeaderboardsViewProps) {
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [activeBoard, setActiveBoard] = useState<
    'bestProjects' | 'topLearners' | 'topTeamBuilders' | 'topContributors' | 'risingTalent'
  >('bestProjects');
  const [timeframe, setTimeframe] = useState<'weekly' | 'monthly' | 'all'>('all');
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);

  const loadLeaderboards = () => {
    setLoading(true);
    apiFetch<LeaderboardResponse>(
      `/api/leaderboards?timeframe=${timeframe}&category=${encodeURIComponent(category)}`
    )
      .then(setData)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadLeaderboards();
  }, [timeframe, category]);

  const handleToggleHide = async () => {
    setToggling(true);
    try {
      await onToggleHideWatchStats();
      loadLeaderboards();
    } finally {
      setToggling(false);
    }
  };

  const entries = data ? data[activeBoard] : [];
  const isHidden = user.privacy.optOutLearningLeaderboard;

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-[#F8FAFC] flex items-center gap-2.5">
            <Trophy className="w-6 h-6 text-[#F59E08]" />
            <span>Community Leaderboards</span>
          </h1>
          <p className="text-sm text-[#B8ABA0] mt-0.5">
            Rankings for Best Projects, in-app Video Watchers, Team Builders, and Drive Resource Sharers.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={toggling}
            onClick={handleToggleHide}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors ${
              isHidden
                ? 'bg-[#F59E08]/15 border-[#F59E08]/45 text-[#FBBF24]'
                : 'pridvian-glass text-[#F8FAFC] hover:border-[#F59E08]/40'
            }`}
          >
            {isHidden ? (
              <>
                <EyeOff className="w-3.5 h-3.5 text-[#F59E08]" />
                <span>Hidden on Watch Board (Click to Show)</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5 text-[#F59E08]" />
                <span>Hide My Watch Activity</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('settings')}
            className="px-3 py-2 rounded-xl pridvian-glass text-xs font-medium text-[#B8ABA0] hover:text-[#F8FAFC]"
          >
            Privacy Settings
          </button>
        </div>
      </div>

      {/* Category & Timeframe Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pridvian-glass p-3.5 rounded-2xl">
        <div className="flex items-center gap-1.5 flex-wrap">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeBoard === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveBoard(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-[#F59E08] to-[#FF7A00] text-[#140D07]'
                    : 'bg-black/25 text-[#B8ABA0] hover:text-[#F8FAFC]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Timeframe"
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value as typeof timeframe)}
            className="px-3 py-1.5 rounded-xl bg-black/35 border border-white/[0.1] text-xs text-[#F8FAFC]"
          >
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="all">All Time</option>
          </select>

          {activeBoard === 'bestProjects' && (
            <select
              aria-label="Category filter"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-black/35 border border-white/[0.1] text-xs text-[#F8FAFC]"
            >
              <option value="all">All Categories</option>
              <option value="AI & Robotics">AI & Robotics</option>
              <option value="AI & Machine Learning">AI & Machine Learning</option>
              <option value="Climate & Data Viz">Climate & Data Viz</option>
              <option value="Hardware & IoT">Hardware & IoT</option>
            </select>
          )}
        </div>
      </div>

      {data?.disclaimer && activeBoard === 'bestProjects' && (
        <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl pridvian-glass text-xs text-[#B8ABA0]">
          <Info className="w-4 h-4 text-[#F59E08] shrink-0" />
          <span>{data.disclaimer}</span>
        </div>
      )}

      {activeBoard === 'topLearners' && (
        <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl pridvian-glass text-xs text-[#B8ABA0]">
          <Play className="w-4 h-4 text-[#F59E08] shrink-0" />
          <span>
            Tracks verified in-app YouTube playlist watch time & lesson completions. Use “Hide My Watch Activity” anytime to opt out privately.
          </span>
        </div>
      )}

      {/* Ranked Table */}
      <div className="rounded-2xl pridvian-glass overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#B8ABA0]">Computing rankings...</div>
        ) : entries.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#B8ABA0]">
            No entries recorded for this timeframe yet.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {entries.map((e) => (
              <div
                key={`${activeBoard}-${e.id}-${e.rank}`}
                className="px-3 sm:px-5 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 sm:gap-4 hover:bg-white/[0.04] transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-8 flex items-center justify-center shrink-0 tabular-nums">
                    {e.rank <= 3 ? (
                      <Crown
                        className={`w-5 h-5 ${
                          e.rank === 1
                            ? 'text-[#F59E08]'
                            : e.rank === 2
                              ? 'text-[#CBD5E1]'
                              : 'text-[#D97706]'
                        }`}
                      />
                    ) : (
                      <span className="text-sm font-bold text-[#B8ABA0]">#{e.rank}</span>
                    )}
                  </div>
                  <Avatar src={e.avatarUrl} name={e.name} size="md" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#F8FAFC] truncate">{e.name}</div>
                    <div className="text-xs text-[#B8ABA0] truncate">{e.subtitle}</div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 sm:gap-4 shrink-0 ml-auto sm:ml-0">
                  <div className="text-right">
                    <div className="text-sm font-bold text-[#F59E08] tabular-nums">
                      {e.metricLabel}
                    </div>
                    {e.secondaryLabel && (
                      <div className="text-[11px] text-[#B8ABA0] tabular-nums">
                        {e.secondaryLabel}
                      </div>
                    )}
                  </div>
                  {e.userId && e.userId !== user.userId && (
                    <button
                      type="button"
                      onClick={() => onOpenDirectMessage(e.userId!, e.name)}
                      className="px-3 py-1.5 rounded-xl bg-black/30 border border-white/[0.1] hover:border-[#F59E08] text-xs font-medium text-[#F8FAFC]"
                    >
                      Message
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
