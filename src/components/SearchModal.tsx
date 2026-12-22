import { useEffect, useState } from 'react';
import { Search, X, BookOpen, PlayCircle, Code2, Bell, CornerDownLeft, Loader2 } from 'lucide-react';
import { api, unwrapList } from '../lib/api';
import type { PageRoute } from '../lib/types';

const SUGGESTION_CHIPS = ['Python', 'Loops', 'Arrays', 'HTML', 'CSS', 'SQL'];

export function SearchModal({
  open,
  onClose,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (route: PageRoute, courseId?: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rawData, setRawData] = useState<{
    courses: any[];
    lectures: any[];
    coding: any[];
    notices: any[];
  }>({ courses: [], lectures: [], coding: [], notices: [] });
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.allSettled([
      api('/api/courses'),
      api('/api/lectures'),
      api('/api/coding-problems'),
      api('/api/notices'),
    ])
      .then(([cRes, lRes, pRes, nRes]) => {
        if (cancelled) return;
        const allFailed = [cRes, lRes, pRes, nRes].every((r) => r.status === 'rejected');
        if (allFailed) {
          const reason = (cRes as PromiseRejectedResult).reason;
          setError(reason?.message || 'Unable to load search index');
        }
        setRawData({
          courses: cRes.status === 'fulfilled' ? unwrapList(cRes.value, ['courses']) : [],
          lectures: lRes.status === 'fulfilled' ? unwrapList(lRes.value, ['lectures']) : [],
          coding: pRes.status === 'fulfilled' ? unwrapList(pRes.value, ['problems', 'codingProblems']) : [],
          notices: nRes.status === 'fulfilled' ? unwrapList(nRes.value, ['notices']) : [],
        });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const q = query.trim().toLowerCase();
  const match = (s: any) => !q || String(s ?? '').toLowerCase().includes(q);

  const flatItems = [
    ...rawData.courses
      .filter((c) => match(c.name || c.title) || match(c.code) || match(c.description))
      .slice(0, 6)
      .map((c) => ({
        type: 'Course',
        title: c.name || c.title || 'Course',
        sub: `${c.code || `CRS-${c.id}`} · Sem ${c.semester ?? 1}${c.is_lab ? ' · LAB' : ''}`,
        icon: BookOpen,
        go: () => onNavigate('course-detail', String(c.id)),
      })),
    ...rawData.lectures
      .filter((l) => match(l.title) || match(l.summary) || match(l.topic))
      .slice(0, 6)
      .map((l) => ({
        type: 'Lecture',
        title: l.title || 'Lecture',
        sub: `${l.course_name || l.courseTitle || `Course #${l.course_id ?? l.courseId ?? ''}`}${(l.duration_min ?? l.durationMin) ? ` · ${l.duration_min ?? l.durationMin} min` : ''}`,
        icon: PlayCircle,
        go: () => onNavigate('course-detail', String(l.course_id ?? l.courseId ?? '')),
      })),
    ...rawData.coding
      .filter((p) => match(p.title) || match(p.topic) || match(p.description))
      .slice(0, 6)
      .map((p) => ({
        type: 'Coding',
        title: p.title || 'Problem',
        sub: `${p.topic || 'General'} · ${p.difficulty || 'Easy'}`,
        icon: Code2,
        go: () => onNavigate('coding-lab'),
      })),
    ...rawData.notices
      .filter((n) => match(n.title) || match(n.body) || match(n.category))
      .slice(0, 6)
      .map((n) => ({
        type: 'Notice',
        title: n.title || 'Notice',
        sub: `${n.category || 'Campus'} · ${n.campus_id === 1 ? 'Tumkur' : n.campus_id === 2 ? 'Pune' : n.campus || 'All Campuses'}`,
        icon: Bell,
        go: () => onNavigate('notice'),
      })),
  ];

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(Math.max(0, flatItems.length - 1), i + 1));
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      }
      if (e.key === 'Enter' && flatItems[activeIndex]) {
        flatItems[activeIndex].go();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, flatItems, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center bg-black/60 backdrop-blur-[2px] pt-16 sm:pt-24 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-neutral-200 dark:border-neutral-800 px-4 py-3">
          <Search className="w-5 h-5 text-[#DC2626] shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search courses, lectures, topics…"
            className="flex-1 bg-transparent text-sm sm:text-base outline-none text-[#0A0A0A] dark:text-white placeholder:text-neutral-400"
          />
          <button
            onClick={onClose}
            className="p-1.5 rounded-md hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 cursor-pointer"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap px-4 py-2.5 border-b border-neutral-100 dark:border-neutral-900 bg-[#FAFAFA] dark:bg-[#0A0A0A]">
          <span className="text-[11px] font-medium text-neutral-500 mr-1">Try:</span>
          {SUGGESTION_CHIPS.map((chip) => (
            <button
              key={chip}
              onClick={() => setQuery(chip)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                query.toLowerCase() === chip.toLowerCase()
                  ? 'bg-[#DC2626] text-white border-[#DC2626]'
                  : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:border-[#DC2626]'
              }`}
            >
              {chip}
            </button>
          ))}
        </div>

        <div className="max-h-[55vh] overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-900">
          {loading ? (
            <div className="p-6 flex items-center justify-center gap-2 text-sm text-neutral-500">
              <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Searching campus records…
            </div>
          ) : error ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-[#DC2626]">{error}</p>
              <p className="text-xs text-neutral-500 mt-1">Make sure your backend is running on localhost:4000.</p>
            </div>
          ) : flatItems.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-[#0A0A0A] dark:text-white">
                {query ? `No matches for “${query}”` : 'No campus records available yet.'}
              </p>
              <p className="text-xs text-neutral-500 mt-1">Try Python, Loops, Arrays, HTML, CSS, or SQL.</p>
            </div>
          ) : (
            flatItems.map((item, idx) => {
              const Icon = item.icon;
              return (
                <button
                  key={`${item.type}-${idx}-${item.title}`}
                  onClick={() => {
                    item.go();
                    onClose();
                  }}
                  onMouseEnter={() => setActiveIndex(idx)}
                  className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
                    idx === activeIndex ? 'bg-[#FEF2F2] dark:bg-red-950/30' : 'hover:bg-neutral-50 dark:hover:bg-neutral-900'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${idx === activeIndex ? 'bg-[#DC2626] text-white' : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300'}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-[#0A0A0A] dark:text-white truncate">{item.title}</div>
                    <div className="text-xs text-neutral-500 truncate">{item.type} · {item.sub}</div>
                  </div>
                  {idx === activeIndex && <CornerDownLeft className="w-4 h-4 text-[#DC2626] shrink-0" />}
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-2 border-t border-neutral-200 dark:border-neutral-800 bg-[#FAFAFA] dark:bg-[#0A0A0A] text-[11px] font-mono text-neutral-500">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
            <span>Esc Close</span>
          </div>
          <span>{flatItems.length} result{flatItems.length === 1 ? '' : 's'}</span>
        </div>
      </div>
    </div>
  );
}
