import { useEffect, useState } from 'react';
import {
  Users,
  AlertTriangle,
  Bell,
  PartyPopper,
  FileCheck,
  Shield,
  Check,
  X,
  Loader2,
  RefreshCw,
  CheckSquare,
  BookOpen,
} from 'lucide-react';
import { api, campusQuery, campusToId, unwrapList } from '../lib/api';
import { UgSOT } from '../lib/ugsot-api-connector';
import { useToast } from '../components/Toast';
import { ROLE_LABELS, type CampusId, type PageRoute, type User } from '../lib/types';

type AdminTab = 'overview' | 'attendance' | 'courses' | 'notices' | 'leave_qrs' | 'events' | 'directory';

export function AdminPortal({
  user,
  activeCampus,
  onNavigate,
  onBadgesRefresh,
}: {
  user: User;
  activeCampus: CampusId | 'all';
  onNavigate: (r: PageRoute) => void;
  onBadgesRefresh: () => void;
}) {
  const { toast } = useToast();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<any>(null);
  const [courses, setCourses] = useState<any[]>([]);
  const [notices, setNotices] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Mark Attendance Form (UgSOT.markAttendance)
  const [attCourseId, setAttCourseId] = useState('');
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attMap, setAttMap] = useState<Record<string, boolean>>({});
  const [savingAtt, setSavingAtt] = useState(false);

  // Create Course Form (UgSOT.createCourse)
  const [crsName, setCrsName] = useState('');
  const [crsCampus, setCrsCampus] = useState<'tumkur' | 'pune'>(activeCampus === 'pune' ? 'pune' : 'tumkur');
  const [crsSemester, setCrsSemester] = useState(1);
  const [crsDuration, setCrsDuration] = useState('16 weeks');
  const [crsIsLab, setCrsIsLab] = useState(false);
  const [creatingCourse, setCreatingCourse] = useState(false);

  // Add Lecture Form (UgSOT.addLecture)
  const [lecCourseId, setLecCourseId] = useState('');
  const [lecTitle, setLecTitle] = useState('');
  const [lecDuration, setLecDuration] = useState(60);
  const [lecSummary, setLecSummary] = useState('');
  const [addingLecture, setAddingLecture] = useState(false);

  // Publish Notice Form (UgSOT.publishNotice)
  const [notTitle, setNotTitle] = useState('');
  const [notBody, setNotBody] = useState('');
  const [notCat, setNotCat] = useState('Academic');
  const [notCampus, setNotCampus] = useState<'tumkur' | 'pune'>(activeCampus === 'pune' ? 'pune' : 'tumkur');
  const [notPinned, setNotPinned] = useState(true);
  const [publishingNotice, setPublishingNotice] = useState(false);

  // Create Event Form (UgSOT.createEvent)
  const [evTitle, setEvTitle] = useState('');
  const [evClub, setEvClub] = useState('UgSOT Coding Collective');
  const [evCampus, setEvCampus] = useState<'tumkur' | 'pune'>(activeCampus === 'pune' ? 'pune' : 'tumkur');
  const [evDate, setEvDate] = useState('2027-01-14');
  const [evVenue, setEvVenue] = useState('UgSOT Main Wing');
  const [evDesc, setEvDesc] = useState('');
  const [creatingEvent, setCreatingEvent] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    const cq = campusQuery(activeCampus);
    try {
      const [ovRes, cRes, notRes, evRes, lvRes, qrRes, stRes, tcRes] = await Promise.allSettled([
        UgSOT.teacherOverview(),
        UgSOT.courses(campusToId(activeCampus), 1),
        api(`/api/notices${cq ? `?${cq}` : ''}`),
        api(`/api/events${cq ? `?${cq}` : ''}`),
        api('/api/leave'),
        api('/api/qrs'),
        UgSOT.list('students'),
        UgSOT.list('teachers'),
      ]);

      if (ovRes.status === 'fulfilled') {
        setOverview(ovRes.value);
      } else {
        setError(ovRes.reason?.message || 'Unable to load /api/teacher/overview');
        toast(ovRes.reason?.message || 'Unable to load teacher overview', 'error');
      }

      const courseList = cRes.status === 'fulfilled' ? unwrapList(cRes.value, ['courses']) : [];
      setCourses(courseList);
      if (courseList.length) {
        if (!attCourseId) setAttCourseId(String(courseList[0].id));
        if (!lecCourseId) setLecCourseId(String(courseList[0].id));
      }

      const stList = stRes.status === 'fulfilled' ? unwrapList(stRes.value, ['students']) : [];
      setStudents(stList);
      setAttMap((prev) => {
        const next = { ...prev };
        stList.forEach((s: any) => {
          if (next[String(s.id)] === undefined) next[String(s.id)] = true;
        });
        return next;
      });

      setNotices(notRes.status === 'fulfilled' ? unwrapList(notRes.value, ['notices']) : []);
      setEvents(evRes.status === 'fulfilled' ? unwrapList(evRes.value, ['events']) : []);
      setLeaves(lvRes.status === 'fulfilled' ? unwrapList(lvRes.value, ['leaves', 'leave']) : []);
      setTickets(qrRes.status === 'fulfilled' ? unwrapList(qrRes.value, ['tickets', 'qrs']) : []);
      setTeachers(tcRes.status === 'fulfilled' ? unwrapList(tcRes.value, ['teachers']) : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [activeCampus]);

  const saveAttendance = async () => {
    if (!attCourseId) {
      toast('Select a course first.', 'error');
      return;
    }
    if (students.length === 0) {
      toast('No students loaded from /api/students.', 'error');
      return;
    }
    setSavingAtt(true);
    try {
      const results = await Promise.allSettled(
        students.map((s: any) =>
          UgSOT.markAttendance(s.id, Number(attCourseId) || attCourseId, attDate, Boolean(attMap[String(s.id)]))
        )
      );
      const okCount = results.filter((r) => r.status === 'fulfilled').length;
      const failCount = results.length - okCount;
      if (failCount === 0) toast(`Attendance saved for ${okCount} students via POST /api/attendance.`);
      else toast(`Saved ${okCount}/${results.length} entries (${failCount} failed).`, 'error');
      load();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setSavingAtt(false);
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingCourse(true);
    try {
      await UgSOT.createCourse({
        name: crsName,
        campus_id: campusToId(crsCampus),
        semester: Number(crsSemester),
        duration: crsDuration,
        is_lab: crsIsLab ? 1 : 0,
        locked: 0,
      });
      toast('Course created via POST /api/courses!');
      setCrsName('');
      load();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setCreatingCourse(false);
    }
  };

  const handleAddLecture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lecCourseId) {
      toast('Select a course first.', 'error');
      return;
    }
    setAddingLecture(true);
    try {
      await UgSOT.addLecture({
        course_id: Number(lecCourseId) || lecCourseId,
        title: lecTitle,
        duration_min: Number(lecDuration),
        summary: lecSummary,
      });
      toast('Lecture added via POST /api/lectures!');
      setLecTitle('');
      setLecSummary('');
      load();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setAddingLecture(false);
    }
  };

  const publishNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishingNotice(true);
    try {
      await UgSOT.publishNotice({
        campus_id: campusToId(notCampus),
        category: notCat,
        title: notTitle,
        body: notBody,
        pinned: notPinned ? 1 : 0,
      });
      toast('Notice published — now live in Student Notice page and Dashboard!');
      setNotTitle('');
      setNotBody('');
      load();
      onBadgesRefresh();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setPublishingNotice(false);
    }
  };

  const createEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingEvent(true);
    try {
      await UgSOT.createEvent({
        campus_id: campusToId(evCampus),
        title: evTitle,
        club_name: evClub,
        date: evDate,
        venue: evVenue,
        description: evDesc,
        category: 'Club',
        capacity: 150,
      });
      toast('Event created and live in Student App!');
      setEvTitle('');
      setEvDesc('');
      load();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setCreatingEvent(false);
    }
  };

  const decideLeave = async (id: string | number, status: 'approved' | 'rejected') => {
    try {
      if (status === 'approved') await UgSOT.approveLeave(id);
      else await UgSOT.update('leave', id, { status: 'rejected' });
      toast(`Leave ${status}.`);
      load();
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  const resolveQrs = async (id: string | number) => {
    try {
      await UgSOT.resolveQrs(id);
      toast('QRS ticket resolved.');
      load();
      onBadgesRefresh();
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-mono text-neutral-500">
          <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading Teacher Command Center…
        </div>
        <div className="h-96 rounded-xl bg-neutral-200 dark:bg-neutral-900 animate-pulse" />
      </div>
    );
  }

  const stats = overview?.stats || overview?.counts || {};
  const atRiskStudents: any[] = Array.isArray(overview?.atRiskStudents)
    ? overview.atRiskStudents
    : Array.isArray(overview?.at_risk_students)
      ? overview.at_risk_students
      : [];
  const pendingLeaves: any[] = Array.isArray(overview?.pendingLeave)
    ? overview.pendingLeave
    : Array.isArray(overview?.pending_leave)
      ? overview.pending_leave
      : leaves.filter((l) => String(l.status || 'pending').toLowerCase() === 'pending');
  const pendingQrs: any[] = Array.isArray(overview?.pendingQrs)
    ? overview.pendingQrs
    : Array.isArray(overview?.pending_qrs)
      ? overview.pending_qrs
      : tickets.filter((t) => String(t.status || 'open').toLowerCase() !== 'resolved');

  const tabs: { id: AdminTab; label: string; icon: any }[] = [
    { id: 'overview', label: 'Overview', icon: Users },
    { id: 'attendance', label: 'Mark Attendance', icon: CheckSquare },
    { id: 'courses', label: 'Courses & Lectures', icon: BookOpen },
    { id: 'notices', label: 'Publish Notice', icon: Bell },
    { id: 'leave_qrs', label: 'Leave & QRS', icon: FileCheck },
    { id: 'events', label: 'Create Event', icon: PartyPopper },
    { id: 'directory', label: 'Directory', icon: Shield },
  ];

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-[#0A0A0A] text-white p-5 md:p-6 border-b-2 border-[#DC2626] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-[#DC2626] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
            {ROLE_LABELS[user.role]} · Full Control
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl mt-2">
            Teacher &amp; Admin <span className="text-[#DC2626]">Command Center</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Scope: <strong className="text-white uppercase">{activeCampus}</strong> · Powered by UgSOT API connector.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start md:self-auto">
          <button
            onClick={load}
            className="px-3 py-2 rounded-lg border border-neutral-700 hover:border-[#DC2626] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button
            onClick={() => onNavigate('dashboard')}
            className="px-4 py-2 rounded-lg border border-neutral-700 hover:border-[#DC2626] text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            Preview Student App →
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-[#DC2626]/40 bg-[#FEF2F2] dark:bg-red-950/30 px-4 py-2.5 text-xs text-[#DC2626] font-medium">
          {error}
        </div>
      )}

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                tab === t.id
                  ? 'bg-[#DC2626] border-[#DC2626] text-white'
                  : 'bg-white dark:bg-[#0F0F0F] border-neutral-200 dark:border-neutral-800 hover:border-[#DC2626]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Total Students', val: stats.totalStudents ?? stats.students ?? students.length },
              { label: 'Total Teachers', val: stats.totalTeachers ?? stats.teachers ?? teachers.length },
              { label: 'At-Risk (<75%)', val: atRiskStudents.length, red: true },
              { label: 'Pending Leave / QRS', val: pendingLeaves.length + pendingQrs.length, sub: `${pendingLeaves.length} leave · ${pendingQrs.length} QRS` },
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-4">
                <div className="text-xs text-neutral-500">{k.label}</div>
                <div className={`font-display font-extrabold text-2xl tabular-nums mt-1 ${k.red ? 'text-[#DC2626]' : ''}`}>{k.val}</div>
                {k.sub && <div className="text-[11px] font-mono text-neutral-400 mt-0.5">{k.sub}</div>}
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-2 gap-5">
            <div className="rounded-xl border border-[#DC2626]/50 bg-white dark:bg-[#0F0F0F] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-base text-[#DC2626] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" /> At-Risk Students (&lt;75% Attendance)
                </h2>
                <button onClick={() => setTab('attendance')} className="text-xs font-bold underline cursor-pointer">Mark attendance</button>
              </div>
              {atRiskStudents.length === 0 ? (
                <div className="py-8 text-center text-xs text-neutral-500">No at-risk students returned from /api/teacher/overview.</div>
              ) : (
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {atRiskStudents.map((s: any, idx: number) => (
                    <div key={s.id ?? idx} className="py-3 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="font-bold">{s.name || s.full_name}</div>
                        <div className="text-neutral-500 font-mono text-[10px]">{s.email || s.roll_number || s.rollNumber || ''}</div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-[#DC2626] text-white font-mono font-bold tabular-nums">
                        {s.percent ?? s.attendance_percent ?? s.attendancePct ?? '<75'}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-base">Pending Leave &amp; QRS Queue</h2>
                <button onClick={() => setTab('leave_qrs')} className="text-xs font-bold text-[#DC2626] hover:underline cursor-pointer">Open queue →</button>
              </div>
              {pendingLeaves.length === 0 && pendingQrs.length === 0 ? (
                <div className="py-8 text-center text-xs text-neutral-500">No pending leave or QRS items.</div>
              ) : (
                <div className="space-y-2 text-xs">
                  {pendingLeaves.slice(0, 3).map((l: any) => (
                    <div key={`lv-${l.id}`} className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2">
                      <span className="truncate"><strong>Leave:</strong> {l.student_name || l.studentName || l.type} — {l.reason}</span>
                      <button onClick={() => decideLeave(l.id, 'approved')} className="px-2.5 py-1 rounded bg-[#0A0A0A] text-white font-bold shrink-0 cursor-pointer">Approve</button>
                    </div>
                  ))}
                  {pendingQrs.slice(0, 3).map((q: any) => (
                    <div key={`qr-${q.id}`} className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2">
                      <span className="truncate"><strong>QRS:</strong> {q.title || q.subject}</span>
                      <button onClick={() => resolveQrs(q.id)} className="px-2.5 py-1 rounded bg-[#DC2626] text-white font-bold shrink-0 cursor-pointer">Resolve</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'attendance' && (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-4">
          <h3 className="font-display font-bold text-base">Mark Attendance (POST /api/attendance)</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            <select value={attCourseId} onChange={(e) => setAttCourseId(e.target.value)} className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0F0F0F] px-3 py-2 text-xs">
              {courses.length === 0 && <option value="">No courses available</option>}
              {courses.map((c: any) => <option key={c.id} value={String(c.id)}>{c.name || c.title}</option>)}
            </select>
            <input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-xs" />
          </div>
          {students.length === 0 ? (
            <p className="text-xs text-neutral-500 py-6 text-center">No students loaded from /api/students.</p>
          ) : (
            <div className="divide-y divide-neutral-100 dark:divide-neutral-800 max-h-96 overflow-y-auto">
              {students.map((s: any) => {
                const isPresent = attMap[String(s.id)] !== false;
                return (
                  <div key={s.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-bold">{s.name || s.full_name}</span>
                      <span className="font-mono text-neutral-500 ml-2">{s.email}</span>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => setAttMap((p) => ({ ...p, [String(s.id)]: true }))}
                        className={`px-3 py-1 rounded-md font-bold border cursor-pointer ${isPresent ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]' : 'border-neutral-200 dark:border-neutral-700'}`}
                      >
                        Present
                      </button>
                      <button
                        onClick={() => setAttMap((p) => ({ ...p, [String(s.id)]: false }))}
                        className={`px-3 py-1 rounded-md font-bold border cursor-pointer ${!isPresent ? 'bg-[#DC2626] text-white border-[#DC2626]' : 'border-neutral-200 dark:border-neutral-700'}`}
                      >
                        Absent
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <button onClick={saveAttendance} disabled={savingAtt} className="px-5 py-2.5 rounded-lg bg-[#DC2626] text-white text-xs font-bold cursor-pointer disabled:opacity-50 inline-flex items-center gap-2">
            {savingAtt && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Save Attendance
          </button>
        </div>
      )}

      {tab === 'courses' && (
        <div className="grid lg:grid-cols-2 gap-5">
          <form onSubmit={handleCreateCourse} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-3 h-fit">
            <h3 className="font-display font-bold text-base">Create Course (POST /api/courses)</h3>
            <input required value={crsName} onChange={(e) => setCrsName(e.target.value)} placeholder="Course name" className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-xs" />
            <div className="grid grid-cols-3 gap-2">
              <select value={crsCampus} onChange={(e) => setCrsCampus(e.target.value as 'tumkur' | 'pune')} className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0F0F0F] px-2 py-2 text-xs">
                <option value="tumkur">Tumkur (1)</option>
                <option value="pune">Pune (2)</option>
              </select>
              <input type="number" min={1} max={8} value={crsSemester} onChange={(e) => setCrsSemester(Number(e.target.value))} className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-xs" />
              <input value={crsDuration} onChange={(e) => setCrsDuration(e.target.value)} placeholder="Duration" className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-xs" />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input type="checkbox" checked={crsIsLab} onChange={(e) => setCrsIsLab(e.target.checked)} className="accent-[#DC2626]" />
              Includes Lab (is_lab = 1)
            </label>
            <button type="submit" disabled={creatingCourse} className="w-full py-2.5 rounded-lg bg-[#DC2626] text-white text-xs font-bold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2">
              {creatingCourse && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Create Course
            </button>
          </form>

          <form onSubmit={handleAddLecture} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-3 h-fit">
            <h3 className="font-display font-bold text-base">Add Lecture (POST /api/lectures)</h3>
            <select value={lecCourseId} onChange={(e) => setLecCourseId(e.target.value)} className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0F0F0F] px-3 py-2 text-xs">
              {courses.length === 0 && <option value="">No courses available</option>}
              {courses.map((c: any) => <option key={c.id} value={String(c.id)}>{c.name || c.title}</option>)}
            </select>
            <input required value={lecTitle} onChange={(e) => setLecTitle(e.target.value)} placeholder="Lecture title" className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-xs" />
            <input type="number" min={10} value={lecDuration} onChange={(e) => setLecDuration(Number(e.target.value))} placeholder="Duration (min)" className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-xs" />
            <textarea value={lecSummary} onChange={(e) => setLecSummary(e.target.value)} rows={3} placeholder="Lecture summary…" className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-xs" />
            <button type="submit" disabled={addingLecture} className="w-full py-2.5 rounded-lg bg-[#0A0A0A] dark:bg-white text-white dark:text-[#0A0A0A] text-xs font-bold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2">
              {addingLecture && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Add Lecture
            </button>
          </form>
        </div>
      )}

      {tab === 'notices' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <form onSubmit={publishNotice} className="lg:col-span-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-3 h-fit">
            <h3 className="font-display font-bold text-base">Publish Notice</h3>
            <input required value={notTitle} onChange={(e) => setNotTitle(e.target.value)} placeholder="Notice headline" className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <select value={notCat} onChange={(e) => setNotCat(e.target.value)} className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0F0F0F] px-2 py-2 text-xs">
                {['Academic', 'Exam', 'Event', 'Campus', 'Hostel', 'Admin'].map((c) => <option key={c}>{c}</option>)}
              </select>
              <select value={notCampus} onChange={(e) => setNotCampus(e.target.value as 'tumkur' | 'pune')} className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0F0F0F] px-2 py-2 text-xs">
                <option value="tumkur">Tumkur (campus_id=1)</option>
                <option value="pune">Pune (campus_id=2)</option>
              </select>
            </div>
            <textarea required value={notBody} onChange={(e) => setNotBody(e.target.value)} rows={4} placeholder="Notice body…" className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-xs" />
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input type="checkbox" checked={notPinned} onChange={(e) => setNotPinned(e.target.checked)} className="accent-[#DC2626]" />
              Pin notice at top (pinned: 1)
            </label>
            <button type="submit" disabled={publishingNotice} className="w-full py-2.5 rounded-lg bg-[#DC2626] text-white text-xs font-bold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2">
              {publishingNotice && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Publish Notice
            </button>
          </form>
          <div className="lg:col-span-7 space-y-2.5">
            {notices.length === 0 ? (
              <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center text-xs text-neutral-500">
                No notices published yet.
              </div>
            ) : notices.map((n: any) => (
              <div key={n.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-4">
                <div className="text-[10px] font-mono uppercase text-[#DC2626] font-bold">
                  {n.category} · {n.campus_id === 2 ? 'Pune' : 'Tumkur'} {n.pinned ? '· PINNED' : ''}
                </div>
                <h4 className="font-bold text-sm mt-0.5">{n.title}</h4>
                <p className="text-xs text-neutral-500 mt-1">{n.body}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'leave_qrs' && (
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-3">
            <h3 className="font-display font-bold text-base">Leave Approvals</h3>
            {leaves.length === 0 ? (
              <p className="text-xs text-neutral-500 py-6 text-center">No leave requests found.</p>
            ) : leaves.map((l) => {
              const st = String(l.status || 'pending').toLowerCase();
              return (
                <div key={l.id} className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <strong>{l.student_name || l.studentName || `Request #${l.id}`}</strong>
                    <span className="font-mono text-[#DC2626] uppercase font-bold">{l.status || 'pending'}</span>
                  </div>
                  <div className="text-neutral-500">{l.type} · {l.from_date || l.fromDate} → {l.to_date || l.toDate}: {l.reason}</div>
                  {st !== 'approved' && (
                    <div className="flex gap-2">
                      <button onClick={() => decideLeave(l.id, 'approved')} className="px-3 py-1 rounded bg-[#0A0A0A] text-white font-bold cursor-pointer inline-flex items-center gap-1"><Check className="w-3 h-3" /> Approve</button>
                      <button onClick={() => decideLeave(l.id, 'rejected')} className="px-3 py-1 rounded bg-[#DC2626] text-white font-bold cursor-pointer inline-flex items-center gap-1"><X className="w-3 h-3" /> Reject</button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-3">
            <h3 className="font-display font-bold text-base">QRS Resolution Queue</h3>
            {tickets.length === 0 ? (
              <p className="text-xs text-neutral-500 py-6 text-center">No QRS tickets found.</p>
            ) : tickets.map((t) => {
              const resolved = String(t.status || '').toLowerCase() === 'resolved';
              return (
                <div key={t.id} className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <strong>{t.title || t.subject}</strong>
                    <span className="font-mono uppercase text-[#DC2626] font-bold">{t.status || 'open'}</span>
                  </div>
                  <div className="text-neutral-500">{t.category}</div>
                  <p>{t.body || t.description}</p>
                  {!resolved && (
                    <button onClick={() => resolveQrs(t.id)} className="px-3 py-1 rounded bg-[#DC2626] text-white font-bold cursor-pointer">
                      Mark Resolved
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'events' && (
        <div className="space-y-5">
          <form onSubmit={createEvent} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-3">
            <h3 className="font-display font-bold text-base">Create Event (POST /api/events)</h3>
            <div className="grid sm:grid-cols-3 gap-3">
              <input required value={evTitle} onChange={(e) => setEvTitle(e.target.value)} placeholder="Event name" className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-xs" />
              <input required value={evClub} onChange={(e) => setEvClub(e.target.value)} placeholder="Club name" className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-xs" />
              <select value={evCampus} onChange={(e) => setEvCampus(e.target.value as 'tumkur' | 'pune')} className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0F0F0F] px-3 py-2 text-xs">
                <option value="tumkur">Tumkur (campus_id=1)</option>
                <option value="pune">Pune (campus_id=2)</option>
              </select>
              <input type="date" value={evDate} onChange={(e) => setEvDate(e.target.value)} className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-xs" />
              <input required value={evVenue} onChange={(e) => setEvVenue(e.target.value)} placeholder="Venue" className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-xs" />
              <input required value={evDesc} onChange={(e) => setEvDesc(e.target.value)} placeholder="Short description" className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-xs" />
            </div>
            <button type="submit" disabled={creatingEvent} className="px-4 py-2 rounded-lg bg-[#DC2626] text-white text-xs font-bold cursor-pointer disabled:opacity-50 inline-flex items-center gap-2">
              {creatingEvent && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Publish Event
            </button>
          </form>

          <div className="grid md:grid-cols-2 gap-4">
            {events.map((ev: any) => (
              <div key={ev.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-4 space-y-1">
                <div className="text-[10px] font-mono uppercase text-[#DC2626] font-bold">
                  {ev.date || ev.event_date || 'TBA'} · {ev.campus_id === 2 ? 'Pune' : 'Tumkur'}
                </div>
                <div className="font-bold text-sm">{ev.title || ev.name}</div>
                <p className="text-xs text-neutral-500">{ev.venue} · {ev.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'directory' && (
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-3">
            <h3 className="font-display font-bold text-base">Students ({students.length})</h3>
            {students.length === 0 ? (
              <p className="text-xs text-neutral-500 py-4 text-center">No student rows returned from /api/students.</p>
            ) : (
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs max-h-96 overflow-y-auto">
                {students.map((s) => (
                  <div key={s.id} className="py-2.5 flex justify-between gap-2">
                    <div>
                      <div className="font-bold">{s.name || s.full_name}</div>
                      <div className="text-neutral-500 font-mono text-[10px]">{s.email}</div>
                    </div>
                    <span className="font-mono text-[10px] uppercase text-neutral-500">{s.campus_id === 2 ? 'Pune' : 'Tumkur'}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-3">
            <h3 className="font-display font-bold text-base">Teachers ({teachers.length})</h3>
            {teachers.length === 0 ? (
              <p className="text-xs text-neutral-500 py-4 text-center">No teacher rows returned from /api/teachers.</p>
            ) : (
              <div className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs max-h-96 overflow-y-auto">
                {teachers.map((t) => (
                  <div key={t.id} className="py-2.5 flex justify-between gap-2">
                    <div>
                      <div className="font-bold">{t.name || t.full_name}</div>
                      <div className="text-neutral-500 font-mono text-[10px]">{t.email}</div>
                    </div>
                    <span className="font-mono text-[10px] uppercase text-[#DC2626]">{t.designation || t.role || 'Faculty'}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
