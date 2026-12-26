import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  Calendar,
  ExternalLink,
  FileSpreadsheet,
  FolderGit2,
  Github,
  Globe,
  GraduationCap,
  Linkedin,
  MessageSquare,
  Pencil,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { PublicProfileDetail, UserProfile } from '../shared/types';
import { Avatar } from './Avatar';
import { ProfileView } from './ProfileAndSettingsView';

interface ProfilePageViewProps {
  user: UserProfile;
  profileUserId: number | null;
  onUserUpdated: (user: UserProfile) => void;
  onOpenAcademicForm: () => void;
  onOpenDirectMessage: (userId: number, fullName?: string) => void;
  onBack?: () => void;
}

function emptyProfile(user: UserProfile): PublicProfileDetail {
  return {
    userId: user.userId,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    college: user.college,
    course: user.course,
    year: user.year,
    bio: user.bio,
    skills: user.skills,
    interests: user.interests,
    githubUrl: user.githubUrl,
    linkedinUrl: user.linkedinUrl,
    portfolioUrl: user.portfolioUrl,
    collaborationStatus: user.collaborationStatus,
    isOnline: user.isOnline,
    membershipStatus: user.membershipStatus,
    projectCount: 0,
    communityCount: 0,
    projects: [],
    communities: [],
  };
}

function isSafeHttpUrl(url: string): boolean {
  return /^https?:\/\//i.test(url.trim());
}

export function ProfilePageView({
  user,
  profileUserId,
  onUserUpdated,
  onOpenAcademicForm,
  onOpenDirectMessage,
  onBack,
}: ProfilePageViewProps) {
  const targetId = profileUserId ?? user.userId;
  const isOwn = targetId === user.userId;
  const [editing, setEditing] = useState(false);
  const [profile, setProfile] = useState<PublicProfileDetail>(() => emptyProfile(user));
  const [loading, setLoading] = useState(!isOwn);
  const [error, setError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  useEffect(() => {
    setEditing(false);
    setError('');
    let active = true;

    if (isOwn) {
      setProfile(emptyProfile(user));
      setLoading(false);
      if (user.membershipStatus !== 'selected') return;
    } else {
      setLoading(true);
    }

    apiFetch<{ profile: PublicProfileDetail }>(`/api/explore/${targetId}`)
      .then((res) => {
        if (active) setProfile(res.profile);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [targetId, isOwn, user]);

  const toggleFollow = async () => {
    if (isOwn || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await apiFetch<{ following: boolean }>(`/api/users/${targetId}/follow`, {
        method: 'POST',
      });
      setProfile((prev) => ({ ...prev, isFollowing: res.following }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update follow status.');
    } finally {
      setActionBusy(false);
    }
  };

  if (isOwn && editing) {
    return (
      <ProfileView
        user={user}
        onUserUpdated={(updated) => {
          onUserUpdated(updated);
          setProfile(emptyProfile(updated));
        }}
        onOpenAcademicForm={onOpenAcademicForm}
        onCancelEdit={() => setEditing(false)}
      />
    );
  }

  if (loading) {
    return (
      <div className="w-full max-w-5xl mx-auto space-y-4">
        <div className="h-64 rounded-2xl bg-[#1C1510]/55 backdrop-blur-md animate-pulse border border-white/[0.06]" />
        <div className="h-40 rounded-2xl bg-[#1C1510]/55 backdrop-blur-md animate-pulse border border-white/[0.06]" />
      </div>
    );
  }

  if (error && !profile) {
    return (
      <div className="w-full max-w-3xl mx-auto p-6 rounded-2xl bg-[#EF4444]/15 border border-[#EF4444]/30 text-sm text-[#FCA5A5]">
        {error}
      </div>
    );
  }

  const headline = profile.course || 'Engineering Student';
  const links = [
    { url: profile.githubUrl, label: 'GitHub', icon: Github },
    { url: profile.linkedinUrl, label: 'LinkedIn', icon: Linkedin },
    { url: profile.portfolioUrl, label: 'Portfolio', icon: Globe },
  ].filter((link) => link.url && isSafeHttpUrl(link.url));

  return (
    <div className="w-full max-w-5xl mx-auto space-y-4 pb-4">
      {!isOwn && onBack && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#B8ABA0] hover:text-[#F8FAFC]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
      )}

      {/* LinkedIn-style profile header */}
      <section className="rounded-2xl overflow-hidden bg-[#1C1510]/80 backdrop-blur-md border border-white/[0.08] shadow-xl">
        <div className="h-32 sm:h-44 relative bg-gradient-to-r from-[#5B2E11] via-[#B45309] to-[#2A1A0E] overflow-hidden">
          <div className="absolute -right-16 -top-20 w-72 h-72 rounded-full bg-[#FBBF24]/20 blur-2xl" />
          <div className="absolute left-1/3 bottom-0 w-56 h-56 rounded-full bg-[#FF6B00]/15 blur-2xl" />
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.55) 1px, transparent 0)',
              backgroundSize: '22px 22px',
            }}
          />
        </div>

        <div className="px-4 sm:px-7 pb-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-14">
            <div className="flex items-end gap-4 min-w-0">
              <div className="rounded-full ring-4 ring-[#1C1510] bg-[#1C1510]">
                <Avatar
                  src={profile.avatarUrl}
                  name={profile.fullName}
                  size="2xl"
                  online={profile.isOnline}
                />
              </div>
              <div className="pb-1 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <h1 className="font-display font-bold text-xl sm:text-2xl text-[#F8FAFC] truncate">
                    {profile.fullName}
                  </h1>
                  {profile.membershipStatus === 'selected' && (
                    <span title="PRIDVIAN Selected Member" className="inline-flex">
                      <BadgeCheck className="w-5 h-5 text-[#F59E08] shrink-0" />
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-[#D4C5B9] mt-0.5 truncate">
                  {headline}
                  {profile.college ? ` · ${profile.college}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap sm:pb-1">
              {isOwn ? (
                <>
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F59E08] hover:bg-[#FF6B00] text-[#140D07] text-xs font-semibold transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit Profile
                  </button>
                  <button
                    type="button"
                    onClick={onOpenAcademicForm}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.12] text-xs font-semibold text-[#F8FAFC] transition-colors"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-[#F59E08]" />
                    Student Form
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={toggleFollow}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors disabled:opacity-60 ${
                      profile.isFollowing
                        ? 'bg-[#F59E08]/20 text-[#F59E08] border border-[#F59E08]/35'
                        : 'bg-[#F59E08] text-[#140D07] hover:bg-[#FF6B00]'
                    }`}
                  >
                    {profile.isFollowing ? (
                      <>
                        <UserCheck className="w-3.5 h-3.5" />
                        Following
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" />
                        Follow
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenDirectMessage(profile.userId, profile.fullName)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.12] text-xs font-semibold text-[#F8FAFC] transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[#F59E08]" />
                    Message
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#B8ABA0]">
            {profile.college && (
              <span className="inline-flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5 text-[#F59E08]" />
                {profile.college}
              </span>
            )}
            {profile.course && (
              <span className="inline-flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-[#F59E08]" />
                {profile.course}
              </span>
            )}
            {profile.year && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#F59E08]" />
                {profile.year}
              </span>
            )}
            {isOwn && user.email && <span className="break-all">{user.email}</span>}
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border ${
                profile.isOnline
                  ? 'bg-[#22C55E]/15 border-[#22C55E]/35 text-[#86EFAC]'
                  : 'bg-white/[0.04] border-white/[0.08] text-[#B8ABA0]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${profile.isOnline ? 'bg-[#22C55E]' : 'bg-[#6B7280]'}`}
              />
              {profile.isOnline ? 'Online' : 'Offline'}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap gap-3 text-xs">
            <div className="px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.07]">
              <span className="font-semibold text-[#F8FAFC] tabular-nums">{profile.projectCount}</span>{' '}
              <span className="text-[#B8ABA0]">Projects</span>
            </div>
            <div className="px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.07]">
              <span className="font-semibold text-[#F8FAFC] tabular-nums">{profile.communityCount}</span>{' '}
              <span className="text-[#B8ABA0]">Communities</span>
            </div>
            <div className="px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.07]">
              <span className="font-semibold text-[#F8FAFC]">{profile.collaborationStatus || 'Open to Collaborate'}</span>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div className="p-3 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/30 text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4 items-start">
        <div className="space-y-4">
          {/* About */}
          <section className="rounded-2xl p-5 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08]">
            <h2 className="font-display font-semibold text-base text-[#F8FAFC] mb-2">About</h2>
            <p className="text-sm text-[#D4C5B9] leading-relaxed whitespace-pre-line">
              {profile.bio || 'This member has not added a bio yet.'}
            </p>
          </section>

          {/* Projects */}
          <section className="rounded-2xl p-5 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-base text-[#F8FAFC] flex items-center gap-2">
                <FolderGit2 className="w-4 h-4 text-[#F59E08]" />
                Projects
              </h2>
              <span className="text-xs text-[#B8ABA0] tabular-nums">{profile.projectCount}</span>
            </div>
            {profile.projects.length === 0 ? (
              <p className="text-xs text-[#B8ABA0]">No projects added yet.</p>
            ) : (
              <div className="space-y-3">
                {profile.projects.map((project) => (
                  <article
                    key={project.id}
                    className="rounded-xl p-3.5 bg-white/[0.035] border border-white/[0.07] space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#F8FAFC]">{project.title}</h3>
                      {project.category && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F59E08]/15 text-[#FBBF24] border border-[#F59E08]/25 whitespace-nowrap">
                          {project.category}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#B8ABA0] leading-relaxed line-clamp-3">
                      {project.description}
                    </p>
                    {project.technologies.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {project.technologies.slice(0, 8).map((tech) => (
                          <span
                            key={tech}
                            className="text-[10px] px-2 py-0.5 rounded-md bg-[#140F0C] border border-white/[0.08] text-[#D4C5B9]"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center gap-3 pt-1 text-[11px] text-[#B8ABA0]">
                      <span>{project.viewCount} views</span>
                      <span>★ {project.averageRating || 0} ({project.ratingCount})</span>
                      {project.githubUrl && isSafeHttpUrl(project.githubUrl) && (
                        <a
                          href={project.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#F59E08] hover:underline inline-flex items-center gap-0.5"
                        >
                          Code <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {project.demoUrl && isSafeHttpUrl(project.demoUrl) && (
                        <a
                          href={project.demoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#F59E08] hover:underline inline-flex items-center gap-0.5"
                        >
                          Demo <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Communities */}
          <section className="rounded-2xl p-5 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] space-y-3">
            <h2 className="font-display font-semibold text-base text-[#F8FAFC] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#F59E08]" />
              Communities
            </h2>
            {profile.communities.length === 0 ? (
              <p className="text-xs text-[#B8ABA0]">Not part of any community yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {profile.communities.map((community) => (
                  <span
                    key={community.id}
                    className="text-xs px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-[#D4C5B9]"
                  >
                    {community.name}
                  </span>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="space-y-4">
          {/* Education */}
          <section className="rounded-2xl p-5 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] space-y-3">
            <h2 className="font-display font-semibold text-base text-[#F8FAFC]">Education</h2>
            <div className="flex gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#F59E08]/15 border border-[#F59E08]/30 flex items-center justify-center shrink-0">
                <GraduationCap className="w-4.5 h-4.5 text-[#F59E08]" />
              </div>
              <div className="min-w-0 text-xs space-y-0.5">
                <div className="font-semibold text-[#F8FAFC]">{profile.college || 'College not added'}</div>
                <div className="text-[#B8ABA0]">{profile.course || 'Course not added'}</div>
                {profile.year && <div className="text-[#8C7F75]">{profile.year}</div>}
              </div>
            </div>
          </section>

          {/* Skills */}
          <section className="rounded-2xl p-5 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] space-y-3">
            <h2 className="font-display font-semibold text-base text-[#F8FAFC]">Skills</h2>
            {profile.skills.length === 0 ? (
              <p className="text-xs text-[#B8ABA0]">No skills added yet.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {profile.skills.map((skill) => (
                  <span
                    key={skill}
                    className="text-xs px-2.5 py-1 rounded-lg bg-[#F59E08]/12 border border-[#F59E08]/25 text-[#FBBF24]"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Interests */}
          <section className="rounded-2xl p-5 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] space-y-3">
            <h2 className="font-display font-semibold text-base text-[#F8FAFC]">Interests</h2>
            {profile.interests.length === 0 ? (
              <p className="text-xs text-[#B8ABA0]">No interests added yet.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {profile.interests.map((interest) => (
                  <span
                    key={interest}
                    className="text-xs px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[#D4C5B9]"
                  >
                    {interest}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Links */}
          {links.length > 0 && (
            <section className="rounded-2xl p-5 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] space-y-2.5">
              <h2 className="font-display font-semibold text-base text-[#F8FAFC]">Links</h2>
              {links.map(({ url, label, icon: Icon }) => (
                <a
                  key={label}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 text-xs text-[#D4C5B9] hover:text-[#F59E08] transition-colors break-all"
                >
                  <Icon className="w-4 h-4 text-[#F59E08] shrink-0" />
                  <span className="truncate">{label}</span>
                  <ExternalLink className="w-3 h-3 ml-auto shrink-0" />
                </a>
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
