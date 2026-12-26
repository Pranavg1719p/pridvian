import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../db/index.ts';
import { engineeringAssessments, notifications, users } from '../../db/schema.ts';
import {
  asyncHandler,
  createUserRateLimiter,
  requireAuth,
  type AuthRequest,
} from '../auth.ts';
import { sanitizeExternalUrl } from '../../utils/pridvianRules.ts';
import {
  ENGINEERING_ASSESSMENT_VERSION,
  ENGINEERING_AUTO_SELECT_THRESHOLD,
  getAllQuestionIds,
  getPublicEngineeringForm,
  getQuestionById,
  scoreEngineeringAssessment,
} from '../engineeringAssessment.ts';

const router = Router();
const formLimiter = createUserRateLimiter(60, 60_000);
const submitLimiter = createUserRateLimiter(5, 10 * 60_000);

const detailsSchema = z.object({
  college: z.string().trim().max(160).optional().default(''),
  branch: z.string().trim().max(120).optional().default(''),
  year: z.string().trim().max(40).optional().default(''),
  projectUrl: z.string().trim().max(400).optional().default(''),
});

const submissionSchema = z.object({
  details: detailsSchema,
  answers: z.record(z.string(), z.string()),
  declaration: z.literal(true),
});

function parseJsonSafe<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

router.get('/', requireAuth, formLimiter, asyncHandler(async (req: AuthRequest, res) => {
  const userId = req.authUser!.id;
  const [existing] = await db
    .select({
      id: engineeringAssessments.id,
      submittedAt: engineeringAssessments.submittedAt,
      assessmentVersion: engineeringAssessments.assessmentVersion,
    })
    .from(engineeringAssessments)
    .where(eq(engineeringAssessments.userId, userId))
    .limit(1);

  res.json({
    form: getPublicEngineeringForm(),
    submission: existing
      ? {
          submitted: true,
          submittedAt: existing.submittedAt,
          assessmentVersion: existing.assessmentVersion,
          membershipStatus: req.authUser!.membershipStatus,
        }
      : null,
  });
}));

router.post('/', requireAuth, submitLimiter, asyncHandler(async (req: AuthRequest, res) => {
  const parsed = submissionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Please complete all questions and accept the declaration before submitting.',
    });
    return;
  }

  const userId = req.authUser!.id;
  const { details, answers } = parsed.data;

  const projectUrl = details.projectUrl.trim();
  if (projectUrl && !sanitizeExternalUrl(projectUrl)) {
    res.status(400).json({ error: 'Project/GitHub link must be a valid http(s) URL.' });
    return;
  }

  const questionIds = getAllQuestionIds();
  const normalizedAnswers: Record<string, string> = {};
  const invalidQuestionIds: string[] = [];

  for (const questionId of questionIds) {
    const rawValue = answers[questionId];
    const question = getQuestionById(questionId);
    if (
      !question ||
      typeof rawValue !== 'string' ||
      !question.options.some((option) => option.value === rawValue)
    ) {
      invalidQuestionIds.push(questionId);
      continue;
    }
    normalizedAnswers[questionId] = rawValue;
  }

  if (invalidQuestionIds.length > 0) {
    res.status(400).json({
      error: 'Some questions are unanswered or have an invalid option. Please review and resubmit.',
    });
    return;
  }

  const [existing] = await db
    .select({ id: engineeringAssessments.id })
    .from(engineeringAssessments)
    .where(eq(engineeringAssessments.userId, userId))
    .limit(1);
  if (existing) {
    res.status(409).json({ error: 'You have already submitted this assessment. Only one attempt is allowed.' });
    return;
  }

  const result = scoreEngineeringAssessment(normalizedAnswers);
  const now = new Date().toISOString();

  try {
    const outcome = await db.transaction(async (tx) => {
      const [currentUser] = await tx
        .select({
          membershipStatus: users.membershipStatus,
          isSuspended: users.isSuspended,
        })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      const shouldAutoSelect =
        result.passed &&
        currentUser?.membershipStatus === 'newcomer' &&
        !currentUser.isSuspended;

      const nextMembershipStatus = shouldAutoSelect
        ? 'selected'
        : currentUser?.membershipStatus || req.authUser!.membershipStatus;

      await tx.insert(engineeringAssessments).values({
        userId,
        responsesJson: JSON.stringify(normalizedAnswers),
        gradingJson: JSON.stringify(result.grading),
        sectionScoresJson: JSON.stringify(result.sectionScores),
        detailsJson: JSON.stringify({
          college: details.college.trim(),
          branch: details.branch.trim(),
          year: details.year.trim(),
          projectUrl,
        }),
        score: result.score,
        passed: result.passed,
        autoSelected: shouldAutoSelect,
        assessmentVersion: ENGINEERING_ASSESSMENT_VERSION,
        submittedAt: now,
      });

      if (shouldAutoSelect) {
        await tx
          .update(users)
          .set({ membershipStatus: 'selected' })
          .where(eq(users.id, userId));

        await tx.insert(notifications).values({
          userId,
          type: 'membership',
          title: 'You are now a PRIDVIAN Selected Member',
          body: 'Your engineering assessment has been submitted and your Selected Member access is now active.',
          linkTab: 'home',
          isRead: false,
          createdAt: now,
        });
      }

      return { nextMembershipStatus, shouldAutoSelect };
    });

    // Intentionally omit score, pass/fail and answer key from the candidate response.
    res.status(201).json({
      ok: true,
      submitted: true,
      submittedAt: now,
      membershipStatus: outcome.nextMembershipStatus,
      selected: outcome.nextMembershipStatus === 'selected',
    });
  } catch (err) {
    const code = typeof err === 'object' && err && 'code' in err ? String((err as { code?: unknown }).code) : '';
    if (code === '23505') {
      res.status(409).json({ error: 'You have already submitted this assessment. Only one attempt is allowed.' });
      return;
    }
    throw err;
  }
}));

export default router;
