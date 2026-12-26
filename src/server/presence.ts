export const PRESENCE_WINDOW_MS = 2 * 60 * 1000;

export function presenceCutoffIso(now = Date.now()): string {
  return new Date(now - PRESENCE_WINDOW_MS).toISOString();
}

export function isRecentlyOnline(
  isOnline: boolean | null | undefined,
  lastSeenAt: string | null | undefined,
  now = Date.now()
): boolean {
  if (!isOnline || !lastSeenAt) return false;
  const seen = new Date(lastSeenAt).getTime();
  return !Number.isNaN(seen) && now - seen <= PRESENCE_WINDOW_MS;
}
