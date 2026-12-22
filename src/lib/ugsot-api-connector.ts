import { api, getAuthToken, setAuthToken } from './api';

export type UgSOTResource =
  | 'campuses'
  | 'users'
  | 'students'
  | 'teachers'
  | 'courses'
  | 'lectures'
  | 'content'
  | 'assessments'
  | 'submissions'
  | 'projects'
  | 'project-submissions'
  | 'attendance'
  | 'timetable'
  | 'exams'
  | 'exam-results'
  | 'coding-problems'
  | 'coding-attempts'
  | 'notices'
  | 'channels'
  | 'messages'
  | 'mentor-sessions'
  | 'office-hours'
  | 'leave'
  | 'qrs'
  | 'badges'
  | 'student-badges'
  | 'arena-puzzles'
  | 'arena-attempts'
  | 'events'
  | 'event-registrations'
  | 'fees'
  | 'hostel'
  | 'documents'
  | 'saved-items'
  | 'revise';

export const UgSOT = {
  /* ---- Auth ---- */
  async login(email: string, password: string) {
    const data = await api<any>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (data?.token) setAuthToken(data.token);
    return data.user;
  },
  async register(name: string, email: string, password: string, campus_id = 1) {
    const data = await api<any>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, campus_id }),
    });
    if (data?.token) setAuthToken(data.token);
    return data.user;
  },
  logout() {
    setAuthToken(null);
  },
  isLoggedIn: () => Boolean(getAuthToken()),
  me: () => api<any>('/api/auth/me'),

  /* ---- Student ---- */
  dashboard: () => api<any>('/api/my/dashboard'),
  myAttendance: () => api<any>('/api/my/attendance'),
  courses: (campus_id = 1, semester = 1) =>
    api<any>(`/api/courses?campus_id=${campus_id}&semester=${semester}`),
  lectures: (course_id: string | number) => api<any>(`/api/lectures?course_id=${course_id}`),
  assessments: (course_id: string | number) => api<any>(`/api/assessments?course_id=${course_id}`),
  submitAssessment: (assessment_id: string | number, answers: any) =>
    api<any>('/api/submissions', {
      method: 'POST',
      body: JSON.stringify({ assessment_id, answers }),
    }),
  notices: (campus_id = 1) => api<any>(`/api/notices?campus_id=${campus_id}`),
  events: (campus_id = 1) => api<any>(`/api/events?campus_id=${campus_id}`),
  registerEvent: (event_id: string | number) =>
    api<any>('/api/event-registrations', {
      method: 'POST',
      body: JSON.stringify({ event_id }),
    }),
  leaderboard: () => api<any>('/api/leaderboard'),
  applyLeave: (type: string, from_date: string, to_date: string, reason: string) =>
    api<any>('/api/leave', {
      method: 'POST',
      body: JSON.stringify({ type, from_date, to_date, reason }),
    }),
  raiseQrs: (campus_id: number, category: string, title: string, body: string) =>
    api<any>('/api/qrs', {
      method: 'POST',
      body: JSON.stringify({ campus_id, category, title, body }),
    }),
  myFees: () => api<any>('/api/fees'),
  myDocuments: () => api<any>('/api/documents'),
  saveItem: (
    type: string,
    title: string,
    course_id?: string | number | null,
    lecture_id?: string | number | null,
    snippet?: string
  ) =>
    api<any>('/api/saved-items', {
      method: 'POST',
      body: JSON.stringify({ type, title, course_id, lecture_id, snippet }),
    }),

  /* ---- Teacher (full access; backend blocks students) ---- */
  teacherOverview: () => api<any>('/api/teacher/overview'),
  publishNotice: (notice: {
    campus_id: number;
    category: string;
    title: string;
    body: string;
    pinned?: number | boolean;
  }) =>
    api<any>('/api/notices', {
      method: 'POST',
      body: JSON.stringify({ ...notice, pinned: notice.pinned ? 1 : 0 }),
    }),
  createEvent: (event: Record<string, any>) =>
    api<any>('/api/events', { method: 'POST', body: JSON.stringify(event) }),
  createCourse: (course: Record<string, any>) =>
    api<any>('/api/courses', { method: 'POST', body: JSON.stringify(course) }),
  addLecture: (lecture: Record<string, any>) =>
    api<any>('/api/lectures', { method: 'POST', body: JSON.stringify(lecture) }),
  markAttendance: (
    student_id: string | number,
    course_id: string | number,
    date: string,
    present: boolean | number
  ) =>
    api<any>('/api/attendance', {
      method: 'POST',
      body: JSON.stringify({ student_id, course_id, date, present: present ? 1 : 0 }),
    }),
  approveLeave: (id: string | number) =>
    api<any>(`/api/leave/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'approved' }),
    }),
  resolveQrs: (id: string | number) =>
    api<any>(`/api/qrs/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'resolved' }),
    }),

  /* ---- Generic access to every module ---- */
  list: (resource: UgSOTResource, filters: Record<string, string | number> = {}) => {
    const qs = new URLSearchParams(
      Object.entries(filters).map(([k, v]) => [k, String(v)])
    ).toString();
    return api<any>(`/api/${resource}${qs ? `?${qs}` : ''}`);
  },
  get: (resource: UgSOTResource, id: string | number) =>
    api<any>(`/api/${resource}/${id}`),
  create: (resource: UgSOTResource, body: Record<string, any>) =>
    api<any>(`/api/${resource}`, { method: 'POST', body: JSON.stringify(body) }),
  update: (resource: UgSOTResource, id: string | number, body: Record<string, any>) =>
    api<any>(`/api/${resource}/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  remove: (resource: UgSOTResource, id: string | number) =>
    api<any>(`/api/${resource}/${id}`, { method: 'DELETE' }),
};

if (typeof window !== 'undefined') {
  (window as any).UgSOT = UgSOT;
}

export default UgSOT;
