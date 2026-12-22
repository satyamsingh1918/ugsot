export type Role = 'student' | 'teacher' | 'hod' | 'campus_head' | 'super_admin';
export type CampusId = 'tumkur' | 'pune';

export type PageRoute =
  | 'dashboard'
  | 'courses'
  | 'course-detail'
  | 'revise'
  | 'homework'
  | 'ai-chat'
  | 'library'
  | 'calendar'
  | 'attendance'
  | 'exams'
  | 'coding-lab'
  | 'dsa-anime'
  | 'upstart-labs'
  | 'icpc'
  | 'open-source'
  | 'leaderboard'
  | 'notice'
  | 'messages'
  | 'mentor'
  | 'office-hours'
  | 'leave'
  | 'qrs'
  | 'badges'
  | 'arena'
  | 'events'
  | 'fees'
  | 'hostel'
  | 'documents'
  | 'whats-new'
  | 'support'
  | 'profile'
  | 'settings'
  | 'admin';

export interface User {
  id: string | number;
  email: string;
  name: string;
  role: Role;
  campus_id?: number;
  campus: CampusId | 'all';
  rollNumber?: string;
  section?: string;
  semester?: number;
  department?: string;
  designation?: string;
  phone?: string;
  hometown?: string;
  bio?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  avatarInitials: string;
  mentorId?: string;
  xp?: number;
  streakDays?: number;
  isDemo?: boolean;
  createdAt?: string;
}

export interface NavBadgeCounts {
  unreadNotices: number;
  unreadMessages: number;
  pendingHomework: number;
  pendingAssessments: number;
  openQrs: number;
}

export const ROLE_LABELS: Record<Role, string> = {
  student: 'Student',
  teacher: 'Teacher',
  hod: 'HOD',
  campus_head: 'Campus Head',
  super_admin: 'Super Admin',
};

export function isStaffRole(role?: string): boolean {
  return role === 'teacher' || role === 'hod' || role === 'campus_head' || role === 'super_admin';
}

export function normalizeUser(raw: any): User {
  const name: string = raw?.name || raw?.full_name || raw?.email?.split('@')[0] || 'UgSOT User';
  const initials =
    raw?.avatarInitials ||
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || 'U')
      .join('');
  const campusRaw = raw?.campus_id ?? raw?.campus;
  const campus: CampusId | 'all' =
    raw?.role === 'super_admin' && (campusRaw == null || campusRaw === 'all')
      ? 'all'
      : campusRaw === 2 || campusRaw === '2' || campusRaw === 'pune'
        ? 'pune'
        : 'tumkur';

  return {
    id: raw?.id ?? raw?.user_id ?? 'me',
    email: raw?.email || '',
    name,
    role: (raw?.role || 'student') as Role,
    campus_id: raw?.campus_id ?? (campus === 'pune' ? 2 : 1),
    campus,
    rollNumber: raw?.rollNumber || raw?.roll_number || raw?.roll_no || undefined,
    section: raw?.section || undefined,
    semester: raw?.semester || 1,
    department: raw?.department || 'B.E. CSE (AI & ML)',
    designation: raw?.designation || undefined,
    phone: raw?.phone || '',
    hometown: raw?.hometown || '',
    bio: raw?.bio || '',
    githubUrl: raw?.githubUrl || raw?.github_url || '',
    linkedinUrl: raw?.linkedinUrl || raw?.linkedin_url || '',
    avatarInitials: initials || 'UG',
    xp: raw?.xp ?? 0,
    streakDays: raw?.streakDays ?? raw?.streak_days ?? 0,
    isDemo: Boolean(raw?.isDemo ?? raw?.email?.endsWith('.demo')),
  };
}
