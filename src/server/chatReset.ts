import { and, eq, lt, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { messages, notifications } from '../db/schema.ts';

// Chats are ephemeral: every day at the configured reset hour (default 12:00 AM IST),
// all messages from before that boundary are purged and empty direct/group
// conversations are removed. Team conversations are kept so team chat keeps working.
const DEFAULT_RESET_HOUR = 0; // 12:00 AM (midnight)
const DEFAULT_TZ_OFFSET_MINUTES = 330; // Asia/Kolkata (UTC+5:30)

let lastSweptBoundaryMs = 0;
let inflight: Promise<void> | null = null;

export function getChatResetConfig(): { hour: number; offsetMinutes: number } {
  const hourRaw = Number(process.env.CHAT_RESET_HOUR ?? DEFAULT_RESET_HOUR);
  const hour =
    Number.isInteger(hourRaw) && hourRaw >= 0 && hourRaw <= 23 ? hourRaw : DEFAULT_RESET_HOUR;
  const offsetRaw = Number(process.env.CHAT_RESET_TZ_OFFSET_MINUTES ?? DEFAULT_TZ_OFFSET_MINUTES);
  const offsetMinutes = Number.isFinite(offsetRaw) ? offsetRaw : DEFAULT_TZ_OFFSET_MINUTES;
  return { hour, offsetMinutes };
}

export function getChatResetBoundary(now: Date = new Date()): Date {
  const { hour, offsetMinutes } = getChatResetConfig();
  const offsetMs = offsetMinutes * 60_000;
  const local = new Date(now.getTime() + offsetMs);
  let boundary =
    Date.UTC(
      local.getUTCFullYear(),
      local.getUTCMonth(),
      local.getUTCDate(),
      hour,
      0,
      0,
      0
    ) - offsetMs;
  if (boundary > now.getTime()) boundary -= 24 * 60 * 60 * 1000;
  return new Date(boundary);
}

export async function resetStaleChats(now: Date = new Date()): Promise<void> {
  const boundary = getChatResetBoundary(now);
  const boundaryMs = boundary.getTime();
  if (lastSweptBoundaryMs >= boundaryMs) return;
  if (inflight) {
    await inflight;
    return;
  }

  inflight = (async () => {
    const boundaryIso = boundary.toISOString();

    await db.delete(messages).where(lt(messages.createdAt, boundaryIso));

    await db
      .delete(notifications)
      .where(and(eq(notifications.type, 'message'), lt(notifications.createdAt, boundaryIso)));

    await db.execute(sql`
      DELETE FROM conversations c
      WHERE c.type IN ('direct', 'group')
        AND c.created_at < ${boundaryIso}
        AND NOT EXISTS (SELECT 1 FROM messages m WHERE m.conversation_id = c.id)
    `);

    lastSweptBoundaryMs = boundaryMs;
  })();

  try {
    await inflight;
  } finally {
    inflight = null;
  }
}
