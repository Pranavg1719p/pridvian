import crypto from 'node:crypto';
import { promisify } from 'node:util';
import type { NextFunction, Request, Response } from 'express';
import { eq, sql } from 'drizzle-orm';
import type { DecodedIdToken } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { profiles, rateLimits, sessions, users } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import { canAccessCommunityFeatures, isAdminOrModerator } from '../utils/pridvianRules.ts';
import type { MembershipStatus, PrivacySettings, UserRole } from '../shared/types.ts';

const scryptAsync = promisify(crypto.scrypt);

export const SESSION_COOKIE_NAME = 'pridvian_session';

export function parsePositiveIntId(raw: unknown): number | null {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0 || num > 2_147_483_647) {
    return null;
  }
  return num;
}

export function asyncHandler(
  fn: (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req as AuthRequest, res, next)).catch(next);
  };
}

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${salt}:${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!storedHash) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

/**
 * Hashes a high-entropy (256-bit CSPRNG) session token for storage.
 * Uses HMAC-SHA256 keyed by SESSION_SECRET when set, or deterministic SHA-256
 * so sessions remain valid across serverless cold starts.
 */
export function hashSessionToken(token: string): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret) {
    return crypto.createHmac('sha256', secret).update(token).digest('hex');
  }
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function createUserSession(userId: number): Promise<{ token: string; expiresAt: string }> {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(token);
  const now = new Date();
  const expires = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  await db.insert(sessions).values({
    userId,
    tokenHash,
    expiresAt: expires.toISOString(),
    createdAt: now.toISOString(),
  });
  return { token, expiresAt: expires.toISOString() };
}

function buildCookieAttributes(req: Request, maxAgeSeconds: number): string[] {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const allowCrossSite = process.env.CROSS_SITE_COOKIES === 'true';
  const parts = ['Path=/', 'HttpOnly', `Max-Age=${maxAgeSeconds}`];
  if (isHttps) {
    parts.push('Secure');
    if (allowCrossSite) {
      parts.push('SameSite=None', 'Partitioned');
    } else {
      parts.push('SameSite=Lax');
    }
  } else {
    parts.push('SameSite=Lax');
  }
  return parts;
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    ...buildCookieAttributes(req, 14 * 24 * 60 * 60),
  ];
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(req: Request, res: Response): void {
  const parts = [`${SESSION_COOKIE_NAME}=`, ...buildCookieAttributes(req, 0)];
  res.setHeader('Set-Cookie', parts.join('; '));
}

export interface AuthenticatedUser {
  id: number;
  uid: string;
  email: string;
  role: UserRole;
  membershipStatus: MembershipStatus;
  isSuspended: boolean;
  fullName: string;
  avatarUrl: string;
}

export interface AuthRequest extends Request {
  authUser?: AuthenticatedUser;
  sessionToken?: string;
  firebaseToken?: DecodedIdToken;
}

export function extractTokenFromRequest(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) return token;
  }
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return cookieToken.trim();
  }
  return null;
}

export async function getOrCreateFirebaseUser(decoded: DecodedIdToken): Promise<{
  user: AuthenticatedUser;
  isNew: boolean;
}> {
  if (decoded.email && decoded.email_verified === false) {
    throw new Error('Google email address must be verified before signing in.');
  }

  const now = new Date().toISOString();
  const uid = decoded.uid;
  const email = (decoded.email || `${uid}@firebase.pridvian.edu`).toLowerCase();
  const displayName =
    (typeof decoded.name === 'string' && decoded.name.trim()) ||
    email.split('@')[0] ||
    'PRIDVIAN Student';
  const avatarUrl =
    (typeof decoded.picture === 'string' && decoded.picture.startsWith('https://')
      ? decoded.picture
      : '') || `/api/avatar/${encodeURIComponent(displayName)}?bg=3A2616`;

  try {
    const byUid = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    let userRow = byUid[0];
    let isNew = false;

    if (!userRow && email) {
      const byEmail = await db.select().from(users).where(eq(users.email, email)).limit(1);
      if (byEmail[0]) {
        const [linked] = await db
          .update(users)
          .set({ uid, isOnline: true, lastSeenAt: now })
          .where(eq(users.id, byEmail[0].id))
          .returning();
        userRow = linked;
      }
    }

    if (!userRow) {
      isNew = true;
      const [upserted] = await db
        .insert(users)
        .values({
          uid,
          email,
          passwordHash: '',
          role: 'student',
          membershipStatus: 'newcomer',
          isSuspended: false,
          isOnline: true,
          lastSeenAt: now,
          createdAt: now,
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: { email, isOnline: true, lastSeenAt: now },
        })
        .returning();
      userRow = upserted;
    } else if (!isNew) {
      await db
        .update(users)
        .set({ isOnline: true, lastSeenAt: now })
        .where(eq(users.id, userRow.id));
    }

    await db
      .insert(profiles)
      .values({
        userId: userRow.id,
        fullName: displayName.slice(0, 80),
        avatarUrl,
        college: '',
        course: '',
        year: '',
        bio: '',
        skillsJson: JSON.stringify([]),
        interestsJson: JSON.stringify([]),
        githubUrl: '',
        linkedinUrl: '',
        portfolioUrl: '',
        collaborationStatus: 'Open to Collaborate',
        privacyJson: JSON.stringify(defaultPrivacySettings),
        updatedAt: now,
      })
      .onConflictDoNothing();

    const [profile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.userId, userRow.id))
      .limit(1);

    return {
      isNew,
      user: {
        id: userRow.id,
        uid: userRow.uid,
        email: userRow.email,
        role: userRow.role,
        membershipStatus: userRow.membershipStatus,
        isSuspended: userRow.isSuspended,
        fullName: profile?.fullName || displayName,
        avatarUrl: profile?.avatarUrl || avatarUrl,
      },
    };
  } catch (error) {
    console.error('Database Firebase user upsert failed:', error);
    throw new Error('Authentication storage failed. Please try again later.', { cause: error });
  }
}

export async function resolveUserByToken(token: string): Promise<AuthenticatedUser | null> {
  if (token.split('.').length === 3) {
    try {
      const decoded = await adminAuth.verifyIdToken(token);
      const { user } = await getOrCreateFirebaseUser(decoded);
      return user;
    } catch {
      return null;
    }
  }

  const tokenHash = hashSessionToken(token);
  const rows = await db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      id: users.id,
      uid: users.uid,
      email: users.email,
      role: users.role,
      membershipStatus: users.membershipStatus,
      isSuspended: users.isSuspended,
      fullName: profiles.fullName,
      avatarUrl: profiles.avatarUrl,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .where(eq(sessions.tokenHash, tokenHash))
    .limit(1);

  const row = rows[0];
  if (!row) return null;
  if (new Date(row.expiresAt).getTime() < Date.now()) {
    await db.delete(sessions).where(eq(sessions.id, row.sessionId));
    return null;
  }
  return {
    id: row.id,
    uid: row.uid,
    email: row.email,
    role: row.role,
    membershipStatus: row.membershipStatus,
    isSuspended: row.isSuspended,
    fullName: row.fullName,
    avatarUrl: row.avatarUrl,
  };
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractTokenFromRequest(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const user = await resolveUserByToken(token);
    if (!user) {
      res.status(401).json({ error: 'Invalid or expired session.' });
      return;
    }
    if (user.isSuspended) {
      res.status(403).json({ error: 'Account suspended. Contact support.' });
      return;
    }
    req.authUser = user;
    req.sessionToken = token;
    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    res.status(500).json({ error: 'Authentication verification failed.' });
  }
}

export function requireSelectedMember(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (!canAccessCommunityFeatures(req.authUser)) {
    res.status(403).json({
      error: 'YOU ARE NOT SELECTED YET.',
      code: 'NOT_SELECTED',
    });
    return;
  }
  next();
}

export function requireModeratorOrAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (!isAdminOrModerator(req.authUser)) {
    res.status(403).json({ error: 'Moderator or Administrator privileges required.' });
    return;
  }
  next();
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  next();
}

export const defaultPrivacySettings: PrivacySettings = {
  showEmail: false,
  showCollege: true,
  showGithub: true,
  showLinkedin: true,
  showActivity: true,
  optOutLearningLeaderboard: false,
  hideViewingHistory: false,
  notifyMessages: true,
  notifyTeams: true,
  notifyProjects: true,
  notifyCommunities: true,
};

// Bounded in-memory fallback rate limiter (used only if DB check transiently fails)
const fallbackRateWindows = new Map<string, { count: number; resetAt: number }>();
const MAX_FALLBACK_ENTRIES = 2000;

function checkFallbackRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  if (fallbackRateWindows.size > MAX_FALLBACK_ENTRIES) {
    for (const [k, v] of fallbackRateWindows.entries()) {
      if (v.resetAt <= now) fallbackRateWindows.delete(k);
    }
    if (fallbackRateWindows.size > MAX_FALLBACK_ENTRIES) {
      fallbackRateWindows.clear();
    }
  }
  const entry = fallbackRateWindows.get(key);
  if (!entry || entry.resetAt <= now) {
    fallbackRateWindows.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}

/**
 * Postgres-backed rate limiter so limits persist across Vercel serverless instances.
 */
export function createRateLimiter(maxRequests: number, windowMs: number) {
  const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const clientIp =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0]?.trim()
        : '') ||
      req.ip ||
      'unknown';
    const rawKey = `${clientIp}:${req.baseUrl}${req.path}`;
    const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex').slice(0, 48);

    try {
      const rows = await db
        .insert(rateLimits)
        .values({
          key: keyHash,
          windowStart: new Date(),
          count: 1,
        })
        .onConflictDoUpdate({
          target: rateLimits.key,
          set: {
            count: sql`CASE WHEN ${rateLimits.windowStart} + (${windowSeconds} * interval '1 second') <= now() THEN 1 ELSE ${rateLimits.count} + 1 END`,
            windowStart: sql`CASE WHEN ${rateLimits.windowStart} + (${windowSeconds} * interval '1 second') <= now() THEN now() ELSE ${rateLimits.windowStart} END`,
          },
        })
        .returning({ count: rateLimits.count });

      if (rows[0] && rows[0].count > maxRequests) {
        res.status(429).json({ error: 'Too many requests. Please slow down briefly.' });
        return;
      }
      next();
    } catch {
      if (!checkFallbackRateLimit(keyHash, maxRequests, windowMs)) {
        res.status(429).json({ error: 'Too many requests. Please slow down briefly.' });
        return;
      }
      next();
    }
  };
}
