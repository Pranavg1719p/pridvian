import { Router } from 'express';
import { and, asc, desc, eq, gt, inArray, isNull, or, sql } from 'drizzle-orm';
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
import { isTeamDiscordConfigured, provisionTeamDiscord } from '../discord.ts';

const router = Router();
router.use(requireAuth, requireSelectedMember);

const teamCreateLimiter = createUserRateLimiter(10, 60 * 60_000);
const applyLimiter = createUserRateLimiter(20, 60 * 60_000);
const teamModifyLimiter = createUserRateLimiter(60, 60_000);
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
      discordChannelId: teams.discordChannelId,
      discordInviteUrl: teams.discordInviteUrl,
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

  const teamConvs = await db
    .select({ id: conversations.id, teamId: conversations.teamId })
    .from(conversations)
    .where(eq(conversations.type, 'team'));
  const convByTeam = new Map(teamConvs.map((c) => [c.teamId, c.id]));

  const result = allTeams
    .filter((t) => {
      const isMember = members.some((m) => m.teamId === t.id && m.userId === uid);
      return t.visibility === 'public' || isMember || t.creatorId === uid;
    })
    .map((t) => {
      const tMembers = members.filter((m) => m.teamId === t.id);
      const isMember = tMembers.some((m) => m.userId === uid);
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
        isMember,
        hasApplied: apps.some((a) => a.teamId === t.id && a.status === 'pending'),
        conversationId: convByTeam.get(t.id),
        discordInviteUrl: isMember ? t.discordInviteUrl : '',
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

  // Automatically create a dedicated Discord channel + invite when a bot is configured.
  let discordInviteUrl = '';
  if (isTeamDiscordConfigured()) {
    const provisioned = await provisionTeamDiscord(created.name, created.id);
    if (provisioned) {
      await db
        .update(teams)
        .set({
          discordChannelId: provisioned.channelId,
          discordInviteUrl: provisioned.inviteUrl,
        })
        .where(eq(teams.id, created.id));
      discordInviteUrl = provisioned.inviteUrl;
    }
  }

  res.status(201).json({ teamId: created.id, discordInviteUrl });
});

// Retry/manual setup for existing teams (creator only)
router.post('/teams/:id/discord', teamModifyLimiter, async (req: AuthRequest, res) => {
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
    res.status(403).json({ error: 'Only the team creator can create the team Discord.' });
    return;
  }
  if (team.discordInviteUrl) {
    res.json({ discordInviteUrl: team.discordInviteUrl });
    return;
  }
  if (!isTeamDiscordConfigured()) {
    res.status(503).json({
      error:
        'Team Discord automation is not configured yet. Add DISCORD_BOT_TOKEN and DISCORD_GUILD_ID in server environment variables.',
    });
    return;
  }
  const provisioned = await provisionTeamDiscord(team.name, team.id);
  if (!provisioned) {
    res.status(502).json({
      error: 'Discord could not create the team channel. Check bot permissions and logs, then try again.',
    });
    return;
  }
  await db
    .update(teams)
    .set({
      discordChannelId: provisioned.channelId,
      discordInviteUrl: provisioned.inviteUrl,
    })
    .where(eq(teams.id, team.id));
  res.json({ discordInviteUrl: provisioned.inviteUrl });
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

const GLOBAL_CHAT_TITLE = 'All Chats';
const MAX_MESSAGES_PER_CONVERSATION = 500;

async function getOrCreateGlobalConversation() {
  const existing = await db
    .select()
    .from(conversations)
    .where(eq(conversations.type, 'global'))
    .limit(1);
  if (existing[0]) return existing[0];

  const now = new Date().toISOString();
  await db
    .insert(conversations)
    .values({ type: 'global', title: GLOBAL_CHAT_TITLE, createdAt: now })
    .onConflictDoNothing();
  const rows = await db
    .select()
    .from(conversations)
    .where(eq(conversations.type, 'global'))
    .limit(1);
  return rows[0];
}

async function pruneConversationMessages(conversationId: number): Promise<void> {
  // Keep only the latest 500 messages in each room so the chat never bloats.
  await db.execute(sql`
    DELETE FROM messages
    WHERE conversation_id = ${conversationId}
      AND id NOT IN (
        SELECT id FROM messages
        WHERE conversation_id = ${conversationId}
        ORDER BY created_at DESC, id DESC
        LIMIT ${MAX_MESSAGES_PER_CONVERSATION}
      )
  `);
}

interface MentionTarget {
  userId: number;
  fullName: string;
}

async function resolvePrivateMention(
  content: string,
  senderId: number
): Promise<{ matched: boolean; target?: MentionTarget; ambiguous?: boolean }> {
  const trimmed = content.trim();
  if (!trimmed.startsWith('@')) return { matched: false };

  const rows = await db
    .select({ userId: users.id, fullName: profiles.fullName })
    .from(users)
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .where(and(eq(users.membershipStatus, 'selected'), eq(users.isSuspended, false)));

  // Direct @ID
  const idMatch = trimmed.match(/^@(\d+)(?=[^0-9]|$)/);
  if (idMatch) {
    const target = rows.find((r) => r.userId === Number(idMatch[1]));
    if (target && target.userId !== senderId) {
      return { matched: true, target };
    }
    return { matched: true };
  }

  const candidates = rows.filter((r) => r.userId !== senderId);
  const lower = trimmed.toLowerCase();

  // Full name match (longest first so multi-word names win over prefixes)
  const sorted = [...candidates].sort((a, b) => b.fullName.length - a.fullName.length);
  for (const c of sorted) {
    const token = `@${c.fullName.toLowerCase()}`;
    if (lower.startsWith(token)) {
      const next = lower.charAt(token.length);
      if (!next || !/[a-z0-9_]/i.test(next)) {
        return { matched: true, target: c };
      }
    }
  }

  // Unique first-name shortcut: @Pranav hello
  const firstMatch = trimmed.match(/^@([^\s@]+)/);
  if (firstMatch) {
    const first = firstMatch[1].toLowerCase();
    const byFirst = candidates.filter(
      (c) => c.fullName.toLowerCase().split(/\s+/)[0] === first
    );
    if (byFirst.length === 1) return { matched: true, target: byFirst[0] };
    if (byFirst.length > 1) return { matched: true, ambiguous: true };
  }

  return { matched: true };
}

interface RawMessageRow {
  id: number;
  conversationId: number;
  senderId: number;
  senderName: string;
  senderAvatar: string;
  content: string;
  attachmentUrl: string;
  attachmentLabel: string;
  recipientId: number | null;
  createdAt: string;
}

async function decorateMessages(rows: RawMessageRow[]) {
  const recipientIds = [
    ...new Set(
      rows
        .map((r) => r.recipientId)
        .filter((id): id is number => typeof id === 'number')
    ),
  ];
  const names = new Map<number, string>();
  if (recipientIds.length > 0) {
    const recipientRows = await db
      .select({ userId: profiles.userId, fullName: profiles.fullName })
      .from(profiles)
      .where(inArray(profiles.userId, recipientIds));
    for (const r of recipientRows) names.set(r.userId, r.fullName);
  }
  return rows.map((r) => ({
    ...r,
    recipientName: r.recipientId ? names.get(r.recipientId) || null : null,
    isPrivate: Boolean(r.recipientId),
  }));
}

const messageSelect = {
  id: messages.id,
  conversationId: messages.conversationId,
  senderId: messages.senderId,
  senderName: profiles.fullName,
  senderAvatar: profiles.avatarUrl,
  content: messages.content,
  attachmentUrl: messages.attachmentUrl,
  attachmentLabel: messages.attachmentLabel,
  recipientId: messages.recipientId,
  createdAt: messages.createdAt,
};

router.get('/conversations', async (req: AuthRequest, res) => {
  const uid = req.authUser!.id;
  const globalConv = await getOrCreateGlobalConversation();
  if (!globalConv) {
    res.status(500).json({ error: 'Unable to open the community chat.' });
    return;
  }

  // Every selected member is automatically part of All Chats (no DM list).
  await db
    .insert(conversationParticipants)
    .values({
      conversationId: globalConv.id,
      userId: uid,
      lastReadAt: new Date().toISOString(),
    })
    .onConflictDoNothing();

  const myParticipations = await db
    .select()
    .from(conversationParticipants)
    .where(eq(conversationParticipants.userId, uid));
  const participantConvIds = myParticipations.map((p) => p.conversationId);
  if (participantConvIds.length === 0) {
    res.json({ conversations: [] });
    return;
  }

  const myConvs = await db
    .select()
    .from(conversations)
    .where(
      and(
        inArray(conversations.id, participantConvIds),
        inArray(conversations.type, ['global', 'team'])
      )
    );
  const convIds = myConvs.map((c) => c.id);
  if (convIds.length === 0) {
    res.json({ conversations: [] });
    return;
  }

  const idList = sql.join(
    convIds.map((id) => sql`${id}`),
    sql`, `
  );

  const [latestRes, unreadRes] = await Promise.all([
    db.execute(sql`
      SELECT DISTINCT ON (conversation_id)
        conversation_id AS "conversationId",
        content,
        sender_id AS "senderId",
        recipient_id AS "recipientId",
        created_at AS "createdAt"
      FROM messages
      WHERE conversation_id IN (${idList})
        AND (recipient_id IS NULL OR sender_id = ${uid} OR recipient_id = ${uid})
      ORDER BY conversation_id, created_at DESC, id DESC
    `),
    db.execute(sql`
      SELECT m.conversation_id AS "conversationId", COUNT(*)::int AS "unreadCount"
      FROM messages m
      JOIN conversation_participants cp
        ON cp.conversation_id = m.conversation_id AND cp.user_id = ${uid}
      WHERE m.conversation_id IN (${idList})
        AND m.sender_id <> ${uid}
        AND m.created_at > cp.last_read_at
        AND (m.recipient_id IS NULL OR m.recipient_id = ${uid})
      GROUP BY m.conversation_id
    `),
  ]);

  type LatestRow = {
    conversationId: number;
    content: string;
    senderId: number;
    recipientId: number | null;
    createdAt: string;
  };
  type UnreadRow = { conversationId: number; unreadCount: number };
  const latestRows = (latestRes.rows ?? []) as unknown as LatestRow[];
  const unreadRows = (unreadRes.rows ?? []) as unknown as UnreadRow[];
  const latestByConv = new Map(latestRows.map((r) => [Number(r.conversationId), r]));
  const unreadByConv = new Map(
    unreadRows.map((r) => [Number(r.conversationId), Number(r.unreadCount)])
  );

  const result = myConvs
    .map((c) => {
      const latest = latestByConv.get(c.id);
      const isGlobal = c.type === 'global';
      const preview =
        latest && latest.recipientId
          ? `Private${latest.senderId === uid ? ' sent' : ' message'}: ${latest.content}`
          : latest?.content;
      return {
        id: c.id,
        type: c.type,
        teamId: c.teamId ?? undefined,
        title: isGlobal ? GLOBAL_CHAT_TITLE : c.title || 'Team Chat',
        avatarUrl: isGlobal
          ? '/api/avatar/All%20Chats?bg=3A2616'
          : '/api/avatar/Team%20Chat?bg=3A2616',
        isOnline: true,
        lastMessage: preview || (isGlobal ? 'Say hello to everyone!' : 'Start the conversation'),
        lastMessageAt: latest?.createdAt || c.createdAt,
        unreadCount: unreadByConv.get(c.id) || 0,
      };
    })
    .sort((a, b) => {
      if (a.type === 'global' && b.type !== 'global') return -1;
      if (b.type === 'global' && a.type !== 'global') return 1;
      return (
        new Date(b.lastMessageAt || 0).getTime() - new Date(a.lastMessageAt || 0).getTime()
      );
    });

  res.json({ conversations: result });
});

router.get('/chat/members', async (_req: AuthRequest, res) => {
  const rows = await db
    .select({
      userId: users.id,
      fullName: profiles.fullName,
      avatarUrl: profiles.avatarUrl,
    })
    .from(users)
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .where(and(eq(users.membershipStatus, 'selected'), eq(users.isSuspended, false)))
    .orderBy(asc(profiles.fullName))
    .limit(300);
  res.json({ members: rows });
});

router.get('/conversations/:id/messages', async (req: AuthRequest, res) => {
  const cid = parsePositiveIntId(req.params.id);
  if (!cid) {
    res.status(400).json({ error: 'Invalid conversation ID.' });
    return;
  }
  const uid = req.authUser!.id;
  const afterId = parsePositiveIntId(req.query.afterId);

  const [conv] = await db.select().from(conversations).where(eq(conversations.id, cid)).limit(1);
  if (!conv) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  if (conv.type !== 'global' && conv.type !== 'team') {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }

  const isGlobal = conv.type === 'global';
  if (!isGlobal) {
    const participant = await db
      .select()
      .from(conversationParticipants)
      .where(
        and(
          eq(conversationParticipants.conversationId, cid),
          eq(conversationParticipants.userId, uid)
        )
      )
      .limit(1);
    if (participant.length === 0) {
      res.status(403).json({ error: 'Not a participant in this conversation.' });
      return;
    }
  }

  const conditions = [
    eq(messages.conversationId, cid),
    or(isNull(messages.recipientId), eq(messages.senderId, uid), eq(messages.recipientId, uid))!,
  ];
  if (afterId) conditions.push(gt(messages.id, afterId));

  const rows = await db
    .select(messageSelect)
    .from(messages)
    .innerJoin(profiles, eq(messages.senderId, profiles.userId))
    .where(and(...conditions))
    .orderBy(asc(messages.id))
    .limit(MAX_MESSAGES_PER_CONVERSATION);

  const now = new Date().toISOString();
  if (!afterId || rows.length > 0) {
    if (isGlobal) {
      await db
        .insert(conversationParticipants)
        .values({ conversationId: cid, userId: uid, lastReadAt: now })
        .onConflictDoUpdate({
          target: [conversationParticipants.conversationId, conversationParticipants.userId],
          set: { lastReadAt: now },
        });
    } else {
      await db
        .update(conversationParticipants)
        .set({ lastReadAt: now })
        .where(
          and(
            eq(conversationParticipants.conversationId, cid),
            eq(conversationParticipants.userId, uid)
          )
        );
    }
  }

  const decorated = await decorateMessages(rows as RawMessageRow[]);
  res.json({ messages: decorated });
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

  const [conv] = await db.select().from(conversations).where(eq(conversations.id, cid)).limit(1);
  if (!conv || (conv.type !== 'global' && conv.type !== 'team')) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }

  const isGlobal = conv.type === 'global';
  let parts: Array<typeof conversationParticipants.$inferSelect> = [];

  if (!isGlobal) {
    parts = await db
      .select()
      .from(conversationParticipants)
      .where(eq(conversationParticipants.conversationId, cid));
    if (!parts.some((p) => p.userId === uid)) {
      res.status(403).json({ error: 'Not a participant in this conversation.' });
      return;
    }
  }

  let recipientId: number | null = null;
  let recipientName: string | null = null;

  if (isGlobal && content.startsWith('@')) {
    const mention = await resolvePrivateMention(content, uid);
    if (mention.matched) {
      if (!mention.target) {
        res.status(400).json({
          error: mention.ambiguous
            ? 'Multiple members match that first name. Use @Full Name or @UserID.'
            : 'No selected member found for that @mention. Use @Full Name or @UserID.',
        });
        return;
      }
      recipientId = mention.target.userId;
      recipientName = mention.target.fullName;

      const blocked = await db
        .select({ id: blocks.id })
        .from(blocks)
        .where(and(eq(blocks.blockerId, recipientId), eq(blocks.blockedId, uid)))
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
      recipientId,
      createdAt: now,
    })
    .returning();

  // Rolling retention: keep only the newest 500 messages in this room.
  await pruneConversationMessages(cid);

  await db
    .insert(conversationParticipants)
    .values({ conversationId: cid, userId: uid, lastReadAt: now })
    .onConflictDoUpdate({
      target: [conversationParticipants.conversationId, conversationParticipants.userId],
      set: { lastReadAt: now },
    });

  if (isGlobal) {
    if (recipientId) {
      await db.insert(notifications).values({
        userId: recipientId,
        type: 'message',
        title: `Private message from ${req.authUser!.fullName}`,
        body: content.slice(0, 90),
        linkTab: 'messages',
        isRead: false,
        createdAt: now,
      });
    }
    // Public All Chats messages intentionally do not fan out notifications to everyone.
  } else {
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
  }

  const payload = {
    ...created,
    senderName: req.authUser!.fullName,
    senderAvatar: req.authUser!.avatarUrl,
    recipientName,
    isPrivate: Boolean(recipientId),
  };

  // Broadcast via Socket.IO if initialized. Private @messages only go to the two users.
  const io = req.app.get('io');
  if (io) {
    if (recipientId) {
      io.to(`user:${uid}`).to(`user:${recipientId}`).emit('chat:message', payload);
    } else {
      io.to(`conv:${cid}`).emit('chat:message', payload);
    }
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
