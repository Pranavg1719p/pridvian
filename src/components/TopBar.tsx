import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  CheckCheck,
  ChevronDown,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  Settings,
  Shield,
  User as UserIcon,
  Users,
} from 'lucide-react';
import type { NavTab, NotificationItem, UserProfile } from '../shared/types';
import { Avatar } from './Avatar';

interface TopBarProps {
  user: UserProfile;
  unreadNotifications: number;
  notifications: NotificationItem[];
  isLocked: boolean;
  onOpenMobileMenu: () => void;
  onOpenSearch: () => void;
  onSelectTab: (tab: NavTab) => void;
  onMarkAllRead: () => void;
  onOpenAuthModal: () => void;
  onLogout: () => void;
}

export function TopBar({
  user,
  unreadNotifications,
  notifications,
  isLocked,
  onOpenMobileMenu,
  onOpenSearch,
  onSelectTab,
  onMarkAllRead,
  onOpenAuthModal,
  onLogout,
}: TopBarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (!isLocked) onOpenSearch();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLocked, onOpenSearch]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <header className="h-16 px-2.5 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-4 border-b border-white/[0.07] bg-[#14100D]/65 backdrop-blur-md shrink-0 relative z-30">
      <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 max-w-xl">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 rounded-xl bg-white/[0.06] border border-white/[0.1] text-[#B8ABA0] hover:text-[#F8FAFC] shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Global Search Trigger */}
        <button
          type="button"
          onClick={() => !isLocked && onOpenSearch()}
          disabled={isLocked}
          aria-label="Global search (Ctrl + K)"
          className="w-full min-w-0 max-w-md flex items-center justify-between gap-2 sm:gap-3 px-3.5 py-2 rounded-xl bg-white/[0.05] border border-white/[0.09] hover:border-[#F59E08]/45 text-left transition-colors disabled:opacity-50"
        >
          <span className="flex items-center gap-2.5 text-sm text-[#B8ABA0] min-w-0 truncate">
            <Search className="w-4 h-4 text-[#B8ABA0] shrink-0" />
            <span className="truncate">Search...</span>
          </span>
          <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[11px] font-mono text-[#B8ABA0] bg-black/30 border border-white/[0.08] rounded-md shrink-0">
            Ctrl + K
          </kbd>
        </button>
      </div>

      {/* Right Utility Cluster matching reference icons */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Notifications Popover */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              if (!isLocked) setNotifOpen((v) => !v);
            }}
            disabled={isLocked}
            aria-label="Notifications"
            className="relative w-9 h-9 rounded-xl hover:bg-white/[0.07] flex items-center justify-center text-[#B8ABA0] hover:text-[#F8FAFC] transition-colors disabled:opacity-50"
          >
            <Bell className="w-[18px] h-[18px]" />
            {!isLocked && unreadNotifications > 0 && (
              <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-[#FF6B00] text-[#140D07] text-[9.5px] font-bold flex items-center justify-center tabular-nums">
                {unreadNotifications}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="fixed left-3 right-3 top-[60px] w-auto sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96 rounded-2xl bg-[#1A1410]/95 backdrop-blur-xl border border-white/[0.12] shadow-2xl overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
                <span className="font-display font-semibold text-sm text-[#F8FAFC]">
                  Notifications
                </span>
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="text-xs text-[#F59E08] hover:underline inline-flex items-center gap-1"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Mark all read
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-white/[0.06]">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#B8ABA0]">
                    You are all caught up.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        onSelectTab(n.linkTab);
                        setNotifOpen(false);
                      }}
                      className={`w-full text-left px-4 py-3 hover:bg-white/[0.06] transition-colors ${
                        !n.isRead ? 'bg-[#F59E08]/[0.08]' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-[#F8FAFC]">{n.title}</span>
                        {!n.isRead && (
                          <span className="w-2 h-2 rounded-full bg-[#F59E08] mt-1 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-[#B8ABA0] mt-0.5 line-clamp-2">{n.body}</p>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Messages Shortcut */}
        <button
          type="button"
          onClick={() => !isLocked && onSelectTab('messages')}
          disabled={isLocked}
          aria-label="Messages"
          className="hidden sm:flex w-9 h-9 rounded-xl hover:bg-white/[0.07] items-center justify-center text-[#B8ABA0] hover:text-[#F8FAFC] transition-colors disabled:opacity-50"
        >
          <MessageSquare className="w-[18px] h-[18px]" />
        </button>

        {/* Members / Explore Shortcut */}
        <button
          type="button"
          onClick={() => !isLocked && onSelectTab('explore')}
          disabled={isLocked}
          aria-label="Explore members"
          className="hidden sm:flex w-9 h-9 rounded-xl hover:bg-white/[0.07] items-center justify-center text-[#B8ABA0] hover:text-[#F8FAFC] transition-colors disabled:opacity-50"
        >
          <Users className="w-[18px] h-[18px]" />
        </button>

        {/* Profile Menu */}
        <div className="relative pl-1 flex items-center gap-0.5" ref={profileRef}>
          <button
            type="button"
            onClick={() => {
              onSelectTab('profile');
              setProfileOpen(false);
            }}
            aria-label="Open my profile"
            title="Open my profile"
            className="flex items-center gap-2 rounded-full p-0.5 border border-white/20 hover:border-[#F59E08] transition-colors"
          >
            <Avatar src={user.avatarUrl} name={user.fullName} size="sm" />
          </button>
          <button
            type="button"
            onClick={() => setProfileOpen((v) => !v)}
            aria-label="Account menu"
            className="p-1 rounded-lg text-[#B8ABA0] hover:text-[#F8FAFC] hover:bg-white/[0.07] transition-colors"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-60 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-[#1A1410]/95 backdrop-blur-xl border border-white/[0.12] shadow-2xl overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-white/[0.08]">
                <div className="text-sm font-semibold text-[#F8FAFC] truncate">{user.fullName}</div>
                <div className="text-xs text-[#B8ABA0] truncate">{user.email}</div>
              </div>
              <div className="p-1.5 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    onSelectTab('profile');
                    setProfileOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#F8FAFC] hover:bg-white/[0.07]"
                >
                  <UserIcon className="w-4 h-4 text-[#F59E08]" />
                  View / Edit Profile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelectTab('settings');
                    setProfileOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#F8FAFC] hover:bg-white/[0.07]"
                >
                  <Settings className="w-4 h-4 text-[#F59E08]" />
                  Settings & Support
                </button>
                {(user.role === 'admin' || user.role === 'moderator') && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTab('admin');
                      setProfileOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#F59E08] hover:bg-white/[0.07]"
                  >
                    <Shield className="w-4 h-4" />
                    Admin Panel
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onOpenAuthModal();
                    setProfileOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#B8ABA0] hover:bg-white/[0.07] hover:text-[#F8FAFC]"
                >
                  <Users className="w-4 h-4" />
                  Switch Account / Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    setProfileOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[#F87171] hover:bg-[#EF4444]/10"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
