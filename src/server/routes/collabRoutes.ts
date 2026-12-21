import { Router } from 'express';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import {
  activityFeed,
  blocks,
  conversationParticipants,
  conversations,
  messages,
  notifications,
  profiles,
  reports,
  teamApplications,
  teamInvitations,
  teamMembers,
  teams,
  users,
} from '../../db/schema.ts';
import {
  createUserRateLimiter,
  parsePositiveIntId,
  requireAuth,
  requireSelectedMember,
  type AuthRequest,
} from '../auth.ts';
import { isAdminOrModerator, sanitizeExternalUrl } from '../../utils/pridvianRules.ts';

const router = Router();
router.use(requireAuth, requireSelectedMember);

const teamCreateLimiter = createUserRateLimiter(10, 60 * 60_000);
const applyLimiter = createUserRateLimiter(20, 60 * 60_000);
const teamModifyLimiter = createUserRateLimiter(60, 60_000);
const conversationCreateLimiter = createUserRateLimiter(30, 60_000);
const messageLimiter = createUserRateLimiter(30, 60_000);
const reportLimiter = createUserRateLimiter(10, 10 * 60_000);
const generalWriteLimiter = createUserRateLimiter(120, 60_000);

function parseArray(raw: string): string[] {
  try {
    const val = JSON.parse(raw);
    return Array.isArray(val) ? val.map(String) : [];
  } catch {
    return [];
  }
}

// ---------------- TEAMS ----------------

router.get('/teams', async (req: AuthRequest, res) => {
  const uid = req.authUser!.id;
  const allTeams = await db
    .select({
      id: teams.id,
      creatorId: teams.creatorId,
      creatorName: profiles.fullName,
      name: teams.name,
      logoUrl: teams.logoUrl,
      description: teams.description,
      category: teams.category,
      requiredSkillsJson: teams.requiredSkillsJson,
      maxSize: teams.maxSize,
      visibility: teams.visibility,
      progressNote: teams.progressNote,
      createdAt: teams.createdAt,
    })
    .from(teams)
    .innerJoin(profiles, eq(teams.creatorId, profiles.userId))
    .orderBy(desc(teams.createdAt));

  const members = await db
    .select({
      teamId: teamMembers.teamId,
      userId: teamMembers.userId,
      roleLabel: teamMembers.roleLabel,
      joinedAt: teamMembers.joinedAt,
      fullName: profiles.fullName,
      avatarUrl: profiles.avatarUrl,
    })
    .from(teamMembers)
    .innerJoin(profiles, eq(teamMembers.userId, profiles.userId));

  const apps = await db.select().from(teamApplications).where(eq(teamApplications.applicantId, uid));
  const invites = await db
    .select({
      id: teamInvitations.id,
      teamId: teamInvitations.teamId,
      teamName: teams.name,
      inviterName: profiles.fullName,
      roleLabel: teamInvitations.roleLabel,
      status: teamInvitations.status,
      createdAt: teamInvitations.createdAt,
    })
    .from(teamInvitations)
    .innerJoin(teams, eq(teamInvitations.teamId, teams.id))
    .innerJoin(profiles, eq(teamInvitations.inviterId, profiles.userId))
    .where(and(eq(teamInvitations.inviteeId, uid), eq(teamInvitations.status, 'pending')));

  const result = allTeams
    .filter((t) => {
      const isMember = members.some((m) => m.teamId === t.id && m.userId === uid);
      return t.visibility === 'public' || isMember || t.creatorId === uid;
    })
    .map((t) => {
      const tMembers = members.filter((m) => m.teamId === t.id);
      return {
        id: t.id,
        creatorId: t.creatorId,
        creatorName: t.creatorName,
        name: t.name,
        logoUrl: t.logoUrl,
        description: t.description,
        category: t.category,
        requiredSkills: parseArray(t.requiredSkillsJson),
        maxSize: t.maxSize,
        visibility: t.visibility,
        progressNote: t.progressNote,
        memberCount: tMembers.length,
        members: tMembers,
        isMember: tMembers.some((m) => m.userId === uid),
        hasApplied: apps.some((a) => a.teamId === t.id && a.status === 'pending'),
        createdAt: t.createdAt,
      };
    });

  res.json({ teams: result, invitations: invites });
});

const teamSchema = z.object({
  name: z.string().trim().min(3).max(80),
  description: z.string().trim().min(10).max(800),
  category: z.string().trim().min(2).max(60),
  requiredSkills: z.array(z.string().trim().min(1).max(32)).max(12).optional().default([]),
  maxSize: z.number().int().min(2).max(20).optional().default(5),
  visibility: z.enum(['public', 'private']).optional().default('public'),
  creatorRole: z.string().trim().min(2).max(50).optional().default('Project Manager'),
});

router.post('/teams', teamCreateLimiter, async (req: AuthRequest, res) => {
  const parsed = teamSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Provide team name, description (10+ chars), and category.' });
    return;
  }
  const d = parsed.data;
  const now = new Date().toISOString();

  const [created] = await db
    .insert(teams)
    .values({
      creatorId: req.authUser!.id,
      name: d.name,
      logoUrl: '/src/assets/images/team_collaboration_studio_1797794373856.jpg',
      description: d.description,
      category: d.category,
      requiredSkillsJson: JSON.stringify(d.requiredSkills),
      maxSize: d.maxSize,
      visibility: d.visibility,
      progressNote: 'Team launched — recruiting collaborators.',
      createdAt: now,
    })
    .returning();

  await db.insert(teamMembers).values({
    teamId: created.id,
    userId: req.authUser!.id,
    roleLabel: d.creatorRole,
    joinedAt: now,
  });

  // Create dedicated team chat room
  const [teamConv] = await db
    .insert(conversations)
    .values({
      type: 'team',
      title: created.name,
      teamId: created.id,
      createdAt: now,
    })
    .returning();

  await db.insert(conversationParticipants).values({
    conversationId: teamConv.id,
    userId: req.authUser!.id,
    lastReadAt: now,
  });

  await db.insert(activityFeed).values({
    actorId: req.authUser!.id,
    actionType: 'team_create',
    summary: `Team "${created.name}" was created`,
    targetTab: 'teams',
    createdAt: now,
  });

  res.status(201).json({ teamId: created.id });
});

router.post('/teams/:id/apply', applyLimiter, async (req: AuthRequest, res) => {
  const tid = parsePositiveIntId(req.params.id);
  if (!tid) {
    res.status(400).json({ error: 'Invalid team ID.' });
    return;
  }
  const uid = req.authUser!.id;
  const desiredRole = String(req.body?.desiredRole || 'Frontend Developer').trim().slice(0, 60);
  const pitch = String(req.body?.pitch || '').trim().slice(0, 600);
  if (pitch.length < 8) {
    res.status(400).json({ error: 'Write a brief pitch (min 8 characters) explaining how you can contribute.' });
    return;
  }

  const [team] = await db.select().from(teams).where(eq(teams.id, tid)).limit(1);
  if (!team) {
    res.status(404).json({ error: 'Team not found.' });
    return;
  }

  const existingMember = await db
    .select()
    .from(teamMembers)
    .where(and(eq(teamMembers.teamId, tid), eq(teamMembers.userId, uid)))
    .limit(1);
  if (existingMember.length > 0) {
    res.status(409).json({ error: 'You are already a member of this team.' });
    return;
  }

  const now = new Date().toISOString();
  await db
    .insert(teamApplications)
    .values({
      teamId: tid,
      applicantId: uid,
      desiredRole,
      pitch,
      status: 'pending',
      createdAt: now,
    })
    .onConflictDoUpdate({
      target: [teamApplications.teamId, teamApplications.applicantId],
      set: { desiredRole, pitch, status: 'pending', createdAt: now },
    });

  await db.insert(notifications).values({
    userId: team.creatorId,
    type: 'team_application',
    title: `New application for ${team.name}`,
    body: `${req.authUser!.fullName} applied as ${desiredRole}.`,
    linkTab: 'teams',
    isRead: false,
    createdAt: now,
  });

  res.status(201).json({ ok: true });
});

router.get('/teams/:id/applications', async (req: AuthRequest, res) => {
  const tid = parsePositiveIntId(req.params.id);
  if (!tid) {
    res.status(400).json({ error: 'Invalid team ID.' });
    return;
  }
  const [team] = await db.select().from(teams).where(eq(teams.id, tid)).limit(1);
  if (!team) {
    res.status(404).json({ error: 'Team not found.' });
    return;
  }
  if (team.creatorId !== req.authUser!.id) {
    res.status(403).json({ error: 'Only the team creator can review applications.' });
    return;
  }
  const rows = await db
    .select({
      id: teamApplications.id,
      teamId: teamApplications.teamId,
      applicantId: teamApplications.applicantId,
      applicantName: profiles.fullName,
      applicantAvatar: profiles.avatarUrl,
      desiredRole: teamApplications.desiredRole,
      pitch: teamApplications.pitch,
      status: teamApplications.status,
      createdAt: teamApplications.createdAt,
    })
    .from(teamApplications)
    .innerJoin(profiles, eq(teamApplications.applicantId, profiles.userId))
    .where(eq(teamApplications.teamId, tid))
    .orderBy(desc(teamApplications.createdAt));

  res.json({ applications: rows });
});

router.post('/teams/:id/applications/:appId/decide', teamModifyLimiter, async (req: AuthRequest, res) => {
  const tid = parsePositiveIntId(req.params.id);
  const appId = parsePositiveIntId(req.params.appId);
  if (!tid || !appId) {
    res.status(400).json({ error: 'Invalid team or application ID.' });
    return;
  }
  const decision = req.body?.decision === 'accepted' ? 'accepted' : 'rejected';

  const [team] = await db.select().from(teams).where(eq(teams.id, tid)).limit(1);
  if (!team || team.creatorId !== req.authUser!.id) {
    res.status(403).json({ error: 'Not authorized to decide applications for this team.' });
    return;
  }

  const [app] = await db.select().from(teamApplications).where(eq(teamApplications.id, appId)).limit(1);
  if (!app || app.teamId !== tid) {
    res.status(404).json({ error: 'Application not found.' });
    return;
  }

  if (decision === 'accepted') {
    const currentMembers = await db.select({ id: teamMembers.id }).from(teamMembers).where(eq(teamMembers.teamId, tid));
    if (currentMembers.length >= team.maxSize) {
      res.status(409).json({ error: 'Team has already reached its maximum capacity.' });
      return;
    }
  }

  const now = new Date().toISOString();
  await db.update(teamApplications).set({ status: decision }).where(eq(teamApplications.id, appId));

  if (decision === 'accepted') {
    await db
      .insert(teamMembers)
      .values({
        teamId: tid,
        userId: app.applicantId,
        roleLabel: app.desiredRole,
        joinedAt: now,
      })
      .onConflictDoNothing();

    const [teamConv] = await db
      .select()
      .from(conversations)
      .where(eq(conversations.teamId, tid))
      .limit(1);
    if (teamConv) {
      await db
        .insert(conversationParticipants)
        .values({ conversationId: teamConv.id, userId: app.applicantId, lastReadAt: now })
        .onConflictDoNothing();
    }
  }

  await db.insert(notifications).values({
    userId: app.applicantId,
    type: 'team_decision',
    title: `Team application ${decision}: ${team.name}`,
    body:
      decision === 'accepted'
        ? `You joined ${team.name} as ${app.desiredRole}.`
        : `Your application to ${team.name} was not accepted this cycle.`,
    linkTab: 'teams',
    isRead: false,
    createdAt: now,
  });

  res.json({ ok: true, status: decision });
});

router.patch('/teams/:id/progress', teamModifyLimiter, async (req: AuthRequest, res) => {
  const tid = parsePositiveIntId(req.params.id);
  if (!tid) {
    res.status(400).json({ error: 'Invalid team ID.' });
    return;
  }
  const progressNote = String(req.body?.progressNote || '').trim().slice(0, 400);
  const [team] = await db.select().from(teams).where(eq(teams.id, tid)).limit(1);
  if (!team || team.creatorId !== req.authUser!.id) {
    res.status(403).json({ error: 'Only the team creator can update progress.' });
    return;
  }
  await db.update(teams).set({ progressNote }).where(eq(teams.id, tid));
  res.json({ progressNote });
});

router.patch('/teams/:id/members/:memberId/role', teamModifyLimiter, async (req: AuthRequest, res) => {
  const tid = parsePositiveIntId(req.params.id);
  const memberId = parsePositiveIntId(req.params.memberId);
  if (!tid || !memberId) {
    res.status(400).json({ error: 'Invalid team or member ID.' });
    return;
  }
  const roleLabel = String(req.body?.roleLabel || '').trim().slice(0, 50);
  const [team] = await db.select().from(teams).where(eq(teams.id, tid)).limit(1);
  if (!team || team.creatorId !== req.authUser!.id) {
    res.status(403).json({ error: 'Only the team creator can assign roles.' });
    return;
  }
  if (!roleLabel) {
    res.status(400).json({ error: 'Role name is required.' });
    return;
  }
  await db
    .update(teamMembers)
    .set({ roleLabel })
    .where(and(eq(teamMembers.teamId, tid), eq(teamMembers.userId, memberId)));
  res.json({ ok: true });
});

router.delete('/teams/:id/members/:memberId', teamModifyLimiter, async (req: AuthRequest, res) => {
  const tid = parsePositiveIntId(req.params.id);
  const memberId = parsePositiveIntId(req.params.memberId);
  if (!tid || !memberId) {
    res.status(400).json({ error: 'Invalid team or member ID.' });
    return;
  }
  const [team] = await db.select().from(teams).where(eq(teams.id, tid)).limit(1);
  if (!team) {
    res.status(404).json({ error: 'Team not found.' });
    return;
  }
  if (team.creatorId !== req.authUser!.id && memberId !== req.authUser!.id) {
    res.status(403).json({ error: 'Not authorized to remove this member.' });
    return;
  }
  if (memberId === team.creatorId) {
    res.status(400).json({ error: 'Team creator cannot be removed.' });
    return;
  }
  await db
    .delete(teamMembers)
    .where(and(eq(teamMembers.teamId, tid), eq(teamMembers.userId, memberId)));

  // Revoke access to the team's private chat room as well.
  const [teamConv] = await db
    .select({ id: conversations.id })
    .from(conversations)
    .where(eq(conversations.teamId, tid))
    .limit(1);
  if (teamConv) {
    await db
      .delete(conversationParticipants)
      .where(
        and(
          eq(conversationParticipants.conversationId, teamConv.id),
          eq(conversationParticipants.userId, memberId)
        )
      );
  }

  res.json({ ok: true });
});

// ---------------- MESSAGING ----------------

router.get('/conversations', async (req: AuthRequest, res) => {
  const uid = req.authUser!.id;
  const myParticipations = await db
    .select()
    .from(conversationParticipants)
    .where(eq(conversationParticipants.userId, uid));

  const convIds = myParticipations.map((p) => p.conversationId);
  if (convIds.length === 0) {
    res.json({ conversations: [] });
    return;
  }

  const idList = sql.join(
    convIds.map((id) => sql`${id}`),
    sql`, `
  );

  const [myConvs, allParticipants, latestRes, unreadRes] = await Promise.all([
    db.select().from(conversations).where(inArray(conversations.id, convIds)),
    db
      .select({
        conversationId: conversationParticipants.conversationId,
        userId: conversationParticipants.userId,
        fullName: profiles.fullName,
        avatarUrl: profiles.avatarUrl,
        isOnline: users.isOnline,
      })
      .from(conversationParticipants)
      .innerJoin(profiles, eq(conversationParticipants.userId, profiles.userId))
      .innerJoin(users, eq(conversationParticipants.userId, users.id))
      .where(inArray(conversationParticipants.conversationId, convIds)),
    db.execute(sql`
      SELECT DISTINCT ON (conversation_id)
        conversation_id AS "conversationId",
        content,
        created_at AS "createdAt"
      FROM messages
      WHERE conversation_id IN (${idList})
      ORDER BY conversation_id, created_at DESC
    `),
    db.execute(sql`
      SELECT m.conversation_id AS "conversationId", COUNT(*)::int AS "unreadCount"
      FROM messages m
      JOIN conversation_participants cp
        ON cp.conversation_id = m.conversation_id AND cp.user_id = ${uid}
      WHERE m.conversation_id IN (${idList})
        AND m.sender_id <> ${uid}
        AND m.created_at > cp.last_read_at
      GROUP BY m.conversation_id
    `),
  ]);

  type LatestRow = { conversationId: number; content: string; createdAt: string };
  type UnreadRow = { conversationId: number; unreadCount: number };
  const latestRows = (latestRes.rows ?? []) as unknown as LatestRow[];
  const unreadRows = (unreadRes.rows ?? []) as unknown as UnreadRow[];
  const latestByConv = new Map(latestRows.map((r) => [Number(r.conversationId), r]));
  const unreadByConv = new Map(unreadRows.map((r) => [Number(r.conversationId), Number(r.unreadCount)]));

  const result = myConvs
    .map((c) => {
      const parts = allParticipants.filter((p) => p.conversationId === c.id);
      const others = parts.filter((p) => p.userId !== uid);
      const latest = latestByConv.get(c.id);

      const title =
        c.type === 'direct' && others[0]
          ? others[0].fullName
          : c.title || others.map((o) => o.fullName).join(', ');
      const avatarUrl =
        c.type === 'direct' && others[0]
          ? others[0].avatarUrl
          : '/api/avatar/Team%20Chat?bg=3A2616';

      return {
        id: c.id,
        type: c.type,
        title,
        avatarUrl,
        otherUserId: c.type === 'direct' ? others[0]?.userId : undefined,
        isOnline: c.type === 'direct' ? Boolean(others[0]?.isOnline) : true,
        lastMessage: latest?.content || 'Start the conversation',
        lastMessageAt: latest?.createdAt || c.createdAt,
        unreadCount: unreadByConv.get(c.id) || 0,
      };
    })
    .sort(
      (a, b) =>
        new Date(b.lastMessageAt || 0).getTime() - new Date(a.lastMessageAt || 0).getTime()
    );

  res.json({ conversations: result });
});

router.post('/conversations/direct', conversationCreateLimiter, async (req: AuthRequest, res) => {
  const uid = req.authUser!.id;
  const targetId = parsePositiveIntId(req.body?.targetUserId);
  if (!targetId || targetId === uid) {
    res.status(400).json({ error: 'Invalid recipient.' });
    return;
  }

  const [target] = await db.select().from(users).where(eq(users.id, targetId)).limit(1);
  if (!target || target.membershipStatus !== 'selected') {
    res.status(404).json({ error: 'Selected member not found.' });
    return;
  }

  const blocked = await db
    .select()
    .from(blocks)
    .where(and(eq(blocks.blockerId, targetId), eq(blocks.blockedId, uid)))
    .limit(1);
  if (blocked.length > 0) {
    res.status(403).json({ error: 'Unable to message this member.' });
    return;
  }

  const myConvs = await db
    .select()
    .from(conversationParticipants)
    .where(eq(conversationParticipants.userId, uid));
  const targetConvs = await db
    .select()
    .from(conversationParticipants)
    .where(eq(conversationParticipants.userId, targetId));

  for (const mc of myConvs) {
    if (targetConvs.some((tc) => tc.conversationId === mc.conversationId)) {
      const [conv] = await db
        .select()
        .from(conversations)
        .where(eq(conversations.id, mc.conversationId))
        .limit(1);
      if (conv && conv.type === 'direct') {
        res.json({ conversationId: conv.id });
        return;
      }
    }
  }

  const now = new Date().toISOString();
  const [created] = await db
    .insert(conversations)
    .values({ type: 'direct', title: '', createdAt: now })
    .returning();

  await db.insert(conversationParticipants).values([
    { conversationId: created.id, userId: uid, lastReadAt: now },
    { conversationId: created.id, userId: targetId, lastReadAt: now },
  ]);

  res.status(201).json({ conversationId: created.id });
});

router.get('/conversations/:id/messages', async (req: AuthRequest, res) => {
  const cid = parsePositiveIntId(req.params.id);
  if (!cid) {
    res.status(400).json({ error: 'Invalid conversation ID.' });
    return;
  }
  const uid = req.authUser!.id;

  const participant = await db
    .select()
    .from(conversationParticipants)
    .where(
      and(eq(conversationParticipants.conversationId, cid), eq(conversationParticipants.userId, uid))
    )
    .limit(1);

  if (participant.length === 0) {
    res.status(403).json({ error: 'Not a participant in this conversation.' });
    return;
  }

  const now = new Date().toISOString();
  await db
    .update(conversationParticipants)
    .set({ lastReadAt: now })
    .where(
      and(eq(conversationParticipants.conversationId, cid), eq(conversationParticipants.userId, uid))
    );

  const rows = await db
    .select({
      id: messages.id,
      conversationId: messages.conversationId,
      senderId: messages.senderId,
      senderName: profiles.fullName,
      senderAvatar: profiles.avatarUrl,
      content: messages.content,
      attachmentUrl: messages.attachmentUrl,
      attachmentLabel: messages.attachmentLabel,
      createdAt: messages.createdAt,
    })
    .from(messages)
    .innerJoin(profiles, eq(messages.senderId, profiles.userId))
    .where(eq(messages.conversationId, cid))
    .orderBy(messages.createdAt);

  res.json({ messages: rows });
});

router.post('/conversations/:id/messages', messageLimiter, async (req: AuthRequest, res) => {
  const cid = parsePositiveIntId(req.params.id);
  if (!cid) {
    res.status(400).json({ error: 'Invalid conversation ID.' });
    return;
  }
  const uid = req.authUser!.id;
  const content = String(req.body?.content || '').trim().slice(0, 2000);
  const rawUrl = String(req.body?.attachmentUrl || '').trim();
  const attachmentLabel = String(req.body?.attachmentLabel || '').trim().slice(0, 80);

  if (!content && !rawUrl) {
    res.status(400).json({ error: 'Message cannot be empty.' });
    return;
  }

  const attachmentUrl = rawUrl ? sanitizeExternalUrl(rawUrl) || '' : '';
  if (rawUrl && !attachmentUrl) {
    res.status(400).json({ error: 'Attachment URL must be a valid http(s) link.' });
    return;
  }

  const parts = await db
    .select()
    .from(conversationParticipants)
    .where(eq(conversationParticipants.conversationId, cid));

  if (!parts.some((p) => p.userId === uid)) {
    res.status(403).json({ error: 'Not a participant in this conversation.' });
    return;
  }

  // Enforce blocks in direct conversations
  const [conv] = await db.select().from(conversations).where(eq(conversations.id, cid)).limit(1);
  if (conv?.type === 'direct') {
    const other = parts.find((p) => p.userId !== uid);
    if (other) {
      const blocked = await db
        .select({ id: blocks.id })
        .from(blocks)
        .where(and(eq(blocks.blockerId, other.userId), eq(blocks.blockedId, uid)))
        .limit(1);
      if (blocked.length > 0) {
        res.status(403).json({ error: 'Unable to message this member.' });
        return;
      }
    }
  }

  const now = new Date().toISOString();
  const [created] = await db
    .insert(messages)
    .values({
      conversationId: cid,
      senderId: uid,
      content: content || attachmentLabel || 'Shared link',
      attachmentUrl,
      attachmentLabel,
      createdAt: now,
    })
    .returning();

  await db
    .update(conversationParticipants)
    .set({ lastReadAt: now })
    .where(
      and(eq(conversationParticipants.conversationId, cid), eq(conversationParticipants.userId, uid))
    );

  // Notify recipients
  for (const p of parts) {
    if (p.userId !== uid) {
      await db.insert(notifications).values({
        userId: p.userId,
        type: 'message',
        title: `Message from ${req.authUser!.fullName}`,
        body: content.slice(0, 90),
        linkTab: 'messages',
        isRead: false,
        createdAt: now,
      });
    }
  }

  const payload = {
    ...created,
    senderName: req.authUser!.fullName,
    senderAvatar: req.authUser!.avatarUrl,
  };

  // Broadcast via Socket.IO if initialized
  const io = req.app.get('io');
  if (io) {
    io.to(`conv:${cid}`).emit('chat:message', payload);
  }

  res.status(201).json({ message: payload });
});

// ---------------- NOTIFICATIONS & REPORTS ----------------

router.get('/notifications', async (req: AuthRequest, res) => {
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, req.authUser!.id))
    .orderBy(desc(notifications.createdAt))
    .limit(30);
  res.json({ notifications: rows });
});

router.post('/notifications/read-all', generalWriteLimiter, async (req: AuthRequest, res) => {
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(eq(notifications.userId, req.authUser!.id));
  res.json({ ok: true });
});

router.post('/reports', reportLimiter, async (req: AuthRequest, res) => {
  const targetType = req.body?.targetType as 'project' | 'resource' | 'message' | 'user';
  const targetId = parsePositiveIntId(req.body?.targetId);
  const reason = String(req.body?.reason || '').trim().slice(0, 500);
  if (!['project', 'resource', 'message', 'user'].includes(targetType) || !targetId) {
    res.status(400).json({ error: 'Invalid report target.' });
    return;
  }
  if (reason.length < 5) {
    res.status(400).json({ error: 'Please explain why you are reporting this item.' });
    return;
  }
  const [created] = await db
    .insert(reports)
    .values({
      reporterId: req.authUser!.id,
      targetType,
      targetId,
      reason,
      status: 'open',
      createdAt: new Date().toISOString(),
    })
    .returning();
  res.status(201).json({ report: created });
});

export default router;
