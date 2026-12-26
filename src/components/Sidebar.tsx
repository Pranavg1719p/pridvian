import {
  ArrowRight,
  ClipboardCheck,
  Compass,
  FileSpreadsheet,
  FolderGit2,
  HardDrive,
  Home,
  Lock,
  MessageSquare,
  Headphones,
  Settings,
  ShieldCheck,
  Trophy,
  Users,
  UsersRound,
  Youtube,
  X,
} from 'lucide-react';
import type { NavTab, UserProfile } from '../shared/types';
import { Avatar } from './Avatar';

interface SidebarProps {
  user: UserProfile;
  activeTab: NavTab;
  unreadMessages: number;
  isLocked: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectTab: (tab: NavTab) => void;
  onOpenCreateTeam: () => void;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof Home; lockable: boolean }> = [
  { id: 'home', label: 'Home', icon: Home, lockable: false },
  { id: 'explore', label: 'Explore', icon: Compass, lockable: true },
  { id: 'communities', label: 'Communities', icon: Users, lockable: true },
  { id: 'projects', label: 'Projects', icon: FolderGit2, lockable: true },
  { id: 'drive-links', label: 'Drive Links', icon: HardDrive, lockable: true },
  { id: 'youtube-playlists', label: 'YouTube Playlists', icon: Youtube, lockable: true },
  { id: 'leaderboards', label: 'Leaderboards', icon: Trophy, lockable: true },
  { id: 'teams', label: 'Teams', icon: UsersRound, lockable: true },
  { id: 'messages', label: 'Messages', icon: MessageSquare, lockable: true },
  { id: 'discord', label: 'Discord', icon: Headphones, lockable: true },
  { id: 'academic-form', label: 'Student Form', icon: FileSpreadsheet, lockable: false },
  { id: 'engineering-form', label: 'Engineering Form', icon: ClipboardCheck, lockable: false },
  { id: 'settings', label: 'Settings', icon: Settings, lockable: false },
];

export function Sidebar({
  user,
  activeTab,
  unreadMessages,
  isLocked,
  mobileOpen,
  onCloseMobile,
  onSelectTab,
  onOpenCreateTeam,
}: SidebarProps) {
  const showAdmin = user.role === 'admin' || user.role === 'moderator';

  const content = (
    <aside className="w-[228px] max-w-[82vw] h-full bg-[#15110E]/90 backdrop-blur-xl border-r border-white/[0.08] flex flex-col justify-between select-none shrink-0 relative z-20 overflow-hidden">
      <div className="flex flex-col min-h-0 flex-1">
        {/* Brand Header */}
        <div className="px-5 pt-5 pb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              onSelectTab('home');
              onCloseMobile();
            }}
            className="flex items-center gap-2.5 text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E08] rounded-lg"
          >
            {/* Sculpted glowing amber Pridvian monogram matching reference */}
            <svg
              viewBox="0 0 32 32"
              className="w-7 h-7 shrink-0 drop-shadow-[0_2px_10px_rgba(245,158,8,0.35)]"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="pridvianLogoGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FBBF24" />
                  <stop offset="100%" stopColor="#FF6B00" />
                </linearGradient>
              </defs>
              <circle cx="8" cy="7" r="3" fill="url(#pridvianLogoGrad)" />
              <path
                d="M11 6.5h7.5a7.5 7.5 0 0 1 0 15H13v5.5a2.5 2.5 0 0 1-5 0V12a5.5 5.5 0 0 1 3-5.5Zm2 5v5h5.2a2.5 2.5 0 0 0 0-5H13Z"
                fill="url(#pridvianLogoGrad)"
              />
            </svg>
            <span className="font-display font-bold text-[19px] tracking-tight text-[#F8FAFC] leading-none whitespace-nowrap">
              Pridvian
            </span>
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 rounded-lg text-[#B8ABA0] hover:text-[#F8FAFC] hover:bg-white/[0.08]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Main navigation" className="px-3 py-1 space-y-0.5 overflow-y-auto flex-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13.5px] font-medium transition-all duration-150 ${
                  active
                    ? 'bg-gradient-to-r from-[#6B3A15]/75 via-[#3B2110]/70 to-[#24170F]/70 text-[#F8FAFC] border border-[#F59E08]/50 shadow-[0_0_14px_rgba(245,158,8,0.14)]'
                    : 'text-[#B8ABA0] hover:text-[#F8FAFC] hover:bg-white/[0.05] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-[17px] h-[17px] shrink-0 ${
                      active ? 'text-[#F59E08]' : 'text-[#8C7F75]'
                    }`}
                  />
                  <span className="truncate whitespace-nowrap">{item.label}</span>
                </span>
                {item.id === 'messages' && unreadMessages > 0 && !isLocked && (
                  <span className="ml-2 px-1.5 py-0.5 text-[10.5px] font-bold rounded-full bg-[#F59E08] text-[#140D07] tabular-nums">
                    {unreadMessages}
                  </span>
                )}
                {isLocked && item.lockable && (
                  <Lock className="w-3.5 h-3.5 text-[#8C7F75] shrink-0" />
                )}
              </button>
            );
          })}

          {showAdmin && (
            <button
              type="button"
              onClick={() => {
                onSelectTab('admin');
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13.5px] font-medium transition-all duration-150 mt-1 ${
                activeTab === 'admin'
                  ? 'bg-gradient-to-r from-[#6B3A15]/75 to-[#24170F]/70 text-[#F8FAFC] border border-[#F59E08]/50'
                  : 'text-[#F59E08]/90 hover:text-[#F8FAFC] hover:bg-white/[0.05] border border-transparent'
              }`}
            >
              <span className="flex items-center gap-3">
                <ShieldCheck className="w-[17px] h-[17px] shrink-0 text-[#F59E08]" />
                <span className="whitespace-nowrap">Admin Panel</span>
              </span>
            </button>
          )}
        </nav>
      </div>

      {/* Bottom Promo Card + User Profile Strip */}
      <div className="p-3 space-y-2.5 relative z-10">
        <div className="rounded-2xl p-3.5 bg-gradient-to-br from-[#522D12]/90 via-[#28180D]/95 to-[#18120E]/95 border border-[#F59E08]/30 relative overflow-hidden">
          {/* Glowing amber ribbon swirl accent matching bottom-left card in reference */}
          <svg
            viewBox="0 0 140 120"
            className="pointer-events-none absolute -right-4 -top-2 w-32 h-32 opacity-75"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="promoWave" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#EA580C" stopOpacity="0.15" />
              </linearGradient>
            </defs>
            <path
              d="M25,110 C55,60 75,85 110,20 C125,-5 140,40 120,90 Z"
              fill="url(#promoWave)"
            />
            <path
              d="M15,95 C55,40 85,75 130,10"
              fill="none"
              stroke="#FDE68A"
              strokeOpacity="0.55"
              strokeWidth="1.5"
            />
          </svg>

          <div className="relative z-10 pr-8">
            <div className="w-7 h-7 rounded-lg bg-[#F59E08]/20 border border-[#F59E08]/35 flex items-center justify-center mb-2">
              <UsersRound className="w-4 h-4 text-[#F59E08]" />
            </div>
            <div className="font-display font-semibold text-xs text-[#F8FAFC] leading-snug">
              Form Student
              <br />
              Teams
            </div>
            <p className="text-[11px] text-[#D4C5B9] mt-1 leading-relaxed">
              Start a squad and ship projects together.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onOpenCreateTeam();
              onCloseMobile();
            }}
            aria-label="Form Student Teams - Create Team"
            className="absolute bottom-3 right-3 z-10 w-7 h-7 rounded-full bg-[#F59E08] text-[#140D07] flex items-center justify-center hover:bg-[#FF6B00] transition-colors shadow-md shadow-[#F59E08]/25"
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Bottom Current User Strip */}
        <button
          type="button"
          onClick={() => {
            onSelectTab('profile');
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] text-left transition-colors"
        >
          <Avatar src={user.avatarUrl} name={user.fullName} size="sm" online={user.isOnline} />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-[#F8FAFC] truncate">{user.fullName}</div>
            <div className="text-[11px] text-[#B8ABA0] truncate">
              {user.membershipStatus === 'selected' ? 'Selected Member' : 'Student'}
            </div>
          </div>
        </button>
        <div className="text-center text-[10px] text-[#8C7F75] leading-relaxed">
          Chats reset daily · 12:00 AM IST
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-full shrink-0">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex max-w-full">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full max-w-[85vw]">{content}</div>
        </div>
      )}
    </>
  );
}
