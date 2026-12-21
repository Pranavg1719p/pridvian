import { useEffect, useRef, useState } from 'react';
import { FolderGit2, HardDrive, Search, Users, UsersRound, X, Youtube } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { NavTab } from '../shared/types';
import { Avatar } from './Avatar';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  onSelectTab: (tab: NavTab) => void;
  onOpenProject: (projectId: number) => void;
}

interface SearchResults {
  projects: Array<{ id: number; title: string; category: string }>;
  communities: Array<{ id: number; name: string }>;
  students: Array<{ userId: number; fullName: string; avatarUrl: string; course: string }>;
  resources: Array<{ id: number; title: string; category: string }>;
  playlists: Array<{ id: number; title: string; topic: string }>;
  teams: Array<{ id: number; name: string; category: string }>;
}

export function GlobalSearchModal({
  open,
  onClose,
  onSelectTab,
  onOpenProject,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
      setResults(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !query.trim()) {
      setResults(null);
      return;
    }
    const t = setTimeout(() => {
      apiFetch<SearchResults>(`/api/search?q=${encodeURIComponent(query.trim())}`)
        .then(setResults)
        .catch(() => setResults(null));
    }, 180);
    return () => clearTimeout(t);
  }, [open, query]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-4 sm:pt-24 p-3 sm:p-4 bg-[#140F0C]/80 backdrop-blur-sm">
      <div className="w-full max-w-2xl max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-8rem)] flex flex-col rounded-2xl bg-[#1C1510]/75 backdrop-blur-md border border-white/[0.12] shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08]">
          <Search className="w-5 h-5 text-[#F59E08] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects, students, communities, Drive links, playlists, teams..."
            className="flex-1 bg-transparent text-sm text-[#F8FAFC] placeholder-[#9CA3AF] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1.5 rounded-lg text-[#B8ABA0] hover:text-[#F8FAFC] hover:bg-[#2A1F17]/80"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 flex-1 overflow-y-auto p-3 space-y-4">
          {!query.trim() && (
            <div className="py-8 text-center text-xs text-[#B8ABA0]">
              Start typing to search across PRIDVIAN. Press Escape to close.
            </div>
          )}

          {results && (
            <>
              {results.projects.length > 0 && (
                <div>
                  <div className="px-2 pb-1.5 text-[11px] font-semibold text-[#B8ABA0]">Projects</div>
                  {results.projects.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        onOpenProject(p.id);
                        onClose();
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#2A1F17]/80 text-left"
                    >
                      <span className="flex items-center gap-2.5 text-sm text-[#F8FAFC]">
                        <FolderGit2 className="w-4 h-4 text-[#F59E08]" />
                        {p.title}
                      </span>
                      <span className="text-xs text-[#B8ABA0]">{p.category}</span>
                    </button>
                  ))}
                </div>
              )}

              {results.students.length > 0 && (
                <div>
                  <div className="px-2 pb-1.5 text-[11px] font-semibold text-[#B8ABA0]">Students</div>
                  {results.students.map((s) => (
                    <button
                      key={s.userId}
                      type="button"
                      onClick={() => {
                        onSelectTab('explore');
                        onClose();
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-[#2A1F17]/80 text-left"
                    >
                      <Avatar src={s.avatarUrl} name={s.fullName} size="xs" />
                      <div>
                        <div className="text-sm text-[#F8FAFC]">{s.fullName}</div>
                        <div className="text-xs text-[#B8ABA0]">{s.course}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {results.communities.length > 0 && (
                <div>
                  <div className="px-2 pb-1.5 text-[11px] font-semibold text-[#B8ABA0]">
                    Communities
                  </div>
                  {results.communities.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        onSelectTab('communities');
                        onClose();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[#2A1F17]/80 text-left text-sm text-[#F8FAFC]"
                    >
                      <Users className="w-4 h-4 text-[#F59E08]" />
                      {c.name}
                    </button>
                  ))}
                </div>
              )}

              {results.resources.length > 0 && (
                <div>
                  <div className="px-2 pb-1.5 text-[11px] font-semibold text-[#B8ABA0]">
                    Drive Links
                  </div>
                  {results.resources.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        onSelectTab('drive-links');
                        onClose();
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#2A1F17]/80 text-left"
                    >
                      <span className="flex items-center gap-2.5 text-sm text-[#F8FAFC]">
                        <HardDrive className="w-4 h-4 text-[#F59E08]" />
                        {r.title}
                      </span>
                      <span className="text-xs text-[#B8ABA0]">{r.category}</span>
                    </button>
                  ))}
                </div>
              )}

              {results.playlists.length > 0 && (
                <div>
                  <div className="px-2 pb-1.5 text-[11px] font-semibold text-[#B8ABA0]">
                    YouTube Playlists
                  </div>
                  {results.playlists.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => {
                        onSelectTab('youtube-playlists');
                        onClose();
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#2A1F17]/80 text-left"
                    >
                      <span className="flex items-center gap-2.5 text-sm text-[#F8FAFC]">
                        <Youtube className="w-4 h-4 text-[#FF6B00]" />
                        {pl.title}
                      </span>
                      <span className="text-xs text-[#B8ABA0]">{pl.topic}</span>
                    </button>
                  ))}
                </div>
              )}

              {results.teams.length > 0 && (
                <div>
                  <div className="px-2 pb-1.5 text-[11px] font-semibold text-[#B8ABA0]">Teams</div>
                  {results.teams.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        onSelectTab('teams');
                        onClose();
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-[#2A1F17]/80 text-left"
                    >
                      <span className="flex items-center gap-2.5 text-sm text-[#F8FAFC]">
                        <UsersRound className="w-4 h-4 text-[#F59E08]" />
                        {t.name}
                      </span>
                      <span className="text-xs text-[#B8ABA0]">{t.category}</span>
                    </button>
                  ))}
                </div>
              )}

              {results.projects.length === 0 &&
                results.students.length === 0 &&
                results.communities.length === 0 &&
                results.resources.length === 0 &&
                results.playlists.length === 0 &&
                results.teams.length === 0 && (
                  <div className="py-8 text-center text-xs text-[#B8ABA0]">
                    No matches found for "{query}".
                  </div>
                )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
