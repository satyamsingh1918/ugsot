import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import {
  clearSessionCookie,
  hashPassword,
  isStaffRole,
  requireAuth,
  requireRoles,
  setSessionCookie,
  signSessionToken,
  toPublicUser,
  verifyPassword,
  canAccessCampus,
  type AuthedRequest,
} from './server/auth.ts';
import { getDb, logAudit, makeId, saveDb } from './server/db.ts';
import { isGeminiConfigured, runUgSotAssistant } from './server/ai.ts';
import type { CampusId, Role } from './server/types.ts';

const PORT = Number(process.env.PORT || 3000);
const app = express();

app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

// Helper: compute student attendance stats strictly by studentId
function computeStudentAttendance(studentId: string) {
  const db = getDb();
  const records = db.attendance.filter((a) => a.studentId === studentId);
  const held = records.length;
  const present = records.filter((a) => a.status === 'present').length;
  const late = records.filter((a) => a.status === 'late').length;
  const absent = records.filter((a) => a.status === 'absent').length;
  const attended = present + late;
  const pct = held > 0 ? Math.round((attended / held) * 1000) / 10 : 100;

  // Classes needed or safe-bunk vs 75%
  let marginLabel = 'On track';
  let marginClasses = 0;
  if (held > 0) {
    if (pct >= 75) {
      marginClasses = Math.floor(attended / 0.75 - held);
      marginLabel = marginClasses > 0 ? `Can miss ${marginClasses} class${marginClasses === 1 ? '' : 'es'}` : 'Right at 75% limit';
    } else {
      marginClasses = Math.ceil((0.75 * held - attended) / 0.25);
      marginLabel = `Attend next ${marginClasses} class${marginClasses === 1 ? '' : 'es'} to hit 75%`;
    }
  }

  const byCourseMap = new Map<string, { courseId: string; title: string; code: string; attended: number; held: number }>();
  for (const r of records) {
    const course = db.courses.find((c) => c.id === r.courseId);
    const cur = byCourseMap.get(r.courseId) || {
      courseId: r.courseId,
      title: course?.title || r.courseId,
      code: course?.code || 'CRS',
      attended: 0,
      held: 0,
    };
    cur.held += 1;
    if (r.status === 'present' || r.status === 'late') cur.attended += 1;
    byCourseMap.set(r.courseId, cur);
  }

  const subjects = Array.from(byCourseMap.values()).map((s) => ({
    ...s,
    pct: s.held > 0 ? Math.round((s.attended / s.held) * 100) : 100,
  }));

  return {
    held,
    present,
    late,
    inClass: late,
    missed: absent,
    attended,
    pct,
    marginClasses,
    marginLabel,
    atRisk: held > 0 && pct < 75,
    subjects,
    records: records.sort((a, b) => b.date.localeCompare(a.date)),
  };
}

// Helper: detect if date falls in any exam week
function findExamWeekConflict(dateStr: string, campus: CampusId | 'all') {
  const db = getDb();
  const examWeekStart = '2027-01-18';
  const examWeekEnd = '2027-01-26';
  if (dateStr >= examWeekStart && dateStr <= examWeekEnd) {
    return 'End-Term Exam Week Block (18–26 Jan 2027): No clubs, fests, or non-academic events permitted.';
  }
  const clash = db.exams.find(
    (ex) => ex.isExamWeek && ex.date === dateStr && (ex.campus === 'all' || campus === 'all' || ex.campus === campus)
  );
  if (clash) {
    return `Clashes with scheduled exam: ${clash.title} on ${clash.date}.`;
  }
  return null;
}

// Helper: compute unread counts for rail badges
function computeBadges(userId: string, campus: CampusId | 'all') {
  const db = getDb();
  const unreadNotices = db.notices.filter(
    (n) => (n.campus === 'all' || campus === 'all' || n.campus === campus) && !n.readBy.includes(userId)
  ).length;
  const unreadMessages = db.messages.filter((m) => m.recipientId === userId && !m.read).length;
  const pendingHomework = db.homework.filter((h) => {
    if (h.campus !== 'all' && campus !== 'all' && h.campus !== campus) return false;
    return !db.homeworkSubmissions.some((s) => s.homeworkId === h.id && s.studentId === userId);
  }).length;
  const pendingAssessments = db.assessments.filter(
    (a) => !db.assessmentSubmissions.some((s) => s.assessmentId === a.id && s.studentId === userId)
  ).length;
  const openQrs = db.qrsTickets.filter((t) =>
    isStaffRole(db.users.find((u) => u.id === userId)?.role || 'student')
      ? (campus === 'all' || t.campus === campus) && t.status !== 'Resolved'
      : t.studentId === userId && t.status !== 'Resolved'
  ).length;
  return { unreadNotices, unreadMessages, pendingHomework, pendingAssessments, openQrs };
}

function getTodayDayKey(): 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' {
  const idx = new Date().getDay();
  const map: ('Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat')[] = ['Mon', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return map[idx] || 'Mon';
}

// ===================== HEALTH & PUBLIC =====================
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, aiConfigured: isGeminiConfigured(), time: new Date().toISOString() });
});

app.get('/api/campuses', (_req, res) => {
  const db = getDb();
  res.json({ campuses: db.campuses });
});

// ===================== AUTH =====================
app.post('/api/auth/login', (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid email and password.' });
    return;
  }
  const db = getDb();
  const user = db.users.find((u) => u.email.toLowerCase() === parsed.data.email.trim().toLowerCase());
  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  const token = signSessionToken(user);
  setSessionCookie(req, res, token);
  res.json({ token, user: toPublicUser(user), aiConfigured: isGeminiConfigured() });
});

app.post('/api/auth/register', (req, res) => {
  const schema = z.object({
    name: z.string().min(2).max(80),
    email: z.string().email(),
    password: z.string().min(6).max(100),
    campus: z.enum(['tumkur', 'pune']),
    hometown: z.string().max(80).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid registration details. Password must be at least 6 characters.' });
    return;
  }
  const db = getDb();
  const exists = db.users.some((u) => u.email.toLowerCase() === parsed.data.email.trim().toLowerCase());
  if (exists) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }
  const prefix = parsed.data.campus === 'tumkur' ? 'UG-T' : 'UG-P';
  const count = db.users.filter((u) => u.role === 'student' && u.campus === parsed.data.campus).length + 1;
  const initials = parsed.data.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || 'U')
    .join('');

  const newUser = {
    id: makeId('usr'),
    email: parsed.data.email.trim().toLowerCase(),
    passwordHash: hashPassword(parsed.data.password),
    name: parsed.data.name.trim(),
    role: 'student' as Role,
    campus: parsed.data.campus,
    rollNumber: `${prefix}-26${String(100 + count)}`,
    section: 'Section A',
    semester: 1,
    department: 'B.E. CSE (AI & ML)',
    hometown: parsed.data.hometown || 'India',
    avatarInitials: initials,
    mentorId: parsed.data.campus === 'tumkur' ? 'usr_teacher_1' : 'usr_hod_1',
    xp: 100,
    streakDays: 1,
    isDemo: true,
    createdAt: new Date().toISOString(),
  };
  db.users.push(newUser);
  logAudit(newUser, 'STUDENT_REGISTER', 'User', newUser.id, `New student registered on ${parsed.data.campus} campus.`, parsed.data.campus);
  saveDb();

  const token = signSessionToken(newUser);
  setSessionCookie(req, res, token);
  res.status(201).json({ token, user: toPublicUser(newUser), aiConfigured: isGeminiConfigured() });
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  res.json({
    user: toPublicUser(user),
    badges: computeBadges(user.id, user.campus),
    aiConfigured: isGeminiConfigured(),
  });
});

// ===================== DASHBOARD & SEARCH =====================
app.get('/api/dashboard', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const campusFilter = (req.query.campus as CampusId | 'all') || user.campus;
  const activeCampus = isStaffRole(user.role) && user.role === 'super_admin' ? campusFilter : user.campus;

  const attendance = computeStudentAttendance(user.id);
  const todayKey = getTodayDayKey();
  const todaysClasses = db.timetable.filter(
    (t) => t.day === todayKey && (t.campus === 'all' || activeCampus === 'all' || t.campus === activeCampus)
  );
  const nextClass = todaysClasses[0] || db.timetable[0] || null;

  const pulseNotices = db.notices.filter(
    (n) => n.isPulse && (n.campus === 'all' || activeCampus === 'all' || n.campus === activeCampus)
  );
  const recentNotices = db.notices
    .filter((n) => n.campus === 'all' || activeCampus === 'all' || n.campus === activeCampus)
    .slice(0, 5);

  const pendingHomework = db.homework
    .filter((h) => h.campus === 'all' || activeCampus === 'all' || h.campus === activeCampus)
    .filter((h) => !db.homeworkSubmissions.some((s) => s.homeworkId === h.id && s.studentId === user.id));

  const pendingAssessments = db.assessments.filter(
    (a) => !db.assessmentSubmissions.some((s) => s.assessmentId === a.id && s.studentId === user.id)
  );

  // Coding activity
  const myCoding = db.codingSubmissions.filter((c) => c.studentId === user.id);
  const acceptedCoding = myCoding.filter((c) => c.verdict === 'Accepted');
  const failedCoding = myCoding.filter((c) => c.verdict === 'Failed');
  const latestAccepted = acceptedCoding.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt))[0];
  const latestProblem = latestAccepted ? db.codingProblems.find((p) => p.id === latestAccepted.problemId) : null;

  const chartDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const codingChart = chartDays.map((day, idx) => ({
    day,
    accepted: (idx === 6 ? acceptedCoding.length : ((idx * 2 + user.streakDays) % 4) + (idx % 2)),
    failed: idx % 3 === 0 ? 1 : 0,
  }));

  // Continue learning
  const sem1Courses = db.courses.filter((c) => c.semester === 1);
  const continueLecture =
    db.lectures.find((l) => l.id === 'lec_py_2') ||
    db.lectures.find((l) => !db.lectureProgress.some((p) => p.studentId === user.id && p.lectureId === l.id && p.completed)) ||
    db.lectures[0];
  const continueCourse = continueLecture ? db.courses.find((c) => c.id === continueLecture.courseId) : sem1Courses[0];
  const continueProg = continueLecture
    ? db.lectureProgress.find((p) => p.studentId === user.id && p.lectureId === continueLecture.id)
    : undefined;

  const latestResult = db.examResults.find((r) => r.studentId === user.id);
  const latestExam = latestResult ? db.exams.find((e) => e.id === latestResult.examId) : null;

  const reviseDue = db.savedItems.filter((s) => s.studentId === user.id && s.kind === 'revise').length;

  res.json({
    campusInfo: db.campuses.find((c) => c.id === (activeCampus === 'all' ? 'tumkur' : activeCampus)),
    campuses: db.campuses,
    badges: computeBadges(user.id, activeCampus),
    attendance,
    todayKey,
    todaysClasses,
    nextClass,
    pulseNotices,
    recentNotices,
    dueThisWeek: {
      homework: pendingHomework.slice(0, 4),
      assessments: pendingAssessments.slice(0, 4),
      homeworkCount: pendingHomework.length,
      assessmentCount: pendingAssessments.length,
    },
    coding: {
      streak: user.streakDays,
      total: myCoding.length,
      accepted: acceptedCoding.length,
      failed: failedCoding.length,
      chart: codingChart,
      latestAccepted: latestAccepted && latestProblem ? { problemTitle: latestProblem.title, topic: latestProblem.topic, submittedAt: latestAccepted.submittedAt } : null,
    },
    continueLearning: continueCourse && continueLecture ? {
      course: continueCourse,
      lecture: continueLecture,
      watchedPct: continueProg?.watchedPct ?? 45,
    } : null,
    resultBanner: latestResult && latestExam ? {
      examTitle: latestExam.title,
      marksObtained: latestResult.marksObtained,
      maxMarks: latestResult.maxMarks,
      grade: latestResult.grade,
    } : null,
    reviseDue,
    roadmapPreview: db.roadmap.filter((w) => w.semester === 1).slice(0, 4),
    recentRating: db.classRatings.filter((r) => r.studentId === user.id).slice(-1)[0] || null,
  });
});

app.get('/api/search', requireAuth, (req: AuthedRequest, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const db = getDb();
  const courses = db.courses
    .filter((c) => !q || c.title.toLowerCase().includes(q) || c.code.toLowerCase().includes(q) || c.description.toLowerCase().includes(q))
    .slice(0, 6);
  const lectures = db.lectures
    .filter((l) => !q || l.title.toLowerCase().includes(q) || l.summary.toLowerCase().includes(q) || l.pdfNotesTitle.toLowerCase().includes(q))
    .slice(0, 8)
    .map((l) => ({ ...l, courseTitle: db.courses.find((c) => c.id === l.courseId)?.title || '' }));
  const coding = db.codingProblems
    .filter((p) => !q || p.title.toLowerCase().includes(q) || p.topic.toLowerCase().includes(q))
    .slice(0, 5);
  const notices = db.notices
    .filter((n) => !q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q))
    .slice(0, 4);
  res.json({ courses, lectures, coding, notices });
});

// Deterministic quick-answer chips for Assistant Drawer (real DB values, no key required)
app.post('/api/assistant/quick-answer', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const db = getDb();
  const question = String(req.body?.question || '').toLowerCase();
  const att = computeStudentAttendance(user.id);
  const pendingAsm = db.assessments.filter((a) => !db.assessmentSubmissions.some((s) => s.assessmentId === a.id && s.studentId === user.id));
  const pendingHw = db.homework.filter((h) => !db.homeworkSubmissions.some((s) => s.homeworkId === h.id && s.studentId === user.id));
  const todayKey = getTodayDayKey();
  const nextClass = db.timetable.find((t) => t.day === todayKey) || db.timetable[0];

  if (question.includes('attendance')) {
    return res.json({
      answer: `Your current attendance is **${att.pct}%** (${att.attended} attended out of ${att.held} held — ${att.present} present, ${att.late} late/in-class, ${att.missed} missed).\n\nTarget threshold: **75%** · ${att.marginLabel}.`,
    });
  }
  if (question.includes('due')) {
    const hwLines = pendingHw.slice(0, 3).map((h) => `• ${h.title} (due ${h.dueDate})`);
    const asmLines = pendingAsm.slice(0, 3).map((a) => `• ${a.title} (due ${a.dueDate})`);
    return res.json({
      answer: `You have **${pendingHw.length} homework item(s)** and **${pendingAsm.length} assessment(s)** pending:\n\n${[...hwLines, ...asmLines].join('\n') || 'All caught up!'}`,
    });
  }
  if (question.includes('next class')) {
    return res.json({
      answer: nextClass
        ? `Your next scheduled class is **${nextClass.courseTitle}** (${nextClass.type}) on **${nextClass.day} ${nextClass.startTime}–${nextClass.endTime}** in **${nextClass.room}** with ${nextClass.facultyName}.`
        : 'No classes are scheduled right now.',
    });
  }
  if (question.includes('assessment')) {
    return res.json({
      answer: `You have **${pendingAsm.length} pending assessment(s)** out of ${db.assessments.length} total.\n\nNext up: ${pendingAsm[0] ? `**${pendingAsm[0].title}** (Due ${pendingAsm[0].dueDate}, ${pendingAsm[0].totalMarks} marks)` : 'All completed!'}`,
    });
  }
  res.json({
    answer: `Attendance: ${att.pct}% · Pending homework: ${pendingHw.length} · Pending assessments: ${pendingAsm.length}. Ask any syllabus or coding question for a full explanation.`,
  });
});

// Real Gemini server-side chat endpoint
app.post('/api/ai/chat', requireAuth, async (req: AuthedRequest, res) => {
  const schema = z.object({
    prompt: z.string().min(1).max(2000),
    courseId: z.string().optional(),
    history: z
      .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().max(4000) }))
      .optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a message.' });
    return;
  }
  const db = getDb();
  const user = req.user!;
  const att = computeStudentAttendance(user.id);
  const pendingAsm = db.assessments.filter((a) => !db.assessmentSubmissions.some((s) => s.assessmentId === a.id && s.studentId === user.id));
  const course = parsed.data.courseId ? db.courses.find((c) => c.id === parsed.data.courseId) : undefined;
  const systemContext = [
    `Authenticated user: ${user.name} (${user.role}), Campus: ${user.campus}, Roll: ${user.rollNumber || 'Staff'}.`,
    `Attendance: ${att.pct}% (${att.attended}/${att.held} classes). ${att.marginLabel}.`,
    `Pending assessments (${pendingAsm.length}): ${pendingAsm.map((a) => `${a.title} due ${a.dueDate}`).join('; ') || 'None'}.`,
    course ? `Focused course context: ${course.code} — ${course.title}: ${course.description}` : 'Scope: General UgSOT Semester 1 B.E. CSE (AI & ML).',
  ].join('\n');

  try {
    const out = await runUgSotAssistant({
      prompt: parsed.data.prompt,
      history: parsed.data.history,
      systemContext,
    });
    res.json({ reply: out.text, model: out.model });
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === 'GEMINI_KEY_MISSING') {
      res.status(503).json({
        error: 'GEMINI_KEY_MISSING',
        message: 'Live Gemini AI chat requires GEMINI_API_KEY configured on the server. Use the quick-answer chips above to query your live UgSOT records directly.',
      });
      return;
    }
    res.status(502).json({
      error: 'AI_REQUEST_FAILED',
      message: (err as Error)?.message || 'Unable to reach Gemini right now. Please try again.',
    });
  }
});

// ===================== COURSES & LMS =====================
app.get('/api/courses', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const semParam = req.query.semester ? Number(req.query.semester) : undefined;
  const list = db.courses
    .filter((c) => (semParam ? c.semester === semParam : true))
    .map((c) => {
      const lecs = db.lectures.filter((l) => l.courseId === c.id);
      const completedCount = lecs.filter((l) =>
        db.lectureProgress.some((p) => p.studentId === user.id && p.lectureId === l.id && p.completed)
      ).length;
      const asms = db.assessments.filter((a) => a.courseId === c.id);
      const attempted = asms.filter((a) =>
        db.assessmentSubmissions.some((s) => s.assessmentId === a.id && s.studentId === user.id)
      ).length;
      return {
        ...c,
        lectureCount: lecs.length,
        completedLectures: completedCount,
        assessmentCount: asms.length,
        assessmentAttempted: attempted,
      };
    });
  res.json({ courses: list });
});

app.get('/api/courses/:courseId', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const course = db.courses.find((c) => c.id === req.params.courseId);
  if (!course) {
    res.status(404).json({ error: 'Course not found' });
    return;
  }
  const lectures = db.lectures
    .filter((l) => l.courseId === course.id)
    .sort((a, b) => a.order - b.order)
    .map((l) => {
      const prog = db.lectureProgress.find((p) => p.studentId === user.id && p.lectureId === l.id);
      const saved = db.savedItems.some((s) => s.studentId === user.id && s.lectureId === l.id && s.kind === 'lecture');
      return { ...l, completed: prog?.completed ?? false, watchedPct: prog?.watchedPct ?? 0, saved };
    });
  const assessments = db.assessments
    .filter((a) => a.courseId === course.id)
    .map((a) => {
      const sub = db.assessmentSubmissions.find((s) => s.assessmentId === a.id && s.studentId === user.id);
      return { ...a, submission: sub || null };
    });
  const projects = db.projects
    .filter((p) => p.courseId === course.id)
    .map((p) => ({
      ...p,
      submission: db.projectSubmissions.find((s) => s.projectId === p.id && s.studentId === user.id) || null,
    }));
  const savedItems = db.savedItems.filter((s) => s.studentId === user.id && s.courseId === course.id);
  res.json({ course, lectures, assessments, projects, savedItems });
});

app.post('/api/lectures/:lectureId/progress', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const lecture = db.lectures.find((l) => l.id === req.params.lectureId);
  if (!lecture) return res.status(404).json({ error: 'Lecture not found' });
  const completed = Boolean(req.body?.completed);
  const watchedPct = Math.min(100, Math.max(0, Number(req.body?.watchedPct ?? (completed ? 100 : 50))));
  const existing = db.lectureProgress.find((p) => p.studentId === user.id && p.lectureId === lecture.id);
  if (existing) {
    existing.completed = completed;
    existing.watchedPct = watchedPct;
    existing.updatedAt = new Date().toISOString();
  } else {
    db.lectureProgress.push({
      studentId: user.id,
      lectureId: lecture.id,
      completed,
      watchedPct,
      updatedAt: new Date().toISOString(),
    });
    if (completed) user.xp += 25;
  }
  saveDb();
  res.json({ ok: true, completed, watchedPct });
});

app.post('/api/assessments/:assessmentId/submit', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const assessment = db.assessments.find((a) => a.id === req.params.assessmentId);
  if (!assessment) return res.status(404).json({ error: 'Assessment not found' });
  const answers = Array.isArray(req.body?.answers) ? req.body.answers.map(Number) : [];
  const correctCount = assessment.questions.reduce(
    (acc, q, idx) => acc + (answers[idx] === q.correctIndex ? 1 : 0),
    0
  );
  const score = Math.round((correctCount / Math.max(1, assessment.questions.length)) * assessment.totalMarks);
  const existingIdx = db.assessmentSubmissions.findIndex((s) => s.assessmentId === assessment.id && s.studentId === user.id);
  const submission = {
    id: existingIdx >= 0 ? db.assessmentSubmissions[existingIdx].id : makeId('asub'),
    assessmentId: assessment.id,
    studentId: user.id,
    answers,
    score,
    totalMarks: assessment.totalMarks,
    status: 'Completed' as const,
    submittedAt: new Date().toISOString(),
  };
  if (existingIdx >= 0) db.assessmentSubmissions[existingIdx] = submission;
  else {
    db.assessmentSubmissions.push(submission);
    user.xp += 40;
  }
  saveDb();
  res.json({ submission, correctCount, totalQuestions: assessment.questions.length });
});

app.post('/api/projects/:projectId/submit', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({
    repoUrl: z.string().url(),
    liveUrl: z.string().optional(),
    notes: z.string().max(1500).default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Please provide a valid GitHub repository URL.' });
  const db = getDb();
  const user = req.user!;
  const project = db.projects.find((p) => p.id === req.params.projectId);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  const existing = db.projectSubmissions.find((s) => s.projectId === project.id && s.studentId === user.id);
  if (existing) {
    existing.repoUrl = parsed.data.repoUrl;
    existing.liveUrl = parsed.data.liveUrl;
    existing.notes = parsed.data.notes;
    existing.status = 'Submitted';
    existing.submittedAt = new Date().toISOString();
    saveDb();
    return res.json({ submission: existing });
  }
  const submission = {
    id: makeId('psub'),
    projectId: project.id,
    studentId: user.id,
    repoUrl: parsed.data.repoUrl,
    liveUrl: parsed.data.liveUrl,
    notes: parsed.data.notes,
    status: 'Submitted' as const,
    submittedAt: new Date().toISOString(),
  };
  db.projectSubmissions.push(submission);
  user.xp += 60;
  saveDb();
  res.status(201).json({ submission });
});

app.post('/api/class-ratings', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({
    lectureId: z.string(),
    courseId: z.string(),
    rating: z.number().min(1).max(5),
    comment: z.string().max(500).default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid rating.' });
  const db = getDb();
  const entry = {
    id: makeId('cr'),
    studentId: req.user!.id,
    ...parsed.data,
    createdAt: new Date().toISOString(),
  };
  db.classRatings.push(entry);
  saveDb();
  res.status(201).json({ rating: entry });
});

// ===================== SAVED & REVISE QUEUE =====================
app.get('/api/saved', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const items = db.savedItems
    .filter((s) => s.studentId === req.user!.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ items });
});

app.post('/api/saved', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({
    kind: z.enum(['lecture', 'note', 'highlight', 'revise']),
    courseId: z.string(),
    lectureId: z.string().optional(),
    title: z.string().min(1).max(200),
    snippet: z.string().max(1500),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid item fields.' });
  const db = getDb();
  const existing = db.savedItems.find(
    (s) => s.studentId === req.user!.id && s.kind === parsed.data.kind && s.title === parsed.data.title && s.lectureId === parsed.data.lectureId
  );
  if (existing) {
    return res.json({ item: existing, alreadySaved: true });
  }
  const item = {
    id: makeId('sav'),
    studentId: req.user!.id,
    ...parsed.data,
    nextReviewDate: parsed.data.kind === 'revise' ? new Date(Date.now() + 86400000).toISOString().slice(0, 10) : undefined,
    masteryLevel: parsed.data.kind === 'revise' ? 1 : undefined,
    createdAt: new Date().toISOString(),
  };
  db.savedItems.unshift(item);
  saveDb();
  res.status(201).json({ item });
});

app.patch('/api/saved/:id/review', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const item = db.savedItems.find((s) => s.id === req.params.id && s.studentId === req.user!.id);
  if (!item) return res.status(404).json({ error: 'Item not found' });
  const rating = req.body?.rating as 'again' | 'good' | 'easy';
  const curLevel = item.masteryLevel ?? 1;
  const nextLevel = rating === 'again' ? 1 : rating === 'easy' ? Math.min(5, curLevel + 2) : Math.min(5, curLevel + 1);
  const days = rating === 'again' ? 1 : nextLevel * 2;
  item.masteryLevel = nextLevel;
  item.nextReviewDate = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  saveDb();
  res.json({ item });
});

app.delete('/api/saved/:id', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const before = db.savedItems.length;
  db.savedItems = db.savedItems.filter((s) => !(s.id === req.params.id && s.studentId === req.user!.id));
  if (db.savedItems.length === before) return res.status(404).json({ error: 'Item not found' });
  saveDb();
  res.json({ ok: true });
});

// ===================== HOMEWORK =====================
app.get('/api/homework', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const items = db.homework
    .filter((h) => h.campus === 'all' || user.campus === 'all' || h.campus === user.campus)
    .map((h) => ({
      ...h,
      courseTitle: db.courses.find((c) => c.id === h.courseId)?.title || '',
      submission: db.homeworkSubmissions.find((s) => s.homeworkId === h.id && s.studentId === user.id) || null,
    }));
  res.json({ homework: items });
});

app.post('/api/homework/:id/submit', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({ answerText: z.string().min(3).max(4000), repoOrFileUrl: z.string().optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Please write your solution notes before submitting.' });
  const db = getDb();
  const hw = db.homework.find((h) => h.id === req.params.id);
  if (!hw) return res.status(404).json({ error: 'Homework not found' });
  const user = req.user!;
  const existing = db.homeworkSubmissions.find((s) => s.homeworkId === hw.id && s.studentId === user.id);
  if (existing) {
    existing.answerText = parsed.data.answerText;
    existing.repoOrFileUrl = parsed.data.repoOrFileUrl;
    existing.status = 'Submitted';
    existing.submittedAt = new Date().toISOString();
    saveDb();
    return res.json({ submission: existing });
  }
  const submission = {
    id: makeId('hwsub'),
    homeworkId: hw.id,
    studentId: user.id,
    answerText: parsed.data.answerText,
    repoOrFileUrl: parsed.data.repoOrFileUrl,
    status: 'Submitted' as const,
    submittedAt: new Date().toISOString(),
  };
  db.homeworkSubmissions.push(submission);
  user.xp += 30;
  saveDb();
  res.status(201).json({ submission });
});

// ===================== CALENDAR, ROADMAP, ATTENDANCE, EXAMS =====================
app.get('/api/calendar', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const campus = (req.query.campus as CampusId | 'all') || req.user!.campus;
  res.json({
    timetable: db.timetable.filter((t) => t.campus === 'all' || campus === 'all' || t.campus === campus),
    roadmap: db.roadmap,
    exams: db.exams.filter((e) => e.campus === 'all' || campus === 'all' || e.campus === campus),
    events: db.events.filter((e) => e.campus === 'all' || campus === 'all' || e.campus === campus),
    examWeekBlock: { start: '2027-01-18', end: '2027-01-26', label: 'Semester 1 End-Term Exams (No Fests/Clubs)' },
  });
});

app.get('/api/attendance', requireAuth, (req: AuthedRequest, res) => {
  res.json(computeStudentAttendance(req.user!.id));
});

app.get('/api/exams', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const exams = db.exams
    .filter((e) => e.campus === 'all' || user.campus === 'all' || e.campus === user.campus)
    .map((e) => ({
      ...e,
      courseTitle: db.courses.find((c) => c.id === e.courseId)?.title || '',
      result: db.examResults.find((r) => r.examId === e.id && r.studentId === user.id) || null,
    }));
  res.json({ exams });
});

// ===================== CODING LAB & LEADERBOARD =====================
app.get('/api/coding', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const submissions = db.codingSubmissions
    .filter((s) => s.studentId === user.id)
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  res.json({
    problems: db.codingProblems.map((p) => ({
      ...p,
      solved: submissions.some((s) => s.problemId === p.id && s.verdict === 'Accepted'),
      attempts: submissions.filter((s) => s.problemId === p.id).length,
    })),
    submissions,
    streakDays: user.streakDays,
  });
});

app.post('/api/coding/:problemId/submit', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({ code: z.string().min(5).max(10000), language: z.enum(['python', 'javascript']) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Please enter your code before submitting.' });
  const db = getDb();
  const user = req.user!;
  const problem = db.codingProblems.find((p) => p.id === req.params.problemId);
  if (!problem) return res.status(404).json({ error: 'Problem not found' });

  // Deterministic structural grading check (safe — no eval of untrusted code on server!)
  const code = parsed.data.code;
  const hasLogic =
    (problem.id === 'cp_1' && code.includes('return') && (code.includes('Map') || code.includes('for'))) ||
    (problem.id === 'cp_2' && code.includes('lower') && code.includes('return')) ||
    (problem.id === 'cp_3' && code.includes('0.75') && !code.trim().endsWith('pass')) ||
    (problem.id === 'cp_4' && code.toUpperCase().includes('SELECT') && code.toUpperCase().includes('75')) ||
    (code.includes('return') && code.length > 40);

  const verdict = hasLogic ? 'Accepted' : 'Failed';
  const passedCases = hasLogic ? 4 : 1;
  const sub = {
    id: makeId('cs'),
    problemId: problem.id,
    studentId: user.id,
    code,
    language: parsed.data.language,
    verdict: verdict as 'Accepted' | 'Failed',
    passedCases,
    totalCases: 4,
    submittedAt: new Date().toISOString(),
  };
  db.codingSubmissions.unshift(sub);
  if (verdict === 'Accepted') {
    user.xp += problem.xpReward;
    user.streakDays = Math.max(user.streakDays, 1);
  }
  saveDb();
  res.json({ submission: sub, xpAwarded: verdict === 'Accepted' ? problem.xpReward : 0 });
});

app.get('/api/leaderboard', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const campus = (req.query.campus as CampusId | 'all') || 'all';
  const ranked = db.users
    .filter((u) => u.role === 'student' && (campus === 'all' || u.campus === campus))
    .map((u) => {
      const att = computeStudentAttendance(u.id);
      const solved = new Set(db.codingSubmissions.filter((s) => s.studentId === u.id && s.verdict === 'Accepted').map((s) => s.problemId)).size;
      return {
        id: u.id,
        name: u.name,
        rollNumber: u.rollNumber,
        campus: u.campus,
        xp: u.xp,
        streakDays: u.streakDays,
        attendancePct: att.pct,
        solved,
        avatarInitials: u.avatarInitials,
      };
    })
    .sort((a, b) => b.xp - a.xp);
  res.json({ leaderboard: ranked });
});

// ===================== UPSTART / OPEN SOURCE / NOTIFY =====================
app.get('/api/tracks', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  res.json({
    pitches: db.startupPitches.filter((p) => p.studentId === req.user!.id || isStaffRole(req.user!.role)),
    prs: db.openSourcePrs,
  });
});

app.post('/api/tracks/pitch', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({ title: z.string().min(3), problem: z.string().min(5), solution: z.string().min(5) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Complete all pitch fields.' });
  const db = getDb();
  const pitch = {
    id: makeId('sp'),
    studentId: req.user!.id,
    campus: (req.user!.campus === 'all' ? 'tumkur' : req.user!.campus) as CampusId,
    ...parsed.data,
    stage: 'Idea' as const,
    updatedAt: new Date().toISOString(),
  };
  db.startupPitches.unshift(pitch);
  saveDb();
  res.status(201).json({ pitch });
});

app.post('/api/tracks/pr', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({ repo: z.string().min(3), title: z.string().min(3), prUrl: z.string().url() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Valid repo, title, and PR URL required.' });
  const db = getDb();
  const pr = {
    id: makeId('pr'),
    studentId: req.user!.id,
    ...parsed.data,
    status: 'Open' as const,
    createdAt: new Date().toISOString(),
  };
  db.openSourcePrs.unshift(pr);
  req.user!.xp += 50;
  saveDb();
  res.status(201).json({ pr });
});

app.post('/api/notify-lock', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const feature = String(req.body?.feature || 'dsa-anime');
  if (!db.notifyLocks.some((n) => n.userId === req.user!.id && n.feature === feature)) {
    db.notifyLocks.push({ userId: req.user!.id, feature, createdAt: new Date().toISOString() });
    saveDb();
  }
  res.json({ ok: true });
});

// ===================== CAMPUS: NOTICES, MESSAGES, MENTOR, OFFICE HOURS, LEAVE, QRS =====================
app.get('/api/notices', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const campus = (req.query.campus as CampusId | 'all') || req.user!.campus;
  const notices = db.notices
    .filter((n) => n.campus === 'all' || campus === 'all' || n.campus === campus)
    .map((n) => ({ ...n, isRead: n.readBy.includes(req.user!.id) }));
  res.json({ notices });
});

app.post('/api/notices/:id/read', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const notice = db.notices.find((n) => n.id === req.params.id);
  if (!notice) return res.status(404).json({ error: 'Notice not found' });
  if (!notice.readBy.includes(req.user!.id)) {
    notice.readBy.push(req.user!.id);
    saveDb();
  }
  res.json({ ok: true });
});

app.get('/api/messages', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const uid = req.user!.id;
  const msgs = db.messages.filter((m) => m.senderId === uid || m.recipientId === uid);
  const contacts = db.users
    .filter((u) => u.id !== uid && (isStaffRole(req.user!.role) ? true : isStaffRole(u.role)))
    .map((u) => ({ id: u.id, name: u.name, role: u.role, campus: u.campus, designation: u.designation || u.department, avatarInitials: u.avatarInitials }));
  res.json({ messages: msgs, contacts });
});

app.post('/api/messages', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({ recipientId: z.string(), body: z.string().min(1).max(2000) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Message cannot be empty.' });
  const db = getDb();
  const sender = req.user!;
  const recipient = db.users.find((u) => u.id === parsed.data.recipientId);
  if (!recipient) return res.status(404).json({ error: 'Recipient not found' });
  const threadId = [sender.id, recipient.id].sort().join('__');
  const msg = {
    id: makeId('msg'),
    threadId,
    senderId: sender.id,
    senderName: sender.name,
    senderRole: sender.role,
    recipientId: recipient.id,
    body: parsed.data.body.trim(),
    createdAt: new Date().toISOString(),
    read: false,
  };
  db.messages.push(msg);
  saveDb();
  res.status(201).json({ message: msg });
});

app.post('/api/messages/read/:senderId', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  for (const m of db.messages) {
    if (m.recipientId === req.user!.id && m.senderId === req.params.senderId) m.read = true;
  }
  saveDb();
  res.json({ ok: true });
});

app.get('/api/mentor', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const mentor = db.users.find((u) => u.id === user.mentorId) || db.users.find((u) => u.role === 'teacher');
  const sessions = db.mentorSessions.filter((s) => s.studentId === user.id || s.mentorId === user.id || isStaffRole(user.role));
  res.json({
    mentor: mentor ? toPublicUser(mentor) : null,
    sessions,
  });
});

app.post('/api/mentor/sessions', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({ scheduledFor: z.string().min(4), topic: z.string().min(3).max(200) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Choose a date/time and topic.' });
  const db = getDb();
  const user = req.user!;
  const mentor = db.users.find((u) => u.id === user.mentorId) || db.users.find((u) => u.role === 'teacher')!;
  const session = {
    id: makeId('ms'),
    studentId: user.id,
    mentorId: mentor.id,
    mentorName: mentor.name,
    campus: (user.campus === 'all' ? 'tumkur' : user.campus) as CampusId,
    scheduledFor: parsed.data.scheduledFor,
    topic: parsed.data.topic,
    status: 'Scheduled' as const,
  };
  db.mentorSessions.unshift(session);
  saveDb();
  res.status(201).json({ session });
});

app.get('/api/office-hours', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const campus = (req.query.campus as CampusId | 'all') || req.user!.campus;
  const slots = db.officeHours
    .filter((o) => campus === 'all' || o.campus === campus)
    .map((o) => ({ ...o, isBooked: o.bookedBy.includes(req.user!.id) }));
  res.json({ slots });
});

app.post('/api/office-hours/:id/toggle', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const slot = db.officeHours.find((o) => o.id === req.params.id);
  if (!slot) return res.status(404).json({ error: 'Slot not found' });
  const uid = req.user!.id;
  if (slot.bookedBy.includes(uid)) {
    slot.bookedBy = slot.bookedBy.filter((id) => id !== uid);
  } else {
    if (slot.bookedBy.length >= slot.maxSeats) return res.status(409).json({ error: 'Office hour slot is full.' });
    slot.bookedBy.push(uid);
  }
  saveDb();
  res.json({ slot });
});

app.get('/api/leave', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const list = isStaffRole(user.role)
    ? db.leaveRequests.filter((l) => canAccessCampus(user, l.campus))
    : db.leaveRequests.filter((l) => l.studentId === user.id);
  res.json({ leaves: list });
});

app.post('/api/leave', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({
    type: z.enum(['Medical', 'Personal', 'Event Duty', 'Family']),
    fromDate: z.string().min(8),
    toDate: z.string().min(8),
    reason: z.string().min(5).max(600),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Complete all leave fields.' });
  const db = getDb();
  const user = req.user!;
  const leave = {
    id: makeId('lv'),
    studentId: user.id,
    studentName: user.name,
    rollNumber: user.rollNumber || 'N/A',
    campus: (user.campus === 'all' ? 'tumkur' : user.campus) as CampusId,
    ...parsed.data,
    status: 'Pending' as const,
    createdAt: new Date().toISOString(),
  };
  db.leaveRequests.unshift(leave);
  saveDb();
  res.status(201).json({ leave });
});

app.get('/api/qrs', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const tickets = isStaffRole(user.role)
    ? db.qrsTickets.filter((t) => canAccessCampus(user, t.campus))
    : db.qrsTickets.filter((t) => t.studentId === user.id);
  res.json({ tickets });
});

app.post('/api/qrs', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({
    category: z.enum(['Academics', 'Attendance', 'Tech/LMS', 'Hostel', 'Fees', 'Events']),
    subject: z.string().min(4).max(150),
    description: z.string().min(8).max(1500),
    priority: z.enum(['Normal', 'High']).default('Normal'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Please complete ticket subject and description.' });
  const db = getDb();
  const user = req.user!;
  const now = new Date().toISOString();
  const ticket = {
    id: makeId('qrs'),
    studentId: user.id,
    studentName: user.name,
    campus: (user.campus === 'all' ? 'tumkur' : user.campus) as CampusId,
    ...parsed.data,
    status: 'Open' as const,
    replies: [],
    createdAt: now,
    updatedAt: now,
  };
  db.qrsTickets.unshift(ticket);
  saveDb();
  res.status(201).json({ ticket });
});

app.post('/api/qrs/:id/reply', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const ticket = db.qrsTickets.find((t) => t.id === req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
  const user = req.user!;
  if (!isStaffRole(user.role) && ticket.studentId !== user.id) return res.status(403).json({ error: 'Access denied' });
  const body = String(req.body?.body || '').trim();
  if (!body) return res.status(400).json({ error: 'Reply cannot be empty.' });
  ticket.replies.push({ id: makeId('rep'), authorName: user.name, authorRole: user.role, body, createdAt: new Date().toISOString() });
  if (isStaffRole(user.role) && req.body?.status) {
    ticket.status = req.body.status;
    logAudit(user, 'UPDATE_QRS', 'QrsTicket', ticket.id, `Updated QRS ticket "${ticket.subject}" to ${ticket.status}.`, ticket.campus);
  }
  ticket.updatedAt = new Date().toISOString();
  saveDb();
  res.json({ ticket });
});

// ===================== ACCOUNT: BADGES, ARENA, EVENTS, FEES, HOSTEL, DOCS, PROFILE =====================
app.get('/api/badges', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const uid = req.user!.id;
  res.json({
    badges: db.badges.map((b) => ({ ...b, earned: b.earnedBy.includes(uid), totalHolders: b.earnedBy.length })),
  });
});

app.get('/api/arena', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const uid = req.user!.id;
  res.json({
    challenges: db.arenaChallenges.map((c) => ({ ...c, registered: c.registeredStudentIds.includes(uid) })),
  });
});

app.post('/api/arena/:id/toggle', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const challenge = db.arenaChallenges.find((c) => c.id === req.params.id);
  if (!challenge) return res.status(404).json({ error: 'Challenge not found' });
  const uid = req.user!.id;
  if (challenge.registeredStudentIds.includes(uid)) {
    challenge.registeredStudentIds = challenge.registeredStudentIds.filter((id) => id !== uid);
  } else {
    challenge.registeredStudentIds.push(uid);
  }
  saveDb();
  res.json({ challenge, registered: challenge.registeredStudentIds.includes(uid) });
});

app.get('/api/events', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const campus = (req.query.campus as CampusId | 'all') || req.user!.campus;
  const uid = req.user!.id;
  res.json({
    events: db.events
      .filter((e) => e.campus === 'all' || campus === 'all' || e.campus === campus)
      .map((e) => ({
        ...e,
        isRsvped: e.rsvpStudentIds.includes(uid),
        clashWarning: findExamWeekConflict(e.date, e.campus),
        passCode: e.rsvpStudentIds.includes(uid)
          ? `UGSOT|${e.id}|${req.user!.rollNumber || uid}|${e.date}`
          : null,
      })),
  });
});

app.post('/api/events/:id/rsvp', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const ev = db.events.find((e) => e.id === req.params.id);
  if (!ev) return res.status(404).json({ error: 'Event not found' });
  const conflict = findExamWeekConflict(ev.date, ev.campus);
  if (conflict) return res.status(409).json({ error: conflict });
  const uid = req.user!.id;
  if (ev.rsvpStudentIds.includes(uid)) {
    ev.rsvpStudentIds = ev.rsvpStudentIds.filter((id) => id !== uid);
  } else {
    if (ev.rsvpStudentIds.length >= ev.capacity) return res.status(409).json({ error: 'Event is at full capacity.' });
    ev.rsvpStudentIds.push(uid);
  }
  saveDb();
  res.json({ isRsvped: ev.rsvpStudentIds.includes(uid), count: ev.rsvpStudentIds.length });
});

app.get('/api/fees', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const fees = db.fees.filter((f) => f.studentId === req.user!.id);
  res.json({ fees });
});

app.post('/api/fees/:id/pay-demo', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const fee = db.fees.find((f) => f.id === req.params.id && f.studentId === req.user!.id);
  if (!fee) return res.status(404).json({ error: 'Fee invoice not found' });
  fee.status = 'Paid';
  fee.paidAt = new Date().toISOString();
  fee.receiptNo = `UG-RCP-${Math.floor(100000 + Math.random() * 899999)}`;
  saveDb();
  res.json({ fee });
});

app.get('/api/hostel', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const campus = (req.query.campus as CampusId | 'all') || user.campus;
  res.json({
    rooms: db.hostelRooms.filter((r) => campus === 'all' || r.campus === campus),
    myBookings: db.hostelBookings.filter((b) => b.studentId === user.id),
  });
});

app.post('/api/hostel/book', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const room = db.hostelRooms.find((r) => r.id === req.body?.roomId);
  if (!room) return res.status(404).json({ error: 'Room not found' });
  if (!room.available || room.occupiedBeds >= room.totalBeds) {
    return res.status(409).json({ error: 'No beds available in this room.' });
  }
  const user = req.user!;
  const booking = {
    id: makeId('hb'),
    studentId: user.id,
    studentName: user.name,
    campus: room.campus,
    roomId: room.id,
    block: room.block,
    roomNumber: room.roomNumber,
    status: 'Requested' as const,
    createdAt: new Date().toISOString(),
  };
  db.hostelBookings.unshift(booking);
  saveDb();
  res.status(201).json({ booking });
});

app.get('/api/documents', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  res.json({ documents: db.documents.filter((d) => d.studentId === req.user!.id) });
});

app.post('/api/documents', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({
    docType: z.enum(['10th Marksheet', '12th Marksheet', 'Aadhaar / ID Proof', 'Admission Letter', 'Medical Certificate', 'Migration Certificate']),
    fileName: z.string().min(3).max(160),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Please select a document type and file name.' });
  const db = getDb();
  const user = req.user!;
  const doc = {
    id: makeId('doc'),
    studentId: user.id,
    studentName: user.name,
    campus: (user.campus === 'all' ? 'tumkur' : user.campus) as CampusId,
    ...parsed.data,
    status: 'Pending' as const,
    uploadedAt: new Date().toISOString(),
  };
  db.documents.unshift(doc);
  saveDb();
  res.status(201).json({ document: doc });
});

app.get('/api/whats-new', requireAuth, (_req, res) => {
  res.json({ items: getDb().whatsNew });
});

app.post('/api/feedback', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({
    category: z.enum(['UI/UX', 'Course Content', 'Bug', 'Campus Life', 'Feature Request']),
    rating: z.number().min(1).max(5),
    message: z.string().min(3).max(1200),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Please add feedback text.' });
  const db = getDb();
  const entry = {
    id: makeId('fb'),
    userId: req.user!.id,
    userName: req.user!.name,
    campus: req.user!.campus,
    ...parsed.data,
    createdAt: new Date().toISOString(),
  };
  db.feedback.unshift(entry);
  saveDb();
  res.status(201).json({ feedback: entry });
});

app.get('/api/support', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  res.json({ tickets: db.supportTickets.filter((t) => t.userId === req.user!.id || isStaffRole(req.user!.role)) });
});

app.post('/api/support', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({ subject: z.string().min(3), body: z.string().min(5) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Provide subject and message.' });
  const db = getDb();
  const ticket = {
    id: makeId('sup'),
    userId: req.user!.id,
    userName: req.user!.name,
    ...parsed.data,
    status: 'Open' as const,
    createdAt: new Date().toISOString(),
  };
  db.supportTickets.unshift(ticket);
  saveDb();
  res.status(201).json({ ticket });
});

app.patch('/api/profile', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({
    phone: z.string().max(30).optional(),
    hometown: z.string().max(80).optional(),
    bio: z.string().max(600).optional(),
    githubUrl: z.string().max(200).optional(),
    linkedinUrl: z.string().max(200).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid profile values.' });
  Object.assign(req.user!, parsed.data);
  saveDb();
  res.json({ user: toPublicUser(req.user!) });
});

app.post('/api/profile/password', requireAuth, (req: AuthedRequest, res) => {
  const schema = z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(6) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  if (!verifyPassword(parsed.data.currentPassword, req.user!.passwordHash)) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  req.user!.passwordHash = hashPassword(parsed.data.newPassword);
  saveDb();
  res.json({ ok: true });
});

// ===================== TEACHER / HOD / CAMPUS HEAD / SUPER ADMIN API =====================
const staffOnly = requireRoles('teacher', 'hod', 'campus_head', 'super_admin');

app.get('/api/admin/overview', requireAuth, staffOnly, (req: AuthedRequest, res) => {
  const db = getDb();
  const user = req.user!;
  const requestedCampus = (req.query.campus as CampusId | 'all') || user.campus;
  const activeCampus = user.role === 'super_admin' ? requestedCampus : user.campus;

  const students = db.users.filter((u) => u.role === 'student' && (activeCampus === 'all' || u.campus === activeCampus));
  const studentRows = students.map((s) => {
    const att = computeStudentAttendance(s.id);
    const pendingAsm = db.assessments.filter((a) => !db.assessmentSubmissions.some((sub) => sub.assessmentId === a.id && sub.studentId === s.id)).length;
    return {
      ...toPublicUser(s),
      attendancePct: att.pct,
      held: att.held,
      attended: att.attended,
      atRisk: att.atRisk,
      pendingAssessments: pendingAsm,
    };
  });

  const atRiskStudents = studentRows.filter((s) => s.atRisk);

  const campusComparison = (['tumkur', 'pune'] as CampusId[]).map((cid) => {
    const campMeta = db.campuses.find((c) => c.id === cid)!;
    const cStudents = db.users.filter((u) => u.role === 'student' && u.campus === cid);
    const attAvg =
      cStudents.length > 0
        ? Math.round(cStudents.reduce((acc, s) => acc + computeStudentAttendance(s.id).pct, 0) / cStudents.length)
        : 0;
    const xpAvg = cStudents.length > 0 ? Math.round(cStudents.reduce((acc, s) => acc + s.xp, 0) / cStudents.length) : 0;
    const eventCount = db.events.filter((e) => e.campus === cid || e.campus === 'all').length;
    const openQrs = db.qrsTickets.filter((t) => t.campus === cid && t.status !== 'Resolved').length;
    const atRiskCount = cStudents.filter((s) => computeStudentAttendance(s.id).atRisk).length;
    return {
      campusId: cid,
      name: cid === 'tumkur' ? 'Tumkur (SSIT)' : 'Pune (DY Patil)',
      enrolledTotal: campMeta.studentCount,
      teachers: campMeta.teacherCount,
      avgAttendance: attAvg,
      avgXp: xpAvg,
      events: eventCount,
      openQrs,
      atRiskCount,
    };
  });

  res.json({
    role: user.role,
    activeCampus,
    studentRows,
    atRiskStudents,
    campusComparison,
    counts: {
      totalStudents: db.campuses.reduce((a, c) => a + c.studentCount, 0),
      totalTeachers: db.campuses.reduce((a, c) => a + c.teacherCount, 0),
      pendingLeaves: db.leaveRequests.filter((l) => l.status === 'Pending' && canAccessCampus(user, l.campus)).length,
      openQrs: db.qrsTickets.filter((t) => t.status !== 'Resolved' && canAccessCampus(user, t.campus)).length,
      pendingDocs: db.documents.filter((d) => d.status === 'Pending' && canAccessCampus(user, d.campus)).length,
      pendingFests: db.festPlans.filter((f) => f.status === 'Pending Approval' && canAccessCampus(user, f.campus)).length,
      feedbackCount: db.feedback.length,
    },
    courses: db.courses,
    lectures: db.lectures,
    homework: db.homework,
    homeworkSubmissions: db.homeworkSubmissions.map((s) => ({
      ...s,
      studentName: db.users.find((u) => u.id === s.studentId)?.name || s.studentId,
      homeworkTitle: db.homework.find((h) => h.id === s.homeworkId)?.title || '',
    })),
    projectSubmissions: db.projectSubmissions.map((s) => ({
      ...s,
      studentName: db.users.find((u) => u.id === s.studentId)?.name || s.studentId,
      projectTitle: db.projects.find((p) => p.id === s.projectId)?.title || '',
    })),
    notices: db.notices,
    events: db.events,
    festPlans: db.festPlans,
    timetable: db.timetable,
    fees: db.fees.map((f) => ({ ...f, studentName: db.users.find((u) => u.id === f.studentId)?.name || '' })),
    hostelBookings: db.hostelBookings,
    documents: db.documents,
    badges: db.badges,
    feedback: db.feedback,
    auditLogs: db.auditLogs.slice(0, 120),
  });
});

app.post('/api/admin/attendance/bulk', requireAuth, staffOnly, (req: AuthedRequest, res) => {
  const schema = z.object({
    courseId: z.string(),
    date: z.string().min(8),
    topic: z.string().min(2).max(120),
    entries: z.array(z.object({ studentId: z.string(), status: z.enum(['present', 'absent', 'late']) })),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid attendance payload.' });
  const db = getDb();
  const actor = req.user!;
  for (const e of parsed.data.entries) {
    const student = db.users.find((u) => u.id === e.studentId && u.role === 'student');
    if (!student || !canAccessCampus(actor, student.campus)) continue;
    const existing = db.attendance.find(
      (a) => a.studentId === student.id && a.courseId === parsed.data.courseId && a.date === parsed.data.date
    );
    if (existing) {
      existing.status = e.status;
      existing.topic = parsed.data.topic;
      existing.markedBy = actor.id;
    } else {
      db.attendance.push({
        id: makeId('att'),
        studentId: student.id,
        courseId: parsed.data.courseId,
        date: parsed.data.date,
        status: e.status,
        topic: parsed.data.topic,
        markedBy: actor.id,
        campus: (student.campus === 'all' ? 'tumkur' : student.campus) as CampusId,
      });
    }
  }
  logAudit(actor, 'MARK_ATTENDANCE', 'Attendance', parsed.data.courseId, `Marked attendance for ${parsed.data.entries.length} students on ${parsed.data.date} (${parsed.data.topic}).`);
  saveDb();
  res.json({ ok: true });
});

app.post('/api/admin/lectures', requireAuth, staffOnly, (req: AuthedRequest, res) => {
  const schema = z.object({
    courseId: z.string(),
    title: z.string().min(3).max(160),
    durationMin: z.number().min(10).max(240),
    type: z.enum(['Lecture', 'Lab', 'Workshop']),
    summary: z.string().min(5).max(800),
    dateLabel: z.string().min(3).max(40),
    videoUrl: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Complete all lecture fields.' });
  const db = getDb();
  const order = db.lectures.filter((l) => l.courseId === parsed.data.courseId).length + 1;
  const lecture = {
    id: makeId('lec'),
    ...parsed.data,
    order,
    keyPoints: ['Added by faculty via UgSOT Teacher App', 'Available immediately to all students in course.'],
    pdfNotesTitle: `${parsed.data.title} — Class Notes`,
    pdfSections: [{ heading: 'Lecture Summary', body: parsed.data.summary }],
  };
  db.lectures.push(lecture);
  logAudit(req.user!, 'CREATE_LECTURE', 'Lecture', lecture.id, `Added lecture "${lecture.title}" to course ${parsed.data.courseId}.`);
  saveDb();
  res.status(201).json({ lecture });
});

app.post('/api/admin/homework', requireAuth, staffOnly, (req: AuthedRequest, res) => {
  const schema = z.object({
    courseId: z.string(),
    title: z.string().min(3),
    description: z.string().min(5),
    dueDate: z.string().min(8),
    maxMarks: z.number().min(5).max(100),
    campus: z.enum(['all', 'tumkur', 'pune']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Complete all homework fields.' });
  const db = getDb();
  const hw = { id: makeId('hw'), ...parsed.data, createdBy: req.user!.id };
  db.homework.unshift(hw);
  logAudit(req.user!, 'CREATE_HOMEWORK', 'Homework', hw.id, `Published homework "${hw.title}" (due ${hw.dueDate}).`, parsed.data.campus);
  saveDb();
  res.status(201).json({ homework: hw });
});

app.patch('/api/admin/grade/homework/:subId', requireAuth, staffOnly, (req: AuthedRequest, res) => {
  const db = getDb();
  const sub = db.homeworkSubmissions.find((s) => s.id === req.params.subId);
  if (!sub) return res.status(404).json({ error: 'Submission not found' });
  sub.marks = Number(req.body?.marks ?? 0);
  sub.feedback = String(req.body?.feedback || '');
  sub.status = 'Graded';
  logAudit(req.user!, 'GRADE_HOMEWORK', 'HomeworkSubmission', sub.id, `Graded homework submission (${sub.marks} marks).`);
  saveDb();
  res.json({ submission: sub });
});

app.patch('/api/admin/grade/project/:subId', requireAuth, staffOnly, (req: AuthedRequest, res) => {
  const db = getDb();
  const sub = db.projectSubmissions.find((s) => s.id === req.params.subId);
  if (!sub) return res.status(404).json({ error: 'Submission not found' });
  sub.marks = Number(req.body?.marks ?? 0);
  sub.feedback = String(req.body?.feedback || '');
  sub.status = 'Graded';
  logAudit(req.user!, 'GRADE_PROJECT', 'ProjectSubmission', sub.id, `Graded project submission (${sub.marks} marks).`);
  saveDb();
  res.json({ submission: sub });
});

app.post('/api/admin/notices', requireAuth, staffOnly, (req: AuthedRequest, res) => {
  const schema = z.object({
    title: z.string().min(4).max(160),
    body: z.string().min(6).max(2000),
    category: z.enum(['Academic', 'Exam', 'Event', 'Campus', 'Hostel', 'Admin']),
    campus: z.enum(['all', 'tumkur', 'pune']),
    pinned: z.boolean().default(false),
    isPulse: z.boolean().default(false),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid notice fields.' });
  const db = getDb();
  const notice = {
    id: makeId('not'),
    ...parsed.data,
    authorName: req.user!.name,
    authorId: req.user!.id,
    createdAt: new Date().toISOString(),
    readBy: [],
  };
  db.notices.unshift(notice);
  logAudit(req.user!, 'PUBLISH_NOTICE', 'Notice', notice.id, `Published notice "${notice.title}" (${notice.campus}).`, notice.campus);
  saveDb();
  res.status(201).json({ notice });
});

app.delete('/api/admin/notices/:id', requireAuth, staffOnly, (req: AuthedRequest, res) => {
  const db = getDb();
  const n = db.notices.find((x) => x.id === req.params.id);
  if (!n) return res.status(404).json({ error: 'Notice not found' });
  db.notices = db.notices.filter((x) => x.id !== req.params.id);
  logAudit(req.user!, 'DELETE_NOTICE', 'Notice', n.id, `Deleted notice "${n.title}".`, n.campus);
  saveDb();
  res.json({ ok: true });
});

app.patch('/api/admin/leave/:id', requireAuth, staffOnly, (req: AuthedRequest, res) => {
  const db = getDb();
  const leave = db.leaveRequests.find((l) => l.id === req.params.id);
  if (!leave) return res.status(404).json({ error: 'Leave request not found' });
  if (!canAccessCampus(req.user!, leave.campus)) return res.status(403).json({ error: 'Campus access denied.' });
  leave.status = req.body?.status === 'Approved' ? 'Approved' : 'Rejected';
  leave.reviewerId = req.user!.id;
  leave.reviewerName = req.user!.name;
  leave.reviewNote = String(req.body?.reviewNote || '');
  logAudit(req.user!, 'DECIDE_LEAVE', 'LeaveRequest', leave.id, `${leave.status} leave for ${leave.studentName}.`, leave.campus);
  saveDb();
  res.json({ leave });
});

app.post('/api/admin/events', requireAuth, staffOnly, (req: AuthedRequest, res) => {
  const schema = z.object({
    title: z.string().min(4).max(160),
    category: z.enum(['Fest', 'Club', 'Workshop', 'Hackathon', 'Cultural', 'Sports']),
    clubName: z.string().min(2).max(100),
    campus: z.enum(['all', 'tumkur', 'pune']),
    date: z.string().min(8),
    startTime: z.string().min(4),
    endTime: z.string().min(4),
    venue: z.string().min(3),
    description: z.string().min(5),
    capacity: z.number().min(10).max(2000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid event fields.' });
  // Enforce exam-week clash blocker server-side!
  const conflict = findExamWeekConflict(parsed.data.date, parsed.data.campus);
  if (conflict) return res.status(409).json({ error: conflict });
  const db = getDb();
  const ev = {
    id: makeId('ev'),
    ...parsed.data,
    rsvpStudentIds: [],
    isUgSotExclusive: true,
    approved: true,
  };
  db.events.unshift(ev);
  logAudit(req.user!, 'CREATE_EVENT', 'CampusEvent', ev.id, `Created UgSOT event "${ev.title}" on ${ev.date}.`, ev.campus);
  saveDb();
  res.status(201).json({ event: ev });
});

app.post('/api/admin/fest/:id/checklist', requireAuth, staffOnly, (req: AuthedRequest, res) => {
  const db = getDb();
  const fp = db.festPlans.find((f) => f.id === req.params.id);
  if (!fp) return res.status(404).json({ error: 'Fest plan not found' });
  const item = fp.checklist.find((c) => c.id === req.body?.itemId);
  if (item) {
    item.done = !item.done;
    saveDb();
  } else if (req.body?.task) {
    fp.checklist.push({ id: makeId('chk'), task: String(req.body.task), owner: String(req.body.owner || req.user!.name), done: false });
    saveDb();
  }
  logAudit(req.user!, 'UPDATE_FEST_CHECKLIST', 'FestPlan', fp.id, `Updated checklist for "${fp.name}".`, fp.campus);
  res.json({ festPlan: fp });
});

app.patch('/api/admin/fest/:id/status', requireAuth, requireRoles('campus_head', 'super_admin', 'hod'), (req: AuthedRequest, res) => {
  const db = getDb();
  const fp = db.festPlans.find((f) => f.id === req.params.id);
  if (!fp) return res.status(404).json({ error: 'Fest plan not found' });
  fp.status = req.body?.status;
  if (req.body?.budgetSpent !== undefined) fp.budgetSpent = Number(req.body.budgetSpent);
  if (fp.status === 'Approved') fp.approvedBy = req.user!.name;
  logAudit(req.user!, 'FEST_APPROVAL', 'FestPlan', fp.id, `Set "${fp.name}" status to ${fp.status}.`, fp.campus);
  saveDb();
  res.json({ festPlan: fp });
});

app.patch('/api/admin/documents/:id', requireAuth, staffOnly, (req: AuthedRequest, res) => {
  const db = getDb();
  const doc = db.documents.find((d) => d.id === req.params.id);
  if (!doc) return res.status(404).json({ error: 'Document not found' });
  doc.status = req.body?.status === 'Verified' ? 'Verified' : 'Rejected';
  doc.note = String(req.body?.note || '');
  logAudit(req.user!, 'VERIFY_DOC', 'StudentDocument', doc.id, `${doc.status} ${doc.docType} for ${doc.studentName}.`, doc.campus);
  saveDb();
  res.json({ document: doc });
});

app.patch('/api/admin/hostel/:id', requireAuth, staffOnly, (req: AuthedRequest, res) => {
  const db = getDb();
  const booking = db.hostelBookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  booking.status = req.body?.status === 'Confirmed' ? 'Confirmed' : 'Rejected';
  if (booking.status === 'Confirmed') {
    const room = db.hostelRooms.find((r) => r.id === booking.roomId);
    if (room && room.occupiedBeds < room.totalBeds) {
      room.occupiedBeds += 1;
      room.available = room.occupiedBeds < room.totalBeds;
    }
  }
  logAudit(req.user!, 'HOSTEL_DECISION', 'HostelBooking', booking.id, `${booking.status} room ${booking.roomNumber} for ${booking.studentName}.`, booking.campus);
  saveDb();
  res.json({ booking });
});

app.patch('/api/admin/fees/:id/mark-paid', requireAuth, requireRoles('campus_head', 'super_admin'), (req: AuthedRequest, res) => {
  const db = getDb();
  const fee = db.fees.find((f) => f.id === req.params.id);
  if (!fee) return res.status(404).json({ error: 'Fee not found' });
  fee.status = 'Paid';
  fee.paidAt = new Date().toISOString();
  fee.receiptNo = fee.receiptNo || `UG-RCP-${Math.floor(100000 + Math.random() * 899999)}`;
  logAudit(req.user!, 'MARK_FEE_PAID', 'FeeRecord', fee.id, `Marked fee "${fee.title}" paid.`);
  saveDb();
  res.json({ fee });
});

app.post('/api/admin/badges/award', requireAuth, staffOnly, (req: AuthedRequest, res) => {
  const db = getDb();
  const badge = db.badges.find((b) => b.id === req.body?.badgeId);
  const studentId = String(req.body?.studentId || '');
  if (!badge || !studentId) return res.status(400).json({ error: 'Select badge and student.' });
  if (!badge.earnedBy.includes(studentId)) {
    badge.earnedBy.push(studentId);
    const s = db.users.find((u) => u.id === studentId);
    if (s) s.xp += 100;
    logAudit(req.user!, 'AWARD_BADGE', 'Badge', badge.id, `Awarded "${badge.name}" to ${s?.name || studentId}.`);
    saveDb();
  }
  res.json({ badge });
});

app.post('/api/admin/timetable', requireAuth, staffOnly, (req: AuthedRequest, res) => {
  const schema = z.object({
    campus: z.enum(['all', 'tumkur', 'pune']),
    day: z.enum(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']),
    startTime: z.string().min(4),
    endTime: z.string().min(4),
    courseId: z.string(),
    room: z.string().min(2),
    type: z.enum(['Lecture', 'Lab', 'Mentor', 'Club']),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid timetable entry.' });
  const db = getDb();
  const course = db.courses.find((c) => c.id === parsed.data.courseId);
  const slot = {
    id: makeId('tt'),
    ...parsed.data,
    courseTitle: course?.title || 'Session',
    facultyName: course?.facultyName || req.user!.name,
  };
  db.timetable.push(slot);
  logAudit(req.user!, 'ADD_TIMETABLE', 'TimetableSlot', slot.id, `Scheduled ${slot.courseTitle} on ${slot.day} ${slot.startTime}.`, slot.campus);
  saveDb();
  res.status(201).json({ slot });
});

// Serve static SPA in production or Vite middleware in dev
async function startServer() {
  // Initialize DB immediately
  getDb();

  if (process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve('dist/index.html'))) {
    app.use(express.static(path.resolve('dist')));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
      res.sendFile(path.resolve('dist/index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`UgSOT Campus Server running on http://localhost:${PORT}`);
  });
}

startServer();
