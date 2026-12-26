import { Router } from 'express';
import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  activityFeed,
  blocks,
  communities,
  communityMemberships,
  creatorFollows,
  driveResources,
  notifications,
  profiles,
  projectFeedback,
  projectRatings,
  projects,
  projectUpdates,
  teams,
  users,
  youtubePlaylists,
} from '../../db/schema.ts';
import {
  createUserRateLimiter,
  parsePositiveIntId,
  requireAuth,
  requireSelectedMember,
  type AuthRequest,
} from '../auth.ts';
import {
  calculateProjectPopularityScore,
  isAdminOrModerator,
  sanitizeExternalUrl,
} from '../../utils/pridvianRules.ts';
import { isRecentlyOnline, presenceCutoffIso } from '../presence.ts';

const router = Router();

// Every community, project, and explore endpoint strictly enforces Selected Member access on the server
router.use(requireAuth, requireSelectedMember);

const socialActionLimiter = createUserRateLimiter(60, 60_000);
const projectCreateLimiter = createUserRateLimiter(10, 60 * 60_000);
const projectModifyLimiter = createUserRateLimiter(30, 60_000);
const engagementLimiter = createUserRateLimiter(30, 60 * 60_000);

function parseArray(raw: string): string[] {
  try {
    const val = JSON.parse(raw);
    return Array.isArray(val) ? val.map(String) : [];
  } catch {
    return [];
  }
}

export async function getEnrichedProjects(currentUserId: number) {
  const allProjects = await db
    .select({
      id: projects.id,
      authorId: projects.authorId,
      authorName: profiles.fullName,
      authorAvatar: profiles.avatarUrl,
      title: projects.title,
      description: projects.description,
      thumbnailUrl: projects.thumbnailUrl,
      technologiesJson: projects.technologiesJson,
      githubUrl: projects.githubUrl,
      demoUrl: projects.demoUrl,
      category: projects.category,
      teamMembersJson: projects.teamMembersJson,
      viewCount: projects.viewCount,
      createdAt: projects.createdAt,
      updatedAt: projects.updatedAt,
    })
    .from(projects)
    .innerJoin(profiles, eq(projects.authorId, profiles.userId))
    .orderBy(desc(projects.createdAt));

  const ratings = await db.select().from(projectRatings);
  const feedbacks = await db.select().from(projectFeedback);

  return allProjects.map((p) => {
    const pRatings = ratings.filter((r) => r.projectId === p.id);
    const pFeedbackCount = feedbacks.filter((f) => f.projectId === p.id).length;
    const ratingCount = pRatings.length;
    const avg =
      ratingCount > 0
        ? Number((pRatings.reduce((sum, r) => sum + r.stars, 0) / ratingCount).toFixed(1))
        : 0;
    const userRating = pRatings.find((r) => r.userId === currentUserId)?.stars ?? null;
    const popularityScore = calculateProjectPopularityScore({
      averageRating: avg,
      ratingCount,
      feedbackCount: pFeedbackCount,
      viewCount: p.viewCount,
    });

    return {
      id: p.id,
      authorId: p.authorId,
      authorName: p.authorName,
      authorAvatar: p.authorAvatar,
      title: p.title,
      description: p.description,
      thumbnailUrl: p.thumbnailUrl,
      technologies: parseArray(p.technologiesJson),
      githubUrl: p.githubUrl,
      demoUrl: p.demoUrl,
      category: p.category,
      teamMembers: parseArray(p.teamMembersJson),
      viewCount: p.viewCount,
      averageRating: avg,
      ratingCount,
      userRating,
      popularityScore,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };
  });
}

router.get('/dashboard', async (req: AuthRequest, res) => {
  const uid = req.authUser!.id;

  const allCommunities = await db.select().from(communities);
  const allMemberships = await db.select().from(communityMemberships);

  const enrichedCommunities = allCommunities.map((c) => {
    const realExtra = allMemberships.filter((m) => m.communityId === c.id).length;
    return {
      id: c.id,
      slug: c.slug,
      name: c.name,
      description: c.description,
      iconKey: c.iconKey,
      memberCount: c.baseMembersCount + realExtra,
      activitySummary: c.activitySummary,
      isJoined: allMemberships.some((m) => m.communityId === c.id && m.userId === uid),
    };
  });

  const allProjects = await getEnrichedProjects(uid);
  const topProjects = [...allProjects]
    .sort((a, b) => b.popularityScore - a.popularityScore)
    .slice(0, 3);
  const trendingProjects = [...allProjects].sort((a, b) => b.viewCount - a.viewCount).slice(0, 3);

  const driveRows = await db
    .select({
      id: driveResources.id,
      title: driveResources.title,
      category: driveResources.category,
      driveUrl: driveResources.driveUrl,
      fileType: driveResources.fileType,
      createdAt: driveResources.createdAt,
    })
    .from(driveResources)
    .orderBy(desc(driveResources.createdAt))
    .limit(3);

  const playlistRows = await db
    .select({
      id: youtubePlaylists.id,
      title: youtubePlaylists.title,
      topic: youtubePlaylists.topic,
      thumbnailUrl: youtubePlaylists.thumbnailUrl,
      videoCount: youtubePlaylists.videoCount,
      playlistUrl: youtubePlaylists.playlistUrl,
    })
    .from(youtubePlaylists)
    .orderBy(desc(youtubePlaylists.createdAt))
    .limit(3);

  const onlineMembers = await db
    .select({
      userId: users.id,
      fullName: profiles.fullName,
      avatarUrl: profiles.avatarUrl,
      course: profiles.course,
    })
    .from(users)
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .where(
      and(
        eq(users.membershipStatus, 'selected'),
        eq(users.isSuspended, false),
        eq(users.isOnline, true),
        gte(users.lastSeenAt, presenceCutoffIso())
      )
    )
    .orderBy(desc(users.lastSeenAt));

  const recentFeed = await db
    .select({
      id: activityFeed.id,
      actorId: activityFeed.actorId,
      actorName: profiles.fullName,
      actorAvatar: profiles.avatarUrl,
      actionType: activityFeed.actionType,
      summary: activityFeed.summary,
      targetTab: activityFeed.targetTab,
      createdAt: activityFeed.createdAt,
    })
    .from(activityFeed)
    .innerJoin(profiles, eq(activityFeed.actorId, profiles.userId))
    .orderBy(desc(activityFeed.createdAt))
    .limit(6);

  const unreadNotifs = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(and(eq(notifications.userId, uid), eq(notifications.isRead, false)));

  res.json({
    communities: enrichedCommunities,
    topProjects,
    trendingProjects,
    driveLinks: driveRows,
    playlists: playlistRows,
    onlineMembers,
    onlineCount: onlineMembers.length,
    recentActivity: recentFeed,
    unreadNotificationsCount: unreadNotifs.length,
  });
});

router.get('/search', async (req: AuthRequest, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  if (!q) {
    res.json({ projects: [], communities: [], students: [], resources: [], playlists: [], teams: [] });
    return;
  }

  const allProjects = await getEnrichedProjects(req.authUser!.id);
  const matchedProjects = allProjects
    .filter((p) => p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q))
    .slice(0, 5);

  const matchedCommunities = (await db.select().from(communities))
    .filter((c) => c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q))
    .slice(0, 4);

  const studentRows = await db
    .select({
      userId: users.id,
      fullName: profiles.fullName,
      avatarUrl: profiles.avatarUrl,
      course: profiles.course,
      skillsJson: profiles.skillsJson,
    })
    .from(users)
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .where(eq(users.membershipStatus, 'selected'));

  const matchedStudents = studentRows
    .filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.course.toLowerCase().includes(q) ||
        s.skillsJson.toLowerCase().includes(q)
    )
    .slice(0, 5);

  const matchedResources = (await db.select().from(driveResources))
    .filter((r) => r.title.toLowerCase().includes(q) || r.category.toLowerCase().includes(q))
    .slice(0, 4);

  const matchedPlaylists = (await db.select().from(youtubePlaylists))
    .filter((p) => p.title.toLowerCase().includes(q) || p.topic.toLowerCase().includes(q))
    .slice(0, 4);

  const matchedTeams = (await db.select().from(teams))
    .filter((t) => t.visibility === 'public' && (t.name.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)))
    .slice(0, 4);

  res.json({
    projects: matchedProjects,
    communities: matchedCommunities,
    students: matchedStudents,
    resources: matchedResources,
    playlists: matchedPlaylists,
    teams: matchedTeams,
  });
});

// Explore & Student Discovery (never exposes newcomers or confidential selection data)
router.get('/explore', async (req: AuthRequest, res) => {
  const uid = req.authUser!.id;
  const search = String(req.query.q || '').trim().toLowerCase();
  const skillFilter = String(req.query.skill || '').trim().toLowerCase();

  const rows = await db
    .select({
      userId: users.id,
      fullName: profiles.fullName,
      avatarUrl: profiles.avatarUrl,
      college: profiles.college,
      course: profiles.course,
      year: profiles.year,
      bio: profiles.bio,
      skillsJson: profiles.skillsJson,
      interestsJson: profiles.interestsJson,
      githubUrl: profiles.githubUrl,
      linkedinUrl: profiles.linkedinUrl,
      portfolioUrl: profiles.portfolioUrl,
      collaborationStatus: profiles.collaborationStatus,
      privacyJson: profiles.privacyJson,
      isOnline: users.isOnline,
      lastSeenAt: users.lastSeenAt,
      membershipStatus: users.membershipStatus,
    })
    .from(users)
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .where(and(eq(users.membershipStatus, 'selected'), eq(users.isSuspended, false)));

  const follows = await db.select().from(creatorFollows).where(eq(creatorFollows.followerId, uid));
  const userBlocks = await db.select().from(blocks).where(eq(blocks.blockerId, uid));
  const allProjects = await db.select({ authorId: projects.authorId }).from(projects);
  const allCommMembers = await db.select({ userId: communityMemberships.userId }).from(communityMemberships);

  const students = rows
    .filter((r) => r.userId !== uid)
    .map((r) => {
      let privacy = { showCollege: true, showGithub: true, showLinkedin: true };
      try {
        privacy = { ...privacy, ...JSON.parse(r.privacyJson) };
      } catch {
        // default
      }
      const skills = parseArray(r.skillsJson);
      const interests = parseArray(r.interestsJson);
      return {
        userId: r.userId,
        fullName: r.fullName,
        avatarUrl: r.avatarUrl,
        college: privacy.showCollege ? r.college : 'Private Institution',
        course: r.course,
        year: r.year,
        bio: r.bio,
        skills,
        interests,
        githubUrl: privacy.showGithub ? r.githubUrl : '',
        linkedinUrl: privacy.showLinkedin ? r.linkedinUrl : '',
        portfolioUrl: r.portfolioUrl,
        collaborationStatus: r.collaborationStatus,
        isOnline: isRecentlyOnline(r.isOnline, r.lastSeenAt),
        membershipStatus: r.membershipStatus,
        projectCount: allProjects.filter((p) => p.authorId === r.userId).length,
        communityCount: allCommMembers.filter((m) => m.userId === r.userId).length,
        isFollowing: follows.some((f) => f.followingId === r.userId),
        isBlocked: userBlocks.some((b) => b.blockedId === r.userId),
      };
    })
    .filter((s) => {
      if (search) {
        const hay = `${s.fullName} ${s.bio} ${s.course} ${s.college} ${s.skills.join(' ')} ${s.interests.join(' ')}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      if (skillFilter && skillFilter !== 'all') {
        if (!s.skills.some((sk) => sk.toLowerCase().includes(skillFilter))) return false;
      }
      return true;
    });

  res.json({ students });
});

router.get('/explore/:id', async (req: AuthRequest, res) => {
  const targetId = parsePositiveIntId(req.params.id);
  const uid = req.authUser!.id;
  if (!targetId) {
    res.status(400).json({ error: 'Invalid member ID.' });
    return;
  }

  const [row] = await db
    .select({
      userId: users.id,
      fullName: profiles.fullName,
      avatarUrl: profiles.avatarUrl,
      college: profiles.college,
      course: profiles.course,
      year: profiles.year,
      bio: profiles.bio,
      skillsJson: profiles.skillsJson,
      interestsJson: profiles.interestsJson,
      githubUrl: profiles.githubUrl,
      linkedinUrl: profiles.linkedinUrl,
      portfolioUrl: profiles.portfolioUrl,
      collaborationStatus: profiles.collaborationStatus,
      privacyJson: profiles.privacyJson,
      isOnline: users.isOnline,
      lastSeenAt: users.lastSeenAt,
      membershipStatus: users.membershipStatus,
    })
    .from(users)
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .where(
      and(
        eq(users.id, targetId),
        eq(users.membershipStatus, 'selected'),
        eq(users.isSuspended, false)
      )
    )
    .limit(1);

  if (!row) {
    res.status(404).json({ error: 'Member profile not found.' });
    return;
  }

  const isSelf = targetId === uid;
  let privacy = { showCollege: true, showGithub: true, showLinkedin: true };
  try {
    privacy = { ...privacy, ...JSON.parse(row.privacyJson) };
  } catch {
    // defaults
  }

  const [follows, blockedRows, allProjects, memberships, allCommunities] = await Promise.all([
    db.select().from(creatorFollows).where(eq(creatorFollows.followerId, uid)),
    db.select().from(blocks).where(eq(blocks.blockerId, uid)),
    getEnrichedProjects(uid),
    db
      .select({ communityId: communityMemberships.communityId })
      .from(communityMemberships)
      .where(eq(communityMemberships.userId, targetId)),
    db.select().from(communities),
  ]);

  const joinedIds = new Set(memberships.map((m) => m.communityId));
  const targetCommunities = allCommunities
    .filter((c) => joinedIds.has(c.id))
    .map((c) => ({ id: c.id, slug: c.slug, name: c.name, iconKey: c.iconKey }));
  const targetProjects = allProjects
    .filter((p) => p.authorId === targetId)
    .map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      category: p.category,
      technologies: p.technologies,
      githubUrl: p.githubUrl,
      demoUrl: p.demoUrl,
      averageRating: p.averageRating,
      ratingCount: p.ratingCount,
      viewCount: p.viewCount,
      createdAt: p.createdAt,
    }));

  res.json({
    profile: {
      userId: row.userId,
      fullName: row.fullName,
      avatarUrl: row.avatarUrl,
      college: isSelf || privacy.showCollege ? row.college : 'Private Institution',
      course: row.course,
      year: row.year,
      bio: row.bio,
      skills: parseArray(row.skillsJson),
      interests: parseArray(row.interestsJson),
      githubUrl: isSelf || privacy.showGithub ? row.githubUrl : '',
      linkedinUrl: isSelf || privacy.showLinkedin ? row.linkedinUrl : '',
      portfolioUrl: row.portfolioUrl,
      collaborationStatus: row.collaborationStatus,
      isOnline: isRecentlyOnline(row.isOnline, row.lastSeenAt),
      membershipStatus: row.membershipStatus,
      projectCount: targetProjects.length,
      communityCount: targetCommunities.length,
      isFollowing: follows.some((f) => f.followingId === targetId),
      isBlocked: blockedRows.some((b) => b.blockedId === targetId),
      projects: targetProjects,
      communities: targetCommunities,
    },
  });
});

router.post('/users/:id/follow', socialActionLimiter, async (req: AuthRequest, res) => {
  const targetId = parsePositiveIntId(req.params.id);
  const uid = req.authUser!.id;
  if (!targetId || targetId === uid) {
    res.status(400).json({ error: 'Invalid target user.' });
    return;
  }
  const [targetUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, targetId), eq(users.membershipStatus, 'selected'), eq(users.isSuspended, false)))
    .limit(1);
  if (!targetUser) {
    res.status(404).json({ error: 'Member not found.' });
    return;
  }
  const existing = await db
    .select()
    .from(creatorFollows)
    .where(and(eq(creatorFollows.followerId, uid), eq(creatorFollows.followingId, targetId)))
    .limit(1);

  if (existing.length > 0) {
    await db.delete(creatorFollows).where(eq(creatorFollows.id, existing[0].id));
    res.json({ following: false });
    return;
  }

  await db.insert(creatorFollows).values({
    followerId: uid,
    followingId: targetId,
    createdAt: new Date().toISOString(),
  });
  await db.insert(notifications).values({
    userId: targetId,
    type: 'community',
    title: `${req.authUser!.fullName} followed you`,
    body: 'Connect in Explore or start a conversation.',
    linkTab: 'explore',
    isRead: false,
    createdAt: new Date().toISOString(),
  });
  res.json({ following: true });
});

router.post('/users/:id/block', socialActionLimiter, async (req: AuthRequest, res) => {
  const targetId = parsePositiveIntId(req.params.id);
  const uid = req.authUser!.id;
  if (!targetId || targetId === uid) {
    res.status(400).json({ error: 'Invalid target user.' });
    return;
  }
  const [targetUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.id, targetId), eq(users.membershipStatus, 'selected')))
    .limit(1);
  if (!targetUser) {
    res.status(404).json({ error: 'Member not found.' });
    return;
  }
  const existing = await db
    .select()
    .from(blocks)
    .where(and(eq(blocks.blockerId, uid), eq(blocks.blockedId, targetId)))
    .limit(1);

  if (existing.length > 0) {
    await db.delete(blocks).where(eq(blocks.id, existing[0].id));
    res.json({ blocked: false });
    return;
  }
  await db.insert(blocks).values({
    blockerId: uid,
    blockedId: targetId,
    createdAt: new Date().toISOString(),
  });
  res.json({ blocked: true });
});

// Communities
router.get('/communities', async (req: AuthRequest, res) => {
  const uid = req.authUser!.id;
  const all = await db.select().from(communities);
  const memberships = await db.select().from(communityMemberships);

  res.json({
    communities: all.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      description: c.description,
      iconKey: c.iconKey,
      memberCount: c.baseMembersCount + memberships.filter((m) => m.communityId === c.id).length,
      activitySummary: c.activitySummary,
      isJoined: memberships.some((m) => m.communityId === c.id && m.userId === uid),
    })),
  });
});

router.post('/communities/:id/toggle-join', socialActionLimiter, async (req: AuthRequest, res) => {
  const cid = parsePositiveIntId(req.params.id);
  if (!cid) {
    res.status(400).json({ error: 'Invalid community ID.' });
    return;
  }
  const uid = req.authUser!.id;
  const [comm] = await db.select().from(communities).where(eq(communities.id, cid)).limit(1);
  if (!comm) {
    res.status(404).json({ error: 'Community not found.' });
    return;
  }

  const existing = await db
    .select()
    .from(communityMemberships)
    .where(and(eq(communityMemberships.communityId, cid), eq(communityMemberships.userId, uid)))
    .limit(1);

  if (existing.length > 0) {
    await db.delete(communityMemberships).where(eq(communityMemberships.id, existing[0].id));
    res.json({ joined: false });
    return;
  }

  const now = new Date().toISOString();
  await db.insert(communityMemberships).values({ communityId: cid, userId: uid, joinedAt: now });
  await db.insert(activityFeed).values({
    actorId: uid,
    actionType: 'community_join',
    summary: `${req.authUser!.fullName} joined ${comm.name}`,
    targetTab: 'communities',
    createdAt: now,
  });
  res.json({ joined: true });
});

// Projects CRUD & Ratings
router.get('/projects', async (req: AuthRequest, res) => {
  const sort = String(req.query.sort || 'highest-rated');
  const category = String(req.query.category || 'all');
  const search = String(req.query.q || '').trim().toLowerCase();

  let list = await getEnrichedProjects(req.authUser!.id);
  if (category !== 'all') {
    list = list.filter((p) => p.category.toLowerCase() === category.toLowerCase());
  }
  if (search) {
    list = list.filter(
      (p) =>
        p.title.toLowerCase().includes(search) ||
        p.description.toLowerCase().includes(search) ||
        p.technologies.some((t) => t.toLowerCase().includes(search))
    );
  }

  if (sort === 'most-rated') {
    list.sort((a, b) => b.ratingCount - a.ratingCount || b.averageRating - a.averageRating);
  } else if (sort === 'recent') {
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } else if (sort === 'trending') {
    list.sort((a, b) => b.viewCount - a.viewCount);
  } else {
    list.sort((a, b) => b.averageRating - a.averageRating || b.ratingCount - a.ratingCount);
  }

  res.json({ projects: list });
});

router.get('/projects/:id', async (req: AuthRequest, res) => {
  const pid = parsePositiveIntId(req.params.id);
  if (!pid) {
    res.status(400).json({ error: 'Invalid project ID.' });
    return;
  }
  const [exists] = await db.select({ id: projects.id }).from(projects).where(eq(projects.id, pid)).limit(1);
  if (!exists) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  await db
    .update(projects)
    .set({ viewCount: sql`${projects.viewCount} + 1` })
    .where(eq(projects.id, pid));

  const list = await getEnrichedProjects(req.authUser!.id);
  const project = list.find((p) => p.id === pid);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  const updates = await db
    .select({
      id: projectUpdates.id,
      projectId: projectUpdates.projectId,
      authorId: projectUpdates.authorId,
      authorName: profiles.fullName,
      title: projectUpdates.title,
      content: projectUpdates.content,
      createdAt: projectUpdates.createdAt,
    })
    .from(projectUpdates)
    .innerJoin(profiles, eq(projectUpdates.authorId, profiles.userId))
    .where(eq(projectUpdates.projectId, pid))
    .orderBy(desc(projectUpdates.createdAt));

  const feedback = await db
    .select({
      id: projectFeedback.id,
      projectId: projectFeedback.projectId,
      userId: projectFeedback.userId,
      authorName: profiles.fullName,
      authorAvatar: profiles.avatarUrl,
      content: projectFeedback.content,
      createdAt: projectFeedback.createdAt,
    })
    .from(projectFeedback)
    .innerJoin(profiles, eq(projectFeedback.userId, profiles.userId))
    .where(eq(projectFeedback.projectId, pid))
    .orderBy(desc(projectFeedback.createdAt));

  res.json({ project: { ...project, updates, feedback } });
});

const projectSchema = z.object({
  title: z.string().trim().min(3).max(100),
  description: z.string().trim().min(10).max(1200),
  category: z.string().trim().min(2).max(60),
  thumbnailUrl: z.string().trim().max(500).optional().default(''),
  technologies: z.array(z.string().trim().min(1).max(32)).max(15).optional().default([]),
  githubUrl: z.string().trim().max(300).optional().default(''),
  demoUrl: z.string().trim().max(300).optional().default(''),
  teamMembers: z.array(z.string().trim().min(1).max(60)).max(12).optional().default([]),
});

router.post('/projects', projectCreateLimiter, async (req: AuthRequest, res) => {
  const parsed = projectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide a valid project title, description (10+ chars), and category.' });
    return;
  }
  const d = parsed.data;
  const cleanGithub = d.githubUrl ? sanitizeExternalUrl(d.githubUrl) : '';
  const cleanDemo = d.demoUrl ? sanitizeExternalUrl(d.demoUrl) : '';
  if ((d.githubUrl && !cleanGithub) || (d.demoUrl && !cleanDemo)) {
    res.status(400).json({ error: 'GitHub and demo links must be valid http(s) URLs.' });
    return;
  }

  const allowedLocalThumbs = [
    '/src/assets/images/project_sol_robot_1797794373770.jpg',
    '/src/assets/images/project_ai_study_buddy_1797794373186.jpg',
    '/src/assets/images/project_ecotrack_1797794374866.jpg',
    '/src/assets/images/team_collaboration_studio_1797794373856.jpg',
  ];
  const isSafeLocalThumb = d.thumbnailUrl.startsWith('/src/assets/images/') && !d.thumbnailUrl.includes('..');
  const isSafeRasterDataUrl = /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(d.thumbnailUrl);
  const safeHttpsThumb = d.thumbnailUrl.startsWith('https://') ? sanitizeExternalUrl(d.thumbnailUrl) : null;
  const thumb =
    d.thumbnailUrl && (isSafeLocalThumb || isSafeRasterDataUrl || safeHttpsThumb)
      ? safeHttpsThumb || d.thumbnailUrl
      : allowedLocalThumbs[Math.floor(Math.random() * allowedLocalThumbs.length)];

  const now = new Date().toISOString();
  const [created] = await db
    .insert(projects)
    .values({
      authorId: req.authUser!.id,
      title: d.title,
      description: d.description,
      thumbnailUrl: thumb,
      technologiesJson: JSON.stringify(d.technologies),
      githubUrl: cleanGithub || '',
      demoUrl: cleanDemo || '',
      category: d.category,
      teamMembersJson: JSON.stringify(
        d.teamMembers.length > 0 ? d.teamMembers : [req.authUser!.fullName]
      ),
      viewCount: 1,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  await db.insert(activityFeed).values({
    actorId: req.authUser!.id,
    actionType: 'project_create',
    summary: `${req.authUser!.fullName} published "${created.title}"`,
    targetTab: 'projects',
    createdAt: now,
  });

  const enriched = (await getEnrichedProjects(req.authUser!.id)).find((p) => p.id === created.id);
  res.status(201).json({ project: enriched });
});

router.patch('/projects/:id', projectModifyLimiter, async (req: AuthRequest, res) => {
  const pid = parsePositiveIntId(req.params.id);
  if (!pid) {
    res.status(400).json({ error: 'Invalid project ID.' });
    return;
  }
  const [existing] = await db.select().from(projects).where(eq(projects.id, pid)).limit(1);
  if (!existing) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  if (existing.authorId !== req.authUser!.id && !isAdminOrModerator(req.authUser)) {
    res.status(403).json({ error: 'Only the project owner can edit this project.' });
    return;
  }
  const parsed = projectSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid project update fields.' });
    return;
  }
  const d = parsed.data;
  const cleanGithub =
    d.githubUrl === undefined ? existing.githubUrl : d.githubUrl ? sanitizeExternalUrl(d.githubUrl) : '';
  const cleanDemo =
    d.demoUrl === undefined ? existing.demoUrl : d.demoUrl ? sanitizeExternalUrl(d.demoUrl) : '';
  if ((d.githubUrl && !cleanGithub) || (d.demoUrl && !cleanDemo)) {
    res.status(400).json({ error: 'GitHub and demo links must be valid http(s) URLs.' });
    return;
  }
  await db
    .update(projects)
    .set({
      title: d.title ?? existing.title,
      description: d.description ?? existing.description,
      category: d.category ?? existing.category,
      technologiesJson: d.technologies ? JSON.stringify(d.technologies) : existing.technologiesJson,
      githubUrl: cleanGithub || '',
      demoUrl: cleanDemo || '',
      teamMembersJson: d.teamMembers ? JSON.stringify(d.teamMembers) : existing.teamMembersJson,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(projects.id, pid));

  const enriched = (await getEnrichedProjects(req.authUser!.id)).find((p) => p.id === pid);
  res.json({ project: enriched });
});

router.delete('/projects/:id', projectModifyLimiter, async (req: AuthRequest, res) => {
  const pid = parsePositiveIntId(req.params.id);
  if (!pid) {
    res.status(400).json({ error: 'Invalid project ID.' });
    return;
  }
  const [existing] = await db.select().from(projects).where(eq(projects.id, pid)).limit(1);
  if (!existing) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  if (existing.authorId !== req.authUser!.id && !isAdminOrModerator(req.authUser)) {
    res.status(403).json({ error: 'Not authorized to delete this project.' });
    return;
  }
  await db.delete(projects).where(eq(projects.id, pid));
  res.json({ ok: true });
});

router.post('/projects/:id/rate', socialActionLimiter, async (req: AuthRequest, res) => {
  const pid = parsePositiveIntId(req.params.id);
  if (!pid) {
    res.status(400).json({ error: 'Invalid project ID.' });
    return;
  }
  const stars = Number(req.body?.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
    return;
  }
  const [project] = await db.select().from(projects).where(eq(projects.id, pid)).limit(1);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  const now = new Date().toISOString();
  // Unique constraint on (project_id, user_id) enforces 1 rating per user; updating replaces previous rating
  await db
    .insert(projectRatings)
    .values({
      projectId: pid,
      userId: req.authUser!.id,
      stars,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [projectRatings.projectId, projectRatings.userId],
      set: { stars, updatedAt: now },
    });

  if (project.authorId !== req.authUser!.id) {
    await db.insert(notifications).values({
      userId: project.authorId,
      type: 'project_rating',
      title: `New ${stars}-star rating on ${project.title}`,
      body: `${req.authUser!.fullName} rated your project.`,
      linkTab: 'projects',
      isRead: false,
      createdAt: now,
    });
  }

  await db.insert(activityFeed).values({
    actorId: req.authUser!.id,
    actionType: 'project_rating',
    summary: `${req.authUser!.fullName} gave a ${stars}-star rating to ${project.title}`,
    targetTab: 'projects',
    createdAt: now,
  });

  const enriched = (await getEnrichedProjects(req.authUser!.id)).find((p) => p.id === pid);
  res.json({ project: enriched });
});

router.post('/projects/:id/feedback', engagementLimiter, async (req: AuthRequest, res) => {
  const pid = parsePositiveIntId(req.params.id);
  if (!pid) {
    res.status(400).json({ error: 'Invalid project ID.' });
    return;
  }
  const content = String(req.body?.content || '').trim();
  if (content.length < 4 || content.length > 800) {
    res.status(400).json({ error: 'Feedback must be between 4 and 800 characters.' });
    return;
  }
  const [project] = await db.select().from(projects).where(eq(projects.id, pid)).limit(1);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  const now = new Date().toISOString();
  const [created] = await db
    .insert(projectFeedback)
    .values({
      projectId: pid,
      userId: req.authUser!.id,
      content,
      createdAt: now,
    })
    .returning();

  if (project.authorId !== req.authUser!.id) {
    await db.insert(notifications).values({
      userId: project.authorId,
      type: 'project_feedback',
      title: `Feedback on ${project.title}`,
      body: `${req.authUser!.fullName}: "${content.slice(0, 70)}"`,
      linkTab: 'projects',
      isRead: false,
      createdAt: now,
    });
  }

  res.status(201).json({
    feedback: {
      ...created,
      authorName: req.authUser!.fullName,
      authorAvatar: req.authUser!.avatarUrl,
    },
  });
});

router.post('/projects/:id/updates', engagementLimiter, async (req: AuthRequest, res) => {
  const pid = parsePositiveIntId(req.params.id);
  if (!pid) {
    res.status(400).json({ error: 'Invalid project ID.' });
    return;
  }
  const title = String(req.body?.title || '').trim();
  const content = String(req.body?.content || '').trim();
  const [project] = await db.select().from(projects).where(eq(projects.id, pid)).limit(1);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  if (project.authorId !== req.authUser!.id) {
    res.status(403).json({ error: 'Only the project owner can publish updates.' });
    return;
  }
  if (title.length < 3 || content.length < 6) {
    res.status(400).json({ error: 'Update requires a title and description.' });
    return;
  }
  const [created] = await db
    .insert(projectUpdates)
    .values({
      projectId: pid,
      authorId: req.authUser!.id,
      title: title.slice(0, 120),
      content: content.slice(0, 1000),
      createdAt: new Date().toISOString(),
    })
    .returning();
  res.status(201).json({ update: { ...created, authorName: req.authUser!.fullName } });
});

export default router;
