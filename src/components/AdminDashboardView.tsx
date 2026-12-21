import { useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  ClipboardList,
  FileSpreadsheet,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { AcademicDetailsRecord, UserProfile } from '../shared/types';
import { Avatar } from './Avatar';

interface AdminOverview {
  discordInviteUrl?: string;
  stats: {
    totalUsers: number;
    selectedMembers: number;
    newcomers: number;
    suspendedUsers: number;
    projectCount: number;
    teamCount: number;
    resourceCount: number;
    playlistCount: number;
    communityCount: number;
    openReportsCount: number;
  };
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

export function AdminDashboardView({ user }: AdminDashboardViewProps) {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'users' | 'reports' | 'audit' | 'community'>('users');
  const [error, setError] = useState('');
  const [discordUrl, setDiscordUrl] = useState('');
  const [discordMsg, setDiscordMsg] = useState('');
  const [savingDiscord, setSavingDiscord] = useState(false);
  const [inspectedForm, setInspectedForm] = useState<{
    student: { id: number; email: string; fullName: string; membershipStatus: string };
    academicDetails: AcademicDetailsRecord;
  } | null>(null);
  const [loadingForm, setLoadingForm] = useState(false);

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
    try {
      const res = await apiFetch<AdminOverview>(
        `/api/admin/overview?q=${encodeURIComponent(query)}`
      );
      setData(res);
      setDiscordUrl(res.discordInviteUrl || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin console.');
    }
  };

  useEffect(() => {
    load();
  }, []);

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

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl text-[#F8FAFC] flex items-center gap-2.5">
          <ShieldCheck className="w-6 h-6 text-[#F59E08]" />
          <span>PRIDVIAN Administration & Moderation</span>
        </h1>
        <p className="text-sm text-[#B8ABA0] mt-0.5">
          Manage Selected Member access, moderation queues, account standing, and audit trails.
        </p>
      </div>

      {/* Platform Stats */}
      {data && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Registered Users', val: data.stats.totalUsers },
            { label: 'Selected Members', val: data.stats.selectedMembers },
            { label: 'Newcomers', val: data.stats.newcomers },
            { label: 'Projects', val: data.stats.projectCount },
            { label: 'Teams', val: data.stats.teamCount },
            { label: 'Open Reports', val: data.stats.openReportsCount },
          ].map((st) => (
            <div
              key={st.label}
              className="p-4 rounded-2xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08]"
            >
              <div className="text-xs text-[#B8ABA0]">{st.label}</div>
              <div className="font-display font-bold text-2xl text-[#F8FAFC] mt-1 tabular-nums">
                {st.val}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#1C1510]/75 backdrop-blur-md p-3.5 rounded-2xl border border-white/[0.08]">
        <div className="flex items-center gap-1.5">
          {[
            { id: 'users' as const, label: 'Members & Selection' },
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
                className="pl-8 pr-3 py-1.5 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC]"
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

      {/* USERS & SELECTION MANAGEMENT */}
      {tab === 'users' && data && (
        <div className="rounded-2xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] text-[11px] text-[#B8ABA0]">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Institution</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs">
              {data.users.map((u) => (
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
                    {u.college || '—'} · {u.course || '—'}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`font-semibold ${
                        u.isSuspended
                          ? 'text-[#F87171]'
                          : u.membershipStatus === 'selected'
                            ? 'text-[#F59E08]'
                            : 'text-[#F59E08]'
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
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* REPORTS MODERATION */}
      {tab === 'reports' && data && (
        <div className="space-y-3">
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
                    {r.resolutionNote && `· ${r.resolutionNote}`}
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
            <div className="p-8 text-center text-xs text-[#B8ABA0]">No audit events recorded yet.</div>
          ) : (
            data.auditLogs.map((log) => (
              <div key={log.id} className="px-5 py-3 flex items-center justify-between gap-4 text-xs">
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
