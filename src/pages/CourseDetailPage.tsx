import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Play,
  Bookmark,
  CheckCircle2,
  FileText,
  ZoomIn,
  ZoomOut,
  Printer,
  RotateCcw,
  Send,
  ExternalLink,
  X,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { api, unwrapList } from '../lib/api';
import { useToast } from '../components/Toast';

export function CourseDetailPage({
  courseId,
  initialCourse,
  initialTab = 'lectures',
  onBack,
}: {
  courseId: string;
  initialCourse?: any;
  initialTab?: string;
  onBack: () => void;
}) {
  const { toast } = useToast();
  const [course, setCourse] = useState<any>(initialCourse || null);
  const [lectures, setLectures] = useState<any[]>([]);
  const [assessments, setAssessments] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [contents, setContents] = useState<any[]>([]);
  const [savedItems, setSavedItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<'lectures' | 'content' | 'assessments' | 'projects'>(
    (initialTab as any) || 'lectures'
  );
  const [activeLectureId, setActiveLectureId] = useState<string | number | null>(null);
  const [railTab, setRailTab] = useState<'ask' | 'notes' | 'highlights' | 'saved' | 'recent'>('notes');
  const [asmFilter, setAsmFilter] = useState<'all' | 'todo' | 'missed' | 'completed'>('all');
  const [pdfZoom, setPdfZoom] = useState(100);
  const [playing, setPlaying] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [aiInput, setAiInput] = useState('');
  const [aiReply, setAiReply] = useState('');
  const [completedIds, setCompletedIds] = useState<Record<string, boolean>>({});

  // Quiz Modal State
  const [activeQuiz, setActiveQuiz] = useState<any>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitting, setQuizSubmitting] = useState(false);
  const [quizResult, setQuizResult] = useState<any>(null);

  // Project submission state
  const [repoUrl, setRepoUrl] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [projNotes, setProjNotes] = useState('');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [cRes, lRes, aRes, pRes, ctRes, sRes] = await Promise.allSettled([
        initialCourse ? Promise.resolve(initialCourse) : api(`/api/courses/${courseId}`),
        api(`/api/lectures?course_id=${encodeURIComponent(courseId)}`),
        api(`/api/assessments?course_id=${encodeURIComponent(courseId)}`),
        api(`/api/projects?course_id=${encodeURIComponent(courseId)}`),
        api(`/api/content?course_id=${encodeURIComponent(courseId)}`),
        api('/api/saved-items'),
      ]);

      const allCoreFailed = lRes.status === 'rejected' && aRes.status === 'rejected';
      if (allCoreFailed) {
        const msg = (lRes as PromiseRejectedResult).reason?.message || 'Unable to load course data';
        setError(msg);
        toast(msg, 'error');
      }

      if (cRes.status === 'fulfilled' && cRes.value) {
        setCourse(cRes.value?.course || cRes.value);
      }
      const lecList = lRes.status === 'fulfilled' ? unwrapList(lRes.value, ['lectures']) : [];
      setLectures(lecList);
      if (lecList.length && activeLectureId == null) {
        setActiveLectureId(lecList[0].id);
      }

      setAssessments(aRes.status === 'fulfilled' ? unwrapList(aRes.value, ['assessments']) : []);

      const allProjects = pRes.status === 'fulfilled' ? unwrapList(pRes.value, ['projects']) : [];
      setProjects(
        allProjects.filter(
          (p: any) => p.course_id == null || String(p.course_id ?? p.courseId) === String(courseId)
        )
      );

      const allContent = ctRes.status === 'fulfilled' ? unwrapList(ctRes.value, ['content', 'contents', 'items']) : [];
      setContents(
        allContent.filter(
          (ct: any) => ct.course_id == null || String(ct.course_id ?? ct.courseId) === String(courseId)
        )
      );

      const allSaved = sRes.status === 'fulfilled' ? unwrapList(sRes.value, ['items', 'savedItems', 'saved_items']) : [];
      setSavedItems(allSaved);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setCourse(initialCourse || null);
    setActiveLectureId(null);
    load();
  }, [courseId]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-mono text-neutral-500">
          <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading course workspace…
        </div>
        <div className="h-96 rounded-xl bg-neutral-200 dark:bg-neutral-900 animate-pulse" />
      </div>
    );
  }

  if (error && lectures.length === 0 && assessments.length === 0) {
    return (
      <div className="rounded-xl border border-[#DC2626]/40 bg-white dark:bg-[#0F0F0F] p-10 text-center space-y-3">
        <button onClick={onBack} className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-[#DC2626] cursor-pointer">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to My Courses
        </button>
        <p className="text-sm font-medium text-[#DC2626]">{error}</p>
        <button
          onClick={load}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DC2626] text-white text-xs font-bold cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Retry
        </button>
      </div>
    );
  }

  const courseTitle = course?.name || course?.title || `Course #${courseId}`;
  const courseCode = course?.code || `CRS-${courseId}`;
  const hasLab = Boolean(course?.is_lab ?? course?.hasLab);

  const activeLectureIndex = Math.max(0, lectures.findIndex((l) => String(l.id) === String(activeLectureId)));
  const activeLecture = lectures[activeLectureIndex] || lectures[0] || null;
  const upNext = lectures[activeLectureIndex + 1] || null;

  const markComplete = (lec: any) => {
    const key = String(lec.id);
    const next = !(completedIds[key] ?? lec.completed);
    setCompletedIds((prev) => ({ ...prev, [key]: next }));
    toast(next ? 'Marked lecture complete locally.' : 'Marked incomplete.');
  };

  const saveToLibrary = async (kind: 'lecture' | 'note' | 'highlight' | 'revise', title: string, snippet: string) => {
    try {
      if (kind === 'revise') {
        await api('/api/revise', {
          method: 'POST',
          body: JSON.stringify({
            course_id: Number(courseId) || courseId,
            lecture_id: activeLecture?.id ?? null,
            title,
            snippet,
            mastery_level: 1,
          }),
        });
        toast('Added to Revise queue.');
      } else {
        await api('/api/saved-items', {
          method: 'POST',
          body: JSON.stringify({
            type: kind,
            kind,
            course_id: Number(courseId) || courseId,
            lecture_id: activeLecture?.id ?? null,
            title,
            snippet,
          }),
        });
        toast(`Saved to ${kind}s.`);
      }
      const sRes = await api('/api/saved-items').catch(() => []);
      setSavedItems(unwrapList(sRes, ['items', 'savedItems', 'saved_items']));
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const submitNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    await saveToLibrary(
      railTab === 'highlights' ? 'highlight' : 'note',
      activeLecture?.title || courseTitle,
      noteInput.trim()
    );
    setNoteInput('');
  };

  const askCourseAi = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiInput.trim()) return;
    setAiReply(
      'AI chat endpoint is not configured on localhost:4000. Use the Notes, Marks, or Saved tabs to record course notes directly to /api/saved-items.'
    );
    setAiInput('');
  };

  const parseQuestions = (asm: any): any[] => {
    if (Array.isArray(asm?.questions)) return asm.questions;
    if (typeof asm?.questions === 'string') {
      try {
        const parsed = JSON.parse(asm.questions);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        return [];
      }
    }
    return [];
  };

  const submitQuiz = async () => {
    if (!activeQuiz) return;
    const questions = parseQuestions(activeQuiz);
    const answers = questions.length
      ? questions.map((_: any, i: number) => quizAnswers[i] ?? -1)
      : Object.values(quizAnswers);
    setQuizSubmitting(true);
    try {
      const res = await api('/api/submissions', {
        method: 'POST',
        body: JSON.stringify({
          assessment_id: activeQuiz.id,
          answers,
        }),
      });
      setQuizResult(res);
      toast('Submission recorded on backend!');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setQuizSubmitting(false);
    }
  };

  const submitProject = async (projectId: string | number) => {
    try {
      await api('/api/project-submissions', {
        method: 'POST',
        body: JSON.stringify({
          project_id: projectId,
          course_id: Number(courseId) || courseId,
          repo_url: repoUrl,
          live_url: liveUrl,
          notes: projNotes,
        }),
      });
      toast('Project submitted to /api/project-submissions.');
      setRepoUrl('');
      setLiveUrl('');
      setProjNotes('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  const todayIso = new Date().toISOString().slice(0, 10);
  const filteredAssessments = assessments.filter((a: any) => {
    const done = Boolean(a.submission || a.submitted || a.completed);
    const due = a.due_date || a.dueDate || '';
    const missed = !done && due && due < todayIso;
    if (asmFilter === 'todo') return !done && !missed;
    if (asmFilter === 'missed') return missed;
    if (asmFilter === 'completed') return done;
    return true;
  });

  const savedByTab = savedItems.filter((s: any) => {
    const t = s.type || s.kind || '';
    if (railTab === 'notes') return t === 'note';
    if (railTab === 'highlights') return t === 'highlight';
    if (railTab === 'saved') return t === 'lecture' || t === 'revise';
    return true;
  });

  const activeCompleted = activeLecture ? Boolean(completedIds[String(activeLecture.id)] ?? activeLecture.completed) : false;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-[#DC2626] mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to My Courses
          </button>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2 py-0.5 rounded bg-[#0A0A0A] text-white font-mono text-[11px] font-bold">
              {courseCode}
            </span>
            {hasLab && (
              <span className="px-2 py-0.5 rounded-full bg-[#DC2626] text-white font-mono text-[10px] font-bold uppercase">
                LAB
              </span>
            )}
            <span className="text-xs text-neutral-500">
              {course?.faculty_name || course?.facultyName || `Semester ${course?.semester ?? 1}`}
              {course?.duration ? ` · ${course.duration}` : ''}
            </span>
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight mt-1">
            {courseTitle}
          </h1>
        </div>
      </div>

      {/* Main 4 Tabs: Lectures | Content | Assessments | Projects */}
      <div className="flex items-center gap-1 border-b border-neutral-200 dark:border-neutral-800 overflow-x-auto">
        {(['lectures', 'content', 'assessments', 'projects'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2.5 text-xs sm:text-sm font-bold capitalize border-b-2 whitespace-nowrap cursor-pointer transition-colors ${
              tab === t
                ? 'border-[#DC2626] text-[#DC2626]'
                : 'border-transparent text-neutral-500 hover:text-[#0A0A0A] dark:hover:text-white'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Split Workspace + Right Rail */}
      <div className="grid xl:grid-cols-12 gap-5 items-start">
        {/* Left Main Area */}
        <div className="xl:col-span-8 space-y-4">
          {tab === 'lectures' && (
            lectures.length === 0 ? (
              <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center text-sm text-neutral-500">
                No lectures published for this course yet.
              </div>
            ) : activeLecture && (
              <>
                <div className="rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-[#0A0A0A] text-white">
                  <div className="aspect-video relative flex flex-col items-center justify-center p-6 bg-gradient-to-br from-[#0A0A0A] via-[#141414] to-[#1F0707]">
                    <button
                      onClick={() => setPlaying((p) => !p)}
                      className="w-16 h-16 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] flex items-center justify-center cursor-pointer transition-transform active:scale-95 shadow-xl"
                      aria-label={playing ? 'Pause lecture' : 'Play lecture'}
                    >
                      <Play className={`w-7 h-7 text-white ${playing ? 'opacity-60' : 'ml-0.5'}`} />
                    </button>
                    <div className="mt-4 text-center max-w-lg">
                      <div className="text-[11px] font-mono text-[#FCA5A5] uppercase tracking-wider">
                        {playing ? 'Playing Session Preview' : 'Lecture Recording'}
                        {(activeLecture.duration_min ?? activeLecture.durationMin ?? activeLecture.duration)
                          ? ` · ${activeLecture.duration_min ?? activeLecture.durationMin ?? activeLecture.duration} min`
                          : ''}
                      </div>
                      <h2 className="font-display font-bold text-lg sm:text-xl mt-1">{activeLecture.title}</h2>
                    </div>
                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-neutral-800">
                      <div className="h-full bg-[#DC2626]" style={{ width: playing ? '68%' : activeCompleted ? '100%' : '35%' }} />
                    </div>
                  </div>

                  <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-800 bg-[#0F0F0F]">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        onClick={() => markComplete(activeLecture)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          activeCompleted
                            ? 'bg-white text-[#0A0A0A]'
                            : 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {activeCompleted ? 'Completed' : 'Mark as complete'}
                      </button>
                      <button
                        onClick={() => saveToLibrary('lecture', activeLecture.title, activeLecture.summary || activeLecture.description || '')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-700 text-xs font-semibold hover:border-[#DC2626] cursor-pointer"
                      >
                        <Bookmark className="w-3.5 h-3.5" /> Save
                      </button>
                      <button
                        onClick={() => saveToLibrary('revise', activeLecture.title, activeLecture.summary || activeLecture.description || activeLecture.title)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-700 text-xs font-semibold hover:border-[#DC2626] cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Add to Revise
                      </button>
                    </div>
                    {upNext && (
                      <button
                        onClick={() => {
                          setActiveLectureId(upNext.id);
                          setPlaying(false);
                        }}
                        className="text-xs font-semibold text-[#FCA5A5] hover:text-white cursor-pointer"
                      >
                        Up next: {upNext.title} →
                      </button>
                    )}
                  </div>
                </div>

                {(activeLecture.summary || activeLecture.description || activeLecture.keyPoints?.length > 0) && (
                  <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-4">
                    <div>
                      <h3 className="font-display font-bold text-base text-[#DC2626]">Summary &amp; Key Takeaways</h3>
                      <p className="text-sm text-neutral-600 dark:text-neutral-300 mt-1.5 leading-relaxed">
                        {activeLecture.summary || activeLecture.description || 'Lecture notes available in the Content tab.'}
                      </p>
                    </div>
                    {Array.isArray(activeLecture.keyPoints) && activeLecture.keyPoints.length > 0 && (
                      <ol className="red-dot-list space-y-2 text-sm">
                        {activeLecture.keyPoints.map((kp: string, idx: number) => (
                          <li key={idx} className="leading-relaxed">{kp}</li>
                        ))}
                      </ol>
                    )}
                    {activeLecture.codeSnippet && (
                      <div className="rounded-lg bg-[#0A0A0A] border border-neutral-800 overflow-hidden">
                        <div className="px-3.5 py-2 border-b border-neutral-800 flex items-center justify-between text-[11px] font-mono text-neutral-400">
                          <span>{activeLecture.codeSnippet.title}</span>
                          <span className="text-[#DC2626] uppercase">{activeLecture.codeSnippet.language}</span>
                        </div>
                        <pre className="p-4 text-xs font-mono text-white overflow-x-auto leading-relaxed">
                          <code>{activeLecture.codeSnippet.code}</code>
                        </pre>
                      </div>
                    )}
                  </div>
                )}

                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] divide-y divide-neutral-100 dark:divide-neutral-800">
                  {lectures.map((lec, idx) => {
                    const done = Boolean(completedIds[String(lec.id)] ?? lec.completed);
                    return (
                      <button
                        key={lec.id}
                        onClick={() => {
                          setActiveLectureId(lec.id);
                          setPlaying(false);
                        }}
                        className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
                          String(lec.id) === String(activeLecture?.id) ? 'bg-[#FEF2F2] dark:bg-red-950/30' : 'hover:bg-neutral-50 dark:hover:bg-neutral-900'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 tabular-nums ${
                            done ? 'bg-[#0A0A0A] text-white' : 'border border-[#DC2626] text-[#DC2626]'
                          }`}>
                            {done ? '✓' : (lec.order ?? idx + 1)}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold truncate">{lec.title}</div>
                            <div className="text-[11px] font-mono text-neutral-500">
                              {lec.type || 'Lecture'}{(lec.duration_min ?? lec.durationMin) ? ` · ${lec.duration_min ?? lec.durationMin}m` : ''}
                              {lec.date_label || lec.dateLabel ? ` · ${lec.date_label || lec.dateLabel}` : ''}
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] font-semibold text-[#DC2626] shrink-0">
                          {String(lec.id) === String(activeLecture?.id) ? 'Open' : 'Watch'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )
          )}

          {tab === 'content' && (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] overflow-hidden">
              <div className="px-4 py-3 bg-[#0A0A0A] text-white border-b-2 border-[#DC2626] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-mono">
                  <FileText className="w-4 h-4 text-[#DC2626]" />
                  <span>{activeLecture?.pdfNotesTitle || activeLecture?.title || courseTitle}.pdf</span>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setPdfZoom((z) => Math.max(80, z - 10))} className="p-1 hover:bg-neutral-800 rounded cursor-pointer">
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-mono tabular-nums">{pdfZoom}%</span>
                  <button onClick={() => setPdfZoom((z) => Math.min(130, z + 10))} className="p-1 hover:bg-neutral-800 rounded cursor-pointer">
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <button onClick={() => window.print()} className="p-1 hover:bg-neutral-800 rounded cursor-pointer ml-1">
                    <Printer className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="p-6 sm:p-8 bg-[#FAFAFA] dark:bg-[#0A0A0A] space-y-6" style={{ fontSize: `${pdfZoom}%` }}>
                <div className="border-b-2 border-[#0A0A0A] dark:border-white pb-4">
                  <div className="text-xs font-mono text-[#DC2626] uppercase tracking-wider font-bold">
                    upGrad School of Technology · Lecture Notes
                  </div>
                  <h2 className="font-display font-extrabold text-2xl mt-1">
                    {activeLecture?.pdfNotesTitle || activeLecture?.title || courseTitle}
                  </h2>
                  <p className="text-xs text-neutral-500 mt-1">{courseCode} · {courseTitle}</p>
                </div>
                {contents.length > 0 ? (
                  contents.map((sec: any, idx: number) => (
                    <div key={sec.id || idx} className="space-y-2">
                      <h3 className="font-display font-bold text-lg text-[#DC2626]">{sec.title || sec.heading || `Unit ${idx + 1}`}</h3>
                      <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed whitespace-pre-wrap">
                        {sec.body || sec.description || sec.content || ''}
                      </p>
                      {sec.url && (
                        <a href={sec.url} target="_blank" rel="noreferrer" className="text-xs font-mono text-[#DC2626] inline-flex items-center gap-1 hover:underline">
                          Open resource <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  ))
                ) : activeLecture?.pdfSections?.length ? (
                  activeLecture.pdfSections.map((sec: any, idx: number) => (
                    <div key={idx} className="space-y-2.5">
                      <h3 className="font-display font-bold text-lg text-[#DC2626]">{sec.heading}</h3>
                      <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">{sec.body}</p>
                      {sec.code && (
                        <pre className="rounded-lg bg-[#0A0A0A] text-white p-4 text-xs font-mono overflow-x-auto border border-neutral-800">
                          <code>{sec.code}</code>
                        </pre>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-neutral-500">No downloadable notes or content items returned from /api/content yet.</p>
                )}
              </div>
            </div>
          )}

          {tab === 'assessments' && (
            <div className="space-y-4">
              <div className="flex items-center gap-1.5 flex-wrap">
                {(['all', 'todo', 'missed', 'completed'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setAsmFilter(f)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold capitalize border cursor-pointer ${
                      asmFilter === f
                        ? 'bg-[#DC2626] text-white border-[#DC2626]'
                        : 'bg-white dark:bg-[#0F0F0F] border-neutral-200 dark:border-neutral-800'
                    }`}
                  >
                    {f === 'todo' ? 'To do' : f}
                  </button>
                ))}
              </div>
              {filteredAssessments.length === 0 ? (
                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-8 text-center text-sm text-neutral-500">
                  No assessments match this filter.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredAssessments.map((a: any) => {
                    const done = Boolean(a.submission || a.submitted || a.completed);
                    return (
                      <div
                        key={a.id}
                        className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-[11px] font-mono text-[#DC2626] font-semibold">
                            {a.kind || a.type || 'Assessment'}
                            {(a.duration_min ?? a.durationMin) ? ` · ${a.duration_min ?? a.durationMin} min` : ''}
                            {(a.total_marks ?? a.totalMarks) ? ` · ${a.total_marks ?? a.totalMarks} marks` : ''}
                            {(a.due_date || a.dueDate) ? ` · Due ${a.due_date || a.dueDate}` : ''}
                          </div>
                          <h3 className="font-display font-bold text-sm sm:text-base mt-0.5">{a.title || a.name}</h3>
                        </div>
                        {done ? (
                          <div className="flex items-center gap-2">
                            {a.submission?.score != null && (
                              <span className="px-3 py-1 rounded-full bg-[#0A0A0A] dark:bg-white text-white dark:text-[#0A0A0A] text-xs font-mono font-bold tabular-nums">
                                {a.submission.score}/{a.submission.totalMarks ?? a.total_marks ?? ''}
                              </span>
                            )}
                            <button
                              onClick={() => {
                                setActiveQuiz(a);
                                setQuizAnswers({});
                                setQuizResult(null);
                              }}
                              className="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                            >
                              Retake
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setActiveQuiz(a);
                              setQuizAnswers({});
                              setQuizResult(null);
                            }}
                            className="px-4 py-2 rounded-lg bg-[#DC2626] text-white text-xs font-bold hover:bg-[#B91C1C] cursor-pointer whitespace-nowrap"
                          >
                            Attempt quiz
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'projects' && (
            <div className="space-y-4">
              {projects.length === 0 ? (
                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-8 text-center text-sm text-neutral-500">
                  No capstone projects returned from /api/projects for this course yet.
                </div>
              ) : (
                projects.map((p: any) => (
                  <div key={p.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-mono text-[#DC2626] font-semibold">
                          {(p.due_date || p.dueDate) ? `Due ${p.due_date || p.dueDate}` : 'Project'}
                          {(p.max_marks ?? p.maxMarks) ? ` · ${p.max_marks ?? p.maxMarks} marks` : ''}
                        </span>
                        <h3 className="font-display font-extrabold text-lg mt-0.5">{p.title || p.name}</h3>
                      </div>
                    </div>
                    <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">{p.brief || p.description || ''}</p>
                    {Array.isArray(p.techStack || p.tech_stack) && (
                      <div className="flex flex-wrap gap-1.5">
                        {(p.techStack || p.tech_stack).map((t: string) => (
                          <span key={t} className="px-2.5 py-1 rounded bg-[#F4F4F5] dark:bg-neutral-900 font-mono text-[11px] border border-neutral-200 dark:border-neutral-800">
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 space-y-2.5">
                      <input
                        value={repoUrl}
                        onChange={(e) => setRepoUrl(e.target.value)}
                        placeholder="https://github.com/your-username/project-repo"
                        className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#DC2626]"
                      />
                      <input
                        value={liveUrl}
                        onChange={(e) => setLiveUrl(e.target.value)}
                        placeholder="Live demo URL (optional)"
                        className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#DC2626]"
                      />
                      <textarea
                        value={projNotes}
                        onChange={(e) => setProjNotes(e.target.value)}
                        rows={2}
                        placeholder="Implementation summary…"
                        className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#DC2626]"
                      />
                      <button
                        onClick={() => submitProject(p.id)}
                        className="px-4 py-2 rounded-lg bg-[#DC2626] text-white text-xs font-bold hover:bg-[#B91C1C] cursor-pointer"
                      >
                        Submit Project
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Right Rail: Ask AI / Notes / Highlights / Saved / Recent */}
        <aside className="xl:col-span-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] overflow-hidden sticky top-20">
          <div className="grid grid-cols-5 border-b border-neutral-200 dark:border-neutral-800 bg-[#FAFAFA] dark:bg-[#0A0A0A]">
            {([
              { id: 'ask', label: 'Ask AI' },
              { id: 'notes', label: 'Notes' },
              { id: 'highlights', label: 'Marks' },
              { id: 'saved', label: 'Saved' },
              { id: 'recent', label: 'Recent' },
            ] as const).map((rt) => (
              <button
                key={rt.id}
                onClick={() => setRailTab(rt.id)}
                className={`py-2.5 text-[11px] font-bold border-b-2 cursor-pointer transition-colors ${
                  railTab === rt.id ? 'border-[#DC2626] text-[#DC2626]' : 'border-transparent text-neutral-500'
                }`}
              >
                {rt.label}
              </button>
            ))}
          </div>

          <div className="p-4 space-y-3 min-h-[280px] max-h-[520px] overflow-y-auto">
            {railTab === 'ask' ? (
              <div className="space-y-3">
                <form onSubmit={askCourseAi} className="flex gap-2">
                  <input
                    value={aiInput}
                    onChange={(e) => setAiInput(e.target.value)}
                    placeholder={`Ask about ${courseCode}…`}
                    className="flex-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-xs outline-none focus:border-[#DC2626]"
                  />
                  <button type="submit" className="p-2 rounded-lg bg-[#DC2626] text-white cursor-pointer">
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>
                {aiReply && (
                  <div className="rounded-lg bg-[#FAFAFA] dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-3 text-xs leading-relaxed whitespace-pre-wrap">
                    {aiReply}
                  </div>
                )}
              </div>
            ) : (
              <>
                {(railTab === 'notes' || railTab === 'highlights') && (
                  <form onSubmit={submitNote} className="space-y-2">
                    <textarea
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      rows={3}
                      placeholder={railTab === 'notes' ? 'Write a lecture note…' : 'Paste a key highlight…'}
                      className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-xs outline-none focus:border-[#DC2626]"
                    />
                    <button
                      type="submit"
                      className="w-full py-1.5 rounded-lg bg-[#0A0A0A] dark:bg-white text-white dark:text-[#0A0A0A] text-xs font-bold cursor-pointer"
                    >
                      Save {railTab === 'notes' ? 'Note' : 'Highlight'}
                    </button>
                  </form>
                )}
                <div className="space-y-2">
                  {savedByTab.length === 0 ? (
                    <p className="text-xs text-neutral-500 text-center py-6">Nothing saved in this tab yet.</p>
                  ) : (
                    savedByTab.map((s: any) => (
                      <div key={s.id} className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-[#FAFAFA] dark:bg-neutral-900 p-3">
                        <div className="text-[10px] font-mono uppercase text-[#DC2626]">{s.kind || 'saved'}</div>
                        <div className="text-xs font-bold mt-0.5">{s.title}</div>
                        <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1 leading-relaxed">{s.snippet || s.content || ''}</p>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </aside>
      </div>

      {/* Live Quiz Modal */}
      {activeQuiz && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4" onClick={() => setActiveQuiz(null)}>
          <div
            className="w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#0A0A0A] text-white border-b-2 border-[#DC2626] flex items-center justify-between sticky top-0">
              <div>
                <div className="text-[10px] font-mono text-[#FCA5A5] uppercase">{activeQuiz.kind || 'Assessment'}</div>
                <h3 className="font-display font-bold text-sm">{activeQuiz.title || activeQuiz.name}</h3>
              </div>
              <button onClick={() => setActiveQuiz(null)} className="p-1 hover:bg-neutral-800 rounded cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-5">
              {quizResult ? (
                <div className="text-center space-y-3 py-4">
                  <div className="w-16 h-16 rounded-full bg-[#DC2626] text-white font-mono font-extrabold text-xl flex items-center justify-center mx-auto tabular-nums">
                    {quizResult?.score ?? quizResult?.submission?.score ?? 'OK'}
                  </div>
                  <h4 className="font-display font-bold text-lg">Assessment Submitted</h4>
                  <p className="text-sm text-neutral-500">Saved via POST /api/submissions.</p>
                  <button
                    onClick={() => setActiveQuiz(null)}
                    className="px-5 py-2 rounded-lg bg-[#0A0A0A] dark:bg-white text-white dark:text-[#0A0A0A] text-sm font-bold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <>
                  {parseQuestions(activeQuiz).length === 0 ? (
                    <div className="text-sm text-neutral-500 py-4 text-center">
                      This assessment has no structured questions in the response payload. You can still submit an attempt.
                    </div>
                  ) : (
                    parseQuestions(activeQuiz).map((q: any, qi: number) => (
                      <div key={q.id ?? qi} className="space-y-2">
                        <p className="text-sm font-semibold">
                          {qi + 1}. {q.prompt || q.question || q.text}
                        </p>
                        <div className="space-y-1.5">
                          {(q.options || []).map((opt: string, oi: number) => (
                            <button
                              key={oi}
                              type="button"
                              onClick={() => setQuizAnswers((prev) => ({ ...prev, [qi]: oi }))}
                              className={`w-full text-left px-3.5 py-2 rounded-lg border text-xs sm:text-sm cursor-pointer transition-colors ${
                                quizAnswers[qi] === oi
                                  ? 'border-[#DC2626] bg-[#FEF2F2] dark:bg-red-950/40 font-semibold text-[#DC2626]'
                                  : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-400'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                  <button
                    onClick={submitQuiz}
                    disabled={quizSubmitting}
                    className="w-full py-2.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-bold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2"
                  >
                    {quizSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    Submit Assessment
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
