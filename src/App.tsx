/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { apiFetch, getAuthToken, setAuthToken } from './lib/api';
import type {
  LeaderboardEntry,
  NavTab,
  NotificationItem,
  ProjectItem,
  UserProfile,
} from './shared/types';
import { canAccessCommunityFeatures } from './utils/pridvianRules';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { HomeDashboard, type DashboardPayload } from './components/HomeDashboard';
import { NewcomerOverlay } from './components/NewcomerOverlay';
import { AuthModal } from './components/AuthModal';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { CommunitiesView, ExploreView } from './components/ExploreAndCommunitiesView';
import { ProjectsView } from './components/ProjectsView';
import { DriveLinksView } from './components/DriveLinksView';
import { PlaylistsView } from './components/PlaylistsView';
import { LeaderboardsView } from './components/LeaderboardsView';
import { TeamsView } from './components/TeamsView';
import { MessagesView } from './components/MessagesView';
import { DiscordView } from './components/DiscordView';
import { SettingsView } from './components/ProfileAndSettingsView';
import { ProfilePageView } from './components/ProfilePageView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AcademicFormView } from './components/AcademicFormView';
import { QuickRateModal, ReportModal } from './components/QuickModals';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [booting, setBooting] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [profileUserId, setProfileUserId] = useState<number | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [leaderboards, setLeaderboards] = useState<{
    bestProjects: LeaderboardEntry[];
    topLearners: LeaderboardEntry[];
    topTeamBuilders: LeaderboardEntry[];
    topContributors: LeaderboardEntry[];
  } | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [discordInviteUrl, setDiscordInviteUrl] = useState('');

  // Deep-link states
  const [openProjectId, setOpenProjectId] = useState<number | null>(null);
  const [openConversationId, setOpenConversationId] = useState<number | null>(null);
  const [mentionPrefill, setMentionPrefill] = useState('');
  const [openCreateTeamFlag, setOpenCreateTeamFlag] = useState(false);
  const [quickRateProject, setQuickRateProject] = useState<ProjectItem | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    targetType: 'project' | 'resource' | 'message' | 'user';
    targetId: number;
    label: string;
  } | null>(null);

  const isSelected = canAccessCommunityFeatures(user);
  const isLocked = Boolean(user && !isSelected);

  const handleSelectTab = useCallback((tab: NavTab) => {
    if (tab === 'messages') setOpenConversationId(null);
    if (tab === 'profile') setProfileUserId(null);
    setActiveTab(tab);
  }, []);

  const handleOpenProfile = useCallback((userId?: number) => {
    setProfileUserId(userId ?? null);
    setActiveTab('profile');
  }, []);

  const refreshProtectedData = useCallback(async () => {
    if (!user || !canAccessCommunityFeatures(user)) {
      setDashboard(null);
      setLeaderboards(null);
      setNotifications([]);
      setUnreadMessages(0);
      return;
    }

    try {
      const [dashRes, lbRes, notifRes, convRes] = await Promise.all([
        apiFetch<DashboardPayload>('/api/dashboard'),
        apiFetch<{
          bestProjects: LeaderboardEntry[];
          topLearners: LeaderboardEntry[];
          topTeamBuilders: LeaderboardEntry[];
          topContributors: LeaderboardEntry[];
        }>('/api/leaderboards'),
        apiFetch<{ notifications: NotificationItem[] }>('/api/notifications'),
        apiFetch<{ conversations: Array<{ unreadCount: number }> }>('/api/conversations'),
      ]);
      setDashboard(dashRes);
      setLeaderboards(lbRes);
      setNotifications(notifRes.notifications);
      setUnreadMessages(convRes.conversations.reduce((sum, c) => sum + c.unreadCount, 0));
    } catch {
      // Server enforces 403 for newcomers; ignore if not selected
    }
  }, [user]);

  // Public config (Discord invite link) — safe to load before auth
  useEffect(() => {
    let active = true;
    apiFetch<{ discordInviteUrl?: string }>('/api/public-config')
      .then((res) => {
        if (active && res.discordInviteUrl) setDiscordInviteUrl(res.discordInviteUrl);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Initial session hydration — never auto-login into demo accounts
  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const session = await apiFetch<{ user: UserProfile | null }>('/api/auth/session');
        if (session.user && active) {
          setUser(session.user);
        } else if (active) {
          setAuthModalOpen(true);
        }
      } catch {
        if (active) setAuthModalOpen(true);
      } finally {
        if (active) setBooting(false);
      }
    };
    init();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    refreshProtectedData();
  }, [refreshProtectedData]);

  // Presence heartbeat: keeps lastSeenAt fresh while the member is actively using the app.
  useEffect(() => {
    if (!user) return;
    const beat = () => {
      if (document.visibilityState === 'hidden') return;
      apiFetch('/api/auth/heartbeat', { method: 'POST' }).catch(() => {});
    };
    beat();
    const timer = window.setInterval(beat, 45_000);
    document.addEventListener('visibilitychange', beat);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', beat);
    };
  }, [user?.userId]);

  // Real-time Socket.IO on local/Node deployments; Vercel serverless uses clean REST polling
  useEffect(() => {
    if (!user || !canAccessCommunityFeatures(user)) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      return;
    }

    const socketEnabled =
      import.meta.env.VITE_ENABLE_SOCKETIO === 'true' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';

    if (!socketEnabled) {
      setSocket(null);
      const timer = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          refreshProtectedData();
        }
      }, 20000);
      return () => window.clearInterval(timer);
    }

    const token = getAuthToken();
    const s = io({
      path: '/socket.io',
      auth: token ? { token } : undefined,
      withCredentials: true,
    });
    setSocket(s);

    return () => {
      s.disconnect();
    };
  }, [user?.userId, user?.membershipStatus, user?.role]);

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
    setDashboard(null);
    setProfileUserId(null);
    setActiveTab('home');
    setAuthModalOpen(true);
  };

  const handleToggleJoinCommunity = async (communityId: number) => {
    if (isLocked) return;
    await apiFetch(`/api/communities/${communityId}/toggle-join`, { method: 'POST' });
    await refreshProtectedData();
  };

  const handleOpenProject = (projectId: number) => {
    if (isLocked) return;
    setOpenProjectId(projectId);
    setActiveTab('projects');
  };

  const handleOpenDirectMessage = (targetUserId: number, fullName?: string) => {
    if (isLocked) return;
    const targetLabel = fullName?.trim() || String(targetUserId);
    setOpenConversationId(null);
    setMentionPrefill(`@${targetLabel} `);
    setActiveTab('messages');
  };

  const handleOpenCreateTeam = () => {
    if (isLocked) return;
    setOpenCreateTeamFlag(true);
    setActiveTab('teams');
  };

  const handleMarkAllNotificationsRead = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleToggleHideWatchStats = async () => {
    if (!user) return;
    const nextHidden = !user.privacy.optOutLearningLeaderboard;
    const nextPrivacy = {
      ...user.privacy,
      optOutLearningLeaderboard: nextHidden,
      hideViewingHistory: nextHidden,
    };
    const res = await apiFetch<{ privacy: UserProfile['privacy'] }>('/api/auth/settings/privacy', {
      method: 'PATCH',
      body: JSON.stringify(nextPrivacy),
    });
    setUser((prev) => (prev ? { ...prev, privacy: res.privacy } : prev));
    await refreshProtectedData();
  };

  if (booting) {
    return (
      <div className="min-h-dvh bg-[#140F0C] flex items-center justify-center">
        <div className="text-sm text-[#F59E08] font-medium">Loading PRIDVIAN...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-dvh bg-[#140F0C] text-[#F8FAFC] flex items-center justify-center p-3 sm:p-6">
        <AuthModal
          open={true}
          canClose={false}
          onClose={() => {}}
          onAuthenticated={(u, isNewRegistration) => {
            setAuthModalOpen(false);
            setUser(u);
            setActiveTab(isNewRegistration ? 'academic-form' : 'home');
          }}
        />
      </div>
    );
  }

  // Newcomers may access student form, profile & settings freely; all community tabs show locked overlay
  const isProtectedTab =
    activeTab !== 'academic-form' &&
    activeTab !== 'profile' &&
    activeTab !== 'admin';
  const showNewcomerOverlay = isLocked && isProtectedTab;

  const unreadNotifications = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="h-dvh w-full overflow-hidden bg-[#120E0C] text-[#F8FAFC] flex relative">
      {/* Warm golden mountain sunset horizon canvas backdrop */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <img
          src="/src/assets/images/hero_student_horizon_1797794372859.jpg"
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center scale-105 blur-[2px] sepia-[0.42] saturate-150 brightness-[0.42]"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#130E0B]/85 via-[#25180E]/55 to-[#120D0A]/92" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_60%_38%,rgba(245,158,8,0.22),transparent_62%)]" />
      </div>

      {!isLocked && (
        <Sidebar
          user={user}
          activeTab={activeTab}
          unreadMessages={unreadMessages}
          isLocked={isLocked}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onSelectTab={handleSelectTab}
          onOpenCreateTeam={handleOpenCreateTeam}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0 h-full relative z-10">
        {isLocked ? (
          <header className="h-16 px-3 sm:px-5 flex items-center justify-between gap-3 border-b border-white/[0.07] bg-[#14100D]/70 backdrop-blur-md shrink-0 relative z-30">
            <span className="font-display font-bold text-lg sm:text-xl tracking-tight text-[#F8FAFC]">
              Pridvian
            </span>
            <div className="flex items-center gap-2">
              {activeTab !== 'home' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('home')}
                  className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-medium text-[#F8FAFC] transition-colors"
                >
                  Back
                </button>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="px-3.5 py-2 rounded-xl bg-[#EF4444]/15 hover:bg-[#EF4444]/25 border border-[#EF4444]/30 text-xs font-semibold text-[#FCA5A5] transition-colors"
              >
                Logout
              </button>
            </div>
          </header>
        ) : (
          <TopBar
            user={user}
            unreadNotifications={unreadNotifications}
            notifications={notifications}
            isLocked={isLocked}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onOpenSearch={() => setSearchOpen(true)}
            onSelectTab={handleSelectTab}
            onMarkAllRead={handleMarkAllNotificationsRead}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onLogout={handleLogout}
          />
        )}

        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 lg:p-6 relative">
          {/* Render HomeDashboard behind overlay if Newcomer is on any protected tab */}
          {(activeTab === 'home' || showNewcomerOverlay) && (
            <HomeDashboard
              user={user}
              isLocked={isLocked}
              data={dashboard}
              leaderboards={leaderboards}
              onSelectTab={handleSelectTab}
              onToggleJoinCommunity={handleToggleJoinCommunity}
              onQuickRateProject={(proj) => !isLocked && setQuickRateProject(proj)}
              onOpenProject={handleOpenProject}
              onOpenCreateTeam={handleOpenCreateTeam}
              onOpenDirectMessage={handleOpenDirectMessage}
              onOpenProfile={handleOpenProfile}
              onToggleHideWatchStats={handleToggleHideWatchStats}
              discordInviteUrl={discordInviteUrl}
            />
          )}

          {!showNewcomerOverlay && activeTab === 'explore' && (
            <ExploreView
              onOpenDirectMessage={handleOpenDirectMessage}
              onOpenProfile={handleOpenProfile}
              onReportItem={(targetType, targetId, label) =>
                setReportTarget({ targetType, targetId, label })
              }
            />
          )}

          {!showNewcomerOverlay && activeTab === 'communities' && (
            <CommunitiesView onCommunitiesChanged={refreshProtectedData} />
          )}

          {!showNewcomerOverlay && activeTab === 'projects' && (
            <ProjectsView
              user={user}
              initialProjectId={openProjectId}
              onClearInitialProject={() => setOpenProjectId(null)}
              onReportItem={(targetType, targetId, label) =>
                setReportTarget({ targetType, targetId, label })
              }
              onProjectsChanged={refreshProtectedData}
            />
          )}

          {!showNewcomerOverlay && activeTab === 'drive-links' && (
            <DriveLinksView
              user={user}
              onReportItem={(targetType, targetId, label) =>
                setReportTarget({ targetType, targetId, label })
              }
              onChanged={refreshProtectedData}
            />
          )}

          {!showNewcomerOverlay && activeTab === 'youtube-playlists' && (
            <PlaylistsView
              user={user}
              onToggleHideWatchStats={handleToggleHideWatchStats}
              onChanged={refreshProtectedData}
            />
          )}

          {!showNewcomerOverlay && activeTab === 'leaderboards' && (
            <LeaderboardsView
              user={user}
              onSelectTab={handleSelectTab}
              onOpenDirectMessage={handleOpenDirectMessage}
              onToggleHideWatchStats={handleToggleHideWatchStats}
            />
          )}

          {!showNewcomerOverlay && activeTab === 'teams' && (
            <TeamsView
              user={user}
              openCreateImmediately={openCreateTeamFlag}
              onConsumeCreateFlag={() => setOpenCreateTeamFlag(false)}
              onOpenMessages={(conversationId) => {
                if (conversationId) setOpenConversationId(conversationId);
                setActiveTab('messages');
              }}
              onChanged={refreshProtectedData}
            />
          )}

          {!showNewcomerOverlay && activeTab === 'messages' && (
            <MessagesView
              user={user}
              socket={socket}
              initialConversationId={openConversationId}
              prefillDraft={mentionPrefill}
              onConsumePrefill={() => setMentionPrefill('')}
              discordInviteUrl={discordInviteUrl}
              onOpenDiscord={() => setActiveTab('discord')}
              onUnreadChanged={refreshProtectedData}
            />
          )}

          {!showNewcomerOverlay && activeTab === 'discord' && (
            <DiscordView user={user} inviteUrl={discordInviteUrl} />
          )}

          {activeTab === 'academic-form' && (
            <AcademicFormView
              user={user}
              onSaved={(updatedUser) => {
                if (updatedUser) setUser(updatedUser);
                void refreshProtectedData();
              }}
            />
          )}

          {activeTab === 'profile' && (
            <ProfilePageView
              user={user}
              profileUserId={isLocked ? null : profileUserId}
              onUserUpdated={setUser}
              onOpenAcademicForm={() => setActiveTab('academic-form')}
              onOpenDirectMessage={handleOpenDirectMessage}
              onBack={() => {
                setProfileUserId(null);
                setActiveTab(isLocked ? 'home' : 'explore');
              }}
            />
          )}

          {!showNewcomerOverlay && activeTab === 'settings' && (
            <SettingsView user={user} onUserUpdated={setUser} onLogout={handleLogout} />
          )}

          {activeTab === 'admin' && (user.role === 'admin' || user.role === 'moderator') && (
            <AdminDashboardView user={user} />
          )}

          <footer className="mt-8 pb-2 px-2 text-center text-[10px] sm:text-[10.5px] text-[#8C7F75] leading-relaxed">
            PRIDVIAN v1.0 · Built for student builders · Chats auto-reset daily at 12:00 AM IST
          </footer>
        </main>
      </div>

      {showNewcomerOverlay && (
        <NewcomerOverlay onSelectTab={handleSelectTab} onLogout={handleLogout} />
      )}

      <AuthModal
        open={authModalOpen}
        canClose={Boolean(user)}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(u, isNewRegistration) => {
          setAuthModalOpen(false);
          setUser(u);
          setActiveTab(isNewRegistration ? 'academic-form' : 'home');
        }}
      />

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectTab={handleSelectTab}
        onOpenProject={handleOpenProject}
      />

      <QuickRateModal
        project={quickRateProject}
        onClose={() => setQuickRateProject(null)}
        onRated={refreshProtectedData}
      />

      <ReportModal target={reportTarget} onClose={() => setReportTarget(null)} />
    </div>
  );
}
