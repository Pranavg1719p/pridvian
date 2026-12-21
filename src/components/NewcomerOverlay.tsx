import { FileSpreadsheet, LifeBuoy, Lock, LogOut, Settings, User as UserIcon } from 'lucide-react';
import type { NavTab } from '../shared/types';

interface NewcomerOverlayProps {
  onSelectTab: (tab: NavTab) => void;
  onLogout: () => void;
}

/**
 * Hidden Membership Selection System overlay for Newcomers.
 * Intentionally omits any explanation of selection criteria, scoring, or review mechanics.
 */
export function NewcomerOverlay({ onSelectTab, onLogout }: NewcomerOverlayProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="newcomer-lock-heading"
      className="fixed left-0 right-0 top-16 bottom-0 lg:left-[228px] z-20 flex items-center justify-center overflow-y-auto p-3 sm:p-4 bg-[#140F0C]/75 backdrop-blur-md"
    >
      <div className="w-full max-w-md max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-3xl p-5 sm:p-7 bg-[#1B140F]/95 backdrop-blur-xl border border-white/[0.1] shadow-2xl text-center space-y-5">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-[#2A1F17]/80 border border-[#F59E08]/35 flex items-center justify-center text-[#F59E08]">
          <Lock className="w-7 h-7" />
        </div>

        <div className="space-y-2">
          <h2
            id="newcomer-lock-heading"
            className="font-display font-bold text-xl tracking-tight text-[#F8FAFC]"
          >
            YOU ARE NOT SELECTED YET.
          </h2>
          <p className="text-sm text-[#B8ABA0] leading-relaxed">
            Community sections remain locked for your account. Meanwhile, you can keep your profile
            up to date, manage account settings, or contact support.
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={() => onSelectTab('academic-form')}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#F59E08] to-[#FF7A00] hover:brightness-110 text-[#140D07] font-semibold text-xs transition-all"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Complete Student &amp; Academic Form</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onSelectTab('profile')}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2A1F17]/80 hover:bg-[#252B38] border border-white/[0.08] text-[#F8FAFC] font-medium text-xs transition-colors"
            >
              <UserIcon className="w-4 h-4 text-[#F59E08]" />
              <span>Edit Profile</span>
            </button>
          <button
            type="button"
            onClick={() => onSelectTab('settings')}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2A1F17]/80 hover:bg-[#252B38] border border-white/[0.08] text-[#F8FAFC] font-medium text-xs transition-colors"
          >
            <Settings className="w-4 h-4 text-[#F59E08]" />
            <span>Account Settings</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('settings')}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2A1F17]/80 hover:bg-[#252B38] border border-white/[0.08] text-[#F8FAFC] font-medium text-xs transition-colors"
          >
            <LifeBuoy className="w-4 h-4 text-[#F59E08]" />
            <span>Support</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#2A1F17]/80 hover:bg-[#EF4444]/15 border border-[#EF4444]/30 text-[#F87171] font-medium text-xs transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
          </div>
        </div>
      </div>
    </div>
  );
}
