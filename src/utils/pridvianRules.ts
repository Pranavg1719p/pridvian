import type { MembershipStatus, UserRole } from '../shared/types';

export interface AccessCheckUser {
  membershipStatus: MembershipStatus;
  role: UserRole;
  isSuspended: boolean;
}

/**
 * Server & client-consistent guard for protected community access.
 * Newly registered users start as 'newcomer' and cannot access protected features
 * until an administrator explicitly grants 'selected' status.
 */
export function canAccessCommunityFeatures(user: AccessCheckUser | null | undefined): boolean {
  if (!user || user.isSuspended) return false;
  if (user.role === 'admin' || user.role === 'moderator') return true;
  return user.membershipStatus === 'selected';
}

export function isAdminOrModerator(user: AccessCheckUser | null | undefined): boolean {
  if (!user || user.isSuspended) return false;
  return user.role === 'admin' || user.role === 'moderator';
}

/**
 * Validates external URLs and blocks dangerous schemes (javascript:, data:, vbscript:).
 */
export function sanitizeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

const ALLOWED_DRIVE_HOSTS = new Set([
  'drive.google.com',
  'docs.google.com',
  'sheets.google.com',
  'slides.google.com',
]);

/**
 * Validates Google Drive / Docs / Sheets / Slides URLs strictly by parsed hostname.
 */
export function validateGoogleDriveUrl(raw: string): { valid: boolean; normalizedUrl?: string; reason?: string } {
  const safe = sanitizeExternalUrl(raw);
  if (!safe) {
    return { valid: false, reason: 'Enter a valid http(s) Google Drive URL.' };
  }
  const parsed = new URL(safe);
  if (!ALLOWED_DRIVE_HOSTS.has(parsed.hostname.toLowerCase())) {
    return {
      valid: false,
      reason: 'URL must belong to drive.google.com or docs/sheets/slides.google.com.',
    };
  }
  return { valid: true, normalizedUrl: parsed.toString() };
}

/**
 * Parses a YouTube playlist URL and extracts its playlist ID (`list` query param).
 */
export function parseYouTubePlaylistUrl(raw: string): {
  valid: boolean;
  playlistId?: string;
  normalizedUrl?: string;
  reason?: string;
} {
  const safe = sanitizeExternalUrl(raw);
  if (!safe) {
    return { valid: false, reason: 'Enter a valid YouTube playlist URL.' };
  }
  const parsed = new URL(safe);
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  if (host !== 'youtube.com' && host !== 'm.youtube.com' && host !== 'youtu.be') {
    return { valid: false, reason: 'URL must be a youtube.com or youtu.be link.' };
  }
  const listId = parsed.searchParams.get('list');
  if (!listId || !/^[A-Za-z0-9_-]{10,64}$/.test(listId)) {
    return { valid: false, reason: 'YouTube URL must include a valid ?list= playlist ID.' };
  }
  return {
    valid: true,
    playlistId: listId,
    normalizedUrl: `https://www.youtube.com/playlist?list=${listId}`,
  };
}

/**
 * Bayesian-weighted community popularity signal for Best Projects leaderboard.
 * Explains community engagement rather than pretending to be an objective technical grade.
 */
export function calculateProjectPopularityScore(params: {
  averageRating: number;
  ratingCount: number;
  feedbackCount: number;
  viewCount: number;
}): number {
  const { averageRating, ratingCount, feedbackCount, viewCount } = params;
  if (ratingCount <= 0 && feedbackCount <= 0 && viewCount <= 0) return 0;
  // Prior weight m = 5 ratings at prior mean C = 3.6
  const m = 5;
  const C = 3.6;
  const bayesian =
    ratingCount > 0 ? (ratingCount * averageRating + m * C) / (ratingCount + m) : C * 0.5;
  const engagementBonus = Math.min(250, ratingCount * 18 + feedbackCount * 22 + Math.floor(viewCount / 40));
  return Math.round(bayesian * 160 + engagementBonus);
}

/**
 * Anti-spam validation for genuine in-app YouTube learning engagement.
 * Rejects automated bursts, background/tab-hidden pings, or unrealistic jump durations.
 */
export function isGenuineLearningEvent(params: {
  eventType: 'playlist_open' | 'video_open' | 'progress_heartbeat' | 'video_completed';
  activeSeconds: number;
  tabVisible: boolean;
  secondsSinceLastPing: number | null;
}): { accepted: boolean; reason?: string } {
  if (!params.tabVisible) {
    return { accepted: false, reason: 'Background playback is not counted as active learning.' };
  }
  if (params.activeSeconds < 0 || params.activeSeconds > 300) {
    return { accepted: false, reason: 'Invalid active duration interval.' };
  }
  if (
    params.eventType === 'progress_heartbeat' &&
    params.secondsSinceLastPing !== null &&
    params.secondsSinceLastPing < 12
  ) {
    return { accepted: false, reason: 'Duplicate rapid progress ping ignored.' };
  }
  if (params.eventType === 'video_completed' && params.activeSeconds < 20) {
    return { accepted: false, reason: 'Minimum active watch time not met for completion.' };
  }
  return { accepted: true };
}

/**
 * Computes compact member count formatting matching the dashboard visual language (e.g., 12.5k).
 */
export function formatCompactCount(count: number): string {
  if (count >= 1000) {
    const val = (count / 1000).toFixed(1);
    return `${val.endsWith('.0') ? val.slice(0, -2) : val}k`;
  }
  return String(count);
}

/**
 * Computes percentage string from obtained and max marks strings when both are valid positive numbers.
 */
export function computeMarksPercentage(obtainedRaw: string, maxRaw: string): string {
  const obtained = Number(obtainedRaw.trim());
  const max = Number(maxRaw.trim());
  if (!Number.isFinite(obtained) || !Number.isFinite(max) || max <= 0 || obtained < 0 || obtained > max) {
    return '';
  }
  return ((obtained / max) * 100).toFixed(2);
}

/**
 * Computes completion percentage (0-100) across the core sections of the Student & Academic Form.
 */
export function computeAcademicFormCompletion(record: {
  phone?: string;
  city?: string;
  tenthBoard?: string;
  tenthPercentage?: string;
  twelfthBoard?: string;
  twelfthPercentage?: string;
  competitiveExams?: Array<{ examName: string; scoreOrPercentile: string }>;
  collegeName?: string;
  degreeBranch?: string;
  careerGoal?: string;
}): number {
  const checks = [
    Boolean(record.phone?.trim()),
    Boolean(record.city?.trim()),
    Boolean(record.tenthBoard?.trim()),
    Boolean(record.tenthPercentage?.trim()),
    Boolean(record.twelfthBoard?.trim()),
    Boolean(record.twelfthPercentage?.trim()),
    Boolean(
      record.competitiveExams &&
        record.competitiveExams.some((e) => e.examName.trim() && e.scoreOrPercentile.trim())
    ),
    Boolean(record.collegeName?.trim()),
    Boolean(record.degreeBranch?.trim()),
    Boolean(record.careerGoal?.trim()),
  ];
  const filled = checks.filter(Boolean).length;
  return Math.round((filled / checks.length) * 100);
}

