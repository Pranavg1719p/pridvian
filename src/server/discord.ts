/**
 * Free per-team Discord automation using a Discord Bot.
 *
 * Required environment variables:
 *  - DISCORD_BOT_TOKEN: bot token from the Discord Developer Portal
 *  - DISCORD_GUILD_ID: ID of the existing PRIDVIAN Discord server
 *
 * When configured, each new team gets a dedicated text channel inside the
 * community server plus a permanent invite link. The channel is visible to
 * existing server members (Discord invite links cannot grant access to a
 * role-hidden channel without collecting each member's Discord account).
 * The bot only needs Administrator (simplest) or Manage Channels + Create
 * Invite + View Channels permissions on the server. No paid plan is required.
 */

const DISCORD_API_BASE = 'https://discord.com/api/v10';
const VIEW_CHANNEL = 1024n;

function getDiscordConfig(): { token: string; guildId: string } | null {
  const token = process.env.DISCORD_BOT_TOKEN?.trim() || '';
  const guildId = process.env.DISCORD_GUILD_ID?.trim() || '';
  if (!token || !guildId || !/^\d+$/.test(guildId)) return null;
  return { token, guildId };
}

export function isTeamDiscordConfigured(): boolean {
  return Boolean(getDiscordConfig());
}

async function discordRequest<T>(
  token: string,
  path: string,
  method: string,
  body?: Record<string, unknown>
): Promise<T> {
  const res = await fetch(`${DISCORD_API_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bot ${token}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Discord API ${res.status}: ${text.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

function buildTeamChannelName(teamName: string, teamId: number): string {
  const slug =
    teamName
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 70) || 'team';
  return `team-${slug}-${teamId}`.slice(0, 100);
}

export async function provisionTeamDiscord(
  teamName: string,
  teamId: number
): Promise<{ channelId: string; inviteUrl: string } | null> {
  const config = getDiscordConfig();
  if (!config) return null;

  let channelId = '';
  try {
    const channel = await discordRequest<{ id: string }>(
      config.token,
      `/guilds/${config.guildId}/channels`,
      'POST',
      {
        name: buildTeamChannelName(teamName, teamId),
        type: 0,
        topic: `PRIDVIAN team space for ${teamName}`.slice(0, 1024),
        permission_overwrites: [
          {
            id: config.guildId, // @everyone role id equals guild id
            type: 0,
            allow: String(VIEW_CHANNEL),
            deny: '0',
          },
        ],
      }
    );
    channelId = String(channel.id);

    const invite = await discordRequest<{ code: string }>(
      config.token,
      `/channels/${channel.id}/invites`,
      'POST',
      {
        max_age: 0,
        max_uses: 0,
        temporary: false,
        unique: true,
      }
    );

    if (!invite.code) throw new Error('Discord did not return an invite code.');
    return {
      channelId,
      inviteUrl: `https://discord.gg/${invite.code}`,
    };
  } catch (err) {
    console.error('Team Discord provisioning failed:', err);
    if (channelId) {
      await discordRequest(config.token, `/channels/${channelId}`, 'DELETE').catch(() => {});
    }
    return null;
  }
}
