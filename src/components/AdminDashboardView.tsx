import { useEffect, useState, type ReactNode } from 'react';
import {
  Activity,
  Ban,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Clock,
  Database,
  FileSpreadsheet,
  Flag,
  FolderKanban,
  Layers,
  LifeBuoy,
  ListVideo,
  MessageSquare,
  PieChart,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  TrendingUp,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  UsersRound,
  Wifi,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type {
  AcademicDetailsRecord,
  EngineeringAssessmentAdminResponse,
  EngineeringAssessmentAdminRow,
  UserProfile,
} from '../shared/types';
import { Avatar } from './Avatar';

interface AdminOverview {
  discordInviteUrl?: string;
  stats: {
    totalUsers: number;
    selectedMembers: number;
    newcomers: number;
    suspendedUsers: number;
    onlineUsers: number;
    active24h: number;
    projectCount: number;
    teamCount: number;
    resourceCount: number;
    playlistCount: number;
    communityCount: number;
    openReportsCount: number;
    resolvedReportsCount: number;
    dismissedReportsCount: number;
    totalReportsCount: number;
    messageCount: number;
    openSupportCount: number;
    totalSupportCount: number;
    academicFormsCount: number;
  };
  charts: {
    signupsByDay: Array<{ date: string; label: string; count: number }>;
    contentByDay: Array<{
      date: string;
      label: string;
      projects: number;
      teams: number;
      resources: number;
      playlists: number;
    }>;
    projectsByCategory: Array<{ label: string; value: number }>;
    resourcesByCategory: Array<{ label: string; value: number }>;
    playlistsByTopic: Array<{ label: string; value: number }>;
  };
  recentUsers: Array<{
    id: number;
    email: string;
    role: 'student' | 'moderator' | 'admin';
    membershipStatus: 'newcomer' | 'selected';
    isSuspended: boolean;
    fullName: string;
    avatarUrl: string;
    college: string;
    course: string;
    createdAt: string;
  }>;
  users: Array<{
    id: number;
    email: string;
    role: 'student' | 'moderator' | 'admin';
    membershipStatus: 'newcomer' | 'selected';
    isSuspended: boolean;
    fullName: string;
    avatarUrl: string;
    college: string;
    course: string;
    year: string;
    createdAt: string;
  }>;
  reports: Array<{
    id: number;
    reporterName: string;
    targetType: string;
    targetId: number;
    reason: string;
    status: string;
    resolutionNote: string;
    createdAt: string;
  }>;
  auditLogs: Array<{
    id: number;
    actorName: string;
    targetUserId: number | null;
    action: string;
    details: string;
    createdAt: string;
  }>;
}

interface AdminDashboardViewProps {
  user: UserProfile;
}

function Panel({
  title,
  subtitle,
  icon,
  children,
  className = '',
}: {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl p-4 sm:p-5 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] ${className}`}
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 className="font-display font-semibold text-sm text-[#F8FAFC] flex items-center gap-2">
            {icon}
            <span>{title}</span>
          </h2>
          {subtitle && <p className="text-[11px] text-[#B8ABA0] mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}

function DonutChart({
  segments,
  centerLabel,
  centerValue,
}: {
  segments: Array<{ label: string; value: number; color: string }>;
  centerLabel: string;
  centerValue: string | number;
}) {
  const total = segments.reduce((sum, seg) => sum + seg.value, 0);
  const safeTotal = total || 1;
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex items-center gap-5 flex-wrap">
      <div className="relative w-32 h-32 shrink-0">
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="12"
          />
          {segments.map((seg, i) => {
            const dash = (seg.value / safeTotal) * circumference;
            const circle = (
              <circle
                key={i}
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth="12"
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={-offset}
              />
            );
            offset += dash;
            return circle;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display font-bold text-xl text-[#F8FAFC] tabular-nums">
            {centerValue}
          </span>
          <span className="text-[10px] text-[#B8ABA0]">{centerLabel}</span>
        </div>
      </div>
      <div className="space-y-2 min-w-0 flex-1">
        {segments.map((seg) => (
          <div key={seg.label} className="flex items-center justify-between gap-3 text-xs">
            <span className="flex items-center gap-2 text-[#D1D5DB] min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ background: seg.color }}
              />
              <span className="truncate">{seg.label}</span>
            </span>
            <span className="text-[#F8FAFC] font-semibold tabular-nums shrink-0">
              {seg.value}{' '}
              <span className="text-[#8C7F75] font-normal">
                ({Math.round((seg.value / safeTotal) * 100)}%)
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SignupsChart({ data }: { data: AdminOverview['charts']['signupsByDay'] }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div className="flex items-end gap-2 h-44">
      {data.map((d, i) => (
        <div key={`${d.date}-${i}`} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
          <div className="text-[10px] text-[#F59E08] font-semibold tabular-nums">{d.count}</div>
          <div className="w-full flex items-end h-28 rounded-t-lg bg-white/[0.04] overflow-hidden">
            <div
              className="w-full rounded-t-lg bg-gradient-to-t from-[#F59E08] to-[#FBBF24] transition-all duration-500"
              style={{
                height: `${(d.count / max) * 100}%`,
                minHeight: d.count > 0 ? '6px' : '0px',
              }}
            />
          </div>
          <div className="text-[10px] text-[#B8ABA0] truncate w-full text-center">{d.label}</div>
        </div>
      ))}
    </div>
  );
}

function ContentChart({ data }: { data: AdminOverview['charts']['contentByDay'] }) {
  const colors: Array<{ key: keyof Omit<(typeof data)[number], 'date' | 'label'>; label: string; color: string }> = [
    { key: 'projects', label: 'Projects', color: '#F59E08' },
    { key: 'teams', label: 'Teams', color: '#60A5FA' },
    { key: 'resources', label: 'Resources', color: '#34D399' },
    { key: 'playlists', label: 'Playlists', color: '#C084FC' },
  ];
  const totals = data.map((d) => d.projects + d.teams + d.resources + d.playlists);
  const max = Math.max(1, ...totals);

  return (
    <div>
      <div className="flex items-end gap-2 h-40">
        {data.map((d, i) => (
          <div
            key={`${d.date}-${i}`}
            className="flex-1 flex flex-col items-center gap-1.5 min-w-0 h-full justify-end"
          >
            <div className="text-[10px] text-[#F8FAFC] font-semibold tabular-nums">
              {totals[i]}
            </div>
            <div className="w-full flex flex-col-reverse h-28 rounded-t-lg bg-white/[0.04] overflow-hidden">
              {colors.map((c) => {
                const value = d[c.key];
                if (!value) return null;
                return (
                  <div
                    key={c.key}
                    title={`${c.label}: ${value}`}
                    style={{
                      height: `${(value / max) * 100}%`,
                      background: c.color,
                      minHeight: '4px',
                    }}
                  />
                );
              })}
            </div>
            <div className="text-[10px] text-[#B8ABA0] truncate w-full text-center">
              {d.label}
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3">
        {colors.map((c) => (
          <span key={c.key} className="flex items-center gap-1.5 text-[11px] text-[#B8ABA0]">
            <span className="w-2.5 h-2.5 rounded-sm" style={{ background: c.color }} />
            {c.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function HorizontalBars({
  items,
  color = '#F59E08',
  emptyText,
}: {
  items: Array<{ label: string; value: number }>;
  color?: string;
  emptyText: string;
}) {
  if (items.length === 0) {
    return <div className="py-8 text-center text-xs text-[#B8ABA0]">{emptyText}</div>;
  }
  const max = Math.max(1, ...items.map((it) => it.value));
  return (
    <div className="space-y-2.5">
      {items.slice(0, 8).map((it) => (
        <div key={it.label}>
          <div className="flex items-center justify-between text-[11px] mb-1 gap-2">
            <span className="text-[#D1D5DB] truncate">{it.label}</span>
            <span className="text-[#F8FAFC] font-semibold tabular-nums">{it.value}</span>
          </div>
          <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${(it.value / max) * 100}%`, background: color }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function formatJoined(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function AdminDashboardView({ user }: AdminDashboardViewProps) {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<
    'overview' | 'users' | 'assessments' | 'reports' | 'audit' | 'community'
  >('overview');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [discordUrl, setDiscordUrl] = useState('');
  const [discordMsg, setDiscordMsg] = useState('');
  const [savingDiscord, setSavingDiscord] = useState(false);
  const [inspectedForm, setInspectedForm] = useState<{
    student: { id: number; email: string; fullName: string; membershipStatus: string };
    academicDetails: AcademicDetailsRecord;
  } | null>(null);
  const [loadingForm, setLoadingForm] = useState(false);
  const [assessmentsData, setAssessmentsData] =
    useState<EngineeringAssessmentAdminResponse | null>(null);
  const [assessmentsLoading, setAssessmentsLoading] = useState(false);
  const [assessmentsError, setAssessmentsError] = useState('');
  const [inspectedAssessment, setInspectedAssessment] =
    useState<EngineeringAssessmentAdminRow | null>(null);

  const inspectAcademicForm = async (userId: number) => {
    setLoadingForm(true);
    try {
      const res = await apiFetch<{
        student: { id: number; email: string; fullName: string; membershipStatus: string };
        academicDetails: AcademicDetailsRecord;
      }>(`/api/admin/users/${userId}/academic-details`);
      setInspectedForm(res);
    } catch {
      // ignore
    } finally {
      setLoadingForm(false);
    }
  };

  const load = async () => {
    setError('');
    setRefreshing(true);
    try {
      const res = await apiFetch<AdminOverview>(
        `/api/admin/overview?q=${encodeURIComponent(query)}`
      );
      setData(res);
      setLastUpdated(new Date());
      setDiscordUrl(res.discordInviteUrl || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console.');
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const loadAssessments = async () => {
    if (user.role !== 'admin') return;
    setAssessmentsError('');
    setAssessmentsLoading(true);
    try {
      const res = await apiFetch<EngineeringAssessmentAdminResponse>(
        '/api/admin/engineering-assessments'
      );
      setAssessmentsData(res);
    } catch (err) {
      setAssessmentsError(
        err instanceof Error ? err.message : 'Unable to load engineering assessments.'
      );
    } finally {
      setAssessmentsLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'assessments' && user.role === 'admin') {
      void loadAssessments();
    }
  }, [tab, user.role]);

  const saveDiscordInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setDiscordMsg('');
    setSavingDiscord(true);
    try {
      await apiFetch('/api/admin/settings/discord', {
        method: 'POST',
        body: JSON.stringify({ discordInviteUrl: discordUrl.trim() }),
      });
      setDiscordMsg('Saved! The Discord button is now live across the app.');
      await load();
    } catch (err) {
      setDiscordMsg(err instanceof Error ? err.message : 'Unable to save Discord invite URL.');
    } finally {
      setSavingDiscord(false);
    }
  };

  const setMembership = async (userId: number, membershipStatus: 'selected' | 'newcomer') => {
    await apiFetch(`/api/admin/users/${userId}/membership`, {
      method: 'POST',
      body: JSON.stringify({ membershipStatus }),
    });
    await load();
  };

  const setRole = async (userId: number, role: 'student' | 'moderator') => {
    await apiFetch(`/api/admin/users/${userId}/role`, {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
    await load();
  };

  const setSuspended = async (userId: number, isSuspended: boolean) => {
    await apiFetch(`/api/admin/users/${userId}/suspend`, {
      method: 'POST',
      body: JSON.stringify({ isSuspended }),
    });
    await load();
  };

  const resolveReport = async (
    reportId: number,
    status: 'resolved' | 'dismissed',
    removeTarget: boolean
  ) => {
    await apiFetch(`/api/admin/reports/${reportId}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ status, removeTarget }),
    });
    await load();
  };

  if (error) {
    return (
      <div className="p-6 rounded-2xl bg-[#EF4444]/15 border border-[#EF4444]/35 text-sm text-[#FCA5A5]">
        {error}
      </div>
    );
  }

  const statCards = data
    ? [
        {
          label: 'Registered Users',
          val: data.stats.totalUsers,
          icon: <Users className="w-4 h-4" />,
          color: '#F59E08',
        },
        {
          label: 'Selected Members',
          val: data.stats.selectedMembers,
          icon: <UserCheck className="w-4 h-4" />,
          color: '#34D399',
        },
        {
          label: 'Newcomers',
          val: data.stats.newcomers,
          icon: <UserPlus className="w-4 h-4" />,
          color: '#60A5FA',
        },
        {
          label: 'Online Now',
          val: data.stats.onlineUsers,
          icon: <Wifi className="w-4 h-4" />,
          color: '#22D3EE',
        },
        {
          label: 'Active (24h)',
          val: data.stats.active24h,
          icon: <Activity className="w-4 h-4" />,
          color: '#A78BFA',
        },
        {
          label: 'Suspended',
          val: data.stats.suspendedUsers,
          icon: <Ban className="w-4 h-4" />,
          color: '#F87171',
        },
        {
          label: 'Projects',
          val: data.stats.projectCount,
          icon: <FolderKanban className="w-4 h-4" />,
          color: '#F59E08',
        },
        {
          label: 'Teams',
          val: data.stats.teamCount,
          icon: <UsersRound className="w-4 h-4" />,
          color: '#60A5FA',
        },
        {
          label: 'Resources',
          val: data.stats.resourceCount,
          icon: <Database className="w-4 h-4" />,
          color: '#34D399',
        },
        {
          label: 'Playlists',
          val: data.stats.playlistCount,
          icon: <ListVideo className="w-4 h-4" />,
          color: '#C084FC',
        },
        {
          label: 'Messages',
          val: data.stats.messageCount,
          icon: <MessageSquare className="w-4 h-4" />,
          color: '#38BDF8',
        },
        {
          label: 'Open Reports',
          val: data.stats.openReportsCount,
          icon: <Flag className="w-4 h-4" />,
          color: '#FB7185',
        },
      ]
    : [];

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-[#F8FAFC] flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-[#F59E08]" />
            <span>PRIDVIAN Administration &amp; Moderation</span>
          </h1>
          <p className="text-sm text-[#B8ABA0] mt-0.5">
            Live platform analytics, Selected Member access, moderation queues, and audit trails.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            void load();
            if (tab === 'assessments' && user.role === 'admin') void loadAssessments();
          }}
          disabled={refreshing || assessmentsLoading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#1C1510]/75 border border-white/[0.1] text-xs font-semibold text-[#F8FAFC] hover:border-[#F59E08]/45 disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#F59E08] ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Platform Stats */}
      {data && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
          {statCards.map((st) => (
            <div
              key={st.label}
              className="p-4 rounded-2xl bg-gradient-to-br from-[#1C1510]/90 to-[#16110D]/75 border border-white/[0.08] relative overflow-hidden"
            >
              <div
                className="absolute -right-4 -top-4 w-16 h-16 rounded-full opacity-10 blur-xl"
                style={{ background: st.color }}
              />
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] text-[#B8ABA0]">{st.label}</div>
                <span
                  className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                  style={{ background: `${st.color}1F`, color: st.color }}
                >
                  {st.icon}
                </span>
              </div>
              <div className="font-display font-bold text-2xl text-[#F8FAFC] mt-1 tabular-nums">
                {st.val}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#1C1510]/75 backdrop-blur-md p-3.5 rounded-2xl border border-white/[0.08]">
        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: 'overview' as const, label: 'Overview & Charts' },
            { id: 'users' as const, label: 'Members & Selection' },
            ...(user.role === 'admin'
              ? [{ id: 'assessments' as const, label: 'Engineering Assessments' }]
              : []),
            { id: 'reports' as const, label: `Reports (${data?.stats.openReportsCount || 0})` },
            { id: 'audit' as const, label: 'Audit Logs' },
            { id: 'community' as const, label: 'Community' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                tab === t.id
                  ? 'bg-[#F59E08] text-[#140D07]'
                  : 'bg-[#15100C]/85 text-[#B8ABA0] hover:text-[#F8FAFC]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'users' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              load();
            }}
            className="flex items-center gap-2"
          >
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#F59E08] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, email, college..."
                className="pl-8 pr-3 py-1.5 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC] w-48 sm:w-60"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-xl bg-[#F59E08] text-[#140D07] text-xs font-semibold"
            >
              Filter
            </button>
          </form>
        )}
      </div>

      {/* OVERVIEW & CHARTS */}
      {tab === 'overview' && data && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <Panel
              title="New Signups — Last 7 Days"
              subtitle="Daily registrations across the platform"
              icon={<TrendingUp className="w-4 h-4 text-[#F59E08]" />}
            >
              <SignupsChart data={data.charts.signupsByDay} />
            </Panel>

            <Panel
              title="Membership Split"
              subtitle="Selected members vs newcomers"
              icon={<PieChart className="w-4 h-4 text-[#F59E08]" />}
            >
              <DonutChart
                centerLabel="Total users"
                centerValue={data.stats.totalUsers}
                segments={[
                  {
                    label: 'Selected Members',
                    value: data.stats.selectedMembers,
                    color: '#F59E08',
                  },
                  { label: 'Newcomers', value: data.stats.newcomers, color: '#60A5FA' },
                  { label: 'Suspended', value: data.stats.suspendedUsers, color: '#F87171' },
                ]}
              />
              <div className="mt-4 pt-3 border-t border-white/[0.06] grid grid-cols-2 gap-2 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#B8ABA0]">Academic forms</span>
                  <span className="text-[#F8FAFC] font-semibold tabular-nums">
                    {data.stats.academicFormsCount}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#B8ABA0]">Communities</span>
                  <span className="text-[#F8FAFC] font-semibold tabular-nums">
                    {data.stats.communityCount}
                  </span>
                </div>
              </div>
            </Panel>

            <Panel
              title="Moderation & Support"
              subtitle="Reports queue and help tickets"
              icon={<Flag className="w-4 h-4 text-[#F59E08]" />}
            >
              <div className="space-y-3">
                {[
                  {
                    label: 'Open reports',
                    value: data.stats.openReportsCount,
                    total: data.stats.totalReportsCount,
                    color: '#FB7185',
                  },
                  {
                    label: 'Resolved reports',
                    value: data.stats.resolvedReportsCount,
                    total: data.stats.totalReportsCount,
                    color: '#34D399',
                  },
                  {
                    label: 'Dismissed reports',
                    value: data.stats.dismissedReportsCount,
                    total: data.stats.totalReportsCount,
                    color: '#94A3B8',
                  },
                  {
                    label: 'Open support tickets',
                    value: data.stats.openSupportCount,
                    total: data.stats.totalSupportCount,
                    color: '#F59E08',
                  },
                ].map((row) => {
                  const pct = row.total > 0 ? Math.round((row.value / row.total) * 100) : 0;
                  return (
                    <div key={row.label}>
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="text-[#D1D5DB]">{row.label}</span>
                        <span className="text-[#F8FAFC] font-semibold tabular-nums">
                          {row.value}
                          <span className="text-[#8C7F75] font-normal"> / {row.total}</span>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, background: row.color }}
                        />
                      </div>
                    </div>
                  );
                })}
                <div className="pt-2 flex items-center gap-2 text-[11px] text-[#B8ABA0]">
                  <LifeBuoy className="w-3.5 h-3.5 text-[#F59E08]" />
                  <span>
                    {data.stats.openSupportCount} open ticket
                    {data.stats.openSupportCount === 1 ? '' : 's'} need attention
                  </span>
                </div>
              </div>
            </Panel>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <Panel
              title="Content Created — Last 7 Days"
              subtitle="Projects, teams, Drive resources, and playlists"
              icon={<BarChart3 className="w-4 h-4 text-[#F59E08]" />}
              className="xl:col-span-2"
            >
              <ContentChart data={data.charts.contentByDay} />
            </Panel>

            <Panel
              title="Content Overview"
              subtitle="Total items across the platform"
              icon={<Layers className="w-4 h-4 text-[#F59E08]" />}
            >
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { label: 'Projects', val: data.stats.projectCount, color: '#F59E08' },
                  { label: 'Teams', val: data.stats.teamCount, color: '#60A5FA' },
                  { label: 'Resources', val: data.stats.resourceCount, color: '#34D399' },
                  { label: 'Playlists', val: data.stats.playlistCount, color: '#C084FC' },
                  { label: 'Messages', val: data.stats.messageCount, color: '#38BDF8' },
                  {
                    label: 'Communities',
                    val: data.stats.communityCount,
                    color: '#FBBF24',
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="p-3 rounded-xl bg-black/25 border border-white/[0.06]"
                  >
                    <div className="flex items-center gap-1.5 text-[10px] text-[#B8ABA0]">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ background: item.color }}
                      />
                      {item.label}
                    </div>
                    <div className="font-display font-bold text-lg text-[#F8FAFC] tabular-nums mt-0.5">
                      {item.val}
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Panel
              title="Projects by Category"
              subtitle="Top categories"
              icon={<FolderKanban className="w-4 h-4 text-[#F59E08]" />}
            >
              <HorizontalBars
                items={data.charts.projectsByCategory}
                color="#F59E08"
                emptyText="No projects created yet."
              />
            </Panel>
            <Panel
              title="Resources by Category"
              subtitle="Drive links breakdown"
              icon={<Database className="w-4 h-4 text-[#34D399]" />}
            >
              <HorizontalBars
                items={data.charts.resourcesByCategory}
                color="#34D399"
                emptyText="No Drive resources added yet."
              />
            </Panel>
            <Panel
              title="Playlists by Topic"
              subtitle="YouTube playlists breakdown"
              icon={<ListVideo className="w-4 h-4 text-[#C084FC]" />}
            >
              <HorizontalBars
                items={data.charts.playlistsByTopic}
                color="#C084FC"
                emptyText="No playlists added yet."
              />
            </Panel>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Panel
              title="Recent Registrations"
              subtitle="Newest student accounts"
              icon={<UserPlus className="w-4 h-4 text-[#F59E08]" />}
            >
              {data.recentUsers.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#B8ABA0]">No users yet.</div>
              ) : (
                <div className="space-y-2">
                  {data.recentUsers.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-black/25 border border-white/[0.06]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar src={u.avatarUrl} name={u.fullName} size="sm" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#F8FAFC] truncate">
                            {u.fullName}
                          </div>
                          <div className="text-[11px] text-[#B8ABA0] truncate">{u.email}</div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-lg text-[10px] font-semibold ${
                            u.isSuspended
                              ? 'bg-[#EF4444]/15 text-[#FCA5A5]'
                              : u.membershipStatus === 'selected'
                                ? 'bg-[#34D399]/15 text-[#6EE7B7]'
                                : 'bg-[#60A5FA]/15 text-[#93C5FD]'
                          }`}
                        >
                          {u.isSuspended
                            ? 'Suspended'
                            : u.membershipStatus === 'selected'
                              ? 'Selected'
                              : 'Newcomer'}
                        </span>
                        <div className="text-[10px] text-[#8C7F75] mt-1 flex items-center justify-end gap-1">
                          <Clock className="w-3 h-3" />
                          {formatJoined(u.createdAt)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>

            <Panel
              title="Recent Admin Activity"
              subtitle="Latest moderation audit events"
              icon={<ClipboardList className="w-4 h-4 text-[#F59E08]" />}
            >
              {data.auditLogs.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#B8ABA0]">
                  No audit events recorded yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {data.auditLogs.slice(0, 6).map((log) => (
                    <div
                      key={log.id}
                      className="flex items-start justify-between gap-3 p-2.5 rounded-xl bg-black/25 border border-white/[0.06]"
                    >
                      <div className="min-w-0">
                        <div className="text-xs text-[#F8FAFC]">
                          <span className="font-semibold">{log.action}</span>
                          <span className="text-[#B8ABA0]"> · by {log.actorName}</span>
                        </div>
                        <div className="text-[11px] text-[#D1D5DB] mt-0.5 line-clamp-2">
                          {log.details}
                        </div>
                      </div>
                      <span className="text-[10px] text-[#8C7F75] font-mono shrink-0">
                        {new Date(log.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          {lastUpdated && (
            <div className="text-[11px] text-[#8C7F75] text-right">
              Last updated {lastUpdated.toLocaleTimeString()}
            </div>
          )}
        </div>
      )}

      {/* USERS & SELECTION MANAGEMENT */}
      {tab === 'users' && data && (
        <div className="rounded-2xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-white/[0.08] text-[11px] text-[#B8ABA0]">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Institution</th>
                <th className="py-3 px-4">Joined</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs">
              {data.users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#B8ABA0]">
                    No users match your search.
                  </td>
                </tr>
              ) : (
                data.users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#2A1F17]/80/40">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <Avatar src={u.avatarUrl} name={u.fullName} size="sm" />
                        <div>
                          <div className="font-semibold text-[#F8FAFC]">{u.fullName}</div>
                          <div className="text-[#B8ABA0]">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[#D1D5DB]">
                      <div>{u.college || '—'}</div>
                      <div className="text-[11px] text-[#8C7F75]">
                        {u.course || '—'}
                        {u.year ? ` · ${u.year}` : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[#B8ABA0] whitespace-nowrap">
                      {formatJoined(u.createdAt)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-semibold text-[10px] ${
                          u.isSuspended
                            ? 'bg-[#EF4444]/15 text-[#F87171]'
                            : u.membershipStatus === 'selected'
                              ? 'bg-[#34D399]/15 text-[#6EE7B7]'
                              : 'bg-[#60A5FA]/15 text-[#93C5FD]'
                        }`}
                      >
                        {u.isSuspended
                          ? 'Suspended'
                          : u.membershipStatus === 'selected'
                            ? 'Selected Member'
                            : 'Newcomer'}
                      </span>
                    </td>
                    <td className="py-3 px-4 capitalize text-[#B8ABA0]">{u.role}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => inspectAcademicForm(u.id)}
                          disabled={loadingForm}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#15100C]/85 border border-white/[0.12] text-[#F8FAFC] hover:border-[#F59E08]/45"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5 text-[#F59E08]" />
                          View Form
                        </button>
                        {user.role === 'admin' && u.role !== 'admin' && (
                          <>
                            {u.membershipStatus === 'newcomer' ? (
                              <button
                                type="button"
                                onClick={() => setMembership(u.id, 'selected')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F59E08] text-[#140D07] font-semibold"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                Grant Selected
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setMembership(u.id, 'newcomer')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#15100C]/85 border border-[#F59E08]/30 text-[#F59E08]"
                              >
                                <UserX className="w-3.5 h-3.5" />
                                Revoke
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                setRole(u.id, u.role === 'moderator' ? 'student' : 'moderator')
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[#15100C]/85 border border-white/[0.1] text-[#B8ABA0] hover:text-[#F8FAFC]"
                            >
                              {u.role === 'moderator' ? 'Remove Mod' : 'Make Mod'}
                            </button>

                            <button
                              type="button"
                              onClick={() => setSuspended(u.id, !u.isSuspended)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EF4444]/15 text-[#FCA5A5]"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              {u.isSuspended ? 'Restore' : 'Suspend'}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* ENGINEERING ASSESSMENTS — ADMIN ONLY */}
      {tab === 'assessments' && user.role === 'admin' && (
        <div className="space-y-4">
          {assessmentsError && (
            <div className="p-4 rounded-2xl bg-[#EF4444]/15 border border-[#EF4444]/35 text-xs text-[#FCA5A5]">
              {assessmentsError}
            </div>
          )}

          {assessmentsLoading && !assessmentsData ? (
            <div className="p-8 rounded-2xl bg-[#1C1510]/75 border border-white/[0.08] text-center text-xs text-[#B8ABA0]">
              Loading engineering assessments...
            </div>
          ) : (
            <>
              {assessmentsData && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    {
                      label: 'Total Submissions',
                      val: assessmentsData.meta.count,
                      color: '#F8FAFC',
                    },
                    {
                      label: 'Passed Threshold',
                      val: assessmentsData.meta.passed,
                      color: '#34D399',
                    },
                    {
                      label: 'Auto-Selected',
                      val: assessmentsData.meta.autoSelected,
                      color: '#F59E08',
                    },
                    {
                      label: 'Provisional Threshold',
                      val: `${assessmentsData.meta.threshold}%`,
                      color: '#60A5FA',
                    },
                  ].map((sItem) => (
                    <div
                      key={sItem.label}
                      className="p-4 rounded-2xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08]"
                    >
                      <div className="text-[11px] text-[#B8ABA0]">{sItem.label}</div>
                      <div
                        className="font-display font-bold text-2xl mt-1 tabular-nums"
                        style={{ color: sItem.color }}
                      >
                        {sItem.val}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-2xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] overflow-x-auto">
                <div className="px-4 pt-4 pb-3 border-b border-white/[0.07] flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display font-semibold text-sm text-[#F8FAFC] flex items-center gap-2">
                      <FileSpreadsheet className="w-4 h-4 text-[#F59E08]" />
                      <span>Engineering Assessment Results</span>
                    </h2>
                    <p className="text-[11px] text-[#B8ABA0] mt-0.5">
                      Admin-only marking view. Scores and answer keys are never shown to students.
                      Assessment mix: {assessmentsData?.meta.aiEraWeight ?? 80}% AI-era +{' '}
                      {assessmentsData?.meta.fundamentalsWeight ?? 20}% old-school fundamentals.
                      Auto-selection uses the provisional {assessmentsData?.meta.threshold ?? 70}%
                      threshold ({assessmentsData?.meta.version || 'engineering-v1.0'}) and should
                      be reviewed before high-stakes use.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F59E08]/12 border border-[#F59E08]/30 text-[10px] font-semibold text-[#FBBF24]">
                    <ShieldCheck className="w-3 h-3" />
                    Admin only
                  </span>
                </div>

                <table className="w-full text-left border-collapse min-w-[860px]">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-[11px] text-[#B8ABA0]">
                      <th className="py-3 px-4">Engineering Student</th>
                      <th className="py-3 px-4">Branch / College</th>
                      <th className="py-3 px-4">Score</th>
                      <th className="py-3 px-4">Result</th>
                      <th className="py-3 px-4">Membership</th>
                      <th className="py-3 px-4">Submitted</th>
                      <th className="py-3 px-4 text-right">Review</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-xs">
                    {!assessmentsData || assessmentsData.assessments.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-[#B8ABA0]">
                          No engineering assessment submissions yet.
                        </td>
                      </tr>
                    ) : (
                      assessmentsData.assessments.map((a) => (
                        <tr key={a.id} className="hover:bg-[#2A1F17]/80/40">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-[#F8FAFC]">{a.fullName}</div>
                            <div className="text-[#B8ABA0]">{a.email}</div>
                          </td>
                          <td className="py-3 px-4 text-[#D1D5DB]">
                            <div>{a.details.branch || a.profile.course || '—'}</div>
                            <div className="text-[11px] text-[#8C7F75]">
                              {a.details.college || a.profile.college || '—'}
                              {a.details.year || a.profile.year
                                ? ` · ${a.details.year || a.profile.year}`
                                : ''}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-display font-bold text-base text-[#F59E08] tabular-nums">
                              {a.score}%
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-semibold text-[10px] ${
                                a.passed
                                  ? 'bg-[#34D399]/15 text-[#6EE7B7]'
                                  : 'bg-[#EF4444]/15 text-[#FCA5A5]'
                              }`}
                            >
                              {a.passed ? 'Passed' : 'Below threshold'}
                            </span>
                            {a.autoSelected && (
                              <div className="text-[10px] text-[#F59E08] mt-1">
                                Auto-selected by form
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-semibold text-[10px] ${
                                a.membershipStatus === 'selected'
                                  ? 'bg-[#34D399]/15 text-[#6EE7B7]'
                                  : 'bg-[#60A5FA]/15 text-[#93C5FD]'
                              }`}
                            >
                              {a.membershipStatus === 'selected' ? 'Selected Member' : 'Newcomer'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-[#B8ABA0] whitespace-nowrap">
                            {new Date(a.submittedAt).toLocaleString()}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setInspectedAssessment(a)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#15100C]/85 border border-white/[0.12] text-[#F8FAFC] hover:border-[#F59E08]/45"
                            >
                              <ClipboardList className="w-3.5 h-3.5 text-[#F59E08]" />
                              View Answers
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* REPORTS MODERATION */}
      {tab === 'reports' && data && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total Reports', val: data.stats.totalReportsCount, color: '#F8FAFC' },
              { label: 'Open', val: data.stats.openReportsCount, color: '#FB7185' },
              { label: 'Resolved', val: data.stats.resolvedReportsCount, color: '#34D399' },
              { label: 'Dismissed', val: data.stats.dismissedReportsCount, color: '#94A3B8' },
            ].map((s) => (
              <div
                key={s.label}
                className="p-4 rounded-2xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08]"
              >
                <div className="text-[11px] text-[#B8ABA0]">{s.label}</div>
                <div
                  className="font-display font-bold text-2xl mt-1 tabular-nums"
                  style={{ color: s.color }}
                >
                  {s.val}
                </div>
              </div>
            ))}
          </div>
          {data.reports.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#1C1510]/75 backdrop-blur-md text-center text-xs text-[#B8ABA0]">
              No reports in the moderation queue.
            </div>
          ) : (
            data.reports.map((r) => (
              <div
                key={r.id}
                className="p-4 rounded-2xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <div className="text-xs font-semibold text-[#F8FAFC]">
                    {r.targetType.toUpperCase()} #{r.targetId} · Reported by {r.reporterName}
                  </div>
                  <p className="text-xs text-[#D1D5DB] mt-1">{r.reason}</p>
                  <div className="text-[11px] text-[#B8ABA0] mt-1">
                    Status: <span className="capitalize text-[#F59E08]">{r.status}</span>{' '}
                    {r.resolutionNote && `· ${r.resolutionNote}`} ·{' '}
                    {new Date(r.createdAt).toLocaleString()}
                  </div>
                </div>

                {r.status === 'open' && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => resolveReport(r.id, 'resolved', true)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#EF4444]/20 text-[#FCA5A5] text-xs font-semibold"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove Content
                    </button>
                    <button
                      type="button"
                      onClick={() => resolveReport(r.id, 'dismissed', false)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#15100C]/85 border border-white/[0.1] text-xs text-[#B8ABA0]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#F59E08]" />
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* COMMUNITY SETTINGS */}
      {tab === 'community' && (
        <div className="rounded-2xl p-5 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] space-y-4 max-w-2xl">
          <div>
            <h2 className="font-display font-semibold text-base text-[#F8FAFC]">
              Community Discord Invite
            </h2>
            <p className="text-xs text-[#B8ABA0] mt-1 leading-relaxed">
              Paste your Discord server invite link. It powers the “Join Discord” buttons in the
              sidebar, home page, and Discord hub for every member. Voice Rooms have been replaced
              by Discord.
            </p>
          </div>
          <form onSubmit={saveDiscordInvite} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[#B8ABA0] mb-1">
                Discord Invite URL
              </label>
              <input
                type="url"
                value={discordUrl}
                onChange={(e) => setDiscordUrl(e.target.value)}
                placeholder="https://discord.gg/your-server"
                className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
              />
              <div className="text-[11px] text-[#8C7F75] mt-1">
                Leave empty to clear the invite link. Only discord.gg / discord.com links are
                accepted.
              </div>
            </div>
            {discordMsg && (
              <div className="p-3 rounded-xl bg-[#F59E08]/10 border border-[#F59E08]/35 text-xs text-[#FDE68A]">
                {discordMsg}
              </div>
            )}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={savingDiscord}
                className="px-4 py-2 rounded-xl bg-[#F59E08] text-[#140D07] text-xs font-semibold hover:bg-[#FF6B00] disabled:opacity-60"
              >
                {savingDiscord ? 'Saving...' : 'Save Discord Invite'}
              </button>
              {discordUrl && (
                <a
                  href={discordUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-xl bg-[#15100C]/85 border border-white/[0.1] text-xs text-[#F8FAFC] hover:border-[#5865F2]/50"
                >
                  Test invite link
                </a>
              )}
            </div>
          </form>
        </div>
      )}

      {/* AUDIT LOGS */}
      {tab === 'audit' && data && (
        <div className="rounded-2xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] divide-y divide-white/[0.06]">
          {data.auditLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#B8ABA0]">
              No audit events recorded yet.
            </div>
          ) : (
            data.auditLogs.map((log) => (
              <div
                key={log.id}
                className="px-5 py-3 flex items-center justify-between gap-4 text-xs"
              >
                <div className="flex items-center gap-3">
                  <ClipboardList className="w-4 h-4 text-[#F59E08] shrink-0" />
                  <div>
                    <span className="font-semibold text-[#F8FAFC]">{log.action}</span>
                    <span className="text-[#B8ABA0]"> · by {log.actorName}</span>
                    <div className="text-[#D1D5DB] mt-0.5">{log.details}</div>
                  </div>
                </div>
                <span className="text-[11px] text-[#B8ABA0] font-mono shrink-0">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {inspectedAssessment && user.role === 'admin' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Engineering Assessment Result"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#120D0A]/85 backdrop-blur-md"
        >
          <div className="w-full max-w-3xl max-h-[90dvh] overflow-y-auto rounded-3xl bg-[#1C1510]/95 border border-white/[0.12] shadow-2xl p-4 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-3">
              <div>
                <h2 className="font-display font-bold text-lg text-[#F8FAFC]">
                  {inspectedAssessment.fullName} — Engineering Assessment
                </h2>
                <p className="text-xs text-[#B8ABA0]">
                  {inspectedAssessment.email} · Submitted{' '}
                  {new Date(inspectedAssessment.submittedAt).toLocaleString()} ·{' '}
                  {inspectedAssessment.assessmentVersion}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedAssessment(null)}
                aria-label="Close engineering assessment result"
                className="p-2 rounded-xl text-[#B8ABA0] hover:text-[#F8FAFC] hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-black/25 border border-white/[0.08]">
                <div className="text-[11px] text-[#B8ABA0]">Weighted Score</div>
                <div className="font-display font-bold text-2xl text-[#F59E08] tabular-nums mt-0.5">
                  {inspectedAssessment.score}%
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-black/25 border border-white/[0.08]">
                <div className="text-[11px] text-[#B8ABA0]">Result</div>
                <div
                  className={`font-semibold text-sm mt-1.5 ${
                    inspectedAssessment.passed ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'
                  }`}
                >
                  {inspectedAssessment.passed ? 'Passed' : 'Below threshold'}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-black/25 border border-white/[0.08]">
                <div className="text-[11px] text-[#B8ABA0]">Auto-Selected</div>
                <div className="font-semibold text-sm text-[#F8FAFC] mt-1.5">
                  {inspectedAssessment.autoSelected ? 'Yes' : 'No'}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-black/25 border border-white/[0.08]">
                <div className="text-[11px] text-[#B8ABA0]">Membership</div>
                <div className="font-semibold text-sm text-[#F8FAFC] mt-1.5 capitalize">
                  {inspectedAssessment.membershipStatus}
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-black/25 border border-white/[0.08] text-xs space-y-1.5">
              <div className="font-semibold text-[#F59E08]">Candidate Details</div>
              <div className="text-[#D6CBC2]">
                Branch: {inspectedAssessment.details.branch || inspectedAssessment.profile.course || '—'}{' '}
                · Year: {inspectedAssessment.details.year || inspectedAssessment.profile.year || '—'}
              </div>
              <div className="text-[#D6CBC2]">
                College: {inspectedAssessment.details.college || inspectedAssessment.profile.college || '—'}
              </div>
              {inspectedAssessment.details.projectUrl && (
                <div className="text-[#D6CBC2] break-all">
                  Project link:{' '}
                  <a
                    href={inspectedAssessment.details.projectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#F59E08] underline"
                  >
                    {inspectedAssessment.details.projectUrl}
                  </a>
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-black/25 border border-white/[0.08] space-y-2.5">
              <div className="font-semibold text-[#F59E08] text-xs">Section Breakdown</div>
              {inspectedAssessment.sectionScores.map((sec) => (
                <div key={sec.sectionId}>
                  <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                    <span className="text-[#D1D5DB]">
                      {sec.title}
                      {typeof sec.weight === 'number' && (
                        <span className="text-[#8C7F75]"> · weight {sec.weight}%</span>
                      )}
                    </span>
                    <span className="text-[#F8FAFC] font-semibold tabular-nums">
                      {sec.correct}/{sec.total} ({sec.percent}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#F59E08] to-[#FBBF24]"
                      style={{ width: `${sec.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <div className="font-semibold text-[#F59E08] text-xs">Question-by-Question Review</div>
              {inspectedAssessment.grading.map((g, index) => (
                <div
                  key={g.questionId}
                  className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                    g.isCorrect
                      ? 'bg-[#34D399]/8 border-[#34D399]/25'
                      : 'bg-[#EF4444]/8 border-[#EF4444]/25'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-[#F8FAFC] font-medium leading-relaxed">
                      {index + 1}. {g.prompt}
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-lg text-[10px] font-semibold ${
                        g.isCorrect
                          ? 'bg-[#34D399]/15 text-[#6EE7B7]'
                          : 'bg-[#EF4444]/15 text-[#FCA5A5]'
                      }`}
                    >
                      {g.isCorrect ? 'Correct' : 'Incorrect'}
                    </span>
                  </div>
                  <div className="text-[#D1D5DB]">
                    <span className="text-[#8C7F75]">Candidate:</span> {g.selectedValue}.{' '}
                    {g.selectedText}
                  </div>
                  <div className="text-[#D1D5DB]">
                    <span className="text-[#8C7F75]">Correct:</span> {g.correctValue}.{' '}
                    {g.correctText}
                  </div>
                  <div className="text-[11px] text-[#B8ABA0] leading-relaxed">{g.explanation}</div>
                </div>
              ))}
            </div>

            <div className="p-3 rounded-xl bg-[#F59E08]/10 border border-[#F59E08]/30 text-[11px] text-[#FDE68A] leading-relaxed">
              Provisional marking key. Auto-selection threshold is {assessmentsData?.meta.threshold ?? 70}%.
              Review flagged or borderline cases before treating this as a final admission decision.
            </div>
          </div>
        </div>
      )}

      {inspectedForm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Student Academic Details"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#120D0A]/85 backdrop-blur-md"
        >
          <div className="w-full max-w-2xl max-h-[88dvh] overflow-y-auto rounded-3xl bg-[#1C1510]/95 border border-white/[0.12] shadow-2xl p-4 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-3">
              <div>
                <h2 className="font-display font-bold text-lg text-[#F8FAFC]">
                  {inspectedForm.student.fullName} — Student Record
                </h2>
                <p className="text-xs text-[#B8ABA0]">
                  Login ID: {inspectedForm.student.email} · Status:{' '}
                  <span className="capitalize text-[#F59E08]">
                    {inspectedForm.student.membershipStatus}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectedForm(null)}
                aria-label="Close student record"
                className="p-2 rounded-xl text-[#B8ABA0] hover:text-[#F8FAFC] hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-black/25 border border-white/[0.08] space-y-1">
                <div className="font-semibold text-[#F59E08]">Personal Details</div>
                <div className="text-[#D6CBC2]">
                  Phone: {inspectedForm.academicDetails.phone || '—'}
                </div>
                <div className="text-[#D6CBC2]">
                  DOB / Gender: {inspectedForm.academicDetails.dateOfBirth || '—'} ·{' '}
                  {inspectedForm.academicDetails.gender || '—'}
                </div>
                <div className="text-[#D6CBC2]">
                  Location: {inspectedForm.academicDetails.city || '—'},{' '}
                  {inspectedForm.academicDetails.state || '—'}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-black/25 border border-white/[0.08] space-y-1">
                <div className="font-semibold text-[#F59E08]">College &amp; Degree</div>
                <div className="text-[#D6CBC2]">
                  College: {inspectedForm.academicDetails.collegeName || '—'}
                </div>
                <div className="text-[#D6CBC2]">
                  Degree: {inspectedForm.academicDetails.degreeBranch || '—'} (
                  {inspectedForm.academicDetails.currentYearSem || '—'})
                </div>
                <div className="text-[#D6CBC2]">
                  CGPA: {inspectedForm.academicDetails.currentCgpa || '—'} · Roll:{' '}
                  {inspectedForm.academicDetails.collegeRollNo || '—'}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-black/25 border border-white/[0.08] space-y-1">
                <div className="font-semibold text-[#F59E08]">Class 10th</div>
                <div className="text-[#D6CBC2]">
                  Board: {inspectedForm.academicDetails.tenthBoard || '—'} (
                  {inspectedForm.academicDetails.tenthPassingYear || '—'})
                </div>
                <div className="text-[#D6CBC2]">
                  School: {inspectedForm.academicDetails.tenthSchool || '—'}
                </div>
                <div className="text-[#D6CBC2]">
                  Marks: {inspectedForm.academicDetails.tenthMarksObtained || '—'} /{' '}
                  {inspectedForm.academicDetails.tenthMaxMarks || '—'} (
                  {inspectedForm.academicDetails.tenthPercentage || '—'}%)
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-black/25 border border-white/[0.08] space-y-1">
                <div className="font-semibold text-[#F59E08]">Class 12th / Diploma</div>
                <div className="text-[#D6CBC2]">
                  Board: {inspectedForm.academicDetails.twelfthBoard || '—'} ·{' '}
                  {inspectedForm.academicDetails.twelfthStream || '—'}
                </div>
                <div className="text-[#D6CBC2]">
                  School: {inspectedForm.academicDetails.twelfthSchool || '—'}
                </div>
                <div className="text-[#D6CBC2]">
                  Marks: {inspectedForm.academicDetails.twelfthMarksObtained || '—'} /{' '}
                  {inspectedForm.academicDetails.twelfthMaxMarks || '—'} (
                  {inspectedForm.academicDetails.twelfthPercentage || '—'}%)
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-black/25 border border-white/[0.08] space-y-2 text-xs">
              <div className="font-semibold text-[#F59E08]">Competitive Exams</div>
              {inspectedForm.academicDetails.competitiveExams.length === 0 ? (
                <div className="text-[#B8ABA0]">No competitive exam entries submitted yet.</div>
              ) : (
                <div className="space-y-1.5">
                  {inspectedForm.academicDetails.competitiveExams.map((ex, i) => (
                    <div
                      key={i}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/[0.04]"
                    >
                      <span className="font-semibold text-[#F8FAFC]">{ex.examName}</span>
                      <span className="text-[#FBBF24]">{ex.scoreOrPercentile}</span>
                      <span className="text-[#B8ABA0]">
                        Rank: {ex.rank || '—'} · Year: {ex.year || '—'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {(inspectedForm.academicDetails.achievements ||
              inspectedForm.academicDetails.certifications ||
              inspectedForm.academicDetails.careerGoal) && (
              <div className="p-3.5 rounded-xl bg-black/25 border border-white/[0.08] space-y-1.5 text-xs text-[#D6CBC2]">
                <div className="font-semibold text-[#F59E08]">Achievements &amp; Goals</div>
                {inspectedForm.academicDetails.achievements && (
                  <div>Achievements: {inspectedForm.academicDetails.achievements}</div>
                )}
                {inspectedForm.academicDetails.certifications && (
                  <div>Certifications: {inspectedForm.academicDetails.certifications}</div>
                )}
                {inspectedForm.academicDetails.careerGoal && (
                  <div>Career Goal: {inspectedForm.academicDetails.careerGoal}</div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
