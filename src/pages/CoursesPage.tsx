import { useEffect, useState } from 'react';
import { Lock, ArrowRight, RotateCcw, CheckCircle2, Trash2, Loader2, RefreshCw } from 'lucide-react';
import { api, campusToId, unwrapList } from '../lib/api';
import { CourseBanner } from '../components/CourseBanner';
import { useToast } from '../components/Toast';
import type { CampusId, PageRoute } from '../lib/types';

function pickPattern(name: string, idx: number): string {
  const n = name.toLowerCase();
  if (n.includes('web') || n.includes('html')) return 'web';
  if (n.includes('math')) return 'math';
  if (n.includes('indian') || n.includes('iks')) return 'iks';
  if (n.includes('econ')) return 'econ';
  if (n.includes('open source')) return 'oss';
  if (n.includes('startup')) return 'startup';
  if (n.includes('comm')) return 'comm';
  if (n.includes('uplift')) return 'uplift';
  if (n.includes('fundamental')) return 'cfp';
  const fallbacks = ['cfp', 'econ', 'oss', 'startup', 'comm', 'iks', 'uplift'];
  return fallbacks[idx % fallbacks.length];
}

function pickImage(name: string): string | undefined {
  const n = name.toLowerCase();
  if (n.includes('python')) return '/src/assets/images/course_python_banner_1797855959248.jpg';
  if (n.includes('web')) return '/src/assets/images/course_web_banner_1797855958615.jpg';
  if (n.includes('math')) return '/src/assets/images/course_math_banner_1797855954513.jpg';
  return undefined;
}

export function CoursesPage({
  activeCampus,
  initialRevise = false,
  onOpenCourse,
  onNavigate,
}: {
  activeCampus: CampusId | 'all';
  initialRevise?: boolean;
  onOpenCourse: (courseId: string, tab?: string, courseObj?: any) => void;
  onNavigate: (r: PageRoute) => void;
}) {
  const { toast } = useToast();
  const [view, setView] = useState<'courses' | 'revise'>(initialRevise ? 'revise' : 'courses');
  const [semester, setSemester] = useState(1);
  const [courses, setCourses] = useState<any[]>([]);
  const [reviseItems, setReviseItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setView(initialRevise ? 'revise' : 'courses');
  }, [initialRevise]);

  const loadCourses = async () => {
    setLoading(true);
    setError(null);
    const campusId = campusToId(activeCampus);
    try {
      const [cRes, rRes] = await Promise.allSettled([
        api<any>(`/api/courses?campus_id=${campusId}&semester=${semester}`),
        api<any>('/api/revise'),
      ]);
      if (cRes.status === 'fulfilled') {
        setCourses(unwrapList(cRes.value, ['courses']));
      } else {
        setCourses([]);
        setError(cRes.reason?.message || 'Failed to load courses');
        toast(cRes.reason?.message || 'Failed to load courses', 'error');
      }
      if (rRes.status === 'fulfilled') {
        setReviseItems(unwrapList(rRes.value, ['items', 'revise']));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCourses();
  }, [activeCampus, semester]);

  const rateRevise = async (id: string | number, rating: 'again' | 'good' | 'easy') => {
    const days = rating === 'again' ? 1 : rating === 'good' ? 2 : 4;
    const nextDate = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
    const existing = reviseItems.find((it) => it.id === id);
    const masteryLevel = Math.min(5, Math.max(1, (existing?.mastery_level ?? existing?.masteryLevel ?? 1) + (rating === 'again' ? -1 : 1)));
    try {
      await api(`/api/revise/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ mastery_level: masteryLevel, next_review_date: nextDate, rating }),
      });
      setReviseItems((prev) =>
        prev.map((it) =>
          it.id === id ? { ...it, mastery_level: masteryLevel, masteryLevel, next_review_date: nextDate, nextReviewDate: nextDate } : it
        )
      );
      toast(rating === 'again' ? 'Scheduled for tomorrow.' : `Mastery updated (Level ${masteryLevel}/5).`);
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const removeRevise = async (id: string | number) => {
    try {
      await api(`/api/revise/${id}`, { method: 'DELETE' });
      setReviseItems((prev) => prev.filter((x) => x.id !== id));
      toast('Removed from revise queue.');
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const campusLabel = activeCampus === 'pune' ? 'Pune (campus_id=2)' : 'Tumkur (campus_id=1)';

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-[#FEF2F2] dark:bg-red-950/40 border border-[#DC2626]/30 text-[#DC2626] px-3 py-0.5 text-[11px] font-bold mb-2">
            B.E. CSE (AI &amp; ML) · Batch 2026–30 · {campusLabel}
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight">
            {view === 'revise' ? (
              <>Spaced-Repetition <span className="notes-highlight">Revise</span> Queue</>
            ) : (
              <>My <span className="notes-highlight">Courses</span></>
            )}
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            {view === 'revise'
              ? 'Review saved lecture highlights and lock in key Semester 1 concepts.'
              : `Live courses fetched from /api/courses?campus_id=${campusToId(activeCampus)}&semester=${semester}.`}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] shrink-0">
          <button
            onClick={() => {
              setView('courses');
              onNavigate('courses');
            }}
            className={`px-3.5 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
              view === 'courses' ? 'bg-[#0A0A0A] dark:bg-white text-white dark:text-[#0A0A0A]' : 'text-neutral-500'
            }`}
          >
            Courses
          </button>
          <button
            onClick={() => {
              setView('revise');
              onNavigate('revise');
            }}
            className={`px-3.5 py-1.5 rounded-md text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${
              view === 'revise' ? 'bg-[#DC2626] text-white' : 'text-neutral-500'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Revise ({reviseItems.length})
          </button>
        </div>
      </div>

      {view === 'revise' ? (
        <div className="space-y-4">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-neutral-500">
              <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading revise queue…
            </div>
          ) : reviseItems.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center">
              <CheckCircle2 className="w-8 h-8 text-[#DC2626] mx-auto mb-2" />
              <h3 className="font-display font-bold text-base">Your revise queue is empty</h3>
              <p className="text-sm text-neutral-500 mt-1">Open any course lecture and click “Add to Revise” on key concepts.</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {reviseItems.map((item) => (
                <div key={item.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[11px] font-mono text-[#DC2626] font-semibold">
                        Mastery {item.mastery_level ?? item.masteryLevel ?? 1}/5 · Next: {item.next_review_date || item.nextReviewDate || 'Today'}
                      </span>
                      <button
                        onClick={() => removeRevise(item.id)}
                        className="text-neutral-400 hover:text-[#DC2626] cursor-pointer"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <h3 className="font-display font-bold text-base mt-1.5">{item.title}</h3>
                    <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2 leading-relaxed">{item.snippet || item.content || item.notes || ''}</p>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-neutral-100 dark:border-neutral-800">
                    <button
                      onClick={() => rateRevise(item.id, 'again')}
                      className="py-2 rounded-lg border border-[#DC2626] text-[#DC2626] text-xs font-bold hover:bg-[#FEF2F2] cursor-pointer"
                    >
                      Again (1d)
                    </button>
                    <button
                      onClick={() => rateRevise(item.id, 'good')}
                      className="py-2 rounded-lg bg-[#0A0A0A] dark:bg-white text-white dark:text-[#0A0A0A] text-xs font-bold cursor-pointer"
                    >
                      Good (+2d)
                    </button>
                    <button
                      onClick={() => rateRevise(item.id, 'easy')}
                      className="py-2 rounded-lg bg-[#DC2626] text-white text-xs font-bold hover:bg-[#B91C1C] cursor-pointer"
                    >
                      Easy (+4d)
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Semester 1–8 Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => {
              const active = semester === sem;
              const locked = sem > 1;
              return (
                <button
                  key={sem}
                  onClick={() => setSemester(sem)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#DC2626] border-[#DC2626] text-white'
                      : 'bg-white dark:bg-[#0F0F0F] border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300 hover:border-[#DC2626]'
                  }`}
                >
                  {locked && <Lock className="w-3 h-3" />}
                  Semester {sem}
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-mono text-neutral-500">
                <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Fetching Semester {semester} courses…
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="h-72 rounded-xl bg-neutral-200 dark:bg-neutral-900 animate-pulse" />
                ))}
              </div>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-[#DC2626]/40 bg-white dark:bg-[#0F0F0F] p-10 text-center space-y-3">
              <p className="text-sm font-medium text-[#DC2626]">{error}</p>
              <button
                onClick={loadCourses}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DC2626] text-white text-xs font-bold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Retry
              </button>
            </div>
          ) : courses.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-12 text-center space-y-2">
              <Lock className="w-8 h-8 text-[#DC2626] mx-auto" />
              <h3 className="font-display font-bold text-lg">No courses for Semester {semester}</h3>
              <p className="text-sm text-neutral-500 max-w-md mx-auto">
                The backend returned 0 courses for campus_id={campusToId(activeCampus)}, semester={semester}.
              </p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {courses.map((c, idx) => {
                const title = c.name || c.title || `Course ${c.id}`;
                const hasLab = Boolean(c.is_lab ?? c.hasLab);
                const lectureCount = Number(c.lecture_count ?? c.lectureCount ?? 0);
                const duration = c.duration || c.durationLabel || 'Self-paced';
                const locked = Boolean(c.locked);
                const code = c.code || `S${c.semester ?? semester}-${String(c.id).slice(-3).toUpperCase()}`;
                const pct = c.assessmentCount > 0 ? Math.round((c.assessmentAttempted / c.assessmentCount) * 100) : 0;
                return (
                  <article
                    key={c.id}
                    className="group rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] overflow-hidden flex flex-col hover:border-[#DC2626] transition-colors"
                  >
                    <CourseBanner
                      image={c.bannerImage || pickImage(title)}
                      pattern={c.bannerPattern || pickPattern(title, idx)}
                      code={code}
                      hasLab={hasLab}
                      locked={locked}
                    />
                    <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <div className="text-[11px] font-mono text-neutral-500">
                          Sem {c.semester ?? semester} · {lectureCount} lectures · {duration}
                        </div>
                        <h3 className="font-display font-bold text-base mt-1 leading-snug text-[#0A0A0A] dark:text-white">
                          {title}
                        </h3>
                        {(c.faculty_name || c.facultyName) && (
                          <p className="text-xs text-neutral-500 mt-1">{c.faculty_name || c.facultyName}</p>
                        )}
                        {c.description && (
                          <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-2 line-clamp-2 leading-relaxed">
                            {c.description}
                          </p>
                        )}
                      </div>

                      <div className="space-y-3">
                        {!locked && typeof c.assessmentCount === 'number' && c.assessmentCount > 0 && (
                          <div>
                            <div className="flex justify-between text-[11px] mb-1">
                              <span className="text-neutral-500">Assessments attempted</span>
                              <span className="font-mono font-bold tabular-nums">
                                {c.assessmentAttempted ?? 0}/{c.assessmentCount}
                              </span>
                            </div>
                            <div className="h-1.5 w-full bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
                              <div className="h-full bg-[#DC2626]" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        )}

                        {locked ? (
                          <div className="text-xs font-mono text-neutral-500 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                            Preview only · Locked
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                            <div className="flex items-center gap-3 text-[11px] font-semibold">
                              <button
                                onClick={() => onOpenCourse(String(c.id), 'content', c)}
                                className="text-neutral-600 dark:text-neutral-400 hover:text-[#DC2626] cursor-pointer"
                              >
                                Videos &amp; notes
                              </button>
                              <button
                                onClick={() => onOpenCourse(String(c.id), 'assessments', c)}
                                className="text-neutral-600 dark:text-neutral-400 hover:text-[#DC2626] cursor-pointer"
                              >
                                Assessments
                              </button>
                            </div>
                            <button
                              onClick={() => onOpenCourse(String(c.id), 'lectures', c)}
                              className="inline-flex items-center gap-1 text-xs font-bold text-[#DC2626] hover:underline cursor-pointer whitespace-nowrap"
                            >
                              View course <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
