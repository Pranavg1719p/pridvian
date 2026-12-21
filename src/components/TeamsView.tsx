import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  ExternalLink,
  Headphones,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  UserMinus,
  UsersRound,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { TeamApplicationItem, TeamItem, UserProfile } from '../shared/types';
import { Avatar } from './Avatar';

interface TeamsViewProps {
  user: UserProfile;
  openCreateImmediately?: boolean;
  onConsumeCreateFlag?: () => void;
  onOpenMessages: (conversationId?: number) => void;
  onChanged: () => void;
}

const ROLE_OPTIONS = [
  'Frontend Developer',
  'Backend Developer',
  'AI/ML Developer',
  'Designer',
  'Researcher',
  'Project Manager',
];

export function TeamsView({
  user,
  openCreateImmediately,
  onConsumeCreateFlag,
  onOpenMessages,
  onChanged,
}: TeamsViewProps) {
  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [applyTeam, setApplyTeam] = useState<TeamItem | null>(null);
  const [manageTeam, setManageTeam] = useState<TeamItem | null>(null);
  const [applications, setApplications] = useState<TeamApplicationItem[]>([]);

  // Create team form
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('AI & Robotics');
  const [skills, setSkills] = useState('React, TypeScript, Python');
  const [maxSize, setMaxSize] = useState(5);
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [creatorRole, setCreatorRole] = useState('Project Manager');
  const [formError, setFormError] = useState('');
  const [discordBusyId, setDiscordBusyId] = useState<number | null>(null);
  const [discordMsg, setDiscordMsg] = useState('');

  // Apply form
  const [desiredRole, setDesiredRole] = useState('Frontend Developer');
  const [pitch, setPitch] = useState('');

  // Progress update
  const [progressDraft, setProgressDraft] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ teams: TeamItem[] }>('/api/teams');
      setTeams(res.teams);
      if (manageTeam) {
        const updated = res.teams.find((t) => t.id === manageTeam.id);
        if (updated) setManageTeam(updated);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (openCreateImmediately) {
      setShowCreate(true);
      onConsumeCreateFlag?.();
    }
  }, [openCreateImmediately]);

  const handleCreateTeam = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    try {
      await apiFetch('/api/teams', {
        method: 'POST',
        body: JSON.stringify({
          name,
          description,
          category,
          requiredSkills: skills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          maxSize,
          visibility,
          creatorRole,
        }),
      });
      setName('');
      setDescription('');
      setShowCreate(false);
      await load();
      onChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create team.');
    }
  };

  const setupTeamDiscord = async (team: TeamItem) => {
    setDiscordBusyId(team.id);
    setDiscordMsg('');
    try {
      const res = await apiFetch<{ discordInviteUrl: string }>(`/api/teams/${team.id}/discord`, {
        method: 'POST',
      });
      await load();
      setDiscordMsg(
        res.discordInviteUrl
          ? `${team.name} Discord is ready — click the Discord button to join.`
          : 'Team Discord created.'
      );
    } catch (err) {
      setDiscordMsg(err instanceof Error ? err.message : 'Unable to create team Discord.');
    } finally {
      setDiscordBusyId(null);
    }
  };

  const handleApply = async (e: FormEvent) => {
    e.preventDefault();
    if (!applyTeam) return;
    await apiFetch(`/api/teams/${applyTeam.id}/apply`, {
      method: 'POST',
      body: JSON.stringify({ desiredRole, pitch }),
    });
    setPitch('');
    setApplyTeam(null);
    await load();
  };

  const openManage = async (team: TeamItem) => {
    setManageTeam(team);
    setProgressDraft(team.progressNote);
    if (team.creatorId === user.userId) {
      const res = await apiFetch<{ applications: TeamApplicationItem[] }>(
        `/api/teams/${team.id}/applications`
      );
      setApplications(res.applications);
    } else {
      setApplications([]);
    }
  };

  const decideApplication = async (appId: number, decision: 'accepted' | 'rejected') => {
    if (!manageTeam) return;
    await apiFetch(`/api/teams/${manageTeam.id}/applications/${appId}/decide`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    });
    await openManage(manageTeam);
    await load();
  };

  const updateProgress = async () => {
    if (!manageTeam) return;
    await apiFetch(`/api/teams/${manageTeam.id}/progress`, {
      method: 'PATCH',
      body: JSON.stringify({ progressNote: progressDraft }),
    });
    await load();
  };

  const changeRole = async (memberId: number, roleLabel: string) => {
    if (!manageTeam) return;
    await apiFetch(`/api/teams/${manageTeam.id}/members/${memberId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ roleLabel }),
    });
    await load();
  };

  const removeMember = async (memberId: number) => {
    if (!manageTeam) return;
    await apiFetch(`/api/teams/${manageTeam.id}/members/${memberId}`, { method: 'DELETE' });
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-[#F8FAFC] flex items-center gap-2.5">
            <UsersRound className="w-6 h-6 text-[#F59E08]" />
            <span>Teams & Collaborations</span>
          </h1>
          <p className="text-sm text-[#B8ABA0] mt-0.5">
            Form cross-functional student squads, assign roles, and coordinate builds.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F59E08] hover:bg-[#FF6B00] text-[#140D07] font-semibold text-xs self-start md:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Create Team</span>
        </button>
      </div>

      {discordMsg && (
        <div className="rounded-xl px-4 py-2.5 bg-[#5865F2]/15 border border-[#5865F2]/35 text-xs text-[#C7D2FE] flex items-center justify-between gap-3">
          <span>{discordMsg}</span>
          <button type="button" onClick={() => setDiscordMsg('')} className="text-[#C7D2FE]/70 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-56 rounded-2xl bg-[#1C1510]/55 backdrop-blur-md animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {teams.map((t) => (
            <div
              key={t.id}
              className="rounded-2xl p-5 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] hover:border-[#F59E08]/35 transition-colors flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={t.logoUrl}
                      alt={t.name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-xl object-cover border border-[#F59E08]/25 shrink-0"
                    />
                    <div className="min-w-0">
                      <h2 className="font-display font-bold text-base text-[#F8FAFC] truncate">
                        {t.name}
                      </h2>
                      <div className="text-xs text-[#B8ABA0]">
                        {t.category} · {t.visibility} · {t.memberCount}/{t.maxSize} members
                      </div>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-[#D1D5DB] leading-relaxed">{t.description}</p>
                <div className="text-[11px] text-[#B8ABA0]">
                  Skills sought: {t.requiredSkills.join(' · ') || 'Open'}
                </div>

                {t.progressNote && (
                  <div className="p-2.5 rounded-xl bg-[#15100C]/85 border border-white/[0.06] text-xs text-[#B8ABA0]">
                    Latest progress: {t.progressNote}
                  </div>
                )}

                <div className="flex items-center gap-2 flex-wrap">
                  {t.members.map((m) => (
                    <div
                      key={m.userId}
                      className="inline-flex items-center gap-1.5 pr-2 py-0.5 rounded-full bg-[#15100C]/85 border border-white/[0.08] text-[11px] text-[#F8FAFC]"
                    >
                      <Avatar src={m.avatarUrl} name={m.fullName} size="xs" />
                      <span>{m.fullName.split(' ')[0]}</span>
                      <span className="text-[#F59E08]">· {m.roleLabel}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/[0.06]">
                <span className="text-xs text-[#B8ABA0]">Lead: {t.creatorName}</span>
                <div className="flex items-center gap-2">
                  {t.isMember ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenMessages(t.conversationId)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2A1F17]/80 border border-white/[0.1] text-xs font-medium text-[#F8FAFC]"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#F59E08]" />
                        Team Chat
                      </button>
                      {t.discordInviteUrl ? (
                        <a
                          href={t.discordInviteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs font-semibold"
                        >
                          <Headphones className="w-3.5 h-3.5" />
                          Discord
                        </a>
                      ) : t.creatorId === user.userId ? (
                        <button
                          type="button"
                          disabled={discordBusyId === t.id}
                          onClick={() => setupTeamDiscord(t)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#5865F2]/20 border border-[#5865F2]/40 text-xs font-medium text-[#C7D2FE] disabled:opacity-60"
                        >
                          {discordBusyId === t.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Headphones className="w-3.5 h-3.5" />
                          )}
                          Setup Discord
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => openManage(t)}
                        className="px-3 py-1.5 rounded-xl bg-[#F59E08] text-[#140D07] text-xs font-semibold"
                      >
                        Workspace
                      </button>
                    </>
                  ) : t.hasApplied ? (
                    <span className="text-xs font-medium text-[#F59E08]">Application Pending</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setApplyTeam(t)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#F59E08] text-[#140D07] text-xs font-semibold hover:bg-[#FF6B00]"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Apply to Join
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE TEAM MODAL */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#120D0A]/85 backdrop-blur-sm">
          <div className="w-full max-w-lg max-h-[90dvh] rounded-3xl bg-[#15100C]/85 border border-[#F59E08]/25 shadow-2xl overflow-hidden flex flex-col">
            <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
              <h2 className="font-display font-bold text-base text-[#F8FAFC]">Create a Team</h2>
              <button type="button" onClick={() => setShowCreate(false)} className="text-[#B8ABA0] shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateTeam} className="p-4 sm:p-6 space-y-3.5 overflow-y-auto">
              {formError && (
                <div className="p-3 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/35 text-xs text-[#FCA5A5]">
                  {formError}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Team Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aurora Robotics"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Category</label>
                  <input
                    type="text"
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Your Role</label>
                  <select
                    value={creatorRole}
                    onChange={(e) => setCreatorRole(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC]"
                  >
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Description</label>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What are you building and what milestones are next?"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#B8ABA0] mb-1">
                    Required Skills
                  </label>
                  <input
                    type="text"
                    value={skills}
                    onChange={(e) => setSkills(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Max Size</label>
                  <input
                    type="number"
                    min={2}
                    max={20}
                    value={maxSize}
                    onChange={(e) => setMaxSize(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Visibility</label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as 'public' | 'private')}
                  className="w-full px-3 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC]"
                >
                  <option value="public">Public (discoverable in Teams)</option>
                  <option value="private">Private (invite/member only)</option>
                </select>
              </div>
              <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-xl bg-[#1C1510]/75 backdrop-blur-md text-xs font-medium text-[#B8ABA0]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#F59E08] text-[#140D07] text-xs font-semibold"
                >
                  Launch Team
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* APPLY MODAL */}
      {applyTeam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#120D0A]/85 backdrop-blur-sm">
          <div className="w-full max-w-md max-h-[90dvh] rounded-3xl bg-[#15100C]/85 border border-[#F59E08]/25 shadow-2xl overflow-hidden flex flex-col">
            <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
              <h2 className="font-display font-bold text-base text-[#F8FAFC] break-words">
                Apply to {applyTeam.name}
              </h2>
              <button type="button" onClick={() => setApplyTeam(null)} className="text-[#B8ABA0] shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleApply} className="p-4 sm:p-6 space-y-3.5 overflow-y-auto">
              <div>
                <label className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Desired Role
                </label>
                <select
                  value={desiredRole}
                  onChange={(e) => setDesiredRole(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Your Pitch & Relevant Experience
                </label>
                <textarea
                  required
                  minLength={8}
                  rows={3}
                  value={pitch}
                  onChange={(e) => setPitch(e.target.value)}
                  placeholder="Share what you want to build with the team..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
                />
              </div>
              <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setApplyTeam(null)}
                  className="px-4 py-2 rounded-xl bg-[#1C1510]/75 backdrop-blur-md text-xs font-medium text-[#B8ABA0]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#F59E08] text-[#140D07] text-xs font-semibold"
                >
                  Submit Application
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TEAM WORKSPACE & MANAGEMENT MODAL */}
      {manageTeam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#120D0A]/85 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-3xl bg-[#15100C]/85 border border-[#F59E08]/25 shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col">
            <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
              <h2 className="font-display font-bold text-base text-[#F8FAFC] break-words">
                {manageTeam.name} Workspace
              </h2>
              <button type="button" onClick={() => setManageTeam(null)} className="text-[#B8ABA0] shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-6 space-y-5 overflow-y-auto">
              {/* Progress */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#F8FAFC]">Team Progress</label>
                {manageTeam.creatorId === user.userId ? (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={progressDraft}
                      onChange={(e) => setProgressDraft(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC]"
                    />
                    <button
                      type="button"
                      onClick={updateProgress}
                      className="px-4 py-2 rounded-xl bg-[#F59E08] text-[#140D07] text-xs font-semibold"
                    >
                      Save Progress
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-[#B8ABA0]">{manageTeam.progressNote}</p>
                )}
              </div>

              {/* Team Discord */}
              <div className="rounded-2xl p-4 bg-[#5865F2]/12 border border-[#5865F2]/30 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#C7D2FE]">
                    <Headphones className="w-4 h-4" />
                    <span>Team Discord</span>
                  </div>
                  {manageTeam.discordInviteUrl && (
                    <a
                      href={manageTeam.discordInviteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs font-semibold"
                    >
                      Join Team Discord
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                {manageTeam.discordInviteUrl ? (
                  <p className="text-[11px] text-[#C7B9AE] leading-relaxed">
                    Dedicated Discord channel for this team inside the PRIDVIAN server. It is
                    visible to server members; manage extra access/removals in Discord.
                  </p>
                ) : manageTeam.creatorId === user.userId ? (
                  <div className="space-y-2">
                    <p className="text-[11px] text-[#C7B9AE] leading-relaxed">
                      Create a dedicated Discord channel + invite for this team automatically (free).
                    </p>
                    <button
                      type="button"
                      disabled={discordBusyId === manageTeam.id}
                      onClick={() => setupTeamDiscord(manageTeam)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs font-semibold disabled:opacity-60"
                    >
                      {discordBusyId === manageTeam.id && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      )}
                      Create Team Discord
                    </button>
                  </div>
                ) : (
                  <p className="text-[11px] text-[#C7B9AE]">
                    The team creator can set up the team Discord channel.
                  </p>
                )}
              </div>

              {/* Members & Role Management */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold text-[#F8FAFC]">Members & Roles</h3>
                <div className="space-y-2">
                  {manageTeam.members.map((m) => (
                    <div
                      key={m.userId}
                      className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#1C1510]/75 backdrop-blur-md"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar src={m.avatarUrl} name={m.fullName} size="sm" />
                        <span className="text-xs font-medium text-[#F8FAFC]">{m.fullName}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {manageTeam.creatorId === user.userId ? (
                          <select
                            aria-label={`Role for ${m.fullName}`}
                            value={m.roleLabel}
                            onChange={(e) => changeRole(m.userId, e.target.value)}
                            className="px-2.5 py-1 rounded-lg bg-[#140F0C] border border-white/[0.1] text-xs text-[#F59E08]"
                          >
                            {ROLE_OPTIONS.map((r) => (
                              <option key={r}>{r}</option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs text-[#F59E08]">{m.roleLabel}</span>
                        )}
                        {manageTeam.creatorId === user.userId && m.userId !== manageTeam.creatorId && (
                          <button
                            type="button"
                            onClick={() => removeMember(m.userId)}
                            aria-label={`Remove ${m.fullName}`}
                            className="p-1.5 rounded-lg text-[#F87171] hover:bg-[#EF4444]/15"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Applications */}
              {manageTeam.creatorId === user.userId && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-[#F8FAFC]">Applications</h3>
                  {applications.length === 0 ? (
                    <p className="text-xs text-[#B8ABA0]">No applications received yet.</p>
                  ) : (
                    applications.map((app) => (
                      <div
                        key={app.id}
                        className="p-3 rounded-xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] flex items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <Avatar src={app.applicantAvatar} name={app.applicantName} size="sm" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#F8FAFC]">
                              {app.applicantName} ·{' '}
                              <span className="text-[#F59E08]">{app.desiredRole}</span>
                            </div>
                            <p className="text-xs text-[#D1D5DB] mt-0.5">{app.pitch}</p>
                          </div>
                        </div>
                        {app.status === 'pending' ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => decideApplication(app.id, 'accepted')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F59E08] text-[#140D07] text-xs font-semibold"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => decideApplication(app.id, 'rejected')}
                              className="px-2.5 py-1.5 rounded-lg bg-[#EF4444]/15 text-[#F87171] text-xs font-medium"
                            >
                              Decline
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs font-medium text-[#B8ABA0] capitalize">
                            {app.status}
                          </span>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
