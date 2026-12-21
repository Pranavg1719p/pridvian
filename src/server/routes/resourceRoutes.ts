import { Router } from 'express';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  activityFeed,
  creatorFollows,
  driveResources,
  learningActivity,
  notifications,
  profiles,
  projectFeedback,
  projectRatings,
  projects,
  resourceRatings,
  savedPlaylists,
  savedResources,
  teamMembers,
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
  isGenuineLearningEvent,
  parseYouTubePlaylistUrl,
  validateGoogleDriveUrl,
} from '../../utils/pridvianRules.ts';

const router = Router();
router.use(requireAuth, requireSelectedMember);

const resourceCreateLimiter = createUserRateLimiter(15, 60 * 60_000);
const resourceModifyLimiter = createUserRateLimiter(30, 60_000);
const resourceActionLimiter = createUserRateLimiter(90, 60_000);

// ---------------- GOOGLE DRIVE RESOURCES ----------------

router.get('/drive-links', async (req: AuthRequest, res) => {
  const uid = req.authUser!.id;
  const search = String(req.query.q || '').trim().toLowerCase();
  const category = String(req.query.category || 'all');
  const sort = String(req.query.sort || 'helpful');

  const rows = await db
    .select({
      id: driveResources.id,
      userId: driveResources.userId,
      sharedByName: profiles.fullName,
      sharedByAvatar: profiles.avatarUrl,
      title: driveResources.title,
      description: driveResources.description,
      category: driveResources.category,
      driveUrl: driveResources.driveUrl,
      fileType: driveResources.fileType,
      createdAt: driveResources.createdAt,
    })
    .from(driveResources)
    .innerJoin(profiles, eq(driveResources.userId, profiles.userId))
    .orderBy(desc(driveResources.createdAt));

  const ratings = await db.select().from(resourceRatings);
  const saves = await db.select().from(savedResources).where(eq(savedResources.userId, uid));

  let list = rows.map((r) => {
    const rStars = ratings.filter((rt) => rt.resourceId === r.id);
    return {
      ...r,
      starsCount: rStars.length,
      hasStarred: rStars.some((rt) => rt.userId === uid),
      isSaved: saves.some((s) => s.resourceId === r.id),
    };
  });

  if (category !== 'all') {
    list = list.filter((r) => r.category.toLowerCase() === category.toLowerCase());
  }
  if (search) {
    list = list.filter(
      (r) =>
        r.title.toLowerCase().includes(search) ||
        r.description.toLowerCase().includes(search) ||
        r.category.toLowerCase().includes(search)
    );
  }

  if (sort === 'helpful') {
    list.sort((a, b) => b.starsCount - a.starsCount);
  }

  res.json({ resources: list });
});

const driveSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(6).max(600),
  category: z.string().trim().min(2).max(60),
  driveUrl: z.string().trim().min(10).max(500),
  fileType: z.string().trim().min(2).max(40).optional().default('PDF / Folder'),
});

router.post('/drive-links', resourceCreateLimiter, async (req: AuthRequest, res) => {
  const parsed = driveSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide resource title, description, category, and Drive link.' });
    return;
  }
  const urlCheck = validateGoogleDriveUrl(parsed.data.driveUrl);
  if (!urlCheck.valid || !urlCheck.normalizedUrl) {
    res.status(400).json({ error: urlCheck.reason || 'Invalid Google Drive URL.' });
    return;
  }

  const now = new Date().toISOString();
  const [created] = await db
    .insert(driveResources)
    .values({
      userId: req.authUser!.id,
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category,
      driveUrl: urlCheck.normalizedUrl,
      fileType: parsed.data.fileType,
      createdAt: now,
    })
    .returning();

  await db.insert(activityFeed).values({
    actorId: req.authUser!.id,
    actionType: 'drive_share',
    summary: `New Drive Link added by ${req.authUser!.fullName}`,
    targetTab: 'drive-links',
    createdAt: now,
  });

  res.status(201).json({
    resource: {
      ...created,
      sharedByName: req.authUser!.fullName,
      sharedByAvatar: req.authUser!.avatarUrl,
      starsCount: 0,
      hasStarred: false,
      isSaved: false,
    },
  });
});

router.post('/drive-links/:id/star', resourceActionLimiter, async (req: AuthRequest, res) => {
  const rid = parsePositiveIntId(req.params.id);
  if (!rid) {
    res.status(400).json({ error: 'Invalid resource ID.' });
    return;
  }
  const uid = req.authUser!.id;
  const [resRow] = await db.select().from(driveResources).where(eq(driveResources.id, rid)).limit(1);
  if (!resRow) {
    res.status(404).json({ error: 'Resource not found.' });
    return;
  }
  const existing = await db
    .select()
    .from(resourceRatings)
    .where(and(eq(resourceRatings.resourceId, rid), eq(resourceRatings.userId, uid)))
    .limit(1);

  if (existing.length > 0) {
    await db.delete(resourceRatings).where(eq(resourceRatings.id, existing[0].id));
    res.json({ starred: false });
    return;
  }
  await db.insert(resourceRatings).values({
    resourceId: rid,
    userId: uid,
    createdAt: new Date().toISOString(),
  });
  if (resRow.userId !== uid) {
    await db.insert(notifications).values({
      userId: resRow.userId,
      type: 'resource',
      title: `${req.authUser!.fullName} starred your Drive resource`,
      body: resRow.title,
      linkTab: 'drive-links',
      isRead: false,
      createdAt: new Date().toISOString(),
    });
  }
  res.json({ starred: true });
});

router.post('/drive-links/:id/save', resourceActionLimiter, async (req: AuthRequest, res) => {
  const rid = parsePositiveIntId(req.params.id);
  if (!rid) {
    res.status(400).json({ error: 'Invalid resource ID.' });
    return;
  }
  const uid = req.authUser!.id;
  const [resRow] = await db.select({ id: driveResources.id }).from(driveResources).where(eq(driveResources.id, rid)).limit(1);
  if (!resRow) {
    res.status(404).json({ error: 'Resource not found.' });
    return;
  }
  const existing = await db
    .select()
    .from(savedResources)
    .where(and(eq(savedResources.resourceId, rid), eq(savedResources.userId, uid)))
    .limit(1);

  if (existing.length > 0) {
    await db.delete(savedResources).where(eq(savedResources.id, existing[0].id));
    res.json({ saved: false });
    return;
  }
  await db.insert(savedResources).values({
    resourceId: rid,
    userId: uid,
    createdAt: new Date().toISOString(),
  });
  res.json({ saved: true });
});

router.delete('/drive-links/:id', resourceModifyLimiter, async (req: AuthRequest, res) => {
  const rid = parsePositiveIntId(req.params.id);
  if (!rid) {
    res.status(400).json({ error: 'Invalid resource ID.' });
    return;
  }
  const [resRow] = await db.select().from(driveResources).where(eq(driveResources.id, rid)).limit(1);
  if (!resRow) {
    res.status(404).json({ error: 'Resource not found.' });
    return;
  }
  if (resRow.userId !== req.authUser!.id && !isAdminOrModerator(req.authUser)) {
    res.status(403).json({ error: 'Only the resource sharer can delete this link.' });
    return;
  }
  await db.delete(driveResources).where(eq(driveResources.id, rid));
  res.json({ ok: true });
});

router.patch('/drive-links/:id', resourceModifyLimiter, async (req: AuthRequest, res) => {
  const rid = parsePositiveIntId(req.params.id);
  if (!rid) {
    res.status(400).json({ error: 'Invalid resource ID.' });
    return;
  }
  const [resRow] = await db.select().from(driveResources).where(eq(driveResources.id, rid)).limit(1);
  if (!resRow) {
    res.status(404).json({ error: 'Resource not found.' });
    return;
  }
  if (resRow.userId !== req.authUser!.id && !isAdminOrModerator(req.authUser)) {
    res.status(403).json({ error: 'Only the resource sharer can edit this link.' });
    return;
  }
  const parsed = driveSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide resource title, description, category, and Drive link.' });
    return;
  }
  const urlCheck = validateGoogleDriveUrl(parsed.data.driveUrl);
  if (!urlCheck.valid || !urlCheck.normalizedUrl) {
    res.status(400).json({ error: urlCheck.reason || 'Invalid Google Drive URL.' });
    return;
  }

  const [updated] = await db
    .update(driveResources)
    .set({
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category,
      driveUrl: urlCheck.normalizedUrl,
      fileType: parsed.data.fileType,
    })
    .where(eq(driveResources.id, rid))
    .returning();

  res.json({ resource: updated });
});

// ---------------- YOUTUBE PLAYLISTS & VERIFIABLE LEARNING ----------------

router.get('/playlists', async (req: AuthRequest, res) => {
  const uid = req.authUser!.id;
  const topic = String(req.query.topic || 'all');
  const search = String(req.query.q || '').trim().toLowerCase();

  const rows = await db
    .select({
      id: youtubePlaylists.id,
      userId: youtubePlaylists.userId,
      creatorName: profiles.fullName,
      creatorAvatar: profiles.avatarUrl,
      title: youtubePlaylists.title,
      description: youtubePlaylists.description,
      topic: youtubePlaylists.topic,
      playlistUrl: youtubePlaylists.playlistUrl,
      youtubePlaylistId: youtubePlaylists.youtubePlaylistId,
      thumbnailUrl: youtubePlaylists.thumbnailUrl,
      videoCount: youtubePlaylists.videoCount,
      createdAt: youtubePlaylists.createdAt,
    })
    .from(youtubePlaylists)
    .innerJoin(profiles, eq(youtubePlaylists.userId, profiles.userId))
    .orderBy(desc(youtubePlaylists.createdAt));

  const saves = await db.select().from(savedPlaylists).where(eq(savedPlaylists.userId, uid));
  const follows = await db.select().from(creatorFollows).where(eq(creatorFollows.followerId, uid));
  const activities = await db
    .select()
    .from(learningActivity)
    .where(and(eq(learningActivity.userId, uid), eq(learningActivity.eventType, 'video_completed')));

  let list = rows.map((p) => ({
    ...p,
    isSaved: saves.some((s) => s.playlistId === p.id),
    isFollowingCreator: follows.some((f) => f.followingId === p.userId),
    completedVideos: activities.filter((a) => a.playlistId === p.id).length,
  }));

  if (topic !== 'all') {
    list = list.filter((p) => p.topic.toLowerCase() === topic.toLowerCase());
  }
  if (search) {
    list = list.filter(
      (p) =>
        p.title.toLowerCase().includes(search) ||
        p.description.toLowerCase().includes(search) ||
        p.topic.toLowerCase().includes(search)
    );
  }

  res.json({ playlists: list });
});

const playlistSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(6).max(600),
  topic: z.string().trim().min(2).max(60),
  playlistUrl: z.string().trim().min(10).max(400),
  videoCount: z.number().int().min(1).max(500).optional().default(24),
});

router.post('/playlists', resourceCreateLimiter, async (req: AuthRequest, res) => {
  const parsed = playlistSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Complete playlist title, description, topic, and YouTube playlist URL.' });
    return;
  }
  const ytCheck = parseYouTubePlaylistUrl(parsed.data.playlistUrl);
  if (!ytCheck.valid || !ytCheck.playlistId || !ytCheck.normalizedUrl) {
    res.status(400).json({ error: ytCheck.reason || 'Invalid YouTube playlist URL.' });
    return;
  }

  const now = new Date().toISOString();
  const [created] = await db
    .insert(youtubePlaylists)
    .values({
      userId: req.authUser!.id,
      title: parsed.data.title,
      description: parsed.data.description,
      topic: parsed.data.topic,
      playlistUrl: ytCheck.normalizedUrl,
      youtubePlaylistId: ytCheck.playlistId,
      thumbnailUrl: '/src/assets/images/playlist_ai_ml_1797794373658.jpg',
      videoCount: parsed.data.videoCount,
      createdAt: now,
    })
    .returning();

  await db.insert(activityFeed).values({
    actorId: req.authUser!.id,
    actionType: 'playlist_share',
    summary: `${req.authUser!.fullName} published playlist "${created.title}"`,
    targetTab: 'youtube-playlists',
    createdAt: now,
  });

  res.status(201).json({
    playlist: {
      ...created,
      creatorName: req.authUser!.fullName,
      creatorAvatar: req.authUser!.avatarUrl,
      isSaved: false,
      isFollowingCreator: false,
      completedVideos: 0,
    },
  });
});

router.patch('/playlists/:id', resourceModifyLimiter, async (req: AuthRequest, res) => {
  const pid = parsePositiveIntId(req.params.id);
  if (!pid) {
    res.status(400).json({ error: 'Invalid playlist ID.' });
    return;
  }
  const [plRow] = await db
    .select()
    .from(youtubePlaylists)
    .where(eq(youtubePlaylists.id, pid))
    .limit(1);
  if (!plRow) {
    res.status(404).json({ error: 'Playlist not found.' });
    return;
  }
  if (plRow.userId !== req.authUser!.id && !isAdminOrModerator(req.authUser)) {
    res.status(403).json({ error: 'Only the playlist creator can edit this playlist.' });
    return;
  }
  const parsed = playlistSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Complete playlist title, description, topic, and YouTube playlist URL.' });
    return;
  }
  const ytCheck = parseYouTubePlaylistUrl(parsed.data.playlistUrl);
  if (!ytCheck.valid || !ytCheck.playlistId || !ytCheck.normalizedUrl) {
    res.status(400).json({ error: ytCheck.reason || 'Invalid YouTube playlist URL.' });
    return;
  }

  const [updated] = await db
    .update(youtubePlaylists)
    .set({
      title: parsed.data.title,
      description: parsed.data.description,
      topic: parsed.data.topic,
      playlistUrl: ytCheck.normalizedUrl,
      youtubePlaylistId: ytCheck.playlistId,
      videoCount: parsed.data.videoCount,
    })
    .where(eq(youtubePlaylists.id, pid))
    .returning();

  res.json({ playlist: updated });
});

router.delete('/playlists/:id', resourceModifyLimiter, async (req: AuthRequest, res) => {
  const pid = parsePositiveIntId(req.params.id);
  if (!pid) {
    res.status(400).json({ error: 'Invalid playlist ID.' });
    return;
  }
  const [plRow] = await db
    .select()
    .from(youtubePlaylists)
    .where(eq(youtubePlaylists.id, pid))
    .limit(1);
  if (!plRow) {
    res.status(404).json({ error: 'Playlist not found.' });
    return;
  }
  if (plRow.userId !== req.authUser!.id && !isAdminOrModerator(req.authUser)) {
    res.status(403).json({ error: 'Only the playlist creator can delete this playlist.' });
    return;
  }
  await db.delete(youtubePlaylists).where(eq(youtubePlaylists.id, pid));
  res.json({ ok: true });
});

router.post('/playlists/:id/save', resourceActionLimiter, async (req: AuthRequest, res) => {
  const pid = parsePositiveIntId(req.params.id);
  if (!pid) {
    res.status(400).json({ error: 'Invalid playlist ID.' });
    return;
  }
  const uid = req.authUser!.id;
  const [plRow] = await db.select({ id: youtubePlaylists.id }).from(youtubePlaylists).where(eq(youtubePlaylists.id, pid)).limit(1);
  if (!plRow) {
    res.status(404).json({ error: 'Playlist not found.' });
    return;
  }
  const existing = await db
    .select()
    .from(savedPlaylists)
    .where(and(eq(savedPlaylists.playlistId, pid), eq(savedPlaylists.userId, uid)))
    .limit(1);

  if (existing.length > 0) {
    await db.delete(savedPlaylists).where(eq(savedPlaylists.id, existing[0].id));
    res.json({ saved: false });
    return;
  }
  await db.insert(savedPlaylists).values({
    playlistId: pid,
    userId: uid,
    createdAt: new Date().toISOString(),
  });
  res.json({ saved: true });
});

router.post('/playlists/:id/learning-event', resourceActionLimiter, async (req: AuthRequest, res) => {
  const pid = parsePositiveIntId(req.params.id);
  if (!pid) {
    res.status(400).json({ error: 'Invalid playlist ID.' });
    return;
  }
  const uid = req.authUser!.id;
  const [plRow] = await db.select({ id: youtubePlaylists.id }).from(youtubePlaylists).where(eq(youtubePlaylists.id, pid)).limit(1);
  if (!plRow) {
    res.status(404).json({ error: 'Playlist not found.' });
    return;
  }

  const [profileRow] = await db.select().from(profiles).where(eq(profiles.userId, uid)).limit(1);
  let hideViewingHistory = false;
  try {
    hideViewingHistory = Boolean(JSON.parse(profileRow?.privacyJson || '{}').hideViewingHistory);
  } catch {
    hideViewingHistory = false;
  }

  if (hideViewingHistory) {
    res.json({ recorded: false, reason: 'Viewing history is set to private in your settings.' });
    return;
  }

  const eventType = req.body?.eventType as
    | 'playlist_open'
    | 'video_open'
    | 'progress_heartbeat'
    | 'video_completed';
  const activeSeconds = Number(req.body?.activeSeconds ?? 0);
  const tabVisible = Boolean(req.body?.tabVisible);
  const videoId = String(req.body?.videoId || '').slice(0, 40);

  if (!['playlist_open', 'video_open', 'progress_heartbeat', 'video_completed'].includes(eventType)) {
    res.status(400).json({ error: 'Invalid learning event type.' });
    return;
  }

  const recentEvents = await db
    .select()
    .from(learningActivity)
    .where(eq(learningActivity.userId, uid))
    .orderBy(desc(learningActivity.createdAt))
    .limit(1);

  const secondsSinceLastPing =
    recentEvents.length > 0
      ? Math.floor((Date.now() - new Date(recentEvents[0].createdAt).getTime()) / 1000)
      : null;

  const check = isGenuineLearningEvent({
    eventType,
    activeSeconds,
    tabVisible,
    secondsSinceLastPing,
  });

  if (!check.accepted) {
    res.json({ recorded: false, reason: check.reason });
    return;
  }

  await db.insert(learningActivity).values({
    userId: uid,
    playlistId: pid,
    videoId,
    eventType,
    activeSeconds: Math.round(activeSeconds),
    verified: true,
    createdAt: new Date().toISOString(),
  });

  res.json({ recorded: true });
});

// ---------------- 5 LEADERBOARDS ----------------

router.get('/leaderboards', async (req: AuthRequest, res) => {
  const timeframe = String(req.query.timeframe || 'all');
  const category = String(req.query.category || 'all');

  const cutoffMs =
    timeframe === 'weekly'
      ? Date.now() - 7 * 86_400_000
      : timeframe === 'monthly'
        ? Date.now() - 30 * 86_400_000
        : 0;

  const selectedUsers = await db
    .select({
      userId: users.id,
      createdAt: users.createdAt,
      fullName: profiles.fullName,
      avatarUrl: profiles.avatarUrl,
      course: profiles.course,
      privacyJson: profiles.privacyJson,
    })
    .from(users)
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .where(and(eq(users.membershipStatus, 'selected'), eq(users.isSuspended, false)));

  // 1. Best Projects
  const allProjects = await db
    .select({
      id: projects.id,
      authorId: projects.authorId,
      authorName: profiles.fullName,
      authorAvatar: profiles.avatarUrl,
      title: projects.title,
      category: projects.category,
      viewCount: projects.viewCount,
      createdAt: projects.createdAt,
    })
    .from(projects)
    .innerJoin(profiles, eq(projects.authorId, profiles.userId));

  const ratings = await db.select().from(projectRatings);
  const feedbacks = await db.select().from(projectFeedback);

  const bestProjects = allProjects
    .filter((p) => (category === 'all' ? true : p.category.toLowerCase() === category.toLowerCase()))
    .map((p) => {
      const pRatings = ratings.filter(
        (r) => r.projectId === p.id && (!cutoffMs || new Date(r.createdAt).getTime() >= cutoffMs)
      );
      const pFb = feedbacks.filter((f) => f.projectId === p.id).length;
      const avg = pRatings.length
        ? pRatings.reduce((s, r) => s + r.stars, 0) / pRatings.length
        : 0;
      const score = calculateProjectPopularityScore({
        averageRating: avg,
        ratingCount: pRatings.length,
        feedbackCount: pFb,
        viewCount: p.viewCount,
      });
      return {
        id: p.id,
        userId: p.authorId,
        name: p.authorName,
        subtitle: `${p.title} · ★ ${avg.toFixed(1)} (${pRatings.length})`,
        avatarUrl: p.authorAvatar,
        score,
        metricLabel: `${score}`,
        secondaryLabel: `${pRatings.length} ratings`,
      };
    })
    .sort((a, b) => b.score - a.score)
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

  // 2. Top Learners (strictly respects optOutLearningLeaderboard)
  const learningRows = await db.select().from(learningActivity);
  const topLearners = selectedUsers
    .filter((u) => {
      try {
        return !JSON.parse(u.privacyJson).optOutLearningLeaderboard;
      } catch {
        return true;
      }
    })
    .map((u) => {
      const userEvents = learningRows.filter(
        (e) =>
          e.userId === u.userId &&
          e.verified &&
          (!cutoffMs || new Date(e.createdAt).getTime() >= cutoffMs)
      );
      const minutes = Math.round(
        userEvents.reduce((sum, e) => sum + e.activeSeconds, 0) / 60
      );
      const completed = userEvents.filter((e) => e.eventType === 'video_completed').length;
      const score = minutes * 5 + completed * 45;
      return {
        id: u.userId,
        userId: u.userId,
        name: u.fullName,
        subtitle: u.course || 'Selected Member',
        avatarUrl: u.avatarUrl,
        score,
        metricLabel: `${score} pts`,
        secondaryLabel: `${completed} completed · ${minutes}m`,
      };
    })
    .sort((a, b) => b.score - a.score)
    .map((e, i) => ({ ...e, rank: i + 1 }));

  // 3. Top Team Builders
  const allTeams = await db.select().from(teams);
  const allTeamMembers = await db.select().from(teamMembers);
  const topTeamBuilders = selectedUsers
    .map((u) => {
      const createdCount = allTeams.filter((t) => t.creatorId === u.userId).length;
      const joinedCount = allTeamMembers.filter((m) => m.userId === u.userId).length;
      const shippedCount = allProjects.filter((p) => p.authorId === u.userId).length;
      const score = createdCount * 220 + joinedCount * 110 + shippedCount * 150;
      return {
        id: u.userId,
        userId: u.userId,
        name: u.fullName,
        subtitle: `${createdCount} teams · ${shippedCount} builds`,
        avatarUrl: u.avatarUrl,
        score,
        metricLabel: `${score} pts`,
        secondaryLabel: `${joinedCount} collaborations`,
      };
    })
    .sort((a, b) => b.score - a.score)
    .map((e, i) => ({ ...e, rank: i + 1 }));

  // 4. Top Contributors
  const allResources = await db.select().from(driveResources);
  const allResRatings = await db.select().from(resourceRatings);
  const allPlaylists = await db.select().from(youtubePlaylists);
  const topContributors = selectedUsers
    .map((u) => {
      const userRes = allResources.filter((r) => r.userId === u.userId);
      const helpfulStars = allResRatings.filter((rr) =>
        userRes.some((ur) => ur.id === rr.resourceId)
      ).length;
      const playlistCount = allPlaylists.filter((pl) => pl.userId === u.userId).length;
      const score = userRes.length * 140 + helpfulStars * 75 + playlistCount * 120;
      return {
        id: u.userId,
        userId: u.userId,
        name: u.fullName,
        subtitle: `${userRes.length} Drive packs · ${playlistCount} playlists`,
        avatarUrl: u.avatarUrl,
        score,
        metricLabel: `${score} pts`,
        secondaryLabel: `${helpfulStars} helpful stars`,
      };
    })
    .sort((a, b) => b.score - a.score)
    .map((e, i) => ({ ...e, rank: i + 1 }));

  // 5. Rising Talent (recent activity velocity)
  const risingTalent = selectedUsers
    .map((u) => {
      const recentRes = allResources.filter((r) => r.userId === u.userId).length;
      const recentProj = allProjects.filter((p) => p.authorId === u.userId).length;
      const recentFb = feedbacks.filter((f) => f.userId === u.userId).length;
      const score = recentProj * 180 + recentRes * 130 + recentFb * 60 + 120;
      return {
        id: u.userId,
        userId: u.userId,
        name: u.fullName,
        subtitle: u.course || 'Emerging Builder',
        avatarUrl: u.avatarUrl,
        score,
        metricLabel: `${score} pts`,
        secondaryLabel: 'Recent momentum',
      };
    })
    .sort((a, b) => b.score - a.score)
    .map((e, i) => ({ ...e, rank: i + 1 }));

  res.json({
    bestProjects,
    topLearners,
    topTeamBuilders,
    topContributors,
    risingTalent,
    disclaimer:
      'Project rankings reflect community engagement and weighted ratings rather than an objective technical evaluation.',
  });
});

export default router;
