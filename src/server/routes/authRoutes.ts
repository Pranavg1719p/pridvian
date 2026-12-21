import crypto from 'node:crypto';
import { Router } from 'express';
import { count, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import { academicDetails, profiles, sessions, supportTickets, users } from '../../db/schema.ts';
import { adminAuth } from '../../lib/firebase-admin.ts';
import {
  asyncHandler,
  clearSessionCookie,
  createRateLimiter,
  createUserSession,
  defaultPrivacySettings,
  extractTokenFromRequest,
  getOrCreateFirebaseUser,
  hashPassword,
  hashSessionToken,
  requireAuth,
  resolveUserByToken,
  setSessionCookie,
  timingSafeEqualStrings,
  verifyPassword,
  type AuthRequest,
} from '../auth.ts';
import { sanitizeExternalUrl } from '../../utils/pridvianRules.ts';
import type {
  AcademicDetailsRecord,
  CompetitiveExamEntry,
  PrivacySettings,
  UserProfile,
} from '../../shared/types.ts';

const router = Router();
const authLimiter = createRateLimiter(30, 60_000);

function parseJsonArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function parsePrivacy(raw: string): PrivacySettings {
  try {
    return { ...defaultPrivacySettings, ...JSON.parse(raw) };
  } catch {
    return defaultPrivacySettings;
  }
}

export async function loadFullProfile(userId: number): Promise<UserProfile | null> {
  const rows = await db
    .select({
      userId: users.id,
      email: users.email,
      role: users.role,
      membershipStatus: users.membershipStatus,
      isSuspended: users.isSuspended,
      isOnline: users.isOnline,
      fullName: profiles.fullName,
      avatarUrl: profiles.avatarUrl,
      college: profiles.college,
      course: profiles.course,
      year: profiles.year,
      bio: profiles.bio,
      skillsJson: profiles.skillsJson,
      interestsJson: profiles.interestsJson,
      githubUrl: profiles.githubUrl,
      linkedinUrl: profiles.linkedinUrl,
      portfolioUrl: profiles.portfolioUrl,
      collaborationStatus: profiles.collaborationStatus,
      privacyJson: profiles.privacyJson,
    })
    .from(users)
    .innerJoin(profiles, eq(users.id, profiles.userId))
    .where(eq(users.id, userId))
    .limit(1);

  const row = rows[0];
  if (!row) return null;

  return {
    userId: row.userId,
    email: row.email,
    role: row.role,
    membershipStatus: row.membershipStatus,
    isSuspended: row.isSuspended,
    isOnline: row.isOnline,
    fullName: row.fullName,
    avatarUrl: row.avatarUrl,
    college: row.college,
    course: row.course,
    year: row.year,
    bio: row.bio,
    skills: parseJsonArray(row.skillsJson),
    interests: parseJsonArray(row.interestsJson),
    githubUrl: row.githubUrl,
    linkedinUrl: row.linkedinUrl,
    portfolioUrl: row.portfolioUrl,
    collaborationStatus: row.collaborationStatus,
    privacy: parsePrivacy(row.privacyJson),
  };
}

router.get('/session', async (req, res) => {
  try {
    const token = extractTokenFromRequest(req);
    if (!token) {
      res.json({ user: null });
      return;
    }
    const authUser = await resolveUserByToken(token);
    if (!authUser || authUser.isSuspended) {
      res.json({ user: null });
      return;
    }
    const profile = await loadFullProfile(authUser.id);
    res.json({ user: profile ?? null });
  } catch {
    res.json({ user: null });
  }
});

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  const profile = await loadFullProfile(req.authUser!.id);
  if (!profile) {
    res.status(404).json({ error: 'Profile not found.' });
    return;
  }
  res.json({ user: profile });
});

const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(128),
  college: z.string().trim().max(120).optional().default(''),
  course: z.string().trim().max(120).optional().default(''),
  year: z.string().trim().max(40).optional().default(''),
});

router.post('/register', authLimiter, async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all required fields (password min 8 characters).' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing.length > 0) {
    res.status(409).json({
      error: 'An account with this email already exists. Please sign in instead.',
      code: 'ACCOUNT_EXISTS',
    });
    return;
  }

  const now = new Date().toISOString();
  const passwordHash = await hashPassword(parsed.data.password);

  // Newly registered accounts strictly begin as 'newcomer' with 'student' role
  const [created] = await db
    .insert(users)
    .values({
      uid: `local:${crypto.randomUUID()}`,
      email,
      passwordHash,
      role: 'student',
      membershipStatus: 'newcomer',
      isSuspended: false,
      isOnline: true,
      lastSeenAt: now,
      createdAt: now,
    })
    .returning();

  await db.insert(profiles).values({
    userId: created.id,
    fullName: parsed.data.fullName,
    avatarUrl: `/api/avatar/${encodeURIComponent(parsed.data.fullName)}?bg=3A2616`,
    college: parsed.data.college,
    course: parsed.data.course,
    year: parsed.data.year,
    bio: '',
    skillsJson: JSON.stringify([]),
    interestsJson: JSON.stringify([]),
    githubUrl: '',
    linkedinUrl: '',
    portfolioUrl: '',
    collaborationStatus: 'Open to Collaborate',
    privacyJson: JSON.stringify(defaultPrivacySettings),
    updatedAt: now,
  });

  const { token } = await createUserSession(created.id);
  setSessionCookie(req, res, token);
  const profile = await loadFullProfile(created.id);
  res.status(201).json({ token, user: profile });
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

router.post('/login', authLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Enter a valid email and password.' });
    return;
  }
  const email = parsed.data.email.toLowerCase();
  const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  const user = rows[0];
  if (!user) {
    res.status(404).json({
      error: 'No account found with this email. Please create an account first.',
      code: 'ACCOUNT_NOT_FOUND',
    });
    return;
  }
  if (!user.passwordHash) {
    res.status(409).json({
      error:
        'This account was created with Google Sign-In. Please use “Continue with Google”, or register with a password using a different email.',
      code: 'USE_GOOGLE_SIGN_IN',
    });
    return;
  }
  if (!(await verifyPassword(parsed.data.password, user.passwordHash))) {
    res.status(401).json({
      error: 'Incorrect password. Please check your password and try again.',
      code: 'INVALID_PASSWORD',
    });
    return;
  }
  if (user.isSuspended) {
    res.status(403).json({ error: 'This account has been suspended. Please contact support.' });
    return;
  }

  await db
    .update(users)
    .set({ isOnline: true, lastSeenAt: new Date().toISOString() })
    .where(eq(users.id, user.id));

  const { token } = await createUserSession(user.id);
  setSessionCookie(req, res, token);
  const profile = await loadFullProfile(user.id);
  res.json({ token, user: profile });
});

// Firebase Google Sign-In verification & PostgreSQL user sync
router.post('/google', authLimiter, async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    const headerToken =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice('Bearer '.length).trim()
        : '';
    const bodyToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    const idToken = headerToken || bodyToken;

    if (!idToken) {
      res.status(401).json({ error: 'Missing Google sign-in token.' });
      return;
    }

    const decoded = await adminAuth.verifyIdToken(idToken);
    const { user: authUser, isNew } = await getOrCreateFirebaseUser(decoded);

    if (authUser.isSuspended) {
      res.status(403).json({ error: 'This account has been suspended. Please contact support.' });
      return;
    }

    const { token } = await createUserSession(authUser.id);
    setSessionCookie(req, res, token);
    const profile = await loadFullProfile(authUser.id);
    res.json({ token, user: profile, isNewRegistration: isNew });
  } catch (error) {
    console.error('Google Sign-In verification failed:', error);
    const message = error instanceof Error ? error.message : '';
    if (message.includes('project ID is not configured')) {
      res.status(503).json({
        error: 'Google Sign-In is not configured on the server yet. Please use email and password sign-in.',
        code: 'GOOGLE_NOT_CONFIGURED',
      });
      return;
    }
    res.status(401).json({
      error: 'Google sign-in could not be verified. Please try again, or sign in with email and password.',
      code: 'GOOGLE_VERIFICATION_FAILED',
    });
  }
});

// Preview mode helper: disabled in production unless explicitly enabled via env var
router.post('/demo-preview', authLimiter, asyncHandler(async (req, res) => {
  const enabled =
    process.env.ENABLE_DEMO_PREVIEW === 'true' && process.env.NODE_ENV !== 'production';
  if (!enabled) {
    res.status(403).json({ error: 'Demo preview sign-in is disabled. Please sign in or register.' });
    return;
  }
  const mode = req.body?.mode === 'newcomer' ? 'newcomer' : 'selected';
  const email = mode === 'newcomer' ? 'riya.newcomer@pridvian.edu' : 'pranav@pridvian.edu';
  const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
  const user = rows[0];
  if (!user || user.role === 'admin' || user.role === 'moderator') {
    res.status(404).json({ error: 'Preview profile unavailable.' });
    return;
  }
  const { token } = await createUserSession(user.id);
  setSessionCookie(req, res, token);
  const profile = await loadFullProfile(user.id);
  res.json({ token, user: profile });
}));

router.get('/admin-bootstrap-status', asyncHandler(async (_req, res) => {
  const [{ value }] = await db
    .select({ value: count() })
    .from(users)
    .where(eq(users.role, 'admin'));
  const claimEnabled = Boolean(process.env.ADMIN_PASSCODE?.trim());
  res.json({ hasAdmin: value > 0, claimEnabled: value === 0 && claimEnabled });
}));

const claimAdminSchema = z.object({
  email: z.string().trim().email().max(120),
  fullName: z.string().trim().min(2).max(80),
  password: z.string().min(12).max(128),
  setupPasscode: z.string().min(1).max(256),
});

router.post('/claim-admin', authLimiter, asyncHandler(async (req, res) => {
  const configuredPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
  if (!configuredPasscode) {
    res.status(403).json({
      error: 'Admin setup is locked. Configure ADMIN_PASSCODE in server environment variables first.',
    });
    return;
  }

  const [{ value: adminCount }] = await db
    .select({ value: count() })
    .from(users)
    .where(eq(users.role, 'admin'));

  if (adminCount > 0) {
    res.status(403).json({ error: 'Administrator account has already been configured.' });
    return;
  }

  const parsed = claimAdminSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Valid name, email, setup passcode, and strong password (12+ chars) are required.',
    });
    return;
  }

  if (!timingSafeEqualStrings(parsed.data.setupPasscode.trim(), configuredPasscode)) {
    res.status(403).json({ error: 'Invalid administrator setup passcode.' });
    return;
  }

  const email = parsed.data.email.toLowerCase();
  const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing.length > 0) {
    res.status(409).json({ error: 'Use a dedicated administrator email not already registered.' });
    return;
  }

  const now = new Date().toISOString();
  const passwordHash = await hashPassword(parsed.data.password);

  const [adminUser] = await db
    .insert(users)
    .values({
      uid: `local:${crypto.randomUUID()}`,
      email,
      passwordHash,
      role: 'admin',
      membershipStatus: 'selected',
      isSuspended: false,
      isOnline: true,
      lastSeenAt: now,
      createdAt: now,
    })
    .returning();

  await db.insert(profiles).values({
    userId: adminUser.id,
    fullName: parsed.data.fullName,
    avatarUrl: `/api/avatar/${encodeURIComponent(parsed.data.fullName)}?bg=3A2616`,
    college: 'PRIDVIAN Governance',
    course: 'Platform Administration',
    year: 'Admin',
    bio: 'Platform administrator overseeing member selection and community trust.',
    skillsJson: JSON.stringify(['Governance', 'Community Trust']),
    interestsJson: JSON.stringify(['Student Collaboration']),
    githubUrl: '',
    linkedinUrl: '',
    portfolioUrl: '',
    collaborationStatus: 'Platform Admin',
    privacyJson: JSON.stringify(defaultPrivacySettings),
    updatedAt: now,
  });

  const { token } = await createUserSession(adminUser.id);
  setSessionCookie(req, res, token);
  const profile = await loadFullProfile(adminUser.id);
  res.status(201).json({ token, user: profile });
}));

router.post('/logout', requireAuth, async (req: AuthRequest, res) => {
  if (req.sessionToken) {
    await db.delete(sessions).where(eq(sessions.tokenHash, hashSessionToken(req.sessionToken)));
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

// Profile & Account Settings — explicitly accessible to Newcomers as well as Selected Members
const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  college: z.string().trim().max(120).optional().default(''),
  course: z.string().trim().max(120).optional().default(''),
  year: z.string().trim().max(40).optional().default(''),
  bio: z.string().trim().max(600).optional().default(''),
  skills: z.array(z.string().trim().min(1).max(40)).max(20).optional().default([]),
  interests: z.array(z.string().trim().min(1).max(40)).max(20).optional().default([]),
  githubUrl: z.string().trim().max(240).optional().default(''),
  linkedinUrl: z.string().trim().max(240).optional().default(''),
  portfolioUrl: z.string().trim().max(240).optional().default(''),
  collaborationStatus: z.string().trim().max(80).optional().default('Open to Collaborate'),
});

router.patch('/profile', requireAuth, async (req: AuthRequest, res) => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile fields provided.' });
    return;
  }
  const d = parsed.data;
  const cleanGithub = d.githubUrl ? sanitizeExternalUrl(d.githubUrl) : '';
  const cleanLinkedin = d.linkedinUrl ? sanitizeExternalUrl(d.linkedinUrl) : '';
  const cleanPortfolio = d.portfolioUrl ? sanitizeExternalUrl(d.portfolioUrl) : '';

  if ((d.githubUrl && !cleanGithub) || (d.linkedinUrl && !cleanLinkedin) || (d.portfolioUrl && !cleanPortfolio)) {
    res.status(400).json({ error: 'Social/portfolio links must be valid http(s) URLs.' });
    return;
  }

  await db
    .update(profiles)
    .set({
      fullName: d.fullName,
      college: d.college,
      course: d.course,
      year: d.year,
      bio: d.bio,
      skillsJson: JSON.stringify(d.skills),
      interestsJson: JSON.stringify(d.interests),
      githubUrl: cleanGithub || '',
      linkedinUrl: cleanLinkedin || '',
      portfolioUrl: cleanPortfolio || '',
      collaborationStatus: d.collaborationStatus,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(profiles.userId, req.authUser!.id));

  const profile = await loadFullProfile(req.authUser!.id);
  res.json({ user: profile });
});

router.patch('/settings/privacy', requireAuth, async (req: AuthRequest, res) => {
  const current = await loadFullProfile(req.authUser!.id);
  if (!current) {
    res.status(404).json({ error: 'Profile not found.' });
    return;
  }
  const merged: PrivacySettings = {
    ...current.privacy,
    showEmail: Boolean(req.body?.showEmail ?? current.privacy.showEmail),
    showCollege: Boolean(req.body?.showCollege ?? current.privacy.showCollege),
    showGithub: Boolean(req.body?.showGithub ?? current.privacy.showGithub),
    showLinkedin: Boolean(req.body?.showLinkedin ?? current.privacy.showLinkedin),
    showActivity: Boolean(req.body?.showActivity ?? current.privacy.showActivity),
    optOutLearningLeaderboard: Boolean(
      req.body?.optOutLearningLeaderboard ?? current.privacy.optOutLearningLeaderboard
    ),
    hideViewingHistory: Boolean(req.body?.hideViewingHistory ?? current.privacy.hideViewingHistory),
    notifyMessages: Boolean(req.body?.notifyMessages ?? current.privacy.notifyMessages),
    notifyTeams: Boolean(req.body?.notifyTeams ?? current.privacy.notifyTeams),
    notifyProjects: Boolean(req.body?.notifyProjects ?? current.privacy.notifyProjects),
    notifyCommunities: Boolean(req.body?.notifyCommunities ?? current.privacy.notifyCommunities),
  };

  await db
    .update(profiles)
    .set({
      privacyJson: JSON.stringify(merged),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(profiles.userId, req.authUser!.id));

  res.json({ privacy: merged });
});

const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});

router.post('/settings/password', requireAuth, authLimiter, asyncHandler(async (req: AuthRequest, res) => {
  const parsed = passwordChangeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
    return;
  }
  const { currentPassword, newPassword } = parsed.data;
  const [user] = await db.select().from(users).where(eq(users.id, req.authUser!.id)).limit(1);
  if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }
  const passwordHash = await hashPassword(newPassword);
  await db.update(users).set({ passwordHash }).where(eq(users.id, user.id));
  // Revoke other active sessions after password change
  await db.delete(sessions).where(eq(sessions.userId, user.id));
  const { token } = await createUserSession(user.id);
  setSessionCookie(req, res, token);
  res.json({ ok: true, token });
}));

router.get('/support', requireAuth, async (req: AuthRequest, res) => {
  const tickets = await db
    .select()
    .from(supportTickets)
    .where(eq(supportTickets.userId, req.authUser!.id))
    .orderBy(desc(supportTickets.createdAt));
  res.json({ tickets });
});

router.post('/support', requireAuth, async (req: AuthRequest, res) => {
  const subject = String(req.body?.subject || '').trim();
  const message = String(req.body?.message || '').trim();
  if (subject.length < 3 || message.length < 8) {
    res.status(400).json({ error: 'Provide a clear subject and description (min 8 characters).' });
    return;
  }
  const [ticket] = await db
    .insert(supportTickets)
    .values({
      userId: req.authUser!.id,
      subject: subject.slice(0, 120),
      message: message.slice(0, 1500),
      status: 'open',
      createdAt: new Date().toISOString(),
    })
    .returning();
  res.status(201).json({ ticket });
});

// ---------------- STUDENT & ACADEMIC DETAILS FORM ----------------

function parseExamsJson(raw: string): CompetitiveExamEntry[] {
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      examName: String(item?.examName || ''),
      scoreOrPercentile: String(item?.scoreOrPercentile || ''),
      rank: String(item?.rank || ''),
      year: String(item?.year || ''),
      rollOrAppNo: String(item?.rollOrAppNo || ''),
    }));
  } catch {
    return [];
  }
}

export async function loadAcademicDetails(userId: number): Promise<AcademicDetailsRecord> {
  const [row] = await db
    .select()
    .from(academicDetails)
    .where(eq(academicDetails.userId, userId))
    .limit(1);

  if (!row) {
    const [p] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
    return {
      userId,
      phone: '',
      dateOfBirth: '',
      gender: '',
      city: '',
      state: '',
      address: '',
      tenthBoard: '',
      tenthSchool: '',
      tenthPassingYear: '',
      tenthMarksObtained: '',
      tenthMaxMarks: '',
      tenthPercentage: '',
      twelfthBoard: '',
      twelfthStream: '',
      twelfthSchool: '',
      twelfthPassingYear: '',
      twelfthMarksObtained: '',
      twelfthMaxMarks: '',
      twelfthPercentage: '',
      competitiveExams: [],
      collegeName: p?.college || '',
      degreeBranch: p?.course || '',
      currentYearSem: p?.year || '',
      currentCgpa: '',
      collegeRollNo: '',
      expectedGradYear: '',
      achievements: '',
      certifications: '',
      resumeDriveUrl: '',
      careerGoal: '',
      updatedAt: '',
    };
  }

  return {
    userId: row.userId,
    phone: row.phone,
    dateOfBirth: row.dateOfBirth,
    gender: row.gender,
    city: row.city,
    state: row.state,
    address: row.address,
    tenthBoard: row.tenthBoard,
    tenthSchool: row.tenthSchool,
    tenthPassingYear: row.tenthPassingYear,
    tenthMarksObtained: row.tenthMarksObtained,
    tenthMaxMarks: row.tenthMaxMarks,
    tenthPercentage: row.tenthPercentage,
    twelfthBoard: row.twelfthBoard,
    twelfthStream: row.twelfthStream,
    twelfthSchool: row.twelfthSchool,
    twelfthPassingYear: row.twelfthPassingYear,
    twelfthMarksObtained: row.twelfthMarksObtained,
    twelfthMaxMarks: row.twelfthMaxMarks,
    twelfthPercentage: row.twelfthPercentage,
    competitiveExams: parseExamsJson(row.competitiveExamsJson),
    collegeName: row.collegeName,
    degreeBranch: row.degreeBranch,
    currentYearSem: row.currentYearSem,
    currentCgpa: row.currentCgpa,
    collegeRollNo: row.collegeRollNo,
    expectedGradYear: row.expectedGradYear,
    achievements: row.achievements,
    certifications: row.certifications,
    resumeDriveUrl: row.resumeDriveUrl,
    careerGoal: row.careerGoal,
    updatedAt: row.updatedAt,
  };
}

const competitiveExamSchema = z.object({
  examName: z.string().trim().max(80),
  scoreOrPercentile: z.string().trim().max(60),
  rank: z.string().trim().max(40).optional().default(''),
  year: z.string().trim().max(16).optional().default(''),
  rollOrAppNo: z.string().trim().max(60).optional().default(''),
});

const academicDetailsSchema = z.object({
  phone: z.string().trim().max(30).optional().default(''),
  dateOfBirth: z.string().trim().max(24).optional().default(''),
  gender: z.string().trim().max(30).optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
  state: z.string().trim().max(80).optional().default(''),
  address: z.string().trim().max(300).optional().default(''),
  tenthBoard: z.string().trim().max(80).optional().default(''),
  tenthSchool: z.string().trim().max(160).optional().default(''),
  tenthPassingYear: z.string().trim().max(16).optional().default(''),
  tenthMarksObtained: z.string().trim().max(24).optional().default(''),
  tenthMaxMarks: z.string().trim().max(24).optional().default(''),
  tenthPercentage: z.string().trim().max(24).optional().default(''),
  twelfthBoard: z.string().trim().max(80).optional().default(''),
  twelfthStream: z.string().trim().max(80).optional().default(''),
  twelfthSchool: z.string().trim().max(160).optional().default(''),
  twelfthPassingYear: z.string().trim().max(16).optional().default(''),
  twelfthMarksObtained: z.string().trim().max(24).optional().default(''),
  twelfthMaxMarks: z.string().trim().max(24).optional().default(''),
  twelfthPercentage: z.string().trim().max(24).optional().default(''),
  competitiveExams: z.array(competitiveExamSchema).max(20).optional().default([]),
  collegeName: z.string().trim().max(160).optional().default(''),
  degreeBranch: z.string().trim().max(120).optional().default(''),
  currentYearSem: z.string().trim().max(40).optional().default(''),
  currentCgpa: z.string().trim().max(24).optional().default(''),
  collegeRollNo: z.string().trim().max(60).optional().default(''),
  expectedGradYear: z.string().trim().max(16).optional().default(''),
  achievements: z.string().trim().max(1500).optional().default(''),
  certifications: z.string().trim().max(1500).optional().default(''),
  resumeDriveUrl: z.string().trim().max(400).optional().default(''),
  careerGoal: z.string().trim().max(600).optional().default(''),
});

router.get('/academic-details', requireAuth, async (req: AuthRequest, res) => {
  const details = await loadAcademicDetails(req.authUser!.id);
  res.json({ academicDetails: details });
});

router.put('/academic-details', requireAuth, async (req: AuthRequest, res) => {
  const parsed = academicDetailsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please check the entered academic and personal details.' });
    return;
  }

  const d = parsed.data;
  const cleanResume = d.resumeDriveUrl ? sanitizeExternalUrl(d.resumeDriveUrl) : '';
  if (d.resumeDriveUrl && !cleanResume) {
    res.status(400).json({ error: 'Resume / Portfolio link must be a valid http(s) URL.' });
    return;
  }

  const filteredExams = d.competitiveExams.filter(
    (ex) => ex.examName.trim().length > 0 || ex.scoreOrPercentile.trim().length > 0
  );
  const now = new Date().toISOString();

  await db
    .insert(academicDetails)
    .values({
      userId: req.authUser!.id,
      phone: d.phone,
      dateOfBirth: d.dateOfBirth,
      gender: d.gender,
      city: d.city,
      state: d.state,
      address: d.address,
      tenthBoard: d.tenthBoard,
      tenthSchool: d.tenthSchool,
      tenthPassingYear: d.tenthPassingYear,
      tenthMarksObtained: d.tenthMarksObtained,
      tenthMaxMarks: d.tenthMaxMarks,
      tenthPercentage: d.tenthPercentage,
      twelfthBoard: d.twelfthBoard,
      twelfthStream: d.twelfthStream,
      twelfthSchool: d.twelfthSchool,
      twelfthPassingYear: d.twelfthPassingYear,
      twelfthMarksObtained: d.twelfthMarksObtained,
      twelfthMaxMarks: d.twelfthMaxMarks,
      twelfthPercentage: d.twelfthPercentage,
      competitiveExamsJson: JSON.stringify(filteredExams),
      collegeName: d.collegeName,
      degreeBranch: d.degreeBranch,
      currentYearSem: d.currentYearSem,
      currentCgpa: d.currentCgpa,
      collegeRollNo: d.collegeRollNo,
      expectedGradYear: d.expectedGradYear,
      achievements: d.achievements,
      certifications: d.certifications,
      resumeDriveUrl: cleanResume || '',
      careerGoal: d.careerGoal,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: academicDetails.userId,
      set: {
        phone: d.phone,
        dateOfBirth: d.dateOfBirth,
        gender: d.gender,
        city: d.city,
        state: d.state,
        address: d.address,
        tenthBoard: d.tenthBoard,
        tenthSchool: d.tenthSchool,
        tenthPassingYear: d.tenthPassingYear,
        tenthMarksObtained: d.tenthMarksObtained,
        tenthMaxMarks: d.tenthMaxMarks,
        tenthPercentage: d.tenthPercentage,
        twelfthBoard: d.twelfthBoard,
        twelfthStream: d.twelfthStream,
        twelfthSchool: d.twelfthSchool,
        twelfthPassingYear: d.twelfthPassingYear,
        twelfthMarksObtained: d.twelfthMarksObtained,
        twelfthMaxMarks: d.twelfthMaxMarks,
        twelfthPercentage: d.twelfthPercentage,
        competitiveExamsJson: JSON.stringify(filteredExams),
        collegeName: d.collegeName,
        degreeBranch: d.degreeBranch,
        currentYearSem: d.currentYearSem,
        currentCgpa: d.currentCgpa,
        collegeRollNo: d.collegeRollNo,
        expectedGradYear: d.expectedGradYear,
        achievements: d.achievements,
        certifications: d.certifications,
        resumeDriveUrl: cleanResume || '',
        careerGoal: d.careerGoal,
        updatedAt: now,
      },
    });

  // Sync key college/course fields back onto student profile if provided
  if (d.collegeName || d.degreeBranch || d.currentYearSem) {
    const [existingProf] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.userId, req.authUser!.id))
      .limit(1);
    if (existingProf) {
      await db
        .update(profiles)
        .set({
          college: d.collegeName || existingProf.college,
          course: d.degreeBranch || existingProf.course,
          year: d.currentYearSem || existingProf.year,
          updatedAt: now,
        })
        .where(eq(profiles.userId, req.authUser!.id));
    }
  }

  const saved = await loadAcademicDetails(req.authUser!.id);
  const profile = await loadFullProfile(req.authUser!.id);
  res.json({ academicDetails: saved, user: profile });
});

export default router;
