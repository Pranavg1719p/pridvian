/**
 * PRIDVIAN AI-Era Engineering Student Assessment — question bank and server-side scoring.
 *
 * DESIGN: 80% AI-era engineering capability (4 sections × 20%) + 20% old-school
 * engineering fundamentals (1 section × 20%). 30 objective questions, 100 points.
 *
 * SECURITY: Correct answers, explanations, section weights and the auto-selection
 * threshold live only on the server. The candidate-facing API strips them out.
 *
 * STATUS: Provisional pilot instrument (engineering-v1.0). The threshold and item
 * keys are not yet validated on Pridvian's candidate population. Scores must be
 * reviewed in the admin dashboard before being treated as high-stakes decisions.
 */

export const ENGINEERING_ASSESSMENT_VERSION = 'engineering-v1.0';
export const ENGINEERING_AUTO_SELECT_THRESHOLD = 70;
export const ENGINEERING_AI_ERA_WEIGHT = 80;
export const ENGINEERING_FUNDAMENTALS_WEIGHT = 20;

export interface EngineeringOption {
  value: string;
  label: string;
}

export interface EngineeringQuestion {
  id: string;
  prompt: string;
  options: EngineeringOption[];
  correctValue: string;
  explanation: string;
}

export interface EngineeringSection {
  id: string;
  title: string;
  description: string;
  /** Which macro-track this section belongs to: 80% AI-era, 20% fundamentals. */
  track: 'ai_era' | 'fundamentals';
  /** Contribution to the 100-point composite (provisional). */
  weight: number;
  questions: EngineeringQuestion[];
}

const opt = (a: string, b: string, c: string, d: string): EngineeringOption[] => [
  { value: 'A', label: a },
  { value: 'B', label: b },
  { value: 'C', label: c },
  { value: 'D', label: d },
];

export const ENGINEERING_SECTIONS: EngineeringSection[] = [
  {
    id: 'ai_problem_solving',
    title: 'Section 1 — AI-Assisted Problem Solving & Prompting',
    description:
      'Use AI tools deliberately: frame problems, write useful prompts and check reasoning instead of accepting the first answer.',
    track: 'ai_era',
    weight: 20,
    questions: [
      {
        id: 'eng_q01',
        prompt:
          'You want a generative AI assistant to help debug a failing Python script. Which prompt is most likely to produce a useful first response?',
        options: opt(
          '“Fix my code.”',
          'Paste the code, the exact error, expected vs actual behaviour and what you already tried; ask for hypotheses before a rewrite',
          'Ask “are you sure?” without sharing any context',
          'Ask it to write a completely new unrelated project'
        ),
        correctValue: 'B',
        explanation:
          'Specific context (code, error, expected result, prior attempts) lets the model reason about the actual failure instead of guessing.',
      },
      {
        id: 'eng_q02',
        prompt:
          'You want an AI assistant to help you understand a difficult engineering concept. Which approach is most effective for learning?',
        options: opt(
          'Ask for the final answer only and memorise it',
          'Ask for a step-by-step explanation, then solve a similar problem yourself and compare your reasoning',
          'Ask it to write your assignment and submit it unchanged',
          'Assume every explanation is correct because it is detailed'
        ),
        correctValue: 'B',
        explanation:
          'Explanation plus self-testing and comparison builds understanding and exposes gaps; passive copying does not.',
      },
      {
        id: 'eng_q03',
        prompt:
          'An AI coding assistant suggests a library function that does not exist in the version installed on your machine. What is the best next step?',
        options: opt(
          'Paste it into the project anyway and hope it runs',
          'Check the official documentation for your version and test it in a small reproducible example before using it',
          'Trust the suggestion because it sounds confident',
          'Reinstall Python and all packages repeatedly'
        ),
        correctValue: 'B',
        explanation:
          'AI suggestions can be outdated or hallucinated. Verify against version-specific documentation and a small test.',
      },
      {
        id: 'eng_q04',
        prompt:
          'You have a broad engineering project idea. What is the best use of AI in the first hour?',
        options: opt(
          'Ask AI to generate the final project report immediately',
          'Use AI to brainstorm sub-problems and constraints, then independently test the most uncertain assumptions',
          'Let AI choose the project with no user input',
          'Skip defining the problem so you can start coding faster'
        ),
        correctValue: 'B',
        explanation:
          'AI is useful for expanding the option space; evidence about the real problem and constraints still comes from testing.',
      },
      {
        id: 'eng_q05',
        prompt:
          'Which prompt is best for getting a reliable comparison of two engineering approaches?',
        options: opt(
          '“Which is better, Approach A or Approach B?”',
          '“Compare A and B for a small campus app on cost, latency, maintainability and team skill; state assumptions, support claims with evidence and say what would change your recommendation.”',
          '“Tell me Approach A is better.”',
          '“Write 1,000 words about technology.”'
        ),
        correctValue: 'B',
        explanation:
          'Clear criteria, context, evidence requirements and conditions for changing the recommendation reduce vague or biased answers.',
      },
      {
        id: 'eng_q06',
        prompt:
          'While solving a numerical problem, an AI gives an answer that seems off by a factor of 10. What should you do first?',
        options: opt(
          'Accept it because the formatting looks professional',
          'Independently check units, order of magnitude and intermediate steps, and ask the AI to show its calculation',
          'Change the question until the answer looks right',
          'Submit it without checking because AI is usually accurate'
        ),
        correctValue: 'B',
        explanation:
          'Dimensional and order-of-magnitude checks catch many AI arithmetic errors before they propagate.',
      },
    ],
  },
  {
    id: 'verification_critical_thinking',
    title: 'Section 2 — Verification, Critical Thinking & AI Risks',
    description:
      'Evaluate AI outputs sceptically: check sources, detect hallucination, protect privacy and use AI within integrity rules.',
    track: 'ai_era',
    weight: 20,
    questions: [
      {
        id: 'eng_q07',
        prompt:
          'An AI assistant gives a confident answer with two citations. What is the best way to verify it?',
        options: opt(
          'Trust it because citations look formal',
          'Check whether the cited sources exist, whether they say what the AI claims and whether they are primary or high-quality sources',
          'Copy the citations into your report without opening them',
          'Ignore all sources because AI cannot cite anything'
        ),
        correctValue: 'B',
        explanation:
          'AI can fabricate plausible references or misrepresent real ones. Verification means locating and reading the source.',
      },
      {
        id: 'eng_q08',
        prompt:
          'Which use of AI in an exam or assignment is generally least acceptable unless explicitly allowed?',
        options: opt(
          'Asking for a concept explanation while studying',
          'Generating a complete submittable report and presenting it as your own unaided work',
          'Using AI to brainstorm practice questions',
          'Asking AI to check grammar on your own draft when the instructor permits it'
        ),
        correctValue: 'B',
        explanation:
          'Submitting AI-generated work as your own when unaided work is required is academic misconduct.',
      },
      {
        id: 'eng_q09',
        prompt:
          'An AI summary of a research paper omits an important limitation that is mentioned in the original paper. What does this show?',
        options: opt(
          'AI summaries are always complete',
          'AI summaries can omit critical context, so you should check the original source when the decision matters',
          'The original paper must be wrong',
          'Limitations never matter in engineering decisions'
        ),
        correctValue: 'B',
        explanation:
          'Summaries compress and can drop caveats. High-stakes decisions require checking the primary source.',
      },
      {
        id: 'eng_q10',
        prompt:
          'You are designing a structural component and AI recommends a material. Which evidence is most important before accepting the recommendation?',
        options: opt(
          'How fluent and detailed the AI answer is',
          'Verified material properties from engineering handbooks or standards, plus testing against load and safety requirements',
          'The number of likes the answer received on a forum',
          'Whether the answer is short enough to copy quickly'
        ),
        correctValue: 'B',
        explanation:
          'Safety-critical engineering claims need authoritative references and physical/analytical verification, not model fluency.',
      },
      {
        id: 'eng_q11',
        prompt:
          'Which prompting behaviour most increases the risk of hallucinated “facts”?',
        options: opt(
          'Asking the AI to state assumptions and uncertainty',
          'Demanding one confident answer with no sources or verification steps',
          'Asking the AI to compare counterarguments',
          'Asking the AI to show its reasoning and calculations'
        ),
        correctValue: 'B',
        explanation:
          'Pressure for a single confident answer without sources or checks encourages plausible-sounding fabrication.',
      },
      {
        id: 'eng_q12',
        prompt:
          'Your team uses AI to generate summaries of user interviews. What is the safest practice?',
        options: opt(
          'Delete the raw interviews and rely only on the AI summary',
          'Keep the raw data, check a sample of summaries against transcripts, and record AI use and corrections',
          'Let AI invent missing quotes to fill gaps',
          'Publish the summaries without any review'
        ),
        correctValue: 'B',
        explanation:
          'Audit a sample against source data and document AI assistance so errors and fabrication can be caught.',
      },
    ],
  },
  {
    id: 'ai_building_workflow',
    title: 'Section 3 — AI Building, Prototyping & Workflow',
    description:
      'Turn AI help into working, testable artifacts with sensible engineering workflow, security and honest evidence.',
    track: 'ai_era',
    weight: 20,
    questions: [
      {
        id: 'eng_q13',
        prompt:
          'You want to build a small web app with AI coding help. What is the best first milestone?',
        options: opt(
          'Ask AI to generate 50 features at once',
          'Define one user task, build a minimal working slice and write a test for success, then iterate with small verifiable changes',
          'Deploy everything immediately without testing',
          'Only generate documentation and never build anything'
        ),
        correctValue: 'B',
        explanation:
          'Small vertical slices with explicit success tests make AI-generated code easier to verify and debug.',
      },
      {
        id: 'eng_q14',
        prompt:
          'An AI-generated code patch passes one example, but you do not understand how it works. What is the best action?',
        options: opt(
          'Ship it immediately because the example passed',
          'Ask AI to explain the patch, trace data flow, add edge-case tests and simplify until you can explain it',
          'Delete the entire project',
          'Hide the patch from your team'
        ),
        correctValue: 'B',
        explanation:
          'Engineers remain accountable for code they ship; understanding and edge-case testing prevent hidden failures.',
      },
      {
        id: 'eng_q15',
        prompt:
          'Which workflow best protects a team using AI coding tools on a shared repository?',
        options: opt(
          'Let AI push directly to main without review',
          'Use small branches/changes, automated tests and human diff review, and document AI-assisted edits',
          'Disable version control to avoid conflicts',
          'Put API keys directly in the source code'
        ),
        correctValue: 'B',
        explanation:
          'Isolated changes, tests and human review provide traceability and stop unsafe AI-generated changes from slipping in.',
      },
      {
        id: 'eng_q16',
        prompt:
          'You are prototyping an AI feature but have no budget for paid APIs. Which is the most resourceful next step?',
        options: opt(
          'Give up on the prototype',
          'Prototype with a local/open model, mock responses or a low-cost free tier, and test whether the core interaction works before paying',
          'Buy expensive GPUs immediately',
          'Claim a finished product without building anything'
        ),
        correctValue: 'B',
        explanation:
          'Test the riskiest interaction at the lowest possible cost before committing resources.',
      },
      {
        id: 'eng_q17',
        prompt:
          'An AI tool generates a plausible-looking dataset for a class project. What should you do?',
        options: opt(
          'Use it as real data without disclosure',
          'Label it clearly as synthetic, validate its statistical properties and never present it as real observations',
          'Fabricate survey respondents to match it',
          'Ignore data quality because AI generated it'
        ),
        correctValue: 'B',
        explanation:
          'Synthetic data must be disclosed and checked; presenting it as real data is fabrication.',
      },
      {
        id: 'eng_q18',
        prompt:
          'You have limited time in a hackathon and AI can generate boilerplate code. What is the best use of that time?',
        options: opt(
          'Spend all the time polishing boilerplate',
          'Automate routine boilerplate with AI and use the saved time to validate the core problem, test the demo and prepare an honest explanation',
          'Generate unrelated features just to look busy',
          'Skip testing completely'
        ),
        correctValue: 'B',
        explanation:
          'AI leverage should free attention for the highest-value work: problem validation, reliability and transparent communication.',
      },
    ],
  },
  {
    id: 'ai_ethics_adaptability',
    title: 'Section 4 — AI Collaboration, Ethics & Adaptability',
    description:
      'Work responsibly with AI and people: follow policies, protect data, share credit and adapt as tools change.',
    track: 'ai_era',
    weight: 20,
    questions: [
      {
        id: 'eng_q19',
        prompt:
          'A teammate uses AI to draft a section of your group report and asks you to review it. What is the most responsible response?',
        options: opt(
          'Approve it without reading because AI wrote it',
          'Check facts, citations, privacy and whether the team’s AI-use rules allow it; edit and take shared responsibility',
          'Forward it to the client immediately without checking',
          'Delete the team’s work without discussing it'
        ),
        correctValue: 'B',
        explanation:
          'Team members remain responsible for submitted work regardless of whether AI drafted part of it.',
      },
      {
        id: 'eng_q20',
        prompt:
          'A college bans AI tools for an assignment. What should you do?',
        options: opt(
          'Use AI secretly and deny it if asked',
          'Follow the stated policy; ask the instructor whether AI may be used for brainstorming or feedback and use permitted alternatives',
          'Ask a friend to use AI on your behalf',
          'Submit AI output as your own work'
        ),
        correctValue: 'B',
        explanation:
          'Policies vary by task. Clarifying permitted use and following it is the ethical response.',
      },
      {
        id: 'eng_q21',
        prompt:
          'You paste a friend’s confidential medical record into a public AI chatbot to summarise it. What is wrong with this?',
        options: opt(
          'Nothing; it is convenient',
          'It exposes personal data without consent and may violate privacy/ethics rules; use approved, privacy-preserving methods instead',
          'It is fine as long as you delete the chat later',
          'It is only wrong if someone finds out'
        ),
        correctValue: 'B',
        explanation:
          'Sensitive personal data should not be uploaded to unapproved public tools without consent and a lawful basis.',
      },
      {
        id: 'eng_q22',
        prompt:
          'An AI tool you planned to rely on is unavailable during a timed assessment. What is the best response?',
        options: opt(
          'Panic and submit nothing',
          'Use permitted offline reasoning or tools, document the issue, complete what you can and report the incident to staff',
          'Secretly use banned tools',
          'Copy another candidate’s answers'
        ),
        correctValue: 'B',
        explanation:
          'Stay within the rules, preserve partial progress transparently and report the technical failure through the proper channel.',
      },
      {
        id: 'eng_q23',
        prompt:
          'New AI tools appear every few months. Which behaviour best shows AI-era adaptability?',
        options: opt(
          'Refusing to learn any new tool',
          'Learning the underlying workflow — problem framing, verification and evaluation — while experimenting safely and updating your process when evidence supports it',
          'Memorising one tool’s buttons and refusing to change',
          'Using every new AI output without checking it'
        ),
        correctValue: 'B',
        explanation:
          'Durable AI-era skill is transferable judgment and verification, not loyalty to one interface.',
      },
      {
        id: 'eng_q24',
        prompt:
          'In a group, one member uses AI to do their part and does not disclose it even though the assignment requires disclosure. What is the best action?',
        options: opt(
          'Ignore it and present the group work as compliant',
          'Raise the disclosure issue with the member, ask them to follow the rules and inform the instructor if it remains unresolved',
          'Publicly shame them in a group chat',
          'Copy their AI output as well'
        ),
        correctValue: 'B',
        explanation:
          'Address the issue directly and escalate through the proper channel if needed; collective concealment puts everyone at risk.',
      },
    ],
  },
  {
    id: 'old_school_fundamentals',
    title: 'Section 5 — Old-School Engineering Fundamentals',
    description:
      'Core first-principles reasoning and quantitative fundamentals that remain essential even when AI tools are available.',
    track: 'fundamentals',
    weight: 20,
    questions: [
      {
        id: 'eng_q25',
        prompt:
          'A body starts from rest and accelerates uniformly at 2 m/s² for 5 seconds. How far does it travel?',
        options: opt('5 m', '10 m', '25 m', '50 m'),
        correctValue: 'C',
        explanation: 'Using s = ut + ½at² = 0 + ½ × 2 × 5² = 25 m.',
      },
      {
        id: 'eng_q26',
        prompt:
          'About how many comparisons does binary search need in the worst case on a sorted array of 1,000,000 elements?',
        options: opt('About 20', 'About 100', 'About 1,000', 'About 1,000,000'),
        correctValue: 'A',
        explanation: 'Binary search is O(log₂ n); log₂(1,000,000) ≈ 20.',
      },
      {
        id: 'eng_q27',
        prompt:
          'Two independent components, each with reliability 0.9, are connected in series. What is the approximate reliability of the combined system?',
        options: opt('0.81', '0.90', '0.95', '1.80'),
        correctValue: 'A',
        explanation: 'Series reliability multiplies: 0.9 × 0.9 = 0.81.',
      },
      {
        id: 'eng_q28',
        prompt:
          'An algorithm performs O(log n) work for each of n items. What is its overall time complexity?',
        options: opt('O(log n)', 'O(n)', 'O(n log n)', 'O(n²)'),
        correctValue: 'C',
        explanation: 'n items × O(log n) work per item gives O(n log n).',
      },
      {
        id: 'eng_q29',
        prompt:
          'A structural model shows high stress concentrated at a sharp internal corner. Which change is most likely to reduce the stress concentration without changing the material?',
        options: opt(
          'Increase the corner radius (add a fillet)',
          'Paint the surface near the corner',
          'Apply a larger external load',
          'Remove bolts from an unrelated part'
        ),
        correctValue: 'A',
        explanation:
          'Rounding a sharp corner spreads the load and reduces local stress concentration.',
      },
      {
        id: 'eng_q30',
        prompt: 'In an engineering experiment, a controlled variable is:',
        options: opt(
          'The outcome that is measured',
          'A factor deliberately kept constant so it does not confound the result',
          'Any variable the experimenter changes',
          'Random measurement error'
        ),
        correctValue: 'B',
        explanation:
          'A controlled variable is held constant to prevent it from explaining differences in the outcome.',
      },
    ],
  },
];

// Deterministically spread correct answers across A/B/C/D so no single option
// letter dominates the key. Swapping keeps each option's text paired with its
// correctness; values are then relabelled by position.
(() => {
  const pattern = ['A', 'C', 'D', 'B', 'B', 'D', 'A', 'C'];
  let index = 0;
  for (const section of ENGINEERING_SECTIONS) {
    for (const question of section.questions) {
      const target = pattern[index % pattern.length];
      index += 1;
      const targetIndex = target.charCodeAt(0) - 65;
      const correctIndex = question.options.findIndex((o) => o.value === question.correctValue);
      if (correctIndex !== targetIndex) {
        [question.options[correctIndex], question.options[targetIndex]] = [
          question.options[targetIndex],
          question.options[correctIndex],
        ];
      }
      question.options.forEach((option, optionIndex) => {
        option.value = String.fromCharCode(65 + optionIndex);
      });
      question.correctValue = target;
    }
  }
})();

const TOTAL_WEIGHT = ENGINEERING_SECTIONS.reduce((sum, s) => sum + s.weight, 0);
const AI_WEIGHT = ENGINEERING_SECTIONS.filter((s) => s.track === 'ai_era').reduce(
  (sum, s) => sum + s.weight,
  0
);
const FUND_WEIGHT = ENGINEERING_SECTIONS.filter((s) => s.track === 'fundamentals').reduce(
  (sum, s) => sum + s.weight,
  0
);
if (TOTAL_WEIGHT !== 100) {
  throw new Error(`Engineering assessment weights must sum to 100 (got ${TOTAL_WEIGHT}).`);
}
if (AI_WEIGHT !== ENGINEERING_AI_ERA_WEIGHT || FUND_WEIGHT !== ENGINEERING_FUNDAMENTALS_WEIGHT) {
  throw new Error(
    `Expected 80/20 AI-era/fundamentals split, got ${AI_WEIGHT}/${FUND_WEIGHT}.`
  );
}

export interface PublicEngineeringForm {
  version: string;
  title: string;
  intro: string;
  estimatedMinutes: number;
  instructions: string[];
  sections: Array<{
    id: string;
    title: string;
    description: string;
    questions: Array<{ id: string; prompt: string; options: EngineeringOption[] }>;
  }>;
}

export function getPublicEngineeringForm(): PublicEngineeringForm {
  return {
    version: ENGINEERING_ASSESSMENT_VERSION,
    title: 'PRIDVIAN AI-Era Engineering Student Assessment',
    intro:
      'An integrated engineering assessment: 80% AI-era capability (prompting, verification, AI-assisted building, responsible collaboration) and 20% old-school engineering fundamentals.',
    estimatedMinutes: 45,
    instructions: [
      'Answer all 30 multiple-choice questions. Each question has exactly one best option.',
      'About 80% of items assess AI-era engineering judgment and 20% assess core engineering fundamentals.',
      'Attempt this form only once. Your responses are evaluated automatically using a fixed answer key.',
      'Complete the form without unauthorized external assistance, and do not share screenshots, questions or answers with others.',
      'Your score and the answer key are restricted to PRIDVIAN administrators. You will not see them on this page.'
    ],
    sections: ENGINEERING_SECTIONS.map((section) => ({
      id: section.id,
      title: section.title,
      description: section.description,
      questions: section.questions.map((q) => ({
        id: q.id,
        prompt: q.prompt,
        options: q.options,
      })),
    })),
  };
}

export interface PublicSectionScore {
  sectionId: string;
  title: string;
  track: 'ai_era' | 'fundamentals';
  weight: number;
  correct: number;
  total: number;
  percent: number;
}

export interface QuestionGrading {
  questionId: string;
  sectionId: string;
  sectionTitle: string;
  prompt: string;
  selectedValue: string;
  selectedText: string;
  correctValue: string;
  correctText: string;
  isCorrect: boolean;
  explanation: string;
}

export interface EngineeringScoreResult {
  score: number;
  passed: boolean;
  threshold: number;
  sectionScores: PublicSectionScore[];
  grading: QuestionGrading[];
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function getQuestionById(questionId: string): EngineeringQuestion | null {
  for (const section of ENGINEERING_SECTIONS) {
    const found = section.questions.find((q) => q.id === questionId);
    if (found) return found;
  }
  return null;
}

export function getAllQuestionIds(): string[] {
  return ENGINEERING_SECTIONS.flatMap((s) => s.questions.map((q) => q.id));
}

export function scoreEngineeringAssessment(answers: Record<string, string>): EngineeringScoreResult {
  let weightedTotal = 0;
  const sectionScores: PublicSectionScore[] = [];
  const grading: QuestionGrading[] = [];

  for (const section of ENGINEERING_SECTIONS) {
    let correctCount = 0;

    for (const question of section.questions) {
      const selectedValue = typeof answers[question.id] === 'string' ? answers[question.id] : '';
      const selectedOption = question.options.find((o) => o.value === selectedValue);
      const correctOption = question.options.find((o) => o.value === question.correctValue);
      const isCorrect = selectedValue === question.correctValue;
      if (isCorrect) correctCount += 1;

      grading.push({
        questionId: question.id,
        sectionId: section.id,
        sectionTitle: section.title,
        prompt: question.prompt,
        selectedValue: selectedValue || '—',
        selectedText: selectedOption?.label || 'Not answered',
        correctValue: question.correctValue,
        correctText: correctOption?.label || question.correctValue,
        isCorrect,
        explanation: question.explanation,
      });
    }

    const total = section.questions.length;
    const percent = total > 0 ? round1((correctCount / total) * 100) : 0;
    weightedTotal += (percent * section.weight) / 100;

    sectionScores.push({
      sectionId: section.id,
      title: section.title,
      track: section.track,
      weight: section.weight,
      correct: correctCount,
      total,
      percent,
    });
  }

  const score = round1(weightedTotal);
  return {
    score,
    passed: score >= ENGINEERING_AUTO_SELECT_THRESHOLD,
    threshold: ENGINEERING_AUTO_SELECT_THRESHOLD,
    sectionScores,
    grading,
  };
}
