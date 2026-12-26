import { Router } from 'express';
import { count, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  academicDetails,
  adminAuditLogs,
  appSettings,
  communities,
  driveResources,
  engineeringAssessments,
  messages,
  notifications,
  profiles,
  projects,
  reports,
  sessions,
  supportTickets,
  teams,
  users,
  youtubePlaylists,
} from '../../db/schema.ts';
import {
  asyncHandler,
  parsePositiveIntId,
  requireAdmin,
  requireAuth,
  requireModeratorOrAdmin,
  type AuthRequest,
} from '../auth.ts';
import { loadAcademicDetails } from './authRoutes.ts';
import {
  ENGINEERING_AI_ERA_WEIGHT,
  ENGINEERING_ASSESSMENT_VERSION,
  ENGINEERING_AUTO_SELECT_THRESHOLD,
  ENGINEERING_FUNDAMENTALS_WEIGHT,
} from '../engineeringAssessment.ts';
import {
  DISCORD_SETTING_KEY,
  getDiscordInviteUrlSetting,
} from './publicConfigRoutes.ts';

const router = Router();
router.use(requireAuth, requireModeratorOrAdmin);

router.get('/overview', async (req: AuthRequest, res) => {
  const search = String(req.query.q || '').trim().toLowerCase();

  const allUsers = await db
    .select({
      id: users.id,
      email: users.email,
      role: users.role,
      membershipStatus: users.membershipStatus,
      isSuspended: users.isSuspended,
      isOnline: users.isOnline,
      lastSeenAt: users.lastSeenAt,
      createdAt: users.createdAt,
      fullName: profiles.fullName,
      avatarUrl: profiles.avatarUrl,
      college: profiles.college,
      course: profiles.course,
      year: profiles.year,
    })
    .from(users)
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .orderBy(desc(users.createdAt));

  const filteredUsers = search
    ? allUsers.filter(
        (u) =>
          u.fullName.toLowerCase().includes(search) ||
          u.email.toLowerCase().includes(search) ||
          u.college.toLowerCase().includes(search)
      )
    : allUsers;

  const [
    allProjects,
    allTeams,
    allResources,
    allPlaylists,
    allCommunities,
    reportRows,
    messageCountRows,
    supportRows,
    academicRows,
  ] = await Promise.all([
    db
      .select({ id: projects.id, category: projects.category, createdAt: projects.createdAt })
      .from(projects),
    db.select({ id: teams.id, category: teams.category, createdAt: teams.createdAt }).from(teams),
    db
      .select({
        id: driveResources.id,
        category: driveResources.category,
        createdAt: driveResources.createdAt,
      })
      .from(driveResources),
    db
      .select({ id: youtubePlaylists.id, topic: youtubePlaylists.topic, createdAt: youtubePlaylists.createdAt })
      .from(youtubePlaylists),
    db.select({ id: communities.id }).from(communities),
    db.select({ status: reports.status }).from(reports),
    db.select({ value: count() }).from(messages),
    db.select({ status: supportTickets.status }).from(supportTickets),
    db.select({ userId: academicDetails.userId }).from(academicDetails),
  ]);

  const reportList = await db
    .select({
      id: reports.id,
      reporterId: reports.reporterId,
      reporterName: profiles.fullName,
      targetType: reports.targetType,
      targetId: reports.targetId,
      reason: reports.reason,
      status: reports.status,
      resolutionNote: reports.resolutionNote,
      createdAt: reports.createdAt,
    })
    .from(reports)
    .innerJoin(profiles, eq(reports.reporterId, profiles.userId))
    .orderBy(desc(reports.createdAt))
    .limit(60);

  const auditLogs = await db
    .select({
      id: adminAuditLogs.id,
      actorId: adminAuditLogs.actorId,
      actorName: profiles.fullName,
      targetUserId: adminAuditLogs.targetUserId,
      action: adminAuditLogs.action,
      details: adminAuditLogs.details,
      createdAt: adminAuditLogs.createdAt,
    })
    .from(adminAuditLogs)
    .innerJoin(profiles, eq(adminAuditLogs.actorId, profiles.userId))
    .orderBy(desc(adminAuditLogs.createdAt))
    .limit(50);

  const settingRows = await db
    .select()
    .from(appSettings)
    .where(eq(appSettings.key, DISCORD_SETTING_KEY))
    .limit(1);
  const discordInviteUrl = settingRows[0]?.value?.trim() || getDiscordInviteUrlSetting();

  // ---- Analytics for the admin dashboard charts ----
  const now = new Date();
  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dayBuckets = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (6 - i))
    );
    return {
      date: d.toISOString().slice(0, 10),
      label: dayLabels[d.getUTCDay()],
      count: 0,
      projects: 0,
      teams: 0,
      resources: 0,
      playlists: 0,
    };
  });
  const bucketByDate = new Map(dayBuckets.map((b) => [b.date, b]));

  for (const u of allUsers) {
    const bucket = bucketByDate.get(String(u.createdAt).slice(0, 10));
    if (bucket) bucket.count += 1;
  }
  for (const row of allProjects) {
    const bucket = bucketByDate.get(String(row.createdAt).slice(0, 10));
    if (bucket) bucket.projects += 1;
  }
  for (const row of allTeams) {
    const bucket = bucketByDate.get(String(row.createdAt).slice(0, 10));
    if (bucket) bucket.teams += 1;
  }
  for (const row of allResources) {
    const bucket = bucketByDate.get(String(row.createdAt).slice(0, 10));
    if (bucket) bucket.resources += 1;
  }
  for (const row of allPlaylists) {
    const bucket = bucketByDate.get(String(row.createdAt).slice(0, 10));
    if (bucket) bucket.playlists += 1;
  }

  const countBy = <T,>(rows: T[], keyFn: (row: T) => string) => {
    const map = new Map<string, number>();
    for (const row of rows) {
      const key = (keyFn(row) || 'Uncategorized').trim() || 'Uncategorized';
      map.set(key, (map.get(key) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);
  };

  const selectedMembers = allUsers.filter((u) => u.membershipStatus === 'selected').length;
  const newcomers = allUsers.filter((u) => u.membershipStatus === 'newcomer').length;
  const suspendedUsers = allUsers.filter((u) => u.isSuspended).length;
  const onlineUsers = allUsers.filter((u) => u.isOnline).length;
  const active24h = allUsers.filter((u) => {
    const t = new Date(u.lastSeenAt).getTime();
    return !Number.isNaN(t) && now.getTime() - t <= 24 * 60 * 60 * 1000;
  }).length;

  const openReportsCount = reportRows.filter((r) => r.status === 'open').length;
  const resolvedReportsCount = reportRows.filter((r) => r.status === 'resolved').length;
  const dismissedReportsCount = reportRows.filter((r) => r.status === 'dismissed').length;
  const openSupportCount = supportRows.filter(
    (s) => String(s.status || '').toLowerCase() === 'open'
  ).length;

  res.json({
    discordInviteUrl,
    stats: {
      totalUsers: allUsers.length,
      selectedMembers,
      newcomers,
      suspendedUsers,
      onlineUsers,
      active24h,
      projectCount: allProjects.length,
      teamCount: allTeams.length,
      resourceCount: allResources.length,
      playlistCount: allPlaylists.length,
      communityCount: allCommunities.length,
      openReportsCount,
      resolvedReportsCount,
      dismissedReportsCount,
      totalReportsCount: reportRows.length,
      messageCount: messageCountRows[0]?.value ?? 0,
      openSupportCount,
      totalSupportCount: supportRows.length,
      academicFormsCount: academicRows.length,
    },
    charts: {
      signupsByDay: dayBuckets.map((b) => ({ date: b.date, label: b.label, count: b.count })),
      contentByDay: dayBuckets.map((b) => ({
        date: b.date,
        label: b.label,
        projects: b.projects,
        teams: b.teams,
        resources: b.resources,
        playlists: b.playlists,
      })),
      projectsByCategory: countBy(allProjects, (r) => r.category),
      resourcesByCategory: countBy(allResources, (r) => r.category),
      playlistsByTopic: countBy(allPlaylists, (r) => r.topic),
    },
    recentUsers: allUsers.slice(0, 6),
    users: filteredUsers,
    reports: reportList,
    auditLogs,
  });
});

const membershipSchema = z.object({
  membershipStatus: z.enum(['selected', 'newcomer']),
});

router.post('/users/:id/membership', requireAdmin, asyncHandler(async (req: AuthRequest, res) => {
  const targetId = parsePositiveIntId(req.params.id);
  const parsed = membershipSchema.safeParse(req.body);
  if (!targetId || !parsed.success) {
    res.status(400).json({ error: 'Invalid user ID or membership status.' });
    return;
  }
  const nextStatus = parsed.data.membershipStatus;

  const [target] = await db.select().from(users).where(eq(users.id, targetId)).limit(1);
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const now = new Date().toISOString();
  await db
    .update(users)
    .set({ membershipStatus: nextStatus })
    .where(eq(users.id, targetId));

  await db.insert(adminAuditLogs).values({
    actorId: req.authUser!.id,
    targetUserId: targetId,
    action: nextStatus === 'selected' ? 'GRANT_SELECTED_MEMBER' : 'REVOKE_SELECTED_MEMBER',
    details: `Changed membership status from ${target.membershipStatus} to ${nextStatus}.`,
    createdAt: now,
  });

  if (nextStatus === 'selected') {
    await db.insert(notifications).values({
      userId: targetId,
      type: 'membership',
      title: 'Welcome to PRIDVIAN Selected Community',
      body: 'Your Selected Member access is now active across all sections.',
      linkTab: 'home',
      isRead: false,
      createdAt: now,
    });
  }

  res.json({ ok: true, membershipStatus: nextStatus });
}));

const roleSchema = z.object({
  role: z.enum(['moderator', 'student']),
});

router.post('/users/:id/role', requireAdmin, asyncHandler(async (req: AuthRequest, res) => {
  const targetId = parsePositiveIntId(req.params.id);
  const parsed = roleSchema.safeParse(req.body);
  if (!targetId || !parsed.success) {
    res.status(400).json({ error: 'Invalid user ID or role.' });
    return;
  }
  const nextRole = parsed.data.role;
  if (targetId === req.authUser!.id) {
    res.status(400).json({ error: 'Cannot change your own administrator role.' });
    return;
  }
  const [target] = await db.select().from(users).where(eq(users.id, targetId)).limit(1);
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (target.role === 'admin') {
    res.status(403).json({ error: 'Cannot demote another administrator here.' });
    return;
  }

  const now = new Date().toISOString();
  await db.update(users).set({ role: nextRole }).where(eq(users.id, targetId));
  await db.insert(adminAuditLogs).values({
    actorId: req.authUser!.id,
    targetUserId: targetId,
    action: 'UPDATE_USER_ROLE',
    details: `Updated role from ${target.role} to ${nextRole}.`,
    createdAt: now,
  });

  res.json({ ok: true, role: nextRole });
}));

const suspendSchema = z.object({
  isSuspended: z.boolean(),
});

router.post('/users/:id/suspend', requireAdmin, asyncHandler(async (req: AuthRequest, res) => {
  const targetId = parsePositiveIntId(req.params.id);
  const parsed = suspendSchema.safeParse(req.body);
  if (!targetId || !parsed.success) {
    res.status(400).json({ error: 'Invalid user ID or suspension value.' });
    return;
  }
  const suspend = parsed.data.isSuspended;
  if (targetId === req.authUser!.id) {
    res.status(400).json({ error: 'Cannot suspend your own administrator account.' });
    return;
  }
  const [target] = await db.select().from(users).where(eq(users.id, targetId)).limit(1);
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (target.role === 'admin') {
    res.status(403).json({ error: 'Cannot suspend another administrator account here.' });
    return;
  }

  const now = new Date().toISOString();
  await db.update(users).set({ isSuspended: suspend }).where(eq(users.id, targetId));
  if (suspend) {
    await db.delete(sessions).where(eq(sessions.userId, targetId));
  }

  await db.insert(adminAuditLogs).values({
    actorId: req.authUser!.id,
    targetUserId: targetId,
    action: suspend ? 'SUSPEND_ACCOUNT' : 'UNSUSPEND_ACCOUNT',
    details: suspend ? 'Suspended account and revoked active sessions.' : 'Restored account access.',
    createdAt: now,
  });

  res.json({ ok: true, isSuspended: suspend });
}));

const resolveReportSchema = z.object({
  status: z.enum(['resolved', 'dismissed']),
  removeTarget: z.boolean().optional().default(false),
  resolutionNote: z.string().trim().max(300).optional().default(''),
});

router.post('/reports/:id/resolve', asyncHandler(async (req: AuthRequest, res) => {
  const reportId = parsePositiveIntId(req.params.id);
  const parsed = resolveReportSchema.safeParse(req.body);
  if (!reportId || !parsed.success) {
    res.status(400).json({ error: 'Invalid report ID or resolution payload.' });
    return;
  }
  const { status, removeTarget, resolutionNote } = parsed.data;

  const [report] = await db.select().from(reports).where(eq(reports.id, reportId)).limit(1);
  if (!report) {
    res.status(404).json({ error: 'Report not found.' });
    return;
  }

  const now = new Date().toISOString();
  if (removeTarget && status === 'resolved') {
    if (report.targetType === 'project') {
      await db.delete(projects).where(eq(projects.id, report.targetId));
    } else if (report.targetType === 'resource') {
      await db.delete(driveResources).where(eq(driveResources.id, report.targetId));
    } else if (report.targetType === 'message') {
      await db.delete(messages).where(eq(messages.id, report.targetId));
    }
  }

  await db
    .update(reports)
    .set({
      status,
      reviewedBy: req.authUser!.id,
      resolutionNote: resolutionNote || (removeTarget ? 'Content removed.' : 'Reviewed by team.'),
    })
    .where(eq(reports.id, reportId));

  await db.insert(adminAuditLogs).values({
    actorId: req.authUser!.id,
    targetUserId: null,
    action: 'MODERATE_REPORT',
    details: `Report #${reportId} (${report.targetType} #${report.targetId}) marked ${status}${removeTarget ? ' + content removed' : ''}.`,
    createdAt: now,
  });

  res.json({ ok: true });
}));

// Student PII (phone, address, DOB, academic marks) is strictly restricted to administrators
router.get('/users/:id/academic-details', requireAdmin, asyncHandler(async (req: AuthRequest, res) => {
  const targetId = parsePositiveIntId(req.params.id);
  if (!targetId) {
    res.status(400).json({ error: 'Invalid student ID.' });
    return;
  }
  const [targetUser] = await db
    .select({
      id: users.id,
      email: users.email,
      fullName: profiles.fullName,
      membershipStatus: users.membershipStatus,
    })
    .from(users)
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .where(eq(users.id, targetId))
    .limit(1);

  if (!targetUser) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }

  const academicDetails = await loadAcademicDetails(targetId);
  res.json({ student: targetUser, academicDetails });
}));

// Community Discord invite link (admin-configurable, no redeploy needed)
router.post('/settings/discord', requireAdmin, asyncHandler(async (req: AuthRequest, res) => {
  const raw = String(req.body?.discordInviteUrl || '').trim();
  if (raw.length > 0) {
    let parsed: URL;
    try {
      parsed = new URL(raw);
    } catch {
      res.status(400).json({ error: 'Enter a valid Discord invite URL (https://discord.gg/...).' });
      return;
    }
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const allowedHosts = ['discord.gg', 'discord.com', 'discordapp.com', 'discord.me'];
    if (
      !['https:', 'http:'].includes(parsed.protocol) ||
      !allowedHosts.includes(host) ||
      parsed.username ||
      parsed.password
    ) {
      res.status(400).json({
        error: 'Invite URL must be a Discord link like https://discord.gg/your-server.',
      });
      return;
    }
  }

  await db
    .insert(appSettings)
    .values({ key: DISCORD_SETTING_KEY, value: raw })
    .onConflictDoUpdate({
      target: appSettings.key,
      set: { value: raw },
    });

  await db.insert(adminAuditLogs).values({
    actorId: req.authUser!.id,
    targetUserId: null,
    action: 'UPDATE_DISCORD_INVITE',
    details: raw ? `Community Discord invite updated.` : 'Community Discord invite cleared.',
    createdAt: new Date().toISOString(),
  });

  res.json({ ok: true, discordInviteUrl: raw });
}));


// Engineering assessment results are strictly restricted to administrators.
// Scoring keys, thresholds and candidate answers must never be exposed to students/moderators.
router.get('/engineering-assessments', requireAdmin, asyncHandler(async (req: AuthRequest, res) => {
  const rows = await db
    .select({
      id: engineeringAssessments.id,
      userId: engineeringAssessments.userId,
      fullName: profiles.fullName,
      email: users.email,
      role: users.role,
      membershipStatus: users.membershipStatus,
      isSuspended: users.isSuspended,
      profileCollege: profiles.college,
      profileCourse: profiles.course,
      profileYear: profiles.year,
      responsesJson: engineeringAssessments.responsesJson,
      gradingJson: engineeringAssessments.gradingJson,
      sectionScoresJson: engineeringAssessments.sectionScoresJson,
      detailsJson: engineeringAssessments.detailsJson,
      score: engineeringAssessments.score,
      passed: engineeringAssessments.passed,
      autoSelected: engineeringAssessments.autoSelected,
      assessmentVersion: engineeringAssessments.assessmentVersion,
      submittedAt: engineeringAssessments.submittedAt,
    })
    .from(engineeringAssessments)
    .innerJoin(users, eq(engineeringAssessments.userId, users.id))
    .leftJoin(profiles, eq(engineeringAssessments.userId, profiles.userId))
    .orderBy(desc(engineeringAssessments.submittedAt));

  const parse = <T,>(raw: string, fallback: T): T => {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  };

  const assessments = rows.map((row) => ({
    id: row.id,
    userId: row.userId,
    fullName: row.fullName || row.email,
    email: row.email,
    role: row.role,
    membershipStatus: row.membershipStatus,
    isSuspended: row.isSuspended,
    profile: {
      college: row.profileCollege || '',
      course: row.profileCourse || '',
      year: row.profileYear || '',
    },
    details: parse<{ college?: string; branch?: string; year?: string; projectUrl?: string }>(
      row.detailsJson,
      {}
    ),
    score: row.score,
    passed: row.passed,
    autoSelected: row.autoSelected,
    assessmentVersion: row.assessmentVersion,
    submittedAt: row.submittedAt,
    sectionScores: parse<
      Array<{
        sectionId: string;
        title: string;
        track: 'ai_era' | 'fundamentals';
        weight: number;
        correct: number;
        total: number;
        percent: number;
      }>
    >(row.sectionScoresJson, []),
    grading: parse<
      Array<{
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
      }>
    >(row.gradingJson, []),
  }));

  res.json({
    assessments,
    meta: {
      count: assessments.length,
      passed: assessments.filter((a) => a.passed).length,
      autoSelected: assessments.filter((a) => a.autoSelected).length,
      threshold: ENGINEERING_AUTO_SELECT_THRESHOLD,
      version: ENGINEERING_ASSESSMENT_VERSION,
      aiEraWeight: ENGINEERING_AI_ERA_WEIGHT,
      fundamentalsWeight: ENGINEERING_FUNDAMENTALS_WEIGHT,
    },
  });
}));

export default router;
