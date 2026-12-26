import { useEffect, useState, type FormEvent } from 'react';
import {
  BadgeCheck,
  Check,
  FileSpreadsheet,
  KeyRound,
  LifeBuoy,
  Lock,
  Save,
  Settings as SettingsIcon,
  Shield,
  User as UserIcon,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { PrivacySettings, UserProfile } from '../shared/types';
import { Avatar } from './Avatar';

interface ProfileViewProps {
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
  onOpenAcademicForm?: () => void;
  onCancelEdit?: () => void;
}

export function ProfileView({ user, onUserUpdated, onOpenAcademicForm, onCancelEdit }: ProfileViewProps) {
  const [fullName, setFullName] = useState(user.fullName);
  const [college, setCollege] = useState(user.college);
  const [course, setCourse] = useState(user.course);
  const [year, setYear] = useState(user.year);
  const [bio, setBio] = useState(user.bio);
  const [skillsText, setSkillsText] = useState(user.skills.join(', '));
  const [interestsText, setInterestsText] = useState(user.interests.join(', '));
  const [githubUrl, setGithubUrl] = useState(user.githubUrl);
  const [linkedinUrl, setLinkedinUrl] = useState(user.linkedinUrl);
  const [portfolioUrl, setPortfolioUrl] = useState(user.portfolioUrl);
  const [collaborationStatus, setCollaborationStatus] = useState(user.collaborationStatus);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedMsg('');
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName,
          college,
          course,
          year,
          bio,
          skills: skillsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          interests: interestsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          githubUrl,
          linkedinUrl,
          portfolioUrl,
          collaborationStatus,
        }),
      });
      onUserUpdated(res.user);
      setSavedMsg('Profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <Avatar src={user.avatarUrl} name={user.fullName} size="xl" online={user.isOnline} />
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="font-display font-bold text-xl sm:text-2xl text-[#F8FAFC] break-words">{user.fullName}</h1>
              {user.membershipStatus === 'selected' && (
                <BadgeCheck className="w-5 h-5 text-[#F59E08] shrink-0" />
              )}
            </div>
            <div className="text-xs text-[#B8ABA0] break-all">
              {user.email} · {user.course || 'Student Profile'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {onCancelEdit && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.12] text-xs font-semibold text-[#F8FAFC] transition-colors"
            >
              Back to Profile
            </button>
          )}
          {onOpenAcademicForm && (
            <button
              type="button"
              onClick={onOpenAcademicForm}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F59E08]/15 hover:bg-[#F59E08]/25 border border-[#F59E08]/40 text-xs font-semibold text-[#FBBF24] transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>10th / 12th / Exam Form</span>
            </button>
          )}
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-2xl p-4 sm:p-6 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display font-semibold text-base text-[#F8FAFC] flex items-center gap-2">
            <UserIcon className="w-4 h-4 text-[#F59E08]" />
            <span>Profile Details</span>
          </h2>
          {savedMsg && (
            <span className="inline-flex items-center gap-1 text-xs text-[#F59E08] font-medium">
              <Check className="w-3.5 h-3.5" /> {savedMsg}
            </span>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/35 text-xs text-[#FCA5A5]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#B8ABA0] mb-1">
              Collaboration Status
            </label>
            <input
              type="text"
              value={collaborationStatus}
              onChange={(e) => setCollaborationStatus(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#B8ABA0] mb-1">College</label>
            <input
              type="text"
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Course & City</label>
            <input
              type="text"
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Academic Year</label>
            <input
              type="text"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Portfolio URL</label>
            <input
              type="url"
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Bio</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-[#B8ABA0] mb-1">
              Skills (comma separated)
            </label>
            <input
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#B8ABA0] mb-1">
              Interests (comma separated)
            </label>
            <input
              type="text"
              value={interestsText}
              onChange={(e) => setInterestsText(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#B8ABA0] mb-1">GitHub URL</label>
            <input
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#B8ABA0] mb-1">LinkedIn URL</label>
            <input
              type="url"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#F59E08] hover:bg-[#FF6B00] text-[#140D07] font-semibold text-xs"
          >
            <Save className="w-4 h-4" />
            <span>Save Profile</span>
          </button>
        </div>
      </form>
    </div>
  );
}

interface SettingsViewProps {
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => void;
}

export function SettingsView({ user, onUserUpdated, onLogout }: SettingsViewProps) {
  const [privacy, setPrivacy] = useState<PrivacySettings>(user.privacy);
  const [savedNotice, setSavedNotice] = useState('');

  // Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  // Support form
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [tickets, setTickets] = useState<
    Array<{ id: number; subject: string; message: string; status: string; createdAt: string }>
  >([]);

  useEffect(() => {
    apiFetch<{ tickets: typeof tickets }>('/api/auth/support')
      .then((res) => setTickets(res.tickets))
      .catch(() => {});
  }, []);

  const toggleSetting = async (key: keyof PrivacySettings) => {
    const next = { ...privacy, [key]: !privacy[key] };
    setPrivacy(next);
    const res = await apiFetch<{ privacy: PrivacySettings }>('/api/auth/settings/privacy', {
      method: 'PATCH',
      body: JSON.stringify(next),
    });
    onUserUpdated({ ...user, privacy: res.privacy });
    setSavedNotice('Preferences updated.');
    setTimeout(() => setSavedNotice(''), 2000);
  };

  const updatePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    try {
      await apiFetch('/api/auth/settings/password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setPwMsg('Password updated.');
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : 'Unable to update password.');
    }
  };

  const submitSupport = async (e: FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<{ ticket: (typeof tickets)[number] }>('/api/auth/support', {
      method: 'POST',
      body: JSON.stringify({ subject, message }),
    });
    setTickets((prev) => [res.ticket, ...prev]);
    setSubject('');
    setMessage('');
  };

  const toggles: Array<{ key: keyof PrivacySettings; label: string; desc: string }> = [
    { key: 'showCollege', label: 'Show college on Explore directory', desc: 'Display your institution name to selected members.' },
    { key: 'showGithub', label: 'Show GitHub profile link', desc: 'Let collaborators inspect your open source work.' },
    { key: 'showLinkedin', label: 'Show LinkedIn profile link', desc: 'Display LinkedIn on your student card.' },
    { key: 'optOutLearningLeaderboard', label: 'Opt out of Top Learners leaderboard', desc: 'Keep your playlist progress off public learning rankings.' },
    { key: 'hideViewingHistory', label: 'Keep YouTube playlist viewing private', desc: 'Pause recording in-app playlist engagement.' },
    { key: 'notifyMessages', label: 'Message notifications', desc: 'Alert on direct and team messages.' },
    { key: 'notifyTeams', label: 'Team notifications', desc: 'Alert on applications and team decisions.' },
    { key: 'notifyProjects', label: 'Project ratings & feedback', desc: 'Alert when peers rate or review your projects.' },
  ];

  return (
    <div className="w-full max-w-3xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="font-display font-bold text-xl sm:text-2xl text-[#F8FAFC] flex items-center gap-2.5 leading-tight">
            <SettingsIcon className="w-5 h-5 sm:w-6 sm:h-6 text-[#F59E08] shrink-0" />
            <span>Account, Privacy & Support</span>
          </h1>
          <p className="text-sm text-[#B8ABA0] mt-0.5">
            Manage visibility controls, notification preferences, security, and support tickets.
          </p>
        </div>
        {savedNotice && <span className="text-xs text-[#F59E08] font-medium">{savedNotice}</span>}
      </div>

      {/* Privacy & Notification Toggles */}
      <div className="rounded-2xl p-4 sm:p-6 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] space-y-3">
        <h2 className="font-display font-semibold text-base text-[#F8FAFC] flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#F59E08]" />
          <span>Privacy & Notifications</span>
        </h2>
        <div className="divide-y divide-white/[0.06]">
          {toggles.map((item) => (
            <label
              key={item.key}
              className="py-3 flex items-start sm:items-center justify-between gap-4 cursor-pointer"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-[#F8FAFC]">{item.label}</div>
                <div className="text-xs text-[#B8ABA0]">{item.desc}</div>
              </div>
              <input
                type="checkbox"
                checked={privacy[item.key]}
                onChange={() => toggleSetting(item.key)}
                className="w-4 h-4 accent-[#F59E08] shrink-0 mt-0.5 sm:mt-0"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Password Update */}
      <form
        onSubmit={updatePassword}
        className="rounded-2xl p-4 sm:p-6 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] space-y-3.5"
      >
        <h2 className="font-display font-semibold text-base text-[#F8FAFC] flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[#F59E08]" />
          <span>Change Password</span>
        </h2>
        {pwErr && <div className="text-xs text-[#FCA5A5]">{pwErr}</div>}
        {pwMsg && <div className="text-xs text-[#F59E08]">{pwMsg}</div>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            className="px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
          />
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 8 chars)"
            className="px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
          />
        </div>
        <button
          type="submit"
          className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#2A1F17]/80 border border-[#F59E08]/25 text-xs font-semibold text-[#F59E08]"
        >
          Update Password
        </button>
      </form>

      {/* Support Tickets */}
      <div className="rounded-2xl p-4 sm:p-6 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] space-y-4">
        <h2 className="font-display font-semibold text-base text-[#F8FAFC] flex items-center gap-2">
          <LifeBuoy className="w-4 h-4 text-[#F59E08]" />
          <span>Support</span>
        </h2>
        <form onSubmit={submitSupport} className="space-y-3">
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject..."
            className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
          />
          <textarea
            required
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Describe your question or issue..."
            className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
          />
          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2">
            <button
              type="button"
              onClick={onLogout}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/30 text-xs font-semibold text-[#FCA5A5]"
            >
              <Lock className="w-3.5 h-3.5" />
              Sign Out
            </button>
            <button
              type="submit"
              className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#F59E08] text-[#140D07] text-xs font-semibold"
            >
              Submit Support Ticket
            </button>
          </div>
        </form>

        {tickets.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-white/[0.06]">
            {tickets.map((t) => (
              <div key={t.id} className="p-3 rounded-xl bg-[#15100C]/85 text-xs">
                <div className="flex items-center justify-between font-semibold text-[#F8FAFC]">
                  <span>{t.subject}</span>
                  <span className="text-[#F59E08] capitalize">{t.status}</span>
                </div>
                <p className="text-[#B8ABA0] mt-1">{t.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
