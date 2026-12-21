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

// Public, unauthenticated config used by the shell (Discord CTA, footer details)
router.get('/public-config', async (_req, res) => {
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
  res.json({
    discordInviteUrl,
    chatResetHour: Number(process.env.CHAT_RESET_HOUR ?? 0),
    chatResetTzOffsetMinutes: Number(process.env.CHAT_RESET_TZ_OFFSET_MINUTES ?? 330),
    version: '1.0.0',
  });
});

export default router;
