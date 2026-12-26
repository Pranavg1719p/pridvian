import {
  boolean,
  doublePrecision,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash').notNull().default(''),
    role: text('role', { enum: ['student', 'moderator', 'admin'] })
      .notNull()
      .default('student'),
    membershipStatus: text('membership_status', { enum: ['newcomer', 'selected'] })
      .notNull()
      .default('newcomer'),
    isSuspended: boolean('is_suspended').notNull().default(false),
    isOnline: boolean('is_online').notNull().default(false),
    lastSeenAt: text('last_seen_at').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_users_membership').on(t.membershipStatus)]
);

export const sessions = pgTable(
  'sessions',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: text('expires_at').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_sessions_user').on(t.userId)]
);

export const profiles = pgTable('profiles', {
  userId: integer('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  fullName: text('full_name').notNull(),
  avatarUrl: text('avatar_url').notNull(),
  college: text('college').notNull().default(''),
  course: text('course').notNull().default(''),
  year: text('year').notNull().default(''),
  bio: text('bio').notNull().default(''),
  skillsJson: text('skills_json').notNull().default('[]'),
  interestsJson: text('interests_json').notNull().default('[]'),
  githubUrl: text('github_url').notNull().default(''),
  linkedinUrl: text('linkedin_url').notNull().default(''),
  portfolioUrl: text('portfolio_url').notNull().default(''),
  collaborationStatus: text('collaboration_status').notNull().default('Open to Collaborate'),
  privacyJson: text('privacy_json').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const communities = pgTable('communities', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  iconKey: text('icon_key').notNull(),
  baseMembersCount: integer('base_members_count').notNull().default(0),
  activitySummary: text('activity_summary').notNull(),
  createdAt: text('created_at').notNull(),
});

export const communityMemberships = pgTable(
  'community_memberships',
  {
    id: serial('id').primaryKey(),
    communityId: integer('community_id')
      .notNull()
      .references(() => communities.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    joinedAt: text('joined_at').notNull(),
  },
  (t) => [uniqueIndex('uq_community_member').on(t.communityId, t.userId)]
);

export const projects = pgTable(
  'projects',
  {
    id: serial('id').primaryKey(),
    authorId: integer('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description').notNull(),
    thumbnailUrl: text('thumbnail_url').notNull(),
    technologiesJson: text('technologies_json').notNull().default('[]'),
    githubUrl: text('github_url').notNull().default(''),
    demoUrl: text('demo_url').notNull().default(''),
    category: text('category').notNull(),
    teamMembersJson: text('team_members_json').notNull().default('[]'),
    viewCount: integer('view_count').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_projects_author').on(t.authorId)]
);

export const projectUpdates = pgTable('project_updates', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  authorId: integer('author_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  content: text('content').notNull(),
  createdAt: text('created_at').notNull(),
});

export const projectRatings = pgTable(
  'project_ratings',
  {
    id: serial('id').primaryKey(),
    projectId: integer('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    stars: integer('stars').notNull(),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [uniqueIndex('uq_project_user_rating').on(t.projectId, t.userId)]
);

export const projectFeedback = pgTable('project_feedback', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  content: text('content').notNull(),
  createdAt: text('created_at').notNull(),
});

export const driveResources = pgTable('drive_resources', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(),
  driveUrl: text('drive_url').notNull(),
  fileType: text('file_type').notNull(),
  createdAt: text('created_at').notNull(),
});

export const resourceRatings = pgTable(
  'resource_ratings',
  {
    id: serial('id').primaryKey(),
    resourceId: integer('resource_id')
      .notNull()
      .references(() => driveResources.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: text('created_at').notNull(),
  },
  (t) => [uniqueIndex('uq_resource_star').on(t.resourceId, t.userId)]
);

export const savedResources = pgTable(
  'saved_resources',
  {
    id: serial('id').primaryKey(),
    resourceId: integer('resource_id')
      .notNull()
      .references(() => driveResources.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: text('created_at').notNull(),
  },
  (t) => [uniqueIndex('uq_saved_resource').on(t.resourceId, t.userId)]
);

export const youtubePlaylists = pgTable('youtube_playlists', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description').notNull(),
  topic: text('topic').notNull(),
  playlistUrl: text('playlist_url').notNull(),
  youtubePlaylistId: text('youtube_playlist_id').notNull(),
  thumbnailUrl: text('thumbnail_url').notNull(),
  videoCount: integer('video_count').notNull().default(24),
  createdAt: text('created_at').notNull(),
});

export const savedPlaylists = pgTable(
  'saved_playlists',
  {
    id: serial('id').primaryKey(),
    playlistId: integer('playlist_id')
      .notNull()
      .references(() => youtubePlaylists.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: text('created_at').notNull(),
  },
  (t) => [uniqueIndex('uq_saved_playlist').on(t.playlistId, t.userId)]
);

export const creatorFollows = pgTable(
  'creator_follows',
  {
    id: serial('id').primaryKey(),
    followerId: integer('follower_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    followingId: integer('following_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: text('created_at').notNull(),
  },
  (t) => [uniqueIndex('uq_creator_follow').on(t.followerId, t.followingId)]
);

export const learningActivity = pgTable(
  'learning_activity',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    playlistId: integer('playlist_id')
      .notNull()
      .references(() => youtubePlaylists.id, { onDelete: 'cascade' }),
    videoId: text('video_id').notNull().default(''),
    eventType: text('event_type').notNull(),
    activeSeconds: integer('active_seconds').notNull().default(0),
    verified: boolean('verified').notNull().default(true),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_learning_user').on(t.userId)]
);

export const teams = pgTable('teams', {
  id: serial('id').primaryKey(),
  creatorId: integer('creator_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  logoUrl: text('logo_url').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(),
  requiredSkillsJson: text('required_skills_json').notNull().default('[]'),
  maxSize: integer('max_size').notNull().default(5),
  visibility: text('visibility', { enum: ['public', 'private'] })
    .notNull()
    .default('public'),
  progressNote: text('progress_note').notNull().default(''),
  discordChannelId: text('discord_channel_id').notNull().default(''),
  discordInviteUrl: text('discord_invite_url').notNull().default(''),
  createdAt: text('created_at').notNull(),
});

export const teamMembers = pgTable(
  'team_members',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    roleLabel: text('role_label').notNull().default('Contributor'),
    joinedAt: text('joined_at').notNull(),
  },
  (t) => [uniqueIndex('uq_team_member').on(t.teamId, t.userId)]
);

export const teamApplications = pgTable(
  'team_applications',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    applicantId: integer('applicant_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    desiredRole: text('desired_role').notNull(),
    pitch: text('pitch').notNull(),
    status: text('status', { enum: ['pending', 'accepted', 'rejected'] })
      .notNull()
      .default('pending'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [uniqueIndex('uq_team_application').on(t.teamId, t.applicantId)]
);

export const teamInvitations = pgTable('team_invitations', {
  id: serial('id').primaryKey(),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id, { onDelete: 'cascade' }),
  inviterId: integer('inviter_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  inviteeId: integer('invitee_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  roleLabel: text('role_label').notNull(),
  status: text('status', { enum: ['pending', 'accepted', 'declined'] })
    .notNull()
    .default('pending'),
  createdAt: text('created_at').notNull(),
});

export const conversations = pgTable('conversations', {
  id: serial('id').primaryKey(),
  type: text('type', { enum: ['direct', 'group', 'team', 'global'] })
    .notNull()
    .default('direct'),
  title: text('title').notNull().default(''),
  teamId: integer('team_id').references(() => teams.id, { onDelete: 'cascade' }),
  createdAt: text('created_at').notNull(),
});

export const conversationParticipants = pgTable(
  'conversation_participants',
  {
    id: serial('id').primaryKey(),
    conversationId: integer('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    lastReadAt: text('last_read_at').notNull(),
  },
  (t) => [uniqueIndex('uq_conv_participant').on(t.conversationId, t.userId)]
);

export const messages = pgTable(
  'messages',
  {
    id: serial('id').primaryKey(),
    conversationId: integer('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    senderId: integer('sender_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    content: text('content').notNull(),
    attachmentUrl: text('attachment_url').notNull().default(''),
    attachmentLabel: text('attachment_label').notNull().default(''),
    recipientId: integer('recipient_id').references(() => users.id, { onDelete: 'cascade' }),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    index('idx_messages_conv').on(t.conversationId),
    index('idx_messages_conv_created').on(t.conversationId, t.createdAt),
    index('idx_messages_recipient').on(t.recipientId),
  ]
);

export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    linkTab: text('link_tab').notNull().default('home'),
    isRead: boolean('is_read').notNull().default(false),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_notifications_user').on(t.userId)]
);

export const reports = pgTable('reports', {
  id: serial('id').primaryKey(),
  reporterId: integer('reporter_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  targetType: text('target_type', { enum: ['project', 'resource', 'message', 'user'] }).notNull(),
  targetId: integer('target_id').notNull(),
  reason: text('reason').notNull(),
  status: text('status', { enum: ['open', 'resolved', 'dismissed'] })
    .notNull()
    .default('open'),
  reviewedBy: integer('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
  resolutionNote: text('resolution_note').notNull().default(''),
  createdAt: text('created_at').notNull(),
});

export const blocks = pgTable(
  'blocks',
  {
    id: serial('id').primaryKey(),
    blockerId: integer('blocker_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    blockedId: integer('blocked_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: text('created_at').notNull(),
  },
  (t) => [uniqueIndex('uq_user_block').on(t.blockerId, t.blockedId)]
);

export const adminAuditLogs = pgTable('admin_audit_logs', {
  id: serial('id').primaryKey(),
  actorId: integer('actor_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  targetUserId: integer('target_user_id').references(() => users.id, { onDelete: 'set null' }),
  action: text('action').notNull(),
  details: text('details').notNull(),
  createdAt: text('created_at').notNull(),
});

export const activityFeed = pgTable('activity_feed', {
  id: serial('id').primaryKey(),
  actorId: integer('actor_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  actionType: text('action_type').notNull(),
  summary: text('summary').notNull(),
  targetTab: text('target_tab').notNull().default('home'),
  createdAt: text('created_at').notNull(),
});

export const supportTickets = pgTable('support_tickets', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  status: text('status').notNull().default('open'),
  createdAt: text('created_at').notNull(),
});

export const appSettings = pgTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export const academicDetails = pgTable('academic_details', {
  userId: integer('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  phone: text('phone').notNull().default(''),
  dateOfBirth: text('date_of_birth').notNull().default(''),
  gender: text('gender').notNull().default(''),
  city: text('city').notNull().default(''),
  state: text('state').notNull().default(''),
  address: text('address').notNull().default(''),
  tenthBoard: text('tenth_board').notNull().default(''),
  tenthSchool: text('tenth_school').notNull().default(''),
  tenthPassingYear: text('tenth_passing_year').notNull().default(''),
  tenthMarksObtained: text('tenth_marks_obtained').notNull().default(''),
  tenthMaxMarks: text('tenth_max_marks').notNull().default(''),
  tenthPercentage: text('tenth_percentage').notNull().default(''),
  twelfthBoard: text('twelfth_board').notNull().default(''),
  twelfthStream: text('twelfth_stream').notNull().default(''),
  twelfthSchool: text('twelfth_school').notNull().default(''),
  twelfthPassingYear: text('twelfth_passing_year').notNull().default(''),
  twelfthMarksObtained: text('twelfth_marks_obtained').notNull().default(''),
  twelfthMaxMarks: text('twelfth_max_marks').notNull().default(''),
  twelfthPercentage: text('twelfth_percentage').notNull().default(''),
  competitiveExamsJson: text('competitive_exams_json').notNull().default('[]'),
  collegeName: text('college_name').notNull().default(''),
  degreeBranch: text('degree_branch').notNull().default(''),
  currentYearSem: text('current_year_sem').notNull().default(''),
  currentCgpa: text('current_cgpa').notNull().default(''),
  collegeRollNo: text('college_roll_no').notNull().default(''),
  expectedGradYear: text('expected_grad_year').notNull().default(''),
  achievements: text('achievements').notNull().default(''),
  certifications: text('certifications').notNull().default(''),
  resumeDriveUrl: text('resume_drive_url').notNull().default(''),
  careerGoal: text('career_goal').notNull().default(''),
  updatedAt: text('updated_at').notNull(),
});

export const engineeringAssessments = pgTable(
  'engineering_assessments',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    responsesJson: text('responses_json').notNull().default('{}'),
    gradingJson: text('grading_json').notNull().default('[]'),
    sectionScoresJson: text('section_scores_json').notNull().default('[]'),
    detailsJson: text('details_json').notNull().default('{}'),
    score: doublePrecision('score').notNull().default(0),
    passed: boolean('passed').notNull().default(false),
    autoSelected: boolean('auto_selected').notNull().default(false),
    assessmentVersion: text('assessment_version').notNull().default('engineering-v1.0'),
    submittedAt: text('submitted_at').notNull(),
  },
  (t) => [uniqueIndex('uq_engineering_assessment_user').on(t.userId)]
);

export const rateLimits = pgTable(
  'rate_limits',
  {
    key: text('key').primaryKey(),
    windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
    count: integer('count').notNull().default(1),
  },
  (t) => [index('idx_rate_limits_window').on(t.windowStart)]
);
