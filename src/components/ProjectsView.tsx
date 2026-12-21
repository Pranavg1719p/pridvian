import { useEffect, useState, type FormEvent } from 'react';
import {
  ExternalLink,
  Flag,
  FolderGit2,
  Github,
  MessageSquarePlus,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { ProjectItem, UserProfile } from '../shared/types';
import { Avatar } from './Avatar';

interface ProjectsViewProps {
  user: UserProfile;
  initialProjectId?: number | null;
  onClearInitialProject?: () => void;
  onReportItem: (targetType: 'project', targetId: number, label: string) => void;
  onProjectsChanged: () => void;
}

const CATEGORIES = ['all', 'AI & Robotics', 'AI & Machine Learning', 'Climate & Data Viz', 'Hardware & IoT', 'Web & Open Source'];

export function ProjectsView({
  user,
  initialProjectId,
  onClearInitialProject,
  onReportItem,
  onProjectsChanged,
}: ProjectsViewProps) {
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [sort, setSort] = useState<'highest-rated' | 'most-rated' | 'recent' | 'trending'>('highest-rated');
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);

  // Create form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [newCategory, setNewCategory] = useState('AI & Robotics');
  const [techInput, setTechInput] = useState('TypeScript, React, Python');
  const [githubUrl, setGithubUrl] = useState('');
  const [demoUrl, setDemoUrl] = useState('');
  const [thumbnailData, setThumbnailData] = useState('');
  const [formError, setFormError] = useState('');

  // Detail interaction state
  const [feedbackText, setFeedbackText] = useState('');
  const [updateTitle, setUpdateTitle] = useState('');
  const [updateContent, setUpdateContent] = useState('');

  const loadProjects = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ projects: ProjectItem[] }>(
        `/api/projects?sort=${encodeURIComponent(sort)}&category=${encodeURIComponent(category)}&q=${encodeURIComponent(query)}`
      );
      setProjects(res.projects);
    } finally {
      setLoading(false);
    }
  };

  const openDetail = async (projectId: number) => {
    const res = await apiFetch<{ project: ProjectItem }>(`/api/projects/${projectId}`);
    setSelectedProject(res.project);
  };

  useEffect(() => {
    loadProjects();
  }, [sort, category]);

  useEffect(() => {
    if (initialProjectId) {
      openDetail(initialProjectId).finally(() => onClearInitialProject?.());
    }
  }, [initialProjectId]);

  const handleThumbnailFile = (file?: File) => {
    if (!file) return;
    if (file.size > 1_200_000) {
      setFormError('Thumbnail image must be smaller than 1.2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setThumbnailData(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    try {
      const technologies = techInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      await apiFetch('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          category: newCategory,
          technologies,
          githubUrl,
          demoUrl,
          thumbnailUrl: thumbnailData,
        }),
      });
      setTitle('');
      setDescription('');
      setGithubUrl('');
      setDemoUrl('');
      setThumbnailData('');
      setShowCreate(false);
      await loadProjects();
      onProjectsChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to publish project.');
    }
  };

  const handleRate = async (projectId: number, stars: number) => {
    const res = await apiFetch<{ project: ProjectItem }>(`/api/projects/${projectId}/rate`, {
      method: 'POST',
      body: JSON.stringify({ stars }),
    });
    setProjects((prev) => prev.map((p) => (p.id === projectId ? res.project : p)));
    if (selectedProject?.id === projectId) {
      setSelectedProject((prev) => (prev ? { ...prev, ...res.project } : prev));
    }
    onProjectsChanged();
  };

  const handleSubmitFeedback = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !feedbackText.trim()) return;
    await apiFetch(`/api/projects/${selectedProject.id}/feedback`, {
      method: 'POST',
      body: JSON.stringify({ content: feedbackText }),
    });
    setFeedbackText('');
    await openDetail(selectedProject.id);
  };

  const handlePublishUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !updateTitle.trim() || !updateContent.trim()) return;
    await apiFetch(`/api/projects/${selectedProject.id}/updates`, {
      method: 'POST',
      body: JSON.stringify({ title: updateTitle, content: updateContent }),
    });
    setUpdateTitle('');
    setUpdateContent('');
    await openDetail(selectedProject.id);
  };

  const handleDelete = async (projectId: number) => {
    await apiFetch(`/api/projects/${projectId}`, { method: 'DELETE' });
    setSelectedProject(null);
    await loadProjects();
    onProjectsChanged();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-[#F8FAFC] flex items-center gap-2.5">
            <FolderGit2 className="w-6 h-6 text-[#F59E08]" />
            <span>Projects Showcase</span>
          </h1>
          <p className="text-sm text-[#B8ABA0] mt-0.5">
            Publish builds, share live demos, and exchange constructive peer ratings.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F59E08] hover:bg-[#FF6B00] text-[#140D07] font-semibold text-xs transition-colors self-start md:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Publish Project</span>
        </button>
      </div>

      {/* Filters & Sorting */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#1C1510]/75 backdrop-blur-md p-3.5 rounded-2xl border border-white/[0.08]">
        <div className="flex items-center gap-1.5 flex-wrap">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                category === c
                  ? 'bg-[#F59E08] text-[#140D07]'
                  : 'bg-[#15100C]/85 text-[#B8ABA0] hover:text-[#F8FAFC]'
              }`}
            >
              {c === 'all' ? 'All Categories' : c}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-52">
            <Search className="w-3.5 h-3.5 text-[#F59E08] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadProjects()}
              placeholder="Search projects..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC] focus:outline-none focus:border-[#F59E08]"
            />
          </div>
          <select
            aria-label="Sort projects"
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="px-3 py-1.5 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC] focus:outline-none focus:border-[#F59E08]"
          >
            <option value="highest-rated">Highest Rated</option>
            <option value="most-rated">Most Rated</option>
            <option value="recent">Recently Published</option>
            <option value="trending">Trending</option>
          </select>
        </div>
      </div>

      {/* Projects Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 rounded-2xl bg-[#1C1510]/55 backdrop-blur-md animate-pulse" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] text-center space-y-3">
          <p className="text-sm text-[#B8ABA0]">No projects match your current filter.</p>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="px-4 py-2 rounded-xl bg-[#F59E08] text-[#140D07] text-xs font-semibold"
          >
            Publish the First Project
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {projects.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl overflow-hidden bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] hover:border-[#F59E08]/40 transition-all flex flex-col justify-between"
            >
              <div>
                <button
                  type="button"
                  onClick={() => openDetail(p.id)}
                  className="w-full h-44 overflow-hidden bg-[#15100C]/85 block"
                >
                  <img
                    src={p.thumbnailUrl}
                    alt={p.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover hover:scale-[1.02] transition-transform"
                  />
                </button>
                <div className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] text-[#B8ABA0]">
                    <span>{p.category}</span>
                    <span className="tabular-nums">{p.viewCount} views</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openDetail(p.id)}
                    className="font-display font-bold text-base text-[#F8FAFC] hover:text-[#F59E08] text-left block"
                  >
                    {p.title}
                  </button>
                  <p className="text-xs text-[#D1D5DB] line-clamp-2 leading-relaxed">
                    {p.description}
                  </p>
                  <div className="text-[11px] text-[#B8ABA0] truncate">
                    {p.technologies.join(' · ')}
                  </div>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-white/[0.06] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Avatar src={p.authorAvatar} name={p.authorName} size="xs" />
                  <span className="text-xs text-[#B8ABA0] truncate">{p.authorName}</span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-center gap-1 text-xs font-semibold text-[#F59E08] tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-[#F59E08]" />
                    <span>{p.averageRating.toFixed(1)}</span>
                    <span className="text-[#B8ABA0] font-normal">({p.ratingCount})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openDetail(p.id)}
                    className="px-2.5 py-1 rounded-lg bg-[#2A1F17]/80 hover:bg-[#F59E08] hover:text-[#140D07] text-[11px] font-semibold text-[#F8FAFC] transition-colors"
                  >
                    Inspect
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE PROJECT MODAL */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#120D0A]/85 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl bg-[#15100C]/85 border border-[#F59E08]/25 shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col">
            <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
              <h2 className="font-display font-bold text-base text-[#F8FAFC]">Publish Project</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1.5 rounded-lg text-[#B8ABA0] hover:text-[#F8FAFC]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-4 sm:p-6 space-y-3.5 overflow-y-auto">
              {formError && (
                <div className="p-3 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/35 text-xs text-[#FCA5A5]">
                  {formError}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Project Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Autonomous Drone Mapper"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Category</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
                >
                  {CATEGORIES.filter((c) => c !== 'all').map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Description</label>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the problem, architecture, and impact..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Technologies (comma separated)
                </label>
                <input
                  type="text"
                  value={techInput}
                  onChange={(e) => setTechInput(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-sm text-[#F8FAFC]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#B8ABA0] mb-1">
                    GitHub Repository
                  </label>
                  <input
                    type="url"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/..."
                    className="w-full px-3 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B8ABA0] mb-1">Live Demo URL</label>
                  <input
                    type="url"
                    value={demoUrl}
                    onChange={(e) => setDemoUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#B8ABA0] mb-1">
                  Upload Thumbnail (optional, max 1.2 MB)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleThumbnailFile(e.target.files?.[0])}
                  className="w-full text-xs text-[#B8ABA0]"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-xl bg-[#1C1510]/75 backdrop-blur-md text-xs font-medium text-[#B8ABA0]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#F59E08] text-[#140D07] text-xs font-semibold hover:bg-[#FF6B00]"
                >
                  Publish Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PROJECT DETAIL MODAL */}
      {selectedProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#120D0A]/85 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-3xl bg-[#15100C]/85 border border-[#F59E08]/25 shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col">
            <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 sm:gap-4 shrink-0">
              <div className="min-w-0">
                <div className="text-[11px] text-[#F59E08]">{selectedProject.category}</div>
                <h2 className="font-display font-bold text-lg text-[#F8FAFC] truncate">
                  {selectedProject.title}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onReportItem('project', selectedProject.id, selectedProject.title)}
                  aria-label="Report project"
                  className="p-2 rounded-xl bg-[#1C1510]/75 backdrop-blur-md text-[#B8ABA0] hover:text-[#F59E08]"
                >
                  <Flag className="w-4 h-4" />
                </button>
                {(selectedProject.authorId === user.userId || user.role !== 'student') && (
                  <button
                    type="button"
                    onClick={() => handleDelete(selectedProject.id)}
                    aria-label="Delete project"
                    className="p-2 rounded-xl bg-[#1C1510]/75 backdrop-blur-md text-[#F87171] hover:bg-[#EF4444]/15"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedProject(null)}
                  className="p-2 rounded-xl bg-[#1C1510]/75 backdrop-blur-md text-[#B8ABA0] hover:text-[#F8FAFC]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-6 space-y-5 overflow-y-auto">
              <div className="h-52 rounded-2xl overflow-hidden bg-[#140F0C] border border-white/[0.08]">
                <img
                  src={selectedProject.thumbnailUrl}
                  alt={selectedProject.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <Avatar src={selectedProject.authorAvatar} name={selectedProject.authorName} size="sm" />
                  <div>
                    <div className="text-sm font-semibold text-[#F8FAFC]">
                      {selectedProject.authorName}
                    </div>
                    <div className="text-xs text-[#B8ABA0]">
                      Team: {selectedProject.teamMembers.join(', ')}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {selectedProject.githubUrl && (
                    <a
                      href={selectedProject.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.1] text-xs text-[#F8FAFC] hover:border-[#F59E08]"
                    >
                      <Github className="w-3.5 h-3.5 text-[#F59E08]" />
                      Repository
                    </a>
                  )}
                  {selectedProject.demoUrl && (
                    <a
                      href={selectedProject.demoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F59E08] text-[#140D07] text-xs font-semibold"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Live Demo
                    </a>
                  )}
                </div>
              </div>

              <p className="text-sm text-[#D1D5DB] leading-relaxed">{selectedProject.description}</p>
              <div className="text-xs text-[#B8ABA0]">
                Stack: {selectedProject.technologies.join(' · ')}
              </div>

              {/* 1-5 Star Rating Widget */}
              <div className="p-4 rounded-2xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-[#F8FAFC]">
                    Community Rating: ★ {selectedProject.averageRating.toFixed(1)}{' '}
                    <span className="text-xs font-normal text-[#B8ABA0]">
                      ({selectedProject.ratingCount} ratings)
                    </span>
                  </div>
                  <div className="text-[11px] text-[#B8ABA0]">
                    One verified rating per member; select stars to rate or update.
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      aria-label={`Rate ${star} stars`}
                      onClick={() => handleRate(selectedProject.id, star)}
                      className="p-1.5 rounded-lg hover:bg-[#2A1F17]/80 transition-colors"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          (selectedProject.userRating || 0) >= star
                            ? 'text-[#F59E08] fill-[#F59E08]'
                            : 'text-[#6B7280]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* Project Updates */}
              <div className="space-y-2.5">
                <h3 className="font-display font-semibold text-sm text-[#F8FAFC]">Project Updates</h3>
                {(selectedProject.updates || []).map((u) => (
                  <div key={u.id} className="p-3 rounded-xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.06]">
                    <div className="text-xs font-semibold text-[#F59E08]">{u.title}</div>
                    <p className="text-xs text-[#D1D5DB] mt-1">{u.content}</p>
                  </div>
                ))}
                {selectedProject.authorId === user.userId && (
                  <form onSubmit={handlePublishUpdate} className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={updateTitle}
                      onChange={(e) => setUpdateTitle(e.target.value)}
                      placeholder="Update headline..."
                      className="sm:w-44 px-3 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC]"
                    />
                    <input
                      type="text"
                      value={updateContent}
                      onChange={(e) => setUpdateContent(e.target.value)}
                      placeholder="Share release notes or progress..."
                      className="flex-1 px-3 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC]"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl bg-[#2A1F17]/80 border border-[#F59E08]/25 text-xs font-semibold text-[#F59E08]"
                    >
                      Post Update
                    </button>
                  </form>
                )}
              </div>

              {/* Constructive Feedback */}
              <div className="space-y-3">
                <h3 className="font-display font-semibold text-sm text-[#F8FAFC]">
                  Constructive Feedback
                </h3>
                <form onSubmit={handleSubmitFeedback} className="flex gap-2">
                  <input
                    type="text"
                    value={feedbackText}
                    onChange={(e) => setFeedbackText(e.target.value)}
                    placeholder="Share technical suggestions or feedback..."
                    className="flex-1 px-3.5 py-2 rounded-xl bg-[#140F0C] border border-white/[0.1] text-xs text-[#F8FAFC]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F59E08] text-[#140D07] text-xs font-semibold"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                    Send
                  </button>
                </form>

                <div className="space-y-2">
                  {(selectedProject.feedback || []).map((f) => (
                    <div key={f.id} className="flex items-start gap-2.5 p-3 rounded-xl bg-[#1C1510]/75 backdrop-blur-md">
                      <Avatar src={f.authorAvatar} name={f.authorName} size="xs" />
                      <div>
                        <div className="text-xs font-semibold text-[#F8FAFC]">{f.authorName}</div>
                        <p className="text-xs text-[#D1D5DB] mt-0.5">{f.content}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
