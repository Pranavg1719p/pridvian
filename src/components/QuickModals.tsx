import { useState, type FormEvent } from 'react';
import { Flag, Star, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { ProjectItem } from '../shared/types';

interface QuickRateModalProps {
  project: ProjectItem | null;
  onClose: () => void;
  onRated: () => void;
}

export function QuickRateModal({ project, onClose, onRated }: QuickRateModalProps) {
  const [stars, setStars] = useState(project?.userRating || 5);
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);

  if (!project) return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch(`/api/projects/${project.id}/rate`, {
        method: 'POST',
        body: JSON.stringify({ stars }),
      });
      if (feedback.trim().length >= 4) {
        await apiFetch(`/api/projects/${project.id}/feedback`, {
          method: 'POST',
          body: JSON.stringify({ content: feedback.trim() }),
        });
      }
      onRated();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#140F0C]/80 backdrop-blur-sm">
      <div className="w-full max-w-md max-h-[90dvh] rounded-3xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.1] shadow-2xl overflow-hidden flex flex-col">
        <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <h2 className="font-display font-bold text-base text-[#F8FAFC] break-words">
            Rate {project.title}
          </h2>
          <button type="button" onClick={onClose} className="text-[#B8ABA0] hover:text-[#F8FAFC] shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={submit} className="p-4 sm:p-6 space-y-4 overflow-y-auto">
          <div className="flex items-center justify-center gap-2">
            {[1, 2, 3, 4, 5].map((s) => (
              <button
                key={s}
                type="button"
                aria-label={`Select ${s} stars`}
                onClick={() => setStars(s)}
                className="p-2 rounded-xl bg-[#2A1F17]/80 hover:bg-[#252B38]"
              >
                <Star
                  className={`w-7 h-7 ${
                    stars >= s ? 'text-[#F59E08] fill-[#F59E08]' : 'text-[#4B5563]'
                  }`}
                />
              </button>
            ))}
          </div>
          <textarea
            rows={3}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Optional constructive feedback..."
            className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#2A1F17]/80 text-xs font-medium text-[#B8ABA0]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 rounded-xl bg-[#F59E08] hover:bg-[#FF6B00] text-[#140D07] text-xs font-bold"
            >
              {busy ? 'Saving...' : 'Submit Rating'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ReportModalProps {
  target: { targetType: 'project' | 'resource' | 'message' | 'user'; targetId: number; label: string } | null;
  onClose: () => void;
}

export function ReportModal({ target, onClose }: ReportModalProps) {
  const [reason, setReason] = useState('');
  const [done, setDone] = useState(false);

  if (!target) return null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/reports', {
      method: 'POST',
      body: JSON.stringify({
        targetType: target.targetType,
        targetId: target.targetId,
        reason,
      }),
    });
    setDone(true);
    setTimeout(() => {
      setDone(false);
      setReason('');
      onClose();
    }, 1000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#140F0C]/80 backdrop-blur-sm">
      <div className="w-full max-w-md max-h-[90dvh] rounded-3xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.1] shadow-2xl overflow-hidden flex flex-col">
        <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <h2 className="font-display font-bold text-base text-[#F8FAFC] flex items-center gap-2 min-w-0">
            <Flag className="w-4 h-4 text-[#F59E08] shrink-0" />
            <span className="break-words">Report {target.label}</span>
          </h2>
          <button type="button" onClick={onClose} className="text-[#B8ABA0] hover:text-[#F8FAFC] shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>
        {done ? (
          <div className="p-6 text-center text-sm text-[#F59E08]">
            Report submitted to moderators.
          </div>
        ) : (
          <form onSubmit={submit} className="p-4 sm:p-6 space-y-4 overflow-y-auto">
            <textarea
              required
              minLength={5}
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why this link, project, or user should be reviewed..."
              className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[#2A1F17]/80 text-xs font-medium text-[#B8ABA0]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#F59E08] hover:bg-[#FF6B00] text-[#140D07] text-xs font-bold"
              >
                Submit Report
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
