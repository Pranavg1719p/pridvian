import { useEffect, useState, type FormEvent } from 'react';
import {
  Award,
  BookOpen,
  Check,
  FileSpreadsheet,
  GraduationCap,
  Plus,
  Save,
  Trash2,
  Trophy,
  User as UserIcon,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type {
  AcademicDetailsRecord,
  CompetitiveExamEntry,
  UserProfile,
} from '../shared/types';
import {
  computeAcademicFormCompletion,
  computeMarksPercentage,
} from '../utils/pridvianRules';

interface AcademicFormViewProps {
  user: UserProfile;
  onSaved: (updatedUser?: UserProfile) => void;
}

const EMPTY_RECORD = (user: UserProfile): AcademicDetailsRecord => ({
  userId: user.userId,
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
  collegeName: user.college || '',
  degreeBranch: user.course || '',
  currentYearSem: user.year || '',
  currentCgpa: '',
  collegeRollNo: '',
  expectedGradYear: '',
  achievements: '',
  certifications: '',
  resumeDriveUrl: '',
  careerGoal: '',
  updatedAt: '',
});

const QUICK_EXAMS = [
  'JEE Main',
  'JEE Advanced',
  'NEET UG',
  'MHT-CET',
  'BITSAT',
  'GATE',
  'CAT',
  'CUET',
  'SAT',
];

export function AcademicFormView({ user, onSaved }: AcademicFormViewProps) {
  const [form, setForm] = useState<AcademicDetailsRecord>(() => EMPTY_RECORD(user));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<{ academicDetails: AcademicDetailsRecord }>('/api/auth/academic-details')
      .then((res) => {
        if (active && res.academicDetails) {
          setForm(res.academicDetails);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load academic form.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user.userId]);

  const updateField = <K extends keyof AcademicDetailsRecord>(
    key: K,
    value: AcademicDetailsRecord[K]
  ) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'tenthMarksObtained' || key === 'tenthMaxMarks') {
        const calc = computeMarksPercentage(
          key === 'tenthMarksObtained' ? String(value) : prev.tenthMarksObtained,
          key === 'tenthMaxMarks' ? String(value) : prev.tenthMaxMarks
        );
        if (calc) next.tenthPercentage = calc;
      }
      if (key === 'twelfthMarksObtained' || key === 'twelfthMaxMarks') {
        const calc = computeMarksPercentage(
          key === 'twelfthMarksObtained' ? String(value) : prev.twelfthMarksObtained,
          key === 'twelfthMaxMarks' ? String(value) : prev.twelfthMaxMarks
        );
        if (calc) next.twelfthPercentage = calc;
      }
      return next;
    });
  };

  const addExam = (presetName = '') => {
    setForm((prev) => ({
      ...prev,
      competitiveExams: [
        ...prev.competitiveExams,
        {
          examName: presetName,
          scoreOrPercentile: '',
          rank: '',
          year: '',
          rollOrAppNo: '',
        },
      ],
    }));
  };

  const updateExam = (index: number, patch: Partial<CompetitiveExamEntry>) => {
    setForm((prev) => ({
      ...prev,
      competitiveExams: prev.competitiveExams.map((item, i) =>
        i === index ? { ...item, ...patch } : item
      ),
    }));
  };

  const removeExam = (index: number) => {
    setForm((prev) => ({
      ...prev,
      competitiveExams: prev.competitiveExams.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedNotice('');
    setSaving(true);
    try {
      const res = await apiFetch<{
        academicDetails: AcademicDetailsRecord;
        user: UserProfile | null;
      }>('/api/auth/academic-details', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      setForm(res.academicDetails);
      setSavedNotice('All student & academic details saved.');
      onSaved(res.user ?? undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save details.');
    } finally {
      setSaving(false);
    }
  };

  const completion = computeAcademicFormCompletion(form);

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC] placeholder:text-[#786C63] focus:outline-none focus:border-[#F59E08] transition-colors';

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 pb-10">
      {/* Header & Completion Progress */}
      <div className="rounded-2xl p-4 sm:p-6 pridvian-glass flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display font-bold text-xl sm:text-2xl text-[#F8FAFC] flex items-center gap-2.5 leading-tight">
            <FileSpreadsheet className="w-5 h-5 sm:w-6 sm:h-6 text-[#F59E08] shrink-0" />
            <span>Student & Academic Details Form</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#B8ABA0]">
            Complete your personal profile, 10th &amp; 12th marks, competitive exam ranks, college
            academics, and achievements.
          </p>
        </div>

        <div className="sm:w-52 shrink-0 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#B8ABA0] font-medium">Form Completion</span>
            <span className="text-[#F59E08] font-bold tabular-nums">{completion}%</span>
          </div>
          <div className="h-2 rounded-full bg-black/40 border border-white/[0.08] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#F59E08] to-[#FF7A00] transition-all duration-300"
              style={{ width: `${completion}%` }}
            />
          </div>
          {form.updatedAt && (
            <div className="text-[11px] text-[#8C7F75]">
              Last updated: {new Date(form.updatedAt).toLocaleDateString()}
            </div>
          )}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/35 text-xs sm:text-sm text-[#FCA5A5]"
        >
          {error}
        </div>
      )}

      {savedNotice && (
        <div
          role="status"
          className="px-4 py-3 rounded-xl bg-[#F59E08]/15 border border-[#F59E08]/40 text-xs sm:text-sm text-[#FBBF24] flex items-center gap-2 font-medium"
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl p-8 pridvian-glass text-center text-sm text-[#B8ABA0]">
          Loading your student record...
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* 1. PERSONAL & LOGIN IDENTITY */}
          <section className="rounded-2xl p-4 sm:p-6 pridvian-glass space-y-4">
            <h2 className="font-display font-semibold text-sm sm:text-base text-[#F8FAFC] flex items-start sm:items-center gap-2 leading-snug">
              <UserIcon className="w-4 h-4 text-[#F59E08]" />
              <span>1. Personal &amp; Login Details</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="af-fullname" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Full Name
                </label>
                <input
                  id="af-fullname"
                  type="text"
                  value={user.fullName}
                  readOnly
                  className={`${inputClass} opacity-75 cursor-not-allowed`}
                />
              </div>

              <div>
                <label htmlFor="af-loginid" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Login ID (Email)
                </label>
                <input
                  id="af-loginid"
                  type="email"
                  value={user.email}
                  readOnly
                  className={`${inputClass} opacity-75 cursor-not-allowed`}
                />
              </div>

              <div>
                <label htmlFor="af-phone" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Phone Number
                </label>
                <input
                  id="af-phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  placeholder="+91 98765 43210"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-dob" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Date of Birth
                </label>
                <input
                  id="af-dob"
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) => updateField('dateOfBirth', e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-gender" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Gender
                </label>
                <select
                  id="af-gender"
                  value={form.gender}
                  onChange={(e) => updateField('gender', e.target.value)}
                  className={inputClass}
                >
                  <option value="">Select</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Non-binary">Non-binary</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </div>

              <div>
                <label htmlFor="af-city" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  City
                </label>
                <input
                  id="af-city"
                  type="text"
                  value={form.city}
                  onChange={(e) => updateField('city', e.target.value)}
                  placeholder="e.g. Pune"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-state" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  State
                </label>
                <input
                  id="af-state"
                  type="text"
                  value={form.state}
                  onChange={(e) => updateField('state', e.target.value)}
                  placeholder="e.g. Maharashtra"
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="af-address" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Residential Address
                </label>
                <input
                  id="af-address"
                  type="text"
                  value={form.address}
                  onChange={(e) => updateField('address', e.target.value)}
                  placeholder="House/Hostel, Street, Area, PIN Code"
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {/* 2. CLASS 10TH DETAILS */}
          <section className="rounded-2xl p-4 sm:p-6 pridvian-glass space-y-4">
            <h2 className="font-display font-semibold text-sm sm:text-base text-[#F8FAFC] flex items-start sm:items-center gap-2 leading-snug">
              <BookOpen className="w-4 h-4 text-[#F59E08]" />
              <span>2. Class 10th Marks &amp; Board Details</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="af-10-board" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  10th Board
                </label>
                <input
                  id="af-10-board"
                  type="text"
                  value={form.tenthBoard}
                  onChange={(e) => updateField('tenthBoard', e.target.value)}
                  placeholder="CBSE / ICSE / State Board"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-10-school" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  10th School Name
                </label>
                <input
                  id="af-10-school"
                  type="text"
                  value={form.tenthSchool}
                  onChange={(e) => updateField('tenthSchool', e.target.value)}
                  placeholder="School name & city"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-10-year" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  10th Passing Year
                </label>
                <input
                  id="af-10-year"
                  type="text"
                  value={form.tenthPassingYear}
                  onChange={(e) => updateField('tenthPassingYear', e.target.value)}
                  placeholder="e.g. 2021"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-10-obtained" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  10th Marks Obtained
                </label>
                <input
                  id="af-10-obtained"
                  type="text"
                  value={form.tenthMarksObtained}
                  onChange={(e) => updateField('tenthMarksObtained', e.target.value)}
                  placeholder="e.g. 475"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-10-max" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  10th Maximum Marks
                </label>
                <input
                  id="af-10-max"
                  type="text"
                  value={form.tenthMaxMarks}
                  onChange={(e) => updateField('tenthMaxMarks', e.target.value)}
                  placeholder="e.g. 500"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-10-pct" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  10th Percentage / CGPA
                </label>
                <input
                  id="af-10-pct"
                  type="text"
                  value={form.tenthPercentage}
                  onChange={(e) => updateField('tenthPercentage', e.target.value)}
                  placeholder="e.g. 95.00"
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {/* 3. CLASS 12TH / DIPLOMA DETAILS */}
          <section className="rounded-2xl p-4 sm:p-6 pridvian-glass space-y-4">
            <h2 className="font-display font-semibold text-sm sm:text-base text-[#F8FAFC] flex items-start sm:items-center gap-2 leading-snug">
              <BookOpen className="w-4 h-4 text-[#F59E08]" />
              <span>3. Class 12th / Diploma Marks &amp; Stream</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="af-12-board" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  12th / Diploma Board
                </label>
                <input
                  id="af-12-board"
                  type="text"
                  value={form.twelfthBoard}
                  onChange={(e) => updateField('twelfthBoard', e.target.value)}
                  placeholder="CBSE / HSC / ISC / Polytechnic"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-12-stream" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  12th Stream
                </label>
                <input
                  id="af-12-stream"
                  type="text"
                  value={form.twelfthStream}
                  onChange={(e) => updateField('twelfthStream', e.target.value)}
                  placeholder="PCM / PCB / Commerce / CS"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-12-school" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  12th School / Junior College
                </label>
                <input
                  id="af-12-school"
                  type="text"
                  value={form.twelfthSchool}
                  onChange={(e) => updateField('twelfthSchool', e.target.value)}
                  placeholder="Junior college name"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-12-year" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  12th Passing Year
                </label>
                <input
                  id="af-12-year"
                  type="text"
                  value={form.twelfthPassingYear}
                  onChange={(e) => updateField('twelfthPassingYear', e.target.value)}
                  placeholder="e.g. 2023"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-12-obtained" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  12th Marks Obtained
                </label>
                <input
                  id="af-12-obtained"
                  type="text"
                  value={form.twelfthMarksObtained}
                  onChange={(e) => updateField('twelfthMarksObtained', e.target.value)}
                  placeholder="e.g. 560"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-12-max" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  12th Maximum Marks
                </label>
                <input
                  id="af-12-max"
                  type="text"
                  value={form.twelfthMaxMarks}
                  onChange={(e) => updateField('twelfthMaxMarks', e.target.value)}
                  placeholder="e.g. 600"
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-1">
                <label htmlFor="af-12-pct" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  12th Percentage / Aggregate
                </label>
                <input
                  id="af-12-pct"
                  type="text"
                  value={form.twelfthPercentage}
                  onChange={(e) => updateField('twelfthPercentage', e.target.value)}
                  placeholder="e.g. 93.33"
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {/* 4. COMPETITIVE EXAMS */}
          <section className="rounded-2xl p-4 sm:p-6 pridvian-glass space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-semibold text-sm sm:text-base text-[#F8FAFC] flex items-start sm:items-center gap-2 leading-snug">
                  <Trophy className="w-4 h-4 text-[#F59E08]" />
                  <span>4. Competitive Exams (JEE, NEET, CET, GATE, CAT &amp; More)</span>
                </h2>
                <p className="text-xs text-[#B8ABA0] mt-0.5">
                  Add every entrance or competitive examination you have appeared for.
                </p>
              </div>
              <button
                type="button"
                onClick={() => addExam('')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#F59E08] to-[#FF7A00] text-[#140D07] font-semibold text-xs hover:brightness-110 transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Exam</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-[#8C7F75] mr-1">Quick add:</span>
              {QUICK_EXAMS.map((exam) => (
                <button
                  key={exam}
                  type="button"
                  onClick={() => addExam(exam)}
                  className="px-2.5 py-1 rounded-lg bg-black/30 hover:bg-[#F59E08]/15 border border-white/[0.08] hover:border-[#F59E08]/40 text-[11px] text-[#D6CBC2] hover:text-[#FBBF24] transition-colors"
                >
                  + {exam}
                </button>
              ))}
            </div>

            {form.competitiveExams.length === 0 ? (
              <div className="p-5 rounded-xl bg-black/25 border border-dashed border-white/[0.12] text-center text-xs text-[#B8ABA0]">
                No competitive exams added yet. Click &ldquo;Add Exam&rdquo; or pick an exam above to record scores and ranks.
              </div>
            ) : (
              <div className="space-y-3">
                {form.competitiveExams.map((exam, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl bg-black/25 border border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_0.8fr_0.6fr_1fr_auto] gap-2.5 items-end"
                  >
                    <div>
                      <label
                        htmlFor={`exam-name-${idx}`}
                        className="block text-[11px] font-medium text-[#B8ABA0] mb-1"
                      >
                        Exam Name
                      </label>
                      <input
                        id={`exam-name-${idx}`}
                        type="text"
                        value={exam.examName}
                        onChange={(e) => updateExam(idx, { examName: e.target.value })}
                        placeholder="e.g. JEE Main"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`exam-score-${idx}`}
                        className="block text-[11px] font-medium text-[#B8ABA0] mb-1"
                      >
                        Score / Percentile
                      </label>
                      <input
                        id={`exam-score-${idx}`}
                        type="text"
                        value={exam.scoreOrPercentile}
                        onChange={(e) => updateExam(idx, { scoreOrPercentile: e.target.value })}
                        placeholder="e.g. 98.7 percentile"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`exam-rank-${idx}`}
                        className="block text-[11px] font-medium text-[#B8ABA0] mb-1"
                      >
                        Rank / AIR
                      </label>
                      <input
                        id={`exam-rank-${idx}`}
                        type="text"
                        value={exam.rank}
                        onChange={(e) => updateExam(idx, { rank: e.target.value })}
                        placeholder="e.g. 14210"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`exam-year-${idx}`}
                        className="block text-[11px] font-medium text-[#B8ABA0] mb-1"
                      >
                        Year
                      </label>
                      <input
                        id={`exam-year-${idx}`}
                        type="text"
                        value={exam.year}
                        onChange={(e) => updateExam(idx, { year: e.target.value })}
                        placeholder="2024"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`exam-roll-${idx}`}
                        className="block text-[11px] font-medium text-[#B8ABA0] mb-1"
                      >
                        Roll / App No
                      </label>
                      <input
                        id={`exam-roll-${idx}`}
                        type="text"
                        value={exam.rollOrAppNo}
                        onChange={(e) => updateExam(idx, { rollOrAppNo: e.target.value })}
                        placeholder="Optional"
                        className={inputClass}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeExam(idx)}
                      aria-label={`Remove exam row ${idx + 1}`}
                      className="w-full sm:w-auto p-2.5 rounded-xl bg-[#EF4444]/15 hover:bg-[#EF4444]/25 border border-[#EF4444]/30 text-[#FCA5A5] transition-colors flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 5. CURRENT COLLEGE / DEGREE DETAILS */}
          <section className="rounded-2xl p-4 sm:p-6 pridvian-glass space-y-4">
            <h2 className="font-display font-semibold text-sm sm:text-base text-[#F8FAFC] flex items-start sm:items-center gap-2 leading-snug">
              <GraduationCap className="w-4 h-4 text-[#F59E08]" />
              <span>5. Current College &amp; Higher Education</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="af-college" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  College / University Name
                </label>
                <input
                  id="af-college"
                  type="text"
                  value={form.collegeName}
                  onChange={(e) => updateField('collegeName', e.target.value)}
                  placeholder="e.g. COEP Technological University"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-degree" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Degree &amp; Branch
                </label>
                <input
                  id="af-degree"
                  type="text"
                  value={form.degreeBranch}
                  onChange={(e) => updateField('degreeBranch', e.target.value)}
                  placeholder="e.g. B.Tech Computer Engineering"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-sem" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Current Year / Semester
                </label>
                <input
                  id="af-sem"
                  type="text"
                  value={form.currentYearSem}
                  onChange={(e) => updateField('currentYearSem', e.target.value)}
                  placeholder="e.g. 2nd Year · Sem 4"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-cgpa" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Current CGPA / SGPA
                </label>
                <input
                  id="af-cgpa"
                  type="text"
                  value={form.currentCgpa}
                  onChange={(e) => updateField('currentCgpa', e.target.value)}
                  placeholder="e.g. 9.14"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-roll" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  College Roll / PRN / MIS No
                </label>
                <input
                  id="af-roll"
                  type="text"
                  value={form.collegeRollNo}
                  onChange={(e) => updateField('collegeRollNo', e.target.value)}
                  placeholder="e.g. 112203045"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-grad" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Expected Graduation Year
                </label>
                <input
                  id="af-grad"
                  type="text"
                  value={form.expectedGradYear}
                  onChange={(e) => updateField('expectedGradYear', e.target.value)}
                  placeholder="e.g. 2027"
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {/* 6. ACHIEVEMENTS, CERTIFICATIONS & DOCUMENTS */}
          <section className="rounded-2xl p-4 sm:p-6 pridvian-glass space-y-4">
            <h2 className="font-display font-semibold text-sm sm:text-base text-[#F8FAFC] flex items-start sm:items-center gap-2 leading-snug">
              <Award className="w-4 h-4 text-[#F59E08]" />
              <span>6. Achievements, Certifications &amp; Goals</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="af-achievements" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Hackathons, Olympiads &amp; Achievements
                </label>
                <textarea
                  id="af-achievements"
                  rows={3}
                  value={form.achievements}
                  onChange={(e) => updateField('achievements', e.target.value)}
                  placeholder="SIH Finalist, ICPC Regionalist, NTSE Scholar, Robotics prizes..."
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-certs" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Certifications &amp; Scholarships
                </label>
                <textarea
                  id="af-certs"
                  rows={3}
                  value={form.certifications}
                  onChange={(e) => updateField('certifications', e.target.value)}
                  placeholder="AWS Cloud Practitioner, DeepLearning.AI, NPTEL Gold..."
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-resume" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Resume / Marksheet Drive Link (URL)
                </label>
                <input
                  id="af-resume"
                  type="url"
                  value={form.resumeDriveUrl}
                  onChange={(e) => updateField('resumeDriveUrl', e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="af-goal" className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Career &amp; Collaboration Goal
                </label>
                <input
                  id="af-goal"
                  type="text"
                  value={form.careerGoal}
                  onChange={(e) => updateField('careerGoal', e.target.value)}
                  placeholder="e.g. Build autonomous robotics & AI developer tools"
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="text-xs">
              {savedNotice && (
                <span className="inline-flex items-center gap-1.5 text-[#FBBF24] font-medium">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{savedNotice}</span>
                </span>
              )}
              {error && <span className="text-[#FCA5A5] font-medium">{error}</span>}
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#F59E08] to-[#FF7A00] hover:brightness-110 text-[#140D07] font-bold text-sm shadow-lg shadow-[#F59E08]/25 disabled:opacity-60 transition-all"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving Details...' : 'Save Student Details'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
