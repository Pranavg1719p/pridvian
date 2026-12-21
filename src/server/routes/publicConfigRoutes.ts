import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { appSettings } from '../../db/schema.ts';

const router = Router();

export const DISCORD_SETTING_KEY = 'discord_invite_url';

export function getDiscordInviteUrlSetting(): string {
  return (
    process.env.DISCORD_INVITE_URL ||
    process.env.VITE_DISCORD_INVITE_URL ||
    ''
  ).trim();
}

// Public, unauthenticated config used by the shell (Discord CTA, footer details).
// Cached briefly per serverless instance so anonymous traffic cannot hammer Postgres.
let cachedConfig: { payload: Record<string, unknown>; expiresAt: number } | null = null;
const PUBLIC_CONFIG_TTL_MS = 60_000;

router.get('/public-config', async (_req, res) => {
  if (cachedConfig && cachedConfig.expiresAt > Date.now()) {
    res.json(cachedConfig.payload);
    return;
  }
  let discordInviteUrl = getDiscordInviteUrlSetting();
  try {
    const rows = await db
      .select()
      .from(appSettings)
      .where(eq(appSettings.key, DISCORD_SETTING_KEY))
      .limit(1);
    if (rows[0]?.value) discordInviteUrl = rows[0].value.trim();
  } catch {
    // fall back to env value
  }
  const payload = {
    discordInviteUrl,
    chatResetHour: Number(process.env.CHAT_RESET_HOUR ?? 0),
    chatResetTzOffsetMinutes: Number(process.env.CHAT_RESET_TZ_OFFSET_MINUTES ?? 330),
    version: '1.0.0',
  };
  cachedConfig = { payload, expiresAt: Date.now() + PUBLIC_CONFIG_TTL_MS };
  res.json(payload);
});

export default router;
