import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import {
  ArrowRight,
  Clock,
  Star,
  Flame,
  Bell,
  PlayCircle,
  CheckCircle2,
  AlertTriangle,
  CalendarDays,
  BookOpen,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { api, campusQuery, unwrapList } from '../lib/api';
import { useToast } from '../components/Toast';
import type { CampusId, PageRoute, User } from '../lib/types';

export function DashboardPage({
  user,
  activeCampus,
  onNavigate,
}: {
  user: User;
  activeCampus: CampusId | 'all';
  onNavigate: (route: PageRoute, courseId?: string, initialTab?: string) => void;
}) {
  const { toast } = useToast();
  const [data, setData] = useState<any>(null);
  const [codingAttempts, setCodingAttempts] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ratingVal, setRatingVal] = useState(0);
  const [rated, setRated] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const q = campusQuery(activeCampus);
      const dash = await api<any>(`/api/my/dashboard${q ? `?${q}` : ''}`);
      setData(dash);

      // Optional enrichment from live generic CRUD + attendance breakdown endpoints
      const [attRes, codRes] = await Promise.allSettled([
        api<any>('/api/my/attendance'),
        api<any>('/api/coding-attempts'),
      ]);
      if (attRes.status === 'fulfilled') {
        const list = unwrapList(attRes.value, ['subjects', 'courses', 'breakdown']);
        setSubjects(list);
      } else {
        setSubjects([]);
      }
      if (codRes.status === 'fulfilled') {
        setCodingAttempts(unwrapList(codRes.value, ['attempts', 'submissions']));
      } else {
        setCodingAttempts([]);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard');
      toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [activeCampus]);

  const submitClassRating = (stars: number) => {
    setRatingVal(stars);
    setRated(true);
    toast(`Rated today's class ${stars}/5 (saved locally — no ratings API on backend).`);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-mono text-neutral-500 py-1">
          <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading live dashboard from backend…
        </div>
        <div className="h-14 rounded-xl bg-neutral-200 dark:bg-neutral-900 animate-pulse" />
        <div className="h-44 rounded-xl bg-neutral-200 dark:bg-neutral-900 animate-pulse" />
        <div className="grid lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 h-72 rounded-xl bg-neutral-200 dark:bg-neutral-900 animate-pulse" />
          <div className="lg:col-span-7 h-72 rounded-xl bg-neutral-200 dark:bg-neutral-900 animate-pulse" />
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-xl border border-[#DC2626]/40 bg-white dark:bg-[#0F0F0F] p-8 text-center space-y-3">
        <AlertTriangle className="w-8 h-8 text-[#DC2626] mx-auto" />
        <h2 className="font-display font-bold text-lg">Unable to load Dashboard</h2>
        <p className="text-sm text-neutral-500 max-w-md mx-auto">{error}</p>
        <button
          onClick={load}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DC2626] text-white text-xs font-bold cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Retry
        </button>
      </div>
    );
  }

  const attRaw = data?.attendance || {};
  const held = Number(attRaw.held ?? 0);
  const present = Number(attRaw.present ?? attRaw.attended ?? 0);
  const missed = Math.max(0, held - present);
  const required = Number(attRaw.required ?? 75);
  const pct = Number(attRaw.percent ?? attRaw.pct ?? (held > 0 ? Math.round((present / held) * 100) : 0));
  const atRisk = held > 0 && pct < required;

  const classesNeeded = atRisk ? Math.max(0, Math.ceil((required * held - 100 * present) / (100 - required))) : 0;
  const marginLabel = held === 0
    ? 'No attendance records yet'
    : atRisk
      ? `Attend next ${classesNeeded} class${classesNeeded === 1 ? '' : 'es'} to reach ${required}%`
      : `Above ${required}% requirement`;

  const donutData = held > 0
    ? [
        { name: 'Present', value: present },
        { name: 'Missed', value: missed },
      ]
    : [{ name: 'No data', value: 1 }];

  const notices: any[] = Array.isArray(data?.notices) ? data.notices : [];
  const upcomingEvents: any[] = Array.isArray(data?.upcomingEvents) ? data.upcomingEvents : [];
  const pendingAssessments: any[] = Array.isArray(data?.pendingAssessments) ? data.pendingAssessments : [];
  const courses: any[] = Array.isArray(data?.courses) ? data.courses : [];
  const firstCourse = courses[0];

  const campusName =
    typeof data?.campus === 'string'
      ? data.campus
      : data?.campus?.name || (activeCampus === 'pune' ? 'Pune Campus' : 'Tumkur Campus');
  const campusHost =
    data?.campus?.host_college ||
    data?.campus?.hostCollege ||
    (activeCampus === 'pune' ? 'DY Patil University' : 'SSIT');

  const acceptedCount = codingAttempts.filter((a) =>
    String(a.verdict || a.status || '').toLowerCase().includes('accept') || a.passed === true
  ).length;
  const failedCount = Math.max(0, codingAttempts.length - acceptedCount);
  const codingDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const codingChart = codingDays.map((day, idx) => {
    const dayItems = codingAttempts.filter((a) => {
      const d = new Date(a.created_at || a.submittedAt || Date.now());
      return !isNaN(d.getTime()) && ((d.getDay() + 6) % 7) === idx;
    });
    const acc = dayItems.filter((a) =>
      String(a.verdict || a.status || '').toLowerCase().includes('accept') || a.passed === true
    ).length;
    return { day, accepted: acc, failed: Math.max(0, dayItems.length - acc) };
  });
  const latestAccepted = codingAttempts.find((a) =>
    String(a.verdict || a.status || '').toLowerCase().includes('accept') || a.passed === true
  );

  const firstName = user.name.split(' ')[0];

  return (
    <div className="space-y-5">
      {/* Red PULSE Ticker from live notices */}
      {notices.length > 0 && (
        <div className="rounded-lg bg-[#DC2626] text-white overflow-hidden flex items-center">
          <div className="px-3 py-2 bg-[#0A0A0A] font-mono text-[11px] font-bold tracking-widest uppercase shrink-0 border-r border-red-400/40">
            PULSE
          </div>
          <div className="overflow-hidden flex-1 py-2">
            <div className="pulse-marquee gap-10 text-xs font-medium px-4">
              {[...notices, ...notices].map((n: any, i: number) => (
                <button
                  key={`${n.id}-${i}`}
                  onClick={() => onNavigate('notice')}
                  className="hover:underline whitespace-nowrap cursor-pointer"
                >
                  • {n.title}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Hero Greeting with NEXT Event Pill + 4 Core Student Answers */}
      <section className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 md:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="text-xs font-mono text-neutral-500">
              {campusName} · {campusHost} · Batch 2026–30
            </div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-[#0A0A0A] dark:text-white">
              Welcome back, <span className="notes-highlight">{firstName}</span>
            </h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              B.E. CSE (AI &amp; ML) · Semester {user.semester || 1} · First batch started 5 September 2026
            </p>
          </div>

          {upcomingEvents[0] && (
            <button
              onClick={() => onNavigate('events')}
              className="flex items-center gap-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[#FAFAFA] dark:bg-neutral-900 hover:border-[#DC2626] px-4 py-3 text-left transition-colors cursor-pointer shrink-0"
            >
              <div className="px-2 py-1 rounded-full bg-[#DC2626] text-white font-mono text-[10px] font-bold uppercase">
                NEXT
              </div>
              <div>
                <div className="text-xs font-bold text-[#0A0A0A] dark:text-white leading-tight">
                  {upcomingEvents[0].title || upcomingEvents[0].name}
                </div>
                <div className="text-[11px] font-mono text-neutral-500 mt-0.5 flex items-center gap-1.5">
                  <Clock className="w-3 h-3" />
                  {upcomingEvents[0].date || upcomingEvents[0].event_date || 'Upcoming'}
                  {upcomingEvents[0].venue ? ` · ${upcomingEvents[0].venue}` : ''}
                </div>
              </div>
            </button>
          )}
        </div>

        {/* 4 Core Student Answers */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5 pt-5 border-t border-neutral-100 dark:border-neutral-800">
          <button
            onClick={() => onNavigate('courses')}
            className="text-left rounded-lg border border-neutral-200 dark:border-neutral-800 p-3 hover:border-[#DC2626] transition-colors cursor-pointer"
          >
            <div className="text-[11px] text-neutral-500">Active courses</div>
            <div className="font-display font-bold text-lg tabular-nums mt-0.5">
              {courses.length} course{courses.length === 1 ? '' : 's'}
            </div>
            <div className="text-[11px] text-[#DC2626] font-medium truncate mt-0.5">
              {firstCourse?.name || firstCourse?.title || 'View courses'}
            </div>
          </button>

          <button
            onClick={() => onNavigate('courses')}
            className="text-left rounded-lg border border-neutral-200 dark:border-neutral-800 p-3 hover:border-[#DC2626] transition-colors cursor-pointer"
          >
            <div className="text-[11px] text-neutral-500">Pending assessments</div>
            <div className="font-display font-bold text-lg tabular-nums mt-0.5">
              {pendingAssessments.length} pending
            </div>
            <div className="text-[11px] text-neutral-600 dark:text-neutral-400 truncate mt-0.5">
              {pendingAssessments[0]?.title || 'All caught up'}
            </div>
          </button>

          <button
            onClick={() => onNavigate('events')}
            className="text-left rounded-lg border border-neutral-200 dark:border-neutral-800 p-3 hover:border-[#DC2626] transition-colors cursor-pointer"
          >
            <div className="text-[11px] text-neutral-500">Upcoming events</div>
            <div className="font-display font-bold text-lg tabular-nums mt-0.5">
              {upcomingEvents.length} event{upcomingEvents.length === 1 ? '' : 's'}
            </div>
            <div className="text-[11px] text-[#DC2626] font-medium truncate mt-0.5">
              {upcomingEvents[0]?.title || upcomingEvents[0]?.name || 'Browse events'}
            </div>
          </button>

          <button
            onClick={() => onNavigate('attendance')}
            className={`text-left rounded-lg border p-3 transition-colors cursor-pointer ${
              atRisk
                ? 'border-[#DC2626] bg-[#FEF2F2] dark:bg-red-950/30'
                : 'border-neutral-200 dark:border-neutral-800 hover:border-[#DC2626]'
            }`}
          >
            <div className="text-[11px] text-neutral-500">My attendance</div>
            <div className={`font-display font-bold text-lg tabular-nums mt-0.5 ${atRisk ? 'text-[#DC2626]' : ''}`}>
              {pct}%
            </div>
            <div className="text-[11px] text-neutral-600 dark:text-neutral-400 truncate mt-0.5">
              {marginLabel}
            </div>
          </button>
        </div>
      </section>

      {/* Rate Your Classes Bar */}
      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-[#0A0A0A] dark:text-white">Rate your recent class</div>
          <div className="text-xs text-neutral-500">
            {firstCourse?.name || firstCourse?.title || 'Semester 1 Session'}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              onClick={() => submitClassRating(n)}
              className={`p-2 rounded-lg border cursor-pointer transition-colors ${
                n <= ratingVal
                  ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                  : 'border-neutral-200 dark:border-neutral-800 text-neutral-400 hover:border-[#DC2626]'
              }`}
              aria-label={`Rate ${n} stars`}
            >
              <Star className={`w-4 h-4 ${n <= ratingVal ? 'fill-[#DC2626]' : ''}`} />
            </button>
          ))}
          {rated && <span className="text-xs font-semibold text-[#DC2626] ml-2">Saved</span>}
        </div>
      </div>

      {/* Main Analytics Split: Attendance Donut vs 75% | Coding Activity */}
      <div className="grid lg:grid-cols-12 gap-5 items-stretch">
        {/* Attendance Card */}
        <section className="lg:col-span-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="font-display font-bold text-base">Attendance vs {required}% Target</h2>
              <p className="text-xs text-neutral-500">Live records for {user.rollNumber || user.email}</p>
            </div>
            <button
              onClick={() => onNavigate('attendance')}
              className="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer whitespace-nowrap"
            >
              Details →
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 items-center">
            <div className="h-44 relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData}
                    dataKey="value"
                    innerRadius={52}
                    outerRadius={72}
                    startAngle={90}
                    endAngle={-270}
                    strokeWidth={0}
                  >
                    <Cell fill={held === 0 ? '#E5E5E5' : atRisk ? '#DC2626' : '#0A0A0A'} />
                    <Cell fill="#E5E5E5" />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className={`font-display font-extrabold text-2xl tabular-nums ${atRisk ? 'text-[#DC2626]' : ''}`}>
                  {pct}%
                </span>
                <span className="text-[10px] font-mono text-neutral-500 uppercase">
                  {atRisk ? `Below ${required}%` : `Target ${required}%`}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-center">
              {[
                { label: 'Present', val: present },
                { label: 'Missed', val: missed },
                { label: 'Held', val: held },
                { label: 'Required', val: `${required}%` },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-[#FAFAFA] dark:bg-neutral-900 py-2.5 px-2"
                >
                  <div className="font-mono font-bold text-lg tabular-nums">{stat.val}</div>
                  <div className="text-[10px] text-neutral-500 uppercase tracking-wider">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-neutral-100 dark:border-neutral-800 space-y-2.5 flex-1">
            {subjects.length === 0 ? (
              <p className="text-xs text-neutral-500 py-2">Subject-wise bars appear once attendance entries are recorded.</p>
            ) : (
              subjects.slice(0, 4).map((s: any, idx: number) => {
                const spct = Number(s.percent ?? s.pct ?? (s.held > 0 ? Math.round(((s.present ?? s.attended ?? 0) / s.held) * 100) : 0));
                return (
                  <div key={s.course_id || s.courseId || s.id || idx}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium truncate pr-2">{s.course_name || s.title || s.name || `Subject ${idx + 1}`}</span>
                      <span className={`font-mono font-bold tabular-nums ${spct < required ? 'text-[#DC2626]' : ''}`}>
                        {spct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${spct < required ? 'bg-[#DC2626]' : 'bg-[#0A0A0A] dark:bg-white'}`}
                        style={{ width: `${Math.min(100, spct)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
          {atRisk && (
            <div className="mt-3 flex items-center gap-2 text-xs font-semibold text-[#DC2626]">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {marginLabel}
            </div>
          )}
        </section>

        {/* Coding Activity Card */}
        <section className="lg:col-span-7 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display font-bold text-base">Coding Activity</h2>
              <p className="text-xs text-neutral-500">Live attempts from /api/coding-attempts</p>
            </div>
            <button
              onClick={() => onNavigate('coding-lab')}
              className="px-3 py-1.5 rounded-lg bg-[#0A0A0A] dark:bg-white text-white dark:text-[#0A0A0A] text-xs font-semibold hover:bg-[#DC2626] dark:hover:bg-[#DC2626] dark:hover:text-white transition-colors cursor-pointer"
            >
              Open Coding Lab
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-3 bg-[#FEF2F2] dark:bg-red-950/30">
              <div className="flex items-center gap-1 text-[11px] font-semibold text-[#DC2626]">
                <Flame className="w-3.5 h-3.5" /> Streak
              </div>
              <div className="font-mono font-bold text-xl tabular-nums mt-1">{user.streakDays || 0}d</div>
            </div>
            <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-3">
              <div className="text-[11px] text-neutral-500">Total</div>
              <div className="font-mono font-bold text-xl tabular-nums mt-1">{codingAttempts.length}</div>
            </div>
            <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-3">
              <div className="text-[11px] text-neutral-500">Accepted</div>
              <div className="font-mono font-bold text-xl tabular-nums mt-1">{acceptedCount}</div>
            </div>
            <div className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-3">
              <div className="text-[11px] text-neutral-500">Failed</div>
              <div className="font-mono font-bold text-xl tabular-nums text-[#DC2626] mt-1">{failedCount}</div>
            </div>
          </div>

          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={codingChart}>
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#737373' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#737373' }} axisLine={false} tickLine={false} width={24} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0A0A0A',
                    border: '1px solid #DC2626',
                    borderRadius: 8,
                    color: '#FFFFFF',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="accepted" name="Accepted" fill="#0A0A0A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="failed" name="Failed" fill="#DC2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {latestAccepted && (
            <div className="mt-3 pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-xs gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-[#DC2626] shrink-0" />
                <span className="truncate">
                  Latest accepted: <strong>{latestAccepted.problem_title || latestAccepted.problemTitle || `Problem #${latestAccepted.problem_id ?? ''}`}</strong>
                </span>
              </div>
              <span className="font-mono text-neutral-500 shrink-0">
                {latestAccepted.created_at ? new Date(latestAccepted.created_at).toLocaleDateString() : ''}
              </span>
            </div>
          )}
        </section>
      </div>

      {/* Continue Learning + Notices + Upcoming Events */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Continue Learning */}
        <section className="lg:col-span-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display font-bold text-base flex items-center gap-2">
                <PlayCircle className="w-4 h-4 text-[#DC2626]" /> Continue Learning
              </h2>
              <button
                onClick={() => onNavigate('revise')}
                className="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
              >
                Revise →
              </button>
            </div>
            {firstCourse ? (
              <div className="rounded-lg bg-[#0A0A0A] text-white p-4 border-b-2 border-[#DC2626]">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#FCA5A5]">
                  Sem {firstCourse.semester ?? 1}{firstCourse.is_lab ? ' · LAB' : ''} · {firstCourse.duration || 'Active'}
                </div>
                <h3 className="font-display font-bold text-base mt-1 leading-snug">
                  {firstCourse.name || firstCourse.title}
                </h3>
                <p className="text-xs text-neutral-400 mt-1 line-clamp-2">
                  {firstCourse.lecture_count ?? firstCourse.lectureCount ?? 0} lectures available in this course.
                </p>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-neutral-300 dark:border-neutral-700 p-6 text-center text-xs text-neutral-500">
                No courses returned for this campus yet.
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <button
              onClick={() =>
                firstCourse
                  ? onNavigate('course-detail', String(firstCourse.id), 'lectures')
                  : onNavigate('courses')
              }
              className="py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
            >
              {firstCourse ? 'Open Course' : 'Browse Courses'}
            </button>
            <button
              onClick={() => onNavigate('courses')}
              className="py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold hover:border-[#DC2626] cursor-pointer flex items-center justify-center gap-1"
            >
              <BookOpen className="w-3.5 h-3.5" /> All Courses
            </button>
          </div>
        </section>

        {/* Recent Notices */}
        <section className="lg:col-span-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display font-bold text-base flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#DC2626]" /> Notices
            </h2>
            <button onClick={() => onNavigate('notice')} className="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer">
              View all →
            </button>
          </div>
          {notices.length === 0 ? (
            <p className="text-xs text-neutral-500 py-6 text-center">No notices published yet.</p>
          ) : (
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {notices.slice(0, 4).map((n: any) => (
                <button
                  key={n.id}
                  onClick={() => onNavigate('notice')}
                  className="w-full py-2.5 text-left hover:text-[#DC2626] transition-colors cursor-pointer"
                >
                  <div className="text-[10px] font-mono uppercase text-neutral-500">
                    {n.category || 'Notice'} · {n.campus_id === 1 ? 'Tumkur' : n.campus_id === 2 ? 'Pune' : n.campus || 'All Campuses'}
                  </div>
                  <div className="text-xs font-semibold mt-0.5 leading-snug">{n.title}</div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Upcoming Events / Pending Assessments */}
        <section className="lg:col-span-3 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display font-bold text-base flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-[#DC2626]" /> Upcoming
            </h2>
            <button onClick={() => onNavigate('events')} className="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer">
              Events →
            </button>
          </div>
          {upcomingEvents.length === 0 ? (
            <p className="text-xs text-neutral-500 py-6 text-center">No upcoming events scheduled.</p>
          ) : (
            <ol className="red-dot-list space-y-3 text-xs">
              {upcomingEvents.slice(0, 4).map((ev: any) => (
                <li key={ev.id}>
                  <div className="font-bold leading-snug">{ev.title || ev.name}</div>
                  <div className="text-neutral-500 text-[11px]">
                    {ev.date || ev.event_date || 'TBA'}{ev.venue ? ` · ${ev.venue}` : ''}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
