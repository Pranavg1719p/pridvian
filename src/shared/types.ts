export type MembershipStatus = 'newcomer' | 'selected';
export type UserRole = 'student' | 'moderator' | 'admin';

export type NavTab =
  | 'home'
  | 'explore'
  | 'communities'
  | 'messages'
  | 'discord'
  | 'teams'
  | 'projects'
  | 'drive-links'
  | 'youtube-playlists'
  | 'leaderboards'
  | 'academic-form'
  | 'engineering-form'
  | 'profile'
  | 'settings'
  | 'admin';

export interface PrivacySettings {
  showEmail: boolean;
  showCollege: boolean;
  showGithub: boolean;
  showLinkedin: boolean;
  showActivity: boolean;
  optOutLearningLeaderboard: boolean;
  hideViewingHistory: boolean;
  notifyMessages: boolean;
  notifyTeams: boolean;
  notifyProjects: boolean;
  notifyCommunities: boolean;
}

export interface UserProfile {
  userId: number;
  email: string;
  role: UserRole;
  membershipStatus: MembershipStatus;
  isSuspended: boolean;
  isOnline: boolean;
  fullName: string;
  avatarUrl: string;
  college: string;
  course: string;
  year: string;
  bio: string;
  skills: string[];
  interests: string[];
  githubUrl: string;
  linkedinUrl: string;
  portfolioUrl: string;
  collaborationStatus: string;
  privacy: PrivacySettings;
}

export interface PublicStudentCard {
  userId: number;
  fullName: string;
  avatarUrl: string;
  college: string;
  course: string;
  year: string;
  bio: string;
  skills: string[];
  interests: string[];
  githubUrl: string;
  linkedinUrl: string;
  portfolioUrl: string;
  collaborationStatus: string;
  isOnline: boolean;
  membershipStatus: MembershipStatus;
  projectCount: number;
  communityCount: number;
  isFollowing?: boolean;
  isBlocked?: boolean;
}

export interface CommunityItem {
  id: number;
  slug: string;
  name: string;
  description: string;
  iconKey: string;
  memberCount: number;
  activitySummary: string;
  isJoined: boolean;
}

export interface ProjectUpdateItem {
  id: number;
  projectId: number;
  authorId: number;
  authorName: string;
  title: string;
  content: string;
  createdAt: string;
}

export interface ProjectFeedbackItem {
  id: number;
  projectId: number;
  userId: number;
  authorName: string;
  authorAvatar: string;
  content: string;
  createdAt: string;
}

export interface ProjectItem {
  id: number;
  authorId: number;
  authorName: string;
  authorAvatar: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  technologies: string[];
  githubUrl: string;
  demoUrl: string;
  category: string;
  teamMembers: string[];
  viewCount: number;
  averageRating: number;
  ratingCount: number;
  userRating: number | null;
  createdAt: string;
  updatedAt: string;
  updates?: ProjectUpdateItem[];
  feedback?: ProjectFeedbackItem[];
}

export interface DriveResourceItem {
  id: number;
  userId: number;
  sharedByName: string;
  sharedByAvatar: string;
  title: string;
  description: string;
  category: string;
  driveUrl: string;
  fileType: string;
  starsCount: number;
  hasStarred: boolean;
  isSaved: boolean;
  createdAt: string;
}

export interface PlaylistItem {
  id: number;
  userId: number;
  creatorName: string;
  creatorAvatar: string;
  title: string;
  description: string;
  topic: string;
  playlistUrl: string;
  youtubePlaylistId: string;
  thumbnailUrl: string;
  videoCount: number;
  isSaved: boolean;
  isFollowingCreator: boolean;
  completedVideos: number;
  createdAt: string;
}

export interface TeamMemberItem {
  userId: number;
  fullName: string;
  avatarUrl: string;
  roleLabel: string;
  joinedAt: string;
}

export interface TeamApplicationItem {
  id: number;
  teamId: number;
  applicantId: number;
  applicantName: string;
  applicantAvatar: string;
  desiredRole: string;
  pitch: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: string;
}

export interface TeamItem {
  id: number;
  creatorId: number;
  creatorName: string;
  name: string;
  logoUrl: string;
  description: string;
  category: string;
  requiredSkills: string[];
  maxSize: number;
  visibility: 'public' | 'private';
  progressNote: string;
  memberCount: number;
  members: TeamMemberItem[];
  isMember: boolean;
  hasApplied: boolean;
  conversationId?: number;
  discordInviteUrl?: string;
  createdAt: string;
}

export interface ConversationItem {
  id: number;
  type: 'direct' | 'group' | 'team' | 'global';
  title: string;
  avatarUrl: string;
  teamId?: number;
  otherUserId?: number;
  isOnline?: boolean;
  lastMessage?: string;
  lastMessageAt?: string;
  unreadCount: number;
}

export interface MessageItem {
  id: number;
  conversationId: number;
  senderId: number;
  senderName: string;
  senderAvatar: string;
  content: string;
  attachmentUrl: string;
  attachmentLabel: string;
  recipientId?: number | null;
  recipientName?: string | null;
  isPrivate?: boolean;
  createdAt: string;
  readByCount?: number;
}

export interface NotificationItem {
  id: number;
  type: string;
  title: string;
  body: string;
  linkTab: NavTab;
  isRead: boolean;
  createdAt: string;
}

export interface ActivityFeedItem {
  id: number;
  actorId: number;
  actorName: string;
  actorAvatar: string;
  actionType: string;
  summary: string;
  targetTab: NavTab;
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  id: number;
  name: string;
  subtitle: string;
  avatarUrl: string;
  score: number;
  metricLabel: string;
  secondaryLabel?: string;
  userId?: number;
}

export interface CompetitiveExamEntry {
  examName: string;
  scoreOrPercentile: string;
  rank: string;
  year: string;
  rollOrAppNo: string;
}

export interface AcademicDetailsRecord {
  userId: number;
  phone: string;
  dateOfBirth: string;
  gender: string;
  city: string;
  state: string;
  address: string;
  tenthBoard: string;
  tenthSchool: string;
  tenthPassingYear: string;
  tenthMarksObtained: string;
  tenthMaxMarks: string;
  tenthPercentage: string;
  twelfthBoard: string;
  twelfthStream: string;
  twelfthSchool: string;
  twelfthPassingYear: string;
  twelfthMarksObtained: string;
  twelfthMaxMarks: string;
  twelfthPercentage: string;
  competitiveExams: CompetitiveExamEntry[];
  collegeName: string;
  degreeBranch: string;
  currentYearSem: string;
  currentCgpa: string;
  collegeRollNo: string;
  expectedGradYear: string;
  achievements: string;
  certifications: string;
  resumeDriveUrl: string;
  careerGoal: string;
  updatedAt: string;
}

export interface EngineeringFormOption {
  value: string;
  label: string;
}

export interface EngineeringFormQuestion {
  id: string;
  prompt: string;
  options: EngineeringFormOption[];
}

export interface EngineeringFormSection {
  id: string;
  title: string;
  description: string;
  questions: EngineeringFormQuestion[];
}

export interface EngineeringAssessmentFormPayload {
  version: string;
  title: string;
  intro: string;
  estimatedMinutes: number;
  instructions: string[];
  sections: EngineeringFormSection[];
}

export interface EngineeringAssessmentSubmissionSummary {
  submitted: true;
  submittedAt: string;
  assessmentVersion: string;
  membershipStatus: MembershipStatus;
}

export interface EngineeringAssessmentStatusResponse {
  form: EngineeringAssessmentFormPayload;
  submission: EngineeringAssessmentSubmissionSummary | null;
}

export interface EngineeringAssessmentAdminRow {
  id: number;
  userId: number;
  fullName: string;
  email: string;
  role: UserRole;
  membershipStatus: MembershipStatus;
  isSuspended: boolean;
  profile: { college: string; course: string; year: string };
  details: { college?: string; branch?: string; year?: string; projectUrl?: string };
  score: number;
  passed: boolean;
  autoSelected: boolean;
  assessmentVersion: string;
  submittedAt: string;
  sectionScores: Array<{
    sectionId: string;
    title: string;
    track?: 'ai_era' | 'fundamentals';
    weight?: number;
    correct: number;
    total: number;
    percent: number;
  }>;
  grading: Array<{
    questionId: string;
    sectionId: string;
    sectionTitle: string;
    prompt: string;
    selectedValue: string;
    selectedText: string;
    correctValue: string;
    correctText: string;
    isCorrect: boolean;
    explanation: string;
  }>;
}

export interface EngineeringAssessmentAdminResponse {
  assessments: EngineeringAssessmentAdminRow[];
  meta: {
    count: number;
    passed: number;
    autoSelected: number;
    threshold: number;
    version: string;
    aiEraWeight: number;
    fundamentalsWeight: number;
  };
}
