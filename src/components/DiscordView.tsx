import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Headphones,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  UsersRound,
} from 'lucide-react';
import type { UserProfile } from '../shared/types';

interface DiscordViewProps {
  user: UserProfile;
  inviteUrl: string;
}

const PERKS = [
  {
    icon: Headphones,
    title: 'Free Voice & Stage Channels',
    desc: 'Hop into study rooms, project standups, and late-night debugging calls — no limits, no paid servers.',
  },
  {
    icon: MessageSquare,
    title: 'Instant Community Chat',
    desc: 'Ask questions, share resources, and get quick feedback from builders across every community.',
  },
  {
    icon: UsersRound,
    title: 'Find Teammates Faster',
    desc: 'Post your skills, browse open roles, and form hackathon squads in dedicated channels.',
  },
  {
    icon: Sparkles,
    title: 'Events & Announcements',
    desc: 'Never miss demo days, hackathons, workshops, and community spotlights.',
  },
];

export function DiscordView({ user, inviteUrl }: DiscordViewProps) {
  const [copied, setCopied] = useState(false);

  const copyInvite = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl text-[#F8FAFC] flex items-center gap-2.5">
          <Headphones className="w-6 h-6 text-[#F59E08]" />
          <span>PRIDVIAN on Discord</span>
        </h1>
        <p className="text-sm text-[#B8ABA0] mt-0.5">
          Voice rooms, live chat, and team finding have moved to our Discord community — free for
          every member, forever.
        </p>
      </div>

      {/* Hero Join Card */}
      <section className="relative overflow-hidden rounded-2xl border border-[#5865F2]/35 bg-gradient-to-br from-[#1C1B36]/95 via-[#1A1512]/95 to-[#1C1510]/95 p-6 sm:p-8">
        <div className="absolute -right-16 -top-16 w-56 h-56 rounded-full bg-[#5865F2]/20 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="max-w-xl space-y-2.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#5865F2]/20 border border-[#5865F2]/40 text-[11px] font-semibold text-[#C7D2FE]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Selected Members Community</span>
            </div>
            <h2 className="font-display font-bold text-xl sm:text-2xl text-[#F8FAFC] leading-snug">
              Join {user.fullName.split(' ')[0]}, connect with every builder on Discord
            </h2>
            <p className="text-sm text-[#C7B9AE] leading-relaxed">
              One invite, every community. Voice chats, project channels, resource drops, and
              real-time help — all in one place.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 shrink-0 w-full md:w-auto">
            {inviteUrl ? (
              <>
                <a
                  href={inviteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#5865F2] hover:bg-[#4752C4] text-white font-semibold text-sm transition-colors shadow-lg shadow-[#5865F2]/25"
                >
                  <Headphones className="w-4 h-4" />
                  <span>Join Discord Server</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={copyInvite}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.12] text-xs font-medium text-[#F8FAFC] transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#34D399]" />
                      <span>Invite link copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#B8ABA0]" />
                      <span>Copy invite link</span>
                    </>
                  )}
                </button>
              </>
            ) : (
              <div className="rounded-xl px-4 py-3 bg-[#F59E08]/10 border border-[#F59E08]/35 text-xs text-[#FDE68A] max-w-xs leading-relaxed">
                Discord invite link is not configured yet. An admin can add it in{' '}
                <span className="font-semibold">Admin Panel → Community</span>.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Perks */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {PERKS.map((perk) => {
          const Icon = perk.icon;
          return (
            <div
              key={perk.title}
              className="rounded-2xl p-4 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] flex items-start gap-3.5"
            >
              <div className="w-10 h-10 rounded-xl bg-[#5865F2]/18 border border-[#5865F2]/35 flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5 text-[#A5B4FC]" />
              </div>
              <div>
                <h3 className="font-display font-semibold text-sm text-[#F8FAFC]">{perk.title}</h3>
                <p className="text-xs text-[#C7B9AE] mt-1 leading-relaxed">{perk.desc}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* How to join + note */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px] gap-4">
        <div className="rounded-2xl p-5 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] space-y-3">
          <h3 className="font-display font-semibold text-sm text-[#F8FAFC]">How to join in 3 steps</h3>
          <ol className="space-y-2.5 text-xs text-[#D1D5DB]">
            {[
              'Click the Join Discord Server button above (invite opens in a new tab).',
              'Sign in or create a free Discord account, then accept the invite.',
              'Introduce yourself in #introductions and pick your community roles.',
            ].map((step, idx) => (
              <li key={step} className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#F59E08]/15 border border-[#F59E08]/35 text-[#F59E08] text-[10.5px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                  {idx + 1}
                </span>
                <span className="leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="rounded-2xl p-5 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#F59E08]">
            <Check className="w-3.5 h-3.5" />
            <span>Why Discord?</span>
          </div>
          <p className="text-xs text-[#C7B9AE] leading-relaxed">
            Built-in Voice Rooms needed paid real-time infrastructure. Discord gives us unlimited
            voice, video, screen share, and chat for free — so the community can grow without
            limits.
          </p>
          <p className="text-[11px] text-[#8C7F75] pt-1">
            Signed in as {user.email}
          </p>
        </div>
      </div>
    </div>
  );
}
