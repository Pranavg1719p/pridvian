import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  Flag,
  HardDrive,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { DriveResourceItem, UserProfile } from '../shared/types';
import { Avatar } from './Avatar';

interface DriveLinksViewProps {
  user: UserProfile;
  onReportItem: (targetType: 'resource', targetId: number, label: string) => void;
  onChanged: () => void;
}

const DRIVE_CATEGORIES = [
  'all',
  'Study Materials',
  'Roadmaps',
  'Notes',
  'PDFs',
  'Research Papers',
  'Coding Resources',
  'Tutorials',
  'Project Documentation',
];

export function DriveLinksView({ user, onReportItem, onChanged }: DriveLinksViewProps) {
  const [resources, setResources] = useState<DriveResourceItem[]>([]);
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState<'helpful' | 'recent'>('helpful');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [newCategory, setNewCategory] = useState('Roadmaps');
  const [driveUrl, setDriveUrl] = useState('');
  const [fileType, setFileType] = useState('Folder');
  const [formError, setFormError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ resources: DriveResourceItem[] }>(
        `/api/drive-links?category=${encodeURIComponent(category)}&sort=${encodeURIComponent(sort)}&q=${encodeURIComponent(query)}`
      );
      setResources(res.resources);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [category, sort]);

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setNewCategory('Roadmaps');
    setDriveUrl('');
    setFileType('Folder');
    setFormError('');
    setEditingId(null);
  };

  const openCreate = () => {
    resetForm();
    setShowAdd(true);
  };

  const openEdit = (r: DriveResourceItem) => {
    setEditingId(r.id);
    setTitle(r.title);
    setDescription(r.description);
    setNewCategory(r.category);
    setDriveUrl(r.driveUrl);
    setFileType(r.fileType);
    setFormError('');
    setShowAdd(true);
  };

  const closeModal = () => {
    setShowAdd(false);
    resetForm();
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    try {
      const payload = JSON.stringify({
        title,
        description,
        category: newCategory,
        driveUrl,
        fileType,
      });
      if (editingId) {
        await apiFetch(`/api/drive-links/${editingId}`, { method: 'PATCH', body: payload });
      } else {
        await apiFetch('/api/drive-links', { method: 'POST', body: payload });
      }
      closeModal();
      await load();
      onChanged();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : editingId
            ? 'Unable to update Drive link.'
            : 'Unable to add Drive link.'
      );
    }
  };

  const toggleStar = async (id: number) => {
    const res = await apiFetch<{ starred: boolean }>(`/api/drive-links/${id}/star`, {
      method: 'POST',
    });
    setResources((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              hasStarred: res.starred,
              starsCount: r.starsCount + (res.starred ? 1 : -1),
            }
          : r
      )
    );
  };

  const toggleSave = async (id: number) => {
    const res = await apiFetch<{ saved: boolean }>(`/api/drive-links/${id}/save`, {
      method: 'POST',
    });
    setResources((prev) => prev.map((r) => (r.id === id ? { ...r, isSaved: res.saved } : r)));
  };

  const handleCopy = async (id: number, url: string) => {
    await navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const handleDelete = async (r: DriveResourceItem) => {
    if (!window.confirm(`Delete "${r.title}" from Drive Links? This cannot be undone.`)) return;
    await apiFetch(`/api/drive-links/${r.id}`, { method: 'DELETE' });
    await load();
    onChanged();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-[#F8FAFC] flex items-center gap-2.5">
            <HardDrive className="w-6 h-6 text-[#F59E08]" />
            <span>Drive Links</span>
          </h1>
          <p className="text-sm text-[#B8ABA0] mt-0.5">
            Curated study roadmaps, engineering notes, research packs, and coding guides
            <span className="text-[#F59E08]"> · {resources.length} resources</span>
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F59E08] hover:bg-[#FF6B00] text-[#140D07] font-semibold text-xs self-start md:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Share Drive Resource</span>
        </button>
      </div>

      {/* External Permissions Notice */}
      <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#1C1510]/75 backdrop-blur-md border border-[#F59E08]/25 text-xs text-[#FDE68A]">
        <AlertTriangle className="w-4 h-4 text-[#F59E08] shrink-0" />
        <span>
          External Google Drive access permissions are managed by each resource owner. Report any
          broken or unsafe links for moderator review.
        </span>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#1C1510]/75 backdrop-blur-md p-3.5 rounded-2xl border border-white/[0.08]">
        <div className="flex items-center gap-1.5 flex-wrap">
          {DRIVE_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                category === c
                  ? 'bg-[#F59E08] text-[#140D07]'
                  : 'bg-[#15100C]/85 text-[#B8ABA0] hover:text-[#F8FAFC]'
              }`}
            >
              {c === 'all' ? 'All' : c}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-48">
            <Search className="w-3.5 h-3.5 text-[#F59E08] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
              placeholder="Search Drive resources..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC]"
            />
          </div>
          <select
            aria-label="Sort Drive resources"
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="px-3 py-1.5 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC]"
          >
            <option value="helpful">Most Helpful</option>
            <option value="recent">Newest Added</option>
          </select>
        </div>
      </div>

      {/* Resource List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-[#1C1510]/55 backdrop-blur-md animate-pulse" />
          ))}
        </div>
      ) : resources.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] text-center text-sm text-[#B8ABA0]">
          No Drive resources found in this category.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {resources.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl p-5 bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] hover:border-[#F59E08]/35 transition-colors flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#2A1F17]/80 border border-[#F59E08]/25 flex items-center justify-center text-[#F59E08] shrink-0">
                      <HardDrive className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display font-bold text-base text-[#F8FAFC] truncate">
                        {r.title}
                      </h2>
                      <div className="text-[11px] text-[#B8ABA0]">
                        {r.category} · {r.fileType} ·{' '}
                        {new Date(r.createdAt).toLocaleDateString([], {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleSave(r.id)}
                    aria-label={r.isSaved ? 'Remove bookmark' : 'Save resource'}
                    className={`p-2 rounded-xl border transition-colors ${
                      r.isSaved
                        ? 'bg-[#F59E08]/15 border-[#F59E08]/40 text-[#F59E08]'
                        : 'bg-[#15100C]/85 border-white/[0.08] text-[#B8ABA0] hover:text-[#F8FAFC]'
                    }`}
                  >
                    <Bookmark className={`w-4 h-4 ${r.isSaved ? 'fill-[#F59E08]' : ''}`} />
                  </button>
                </div>

                <p className="text-xs text-[#D1D5DB] leading-relaxed">{r.description}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/[0.06]">
                <div className="flex items-center gap-2 min-w-0">
                  <Avatar src={r.sharedByAvatar} name={r.sharedByName} size="xs" />
                  <span className="text-xs text-[#B8ABA0] truncate">{r.sharedByName}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleStar(r.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors tabular-nums ${
                      r.hasStarred
                        ? 'bg-[#F59E08]/15 border-[#F59E08]/40 text-[#F59E08]'
                        : 'bg-[#15100C]/85 border-white/[0.08] text-[#B8ABA0] hover:text-[#F59E08]'
                    }`}
                  >
                    <Star className={`w-3.5 h-3.5 ${r.hasStarred ? 'fill-[#F59E08]' : ''}`} />
                    <span>Helpful ({r.starsCount})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopy(r.id, r.driveUrl)}
                    aria-label="Copy Drive link"
                    className="p-2 rounded-xl bg-[#15100C]/85 border border-white/[0.08] text-[#B8ABA0] hover:text-[#F59E08]"
                  >
                    {copiedId === r.id ? (
                      <Check className="w-3.5 h-3.5 text-[#F59E08]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>

                  <a
                    href={r.driveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F59E08] text-[#140D07] text-xs font-semibold hover:bg-[#FF6B00]"
                  >
                    Open <ExternalLink className="w-3 h-3" />
                  </a>

                  <button
                    type="button"
                    onClick={() => onReportItem('resource', r.id, r.title)}
                    aria-label={`Report ${r.title}`}
                    className="p-2 rounded-xl text-[#B8ABA0] hover:text-[#F59E08]"
                  >
                    <Flag className="w-3.5 h-3.5" />
                  </button>

                  {(r.userId === user.userId || user.role !== 'student') && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEdit(r)}
                        aria-label={`Edit ${r.title}`}
                        title="Edit resource"
                        className="p-2 rounded-xl text-[#B8ABA0] hover:text-[#F59E08] hover:bg-[#F59E08]/10"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(r)}
                        aria-label={`Delete ${r.title}`}
                        title="Delete resource"
                        className="p-2 rounded-xl text-[#F87171] hover:bg-[#EF4444]/15"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SHARE RESOURCE MODAL */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#120D0A]/85 backdrop-blur-sm">
          <div className="w-full max-w-md max-h-[90dvh] rounded-3xl bg-[#15100C]/85 border border-[#F59E08]/25 shadow-2xl overflow-hidden flex flex-col">
            <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
              <h2 className="font-display font-bold text-base text-[#F8FAFC]">
                {editingId ? 'Edit Drive Resource' : 'Share Google Drive Resource'}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 rounded-lg text-[#B8ABA0] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAdd} className="p-4 sm:p-6 space-y-3.5 overflow-y-auto">
              {formError && (
                <div className="p-3 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/35 text-xs text-[#FCA5A5]">
                  {formError}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Resource Title</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Distributed Systems Notes 2026"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
                />
                <div className="text-right text-[10px] text-[#8C7F75] mt-0.5 tabular-nums">
                  {title.length}/120
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC]"
                  >
                    {DRIVE_CATEGORIES.filter((c) => c !== 'all').map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B8ABA0] mb-1">File Type</label>
                  <select
                    value={fileType}
                    onChange={(e) => setFileType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC]"
                  >
                    <option>Folder</option>
                    <option>PDF / Docs</option>
                    <option>Sheets</option>
                    <option>Slides</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Google Drive URL
                </label>
                <input
                  type="url"
                  required
                  value={driveUrl}
                  onChange={(e) => setDriveUrl(e.target.value)}
                  placeholder="https://drive.google.com/drive/folders/..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Description</label>
                <textarea
                  required
                  rows={3}
                  maxLength={600}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What is included and who will benefit most?"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
                />
                <div className="text-right text-[10px] text-[#8C7F75] mt-0.5 tabular-nums">
                  {description.length}/600
                </div>
              </div>
              <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-xl bg-[#1C1510]/75 backdrop-blur-md text-xs font-medium text-[#B8ABA0]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#F59E08] text-[#140D07] text-xs font-semibold hover:bg-[#FF6B00]"
                >
                  {editingId ? 'Save Changes' : 'Share Resource'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
