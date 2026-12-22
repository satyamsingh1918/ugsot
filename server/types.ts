export type Role = 'student' | 'teacher' | 'hod' | 'campus_head' | 'super_admin';
export type CampusId = 'tumkur' | 'pune';

export interface Campus {
  id: CampusId;
  name: string;
  hostCollege: string;
  city: string;
  state: string;
  orientationDate: string;
  studentCount: number;
  teacherCount: number;
  batchLabel: string;
  heroImage: string;
  clubsNote: string;
}

export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  role: Role;
  campus: CampusId | 'all';
  rollNumber?: string;
  section?: string;
  semester?: number;
  department: string;
  designation?: string;
  phone?: string;
  hometown?: string;
  bio?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  avatarInitials: string;
  mentorId?: string;
  xp: number;
  streakDays: number;
  isDemo: boolean;
  createdAt: string;
}

export type PublicUser = Omit<UserRecord, 'passwordHash'>;

export interface Course {
  id: string;
  code: string;
  title: string;
  semester: number;
  locked: boolean;
  hasLab: boolean;
  category: 'Core' | 'Track' | 'Foundation' | 'Communication';
  credits: number;
  facultyName: string;
  facultyId: string;
  campus: CampusId | 'all';
  bannerImage?: string;
  bannerPattern: 'web' | 'math' | 'python' | 'cfp' | 'iks' | 'econ' | 'oss' | 'startup' | 'comm' | 'uplift' | 'grid';
  description: string;
  durationLabel: string;
  weekRange: string;
}

export interface Lecture {
  id: string;
  courseId: string;
  order: number;
  title: string;
  durationMin: number;
  type: 'Lecture' | 'Lab' | 'Workshop';
  videoUrl?: string;
  summary: string;
  keyPoints: string[];
  codeSnippet?: {
    language: string;
    title: string;
    code: string;
  };
  pdfNotesTitle: string;
  pdfSections: { heading: string; body: string; bullets?: string[]; code?: string }[];
  dateLabel: string;
  inClassQuizId?: string;
  postClassQuizId?: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface Assessment {
  id: string;
  courseId: string;
  lectureId?: string;
  title: string;
  kind: 'In-class' | 'Post-class' | 'Quiz' | 'Monthly Test' | 'Lab Test';
  dueDate: string;
  durationMin: number;
  totalMarks: number;
  questions: QuizQuestion[];
}

export interface AssessmentSubmission {
  id: string;
  assessmentId: string;
  studentId: string;
  answers: number[];
  score: number;
  totalMarks: number;
  status: 'Completed';
  submittedAt: string;
}

export interface LectureProgress {
  studentId: string;
  lectureId: string;
  completed: boolean;
  watchedPct: number;
  updatedAt: string;
}

export interface CourseProject {
  id: string;
  courseId: string;
  title: string;
  brief: string;
  techStack: string[];
  requirements: string[];
  dueDate: string;
  maxMarks: number;
}

export interface ProjectSubmission {
  id: string;
  projectId: string;
  studentId: string;
  repoUrl: string;
  liveUrl?: string;
  notes: string;
  status: 'Submitted' | 'Graded' | 'Revision Requested';
  marks?: number;
  feedback?: string;
  submittedAt: string;
}

export interface HomeworkItem {
  id: string;
  courseId: string;
  title: string;
  description: string;
  dueDate: string;
  maxMarks: number;
  campus: CampusId | 'all';
  createdBy: string;
}

export interface HomeworkSubmission {
  id: string;
  homeworkId: string;
  studentId: string;
  answerText: string;
  repoOrFileUrl?: string;
  status: 'Submitted' | 'Graded';
  marks?: number;
  feedback?: string;
  submittedAt: string;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  courseId: string;
  date: string;
  status: 'present' | 'absent' | 'late';
  topic: string;
  markedBy: string;
  campus: CampusId;
}

export interface ExamRecord {
  id: string;
  campus: CampusId | 'all';
  courseId: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  room: string;
  examType: 'Monthly Test' | 'Mid-Term' | 'End-Term' | 'Lab Practical';
  isExamWeek: boolean;
}

export interface ExamResult {
  id: string;
  examId: string;
  studentId: string;
  marksObtained: number;
  maxMarks: number;
  grade: string;
  remarks?: string;
}

export interface CodingProblem {
  id: string;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  topic: string;
  language: 'python' | 'javascript';
  description: string;
  examples: { input: string; output: string }[];
  starterCode: string;
  xpReward: number;
}

export interface CodingSubmission {
  id: string;
  problemId: string;
  studentId: string;
  code: string;
  language: 'python' | 'javascript';
  verdict: 'Accepted' | 'Failed';
  passedCases: number;
  totalCases: number;
  submittedAt: string;
}

export interface Notice {
  id: string;
  title: string;
  body: string;
  category: 'Academic' | 'Exam' | 'Event' | 'Campus' | 'Hostel' | 'Admin';
  campus: CampusId | 'all';
  pinned: boolean;
  isPulse: boolean;
  authorName: string;
  authorId: string;
  createdAt: string;
  readBy: string[];
}

export interface DirectMessage {
  id: string;
  threadId: string;
  senderId: string;
  senderName: string;
  senderRole: Role;
  recipientId: string;
  body: string;
  createdAt: string;
  read: boolean;
}

export interface MentorSession {
  id: string;
  studentId: string;
  mentorId: string;
  mentorName: string;
  campus: CampusId;
  scheduledFor: string;
  topic: string;
  status: 'Scheduled' | 'Completed' | 'Cancelled';
  notes?: string;
}

export interface OfficeHourSlot {
  id: string;
  facultyId: string;
  facultyName: string;
  subject: string;
  campus: CampusId;
  day: string;
  timeRange: string;
  location: string;
  bookedBy: string[];
  maxSeats: number;
}

export interface LeaveRequest {
  id: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  campus: CampusId;
  type: 'Medical' | 'Personal' | 'Event Duty' | 'Family';
  fromDate: string;
  toDate: string;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reviewerId?: string;
  reviewerName?: string;
  reviewNote?: string;
  createdAt: string;
}

export interface QrsTicket {
  id: string;
  studentId: string;
  studentName: string;
  campus: CampusId;
  category: 'Academics' | 'Attendance' | 'Tech/LMS' | 'Hostel' | 'Fees' | 'Events';
  subject: string;
  description: string;
  priority: 'Normal' | 'High';
  status: 'Open' | 'In Progress' | 'Resolved';
  replies: { id: string; authorName: string; authorRole: Role; body: string; createdAt: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface BadgeItem {
  id: string;
  name: string;
  category: 'Academic' | 'Coding' | 'Campus' | 'Community';
  description: string;
  criteria: string;
  earnedBy: string[];
}

export interface ArenaChallenge {
  id: string;
  title: string;
  mode: 'Hackathon' | 'Coding Duel' | 'Build Sprint' | 'Club Battle';
  campus: CampusId | 'all';
  startDate: string;
  endDate: string;
  reward: string;
  status: 'Live' | 'Upcoming' | 'Ended';
  registeredStudentIds: string[];
  description: string;
}

export interface CampusEvent {
  id: string;
  title: string;
  category: 'Fest' | 'Club' | 'Workshop' | 'Hackathon' | 'Cultural' | 'Sports';
  clubName: string;
  campus: CampusId | 'all';
  date: string;
  startTime: string;
  endTime: string;
  venue: string;
  description: string;
  capacity: number;
  rsvpStudentIds: string[];
  bannerImage?: string;
  isUgSotExclusive: boolean;
  approved: boolean;
}

export interface FestPlan {
  id: string;
  name: string;
  campus: CampusId;
  proposedDate: string;
  budgetAllocated: number;
  budgetSpent: number;
  status: 'Draft' | 'Pending Approval' | 'Approved' | 'Changes Requested';
  approvedBy?: string;
  checklist: { id: string; task: string; owner: string; done: boolean }[];
}

export interface FeeRecord {
  id: string;
  studentId: string;
  title: string;
  term: string;
  amount: number;
  dueDate: string;
  status: 'Paid' | 'Pending' | 'Overdue';
  paidAt?: string;
  receiptNo?: string;
}

export interface HostelRoom {
  id: string;
  campus: CampusId;
  block: string;
  roomNumber: string;
  occupancy: 'Single' | 'Twin' | 'Triple';
  floor: number;
  feePerSemester: number;
  amenities: string[];
  totalBeds: number;
  occupiedBeds: number;
  available: boolean;
}

export interface HostelBooking {
  id: string;
  studentId: string;
  studentName: string;
  campus: CampusId;
  roomId: string;
  block: string;
  roomNumber: string;
  status: 'Requested' | 'Confirmed' | 'Rejected';
  createdAt: string;
}

export interface StudentDocument {
  id: string;
  studentId: string;
  studentName: string;
  campus: CampusId;
  docType: '10th Marksheet' | '12th Marksheet' | 'Aadhaar / ID Proof' | 'Admission Letter' | 'Medical Certificate' | 'Migration Certificate';
  fileName: string;
  status: 'Pending' | 'Verified' | 'Rejected';
  note?: string;
  uploadedAt: string;
}

export interface TimetableSlot {
  id: string;
  campus: CampusId | 'all';
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';
  startTime: string;
  endTime: string;
  courseId: string;
  courseTitle: string;
  room: string;
  facultyName: string;
  type: 'Lecture' | 'Lab' | 'Mentor' | 'Club';
}

export interface RoadmapWeek {
  week: number;
  semester: 1 | 2;
  title: string;
  focus: string;
  deliverable: string;
  milestoneType: 'Classes' | 'Quiz' | 'Project' | 'Monthly Test' | 'Fest Window' | 'Exam Week';
  dateRange: string;
}

export interface SavedItem {
  id: string;
  studentId: string;
  kind: 'lecture' | 'note' | 'highlight' | 'revise';
  courseId: string;
  lectureId?: string;
  title: string;
  snippet: string;
  nextReviewDate?: string;
  masteryLevel?: number;
  createdAt: string;
}

export interface ClassRating {
  id: string;
  studentId: string;
  lectureId: string;
  courseId: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface FeedbackEntry {
  id: string;
  userId: string;
  userName: string;
  campus: CampusId | 'all';
  category: 'UI/UX' | 'Course Content' | 'Bug' | 'Campus Life' | 'Feature Request';
  rating: number;
  message: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  userName: string;
  subject: string;
  body: string;
  status: 'Open' | 'Resolved';
  createdAt: string;
}

export interface StartupPitch {
  id: string;
  studentId: string;
  campus: CampusId;
  title: string;
  problem: string;
  solution: string;
  stage: 'Idea' | 'Validation' | 'Prototype' | 'Demo Day';
  updatedAt: string;
}

export interface OpenSourcePr {
  id: string;
  studentId: string;
  repo: string;
  title: string;
  prUrl: string;
  status: 'Open' | 'Merged' | 'Review';
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: Role;
  campus: CampusId | 'all';
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}

export interface DatabaseSchema {
  campuses: Campus[];
  users: UserRecord[];
  courses: Course[];
  lectures: Lecture[];
  assessments: Assessment[];
  assessmentSubmissions: AssessmentSubmission[];
  lectureProgress: LectureProgress[];
  projects: CourseProject[];
  projectSubmissions: ProjectSubmission[];
  homework: HomeworkItem[];
  homeworkSubmissions: HomeworkSubmission[];
  attendance: AttendanceRecord[];
  exams: ExamRecord[];
  examResults: ExamResult[];
  codingProblems: CodingProblem[];
  codingSubmissions: CodingSubmission[];
  notices: Notice[];
  messages: DirectMessage[];
  mentorSessions: MentorSession[];
  officeHours: OfficeHourSlot[];
  leaveRequests: LeaveRequest[];
  qrsTickets: QrsTicket[];
  badges: BadgeItem[];
  arenaChallenges: ArenaChallenge[];
  events: CampusEvent[];
  festPlans: FestPlan[];
  fees: FeeRecord[];
  hostelRooms: HostelRoom[];
  hostelBookings: HostelBooking[];
  documents: StudentDocument[];
  timetable: TimetableSlot[];
  roadmap: RoadmapWeek[];
  savedItems: SavedItem[];
  classRatings: ClassRating[];
  feedback: FeedbackEntry[];
  supportTickets: SupportTicket[];
  startupPitches: StartupPitch[];
  openSourcePrs: OpenSourcePr[];
  auditLogs: AuditLogEntry[];
  whatsNew: { id: string; date: string; tag: string; title: string; summary: string }[];
  notifyLocks: { userId: string; feature: string; createdAt: string }[];
}
