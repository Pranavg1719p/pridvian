import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Loader2,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type {
  EngineeringAssessmentStatusResponse,
  EngineeringFormSection,
  UserProfile,
} from '../shared/types';

interface EngineeringAssessmentFormViewProps {
  user: UserProfile;
  onSubmitted: (updatedUser?: UserProfile) => void;
  onGoHome: () => void;
}

interface DetailsState {
  college: string;
  branch: string;
  year: string;
  projectUrl: string;
}

export function EngineeringAssessmentFormView({
  user,
  onSubmitted,
  onGoHome,
}: EngineeringAssessmentFormViewProps) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [formVersion, setFormVersion] = useState('');
  const [formTitle, setFormTitle] = useState('PRIDVIAN Engineering Student Assessment');
  const [formIntro, setFormIntro] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState(45);
  const [instructions, setInstructions] = useState<string[]>([]);
  const [sections, setSections] = useState<EngineeringFormSection[]>([]);

  const [details, setDetails] = useState<DetailsState>({
    college: user.college || '',
    branch: user.course || '',
    year: user.year || '',
    projectUrl: '',
  });
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [declaration, setDeclaration] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState<{
    submittedAt: string;
    membershipStatus: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    apiFetch<EngineeringAssessmentStatusResponse>('/api/engineering-assessment')
      .then((res) => {
        if (!active) return;
        setFormVersion(res.form.version);
        setFormTitle(res.form.title);
        setFormIntro(res.form.intro);
        setEstimatedMinutes(res.form.estimatedMinutes);
        setInstructions(res.form.instructions);
        setSections(res.form.sections);
        if (res.submission) {
          setSubmitted({
            submittedAt: res.submission.submittedAt,
            membershipStatus: res.submission.membershipStatus,
          });
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to load the engineering assessment.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user.userId]);

  const totalQuestions = useMemo(
    () => sections.reduce((sum, section) => sum + section.questions.length, 0),
    [sections]
  );
  const answeredCount = useMemo(
    () =>
      sections.reduce(
        (sum, section) =>
          sum + section.questions.filter((q) => Boolean(answers[q.id])).length,
        0
      ),
    [answers, sections]
  );
  const completion = totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;
  const allAnswered = totalQuestions > 0 && answeredCount === totalQuestions;

  const selectAnswer = (questionId: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    if (!allAnswered) {
      setSubmitError('Please answer every question before submitting.');
      return;
    }
    if (!declaration) {
      setSubmitError('Please confirm the declaration before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{
        ok: boolean;
        submitted: boolean;
        submittedAt: string;
        membershipStatus: string;
      }>('/api/engineering-assessment', {
        method: 'POST',
        body: JSON.stringify({
          details: {
            college: details.college.trim(),
            branch: details.branch.trim(),
            year: details.year.trim(),
            projectUrl: details.projectUrl.trim(),
          },
          answers,
          declaration: true,
        }),
      });
      setSubmitted({
        submittedAt: res.submittedAt,
        membershipStatus: res.membershipStatus,
      });

      // Refresh the authenticated user so auto-selection unlocks the app immediately.
      try {
        const me = await apiFetch<{ user: UserProfile }>('/api/auth/me');
        onSubmitted(me.user);
      } catch {
        onSubmitted();
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit the assessment.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC] placeholder:text-[#786C63] focus:outline-none focus:border-[#F59E08] transition-colors';

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-4xl rounded-2xl p-8 pridvian-glass text-center text-sm text-[#B8ABA0] flex items-center justify-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-[#F59E08]" />
        <span>Loading engineering assessment...</span>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4">
        <div
          role="alert"
          className="p-4 rounded-2xl bg-[#EF4444]/15 border border-[#EF4444]/35 text-sm text-[#FCA5A5] flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{loadError}</span>
        </div>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-4 py-2 rounded-xl bg-[#F59E08] text-[#140D07] text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  if (submitted) {
    const isSelected = submitted.membershipStatus === 'selected' || user.membershipStatus === 'selected';
    return (
      <div className="mx-auto w-full max-w-2xl space-y-5 pb-10">
        <div className="rounded-3xl p-6 sm:p-8 pridvian-glass text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#34D399]/15 border border-[#34D399]/35 flex items-center justify-center text-[#34D399]">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display font-bold text-xl sm:text-2xl text-[#F8FAFC]">
              {isSelected ? 'You are now a Selected Member' : 'Assessment Submitted'}
            </h1>
            <p className="text-sm text-[#B8ABA0] leading-relaxed">
              {isSelected
                ? 'Your engineering assessment has been recorded and your PRIDVIAN Selected Member access is active.'
                : 'Your engineering assessment has been recorded. Only one attempt is allowed. Your account status will be reflected across the platform.'}
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-black/25 border border-white/[0.08] text-xs text-[#D1D5DB]">
            <Clock className="w-3.5 h-3.5 text-[#F59E08]" />
            <span>Submitted: {new Date(submitted.submittedAt).toLocaleString()}</span>
          </div>
          <p className="text-[11px] text-[#8C7F75]">
            Detailed marking and review are restricted to PRIDVIAN administrators.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onGoHome}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#F59E08] to-[#FF7A00] hover:brightness-110 text-[#140D07] font-semibold text-sm"
            >
              Go to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 pb-12">
      <div className="rounded-2xl p-4 sm:p-6 pridvian-glass flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display font-bold text-xl sm:text-2xl text-[#F8FAFC] flex items-center gap-2.5 leading-tight">
            <ClipboardCheck className="w-5 h-5 sm:w-6 sm:h-6 text-[#F59E08] shrink-0" />
            <span>{formTitle}</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#B8ABA0] leading-relaxed">{formIntro}</p>
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#B8ABA0]">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/25 border border-white/[0.07]">
              <Clock className="w-3.5 h-3.5 text-[#F59E08]" />
              About {estimatedMinutes} minutes
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/25 border border-white/[0.07]">
              <FileText className="w-3.5 h-3.5 text-[#F59E08]" />
              {totalQuestions} questions
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/25 border border-white/[0.07]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#F59E08]" />
              Version {formVersion}
            </span>
          </div>
        </div>

        <div className="sm:w-52 shrink-0 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#B8ABA0] font-medium">Answered</span>
            <span className="text-[#F59E08] font-bold tabular-nums">
              {answeredCount}/{totalQuestions}
            </span>
          </div>
          <div className="h-2 rounded-full bg-black/40 border border-white/[0.08] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#F59E08] to-[#FF7A00] transition-all duration-300"
              style={{ width: `${completion}%` }}
            />
          </div>
          <div className="text-[11px] text-[#8C7F75]">One attempt only</div>
        </div>
      </div>

      <div className="rounded-2xl p-4 sm:p-5 bg-[#1C1510]/75 border border-[#F59E08]/25 space-y-2.5">
        <div className="text-xs font-semibold text-[#FBBF24] flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          Instructions
        </div>
        <ul className="space-y-1.5">
          {instructions.map((line, index) => (
            <li key={index} className="text-xs text-[#D1D5DB] leading-relaxed flex gap-2">
              <span className="text-[#F59E08]">•</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </div>

      {submitError && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/35 text-xs sm:text-sm text-[#FCA5A5] flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <section className="rounded-2xl p-4 sm:p-6 pridvian-glass space-y-4">
          <h2 className="font-display font-semibold text-sm sm:text-base text-[#F8FAFC] flex items-center gap-2">
            <UserIcon className="w-4 h-4 text-[#F59E08]" />
            <span>Candidate Details</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="ef-fullname" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                Full Name
              </label>
              <input
                id="ef-fullname"
                type="text"
                value={user.fullName}
                readOnly
                className={`${inputClass} opacity-75 cursor-not-allowed`}
              />
            </div>
            <div>
              <label htmlFor="ef-email" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                Login ID (Email)
              </label>
              <input
                id="ef-email"
                type="email"
                value={user.email}
                readOnly
                className={`${inputClass} opacity-75 cursor-not-allowed`}
              />
            </div>
            <div>
              <label htmlFor="ef-college" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                College / University
              </label>
              <input
                id="ef-college"
                type="text"
                value={details.college}
                onChange={(e) => setDetails((prev) => ({ ...prev, college: e.target.value }))}
                placeholder="e.g. Pune Institute of Technology"
                maxLength={160}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="ef-branch" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                Engineering Branch / Course
              </label>
              <input
                id="ef-branch"
                type="text"
                value={details.branch}
                onChange={(e) => setDetails((prev) => ({ ...prev, branch: e.target.value }))}
                placeholder="e.g. Computer Engineering"
                maxLength={120}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="ef-year" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                Current Year / Semester
              </label>
              <input
                id="ef-year"
                type="text"
                value={details.year}
                onChange={(e) => setDetails((prev) => ({ ...prev, year: e.target.value }))}
                placeholder="e.g. Third Year"
                maxLength={40}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="ef-project" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                Project / GitHub / Portfolio Link <span className="text-[#8C7F75]">(optional)</span>
              </label>
              <input
                id="ef-project"
                type="url"
                value={details.projectUrl}
                onChange={(e) => setDetails((prev) => ({ ...prev, projectUrl: e.target.value }))}
                placeholder="https://github.com/..."
                maxLength={400}
                className={inputClass}
              />
            </div>
          </div>
        </section>

        {sections.map((section, sectionIndex) => (
          <section
            key={section.id}
            className="rounded-2xl p-4 sm:p-6 pridvian-glass space-y-5"
          >
            <div className="space-y-1">
              <h2 className="font-display font-semibold text-sm sm:text-base text-[#F8FAFC]">
                {section.title}
              </h2>
              <p className="text-xs text-[#B8ABA0] leading-relaxed">{section.description}</p>
            </div>

            <div className="space-y-5">
              {section.questions.map((question, questionIndex) => {
                const selected = answers[question.id];
                return (
                  <fieldset
                    key={question.id}
                    className="rounded-xl p-3.5 sm:p-4 bg-black/25 border border-white/[0.07] space-y-3"
                  >
                    <legend className="sr-only">{question.prompt}</legend>
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 inline-flex items-center justify-center w-6 h-6 rounded-lg bg-[#F59E08]/15 border border-[#F59E08]/30 text-[#F59E08] text-[11px] font-bold shrink-0">
                        {sectionIndex + 1}.{questionIndex + 1}
                      </span>
                      <p className="text-sm text-[#F8FAFC] leading-relaxed font-medium">
                        {question.prompt}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {question.options.map((option) => {
                        const active = selected === option.value;
                        return (
                          <label
                            key={option.value}
                            className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-all text-xs leading-relaxed ${
                              active
                                ? 'bg-[#F59E08]/12 border-[#F59E08]/55 text-[#F8FAFC]'
                                : 'bg-[#140F0C]/70 border-white/[0.08] text-[#D1D5DB] hover:border-[#F59E08]/35'
                            }`}
                          >
                            <input
                              type="radio"
                              name={question.id}
                              value={option.value}
                              checked={active}
                              onChange={() => selectAnswer(question.id, option.value)}
                              className="mt-0.5 accent-[#F59E08] shrink-0"
                            />
                            <span>
                              <span className="font-semibold text-[#F59E08] mr-1.5">
                                {option.value}.
                              </span>
                              {option.label}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                );
              })}
            </div>
          </section>
        ))}

        <section className="rounded-2xl p-4 sm:p-6 pridvian-glass space-y-4">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={declaration}
              onChange={(e) => setDeclaration(e.target.checked)}
              className="mt-0.5 accent-[#F59E08] shrink-0"
            />
            <span className="text-xs text-[#D1D5DB] leading-relaxed">
              I confirm that I completed this assessment myself without unauthorized help, that the
              details above are accurate, and that I understand this is a single-attempt assessment
              that may be reviewed by PRIDVIAN administrators.
            </span>
          </label>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1 border-t border-white/[0.07]">
            <div className="text-xs text-[#B8ABA0]">
              {allAnswered ? (
                <span className="text-[#34D399] inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  All {totalQuestions} questions answered
                </span>
              ) : (
                <span>
                  {totalQuestions - answeredCount} question
                  {totalQuestions - answeredCount === 1 ? '' : 's'} remaining
                </span>
              )}
            </div>
            <button
              type="submit"
              disabled={submitting || !allAnswered || !declaration}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#F59E08] to-[#FF7A00] hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed text-[#140D07] font-semibold text-sm transition-all"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Submitting...</span>
                </>
              ) : (
                <>
                  <ClipboardCheck className="w-4 h-4" />
                  <span>Submit Assessment</span>
                </>
              )}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
