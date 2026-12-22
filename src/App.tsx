import { useEffect, useState } from 'react';
import { ToastProvider, useToast } from './components/Toast';
import { Shell } from './components/Shell';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { CoursesPage } from './pages/CoursesPage';
import { CourseDetailPage } from './pages/CourseDetailPage';
import {
  HomeworkPage,
  AiChatPage,
  LibraryPage,
  CalendarPage,
  AttendancePage,
  ExamsPage,
  CodingLabPage,
  DsaAnimePage,
  UpstartLabsPage,
  IcpcPage,
  OpenSourcePage,
  LeaderboardPage,
} from './pages/LearnPages';
import {
  NoticePage,
  MessagesPage,
  MentorPage,
  OfficeHoursPage,
  LeavePage,
  QrsPage,
} from './pages/CampusPages';
import {
  BadgesPage,
  ArenaPage,
  EventsPage,
  FeesPage,
  HostelPage,
  DocumentsPage,
  WhatsNewPage,
  SupportPage,
  ProfilePage,
  SettingsPage,
} from './pages/AccountPages';
import { AdminPortal } from './pages/AdminPortal';
import { api, getAuthToken, setAuthToken, subscribeUnauthorized, unwrapList } from './lib/api';
import {
  isStaffRole,
  normalizeUser,
  type CampusId,
  type NavBadgeCounts,
  type PageRoute,
  type User,
} from './lib/types';

function UgSotApp() {
  const { toast } = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);
  const [route, setRoute] = useState<PageRoute>('dashboard');
  const [courseId, setCourseId] = useState<string>('1');
  const [selectedCourse, setSelectedCourse] = useState<any>(null);
  const [courseTab, setCourseTab] = useState<string>('lectures');
  const [activeCampus, setActiveCampus] = useState<CampusId | 'all'>('tumkur');
  const [darkMode, setDarkMode] = useState(false);
  const [badges, setBadges] = useState<NavBadgeCounts>({
    unreadNotices: 0,
    unreadMessages: 0,
    pendingHomework: 0,
    pendingAssessments: 0,
    openQrs: 0,
  });

  // Subscribe to global 401 handler -> clear token & return to login screen
  useEffect(() => {
    return subscribeUnauthorized(() => {
      setUser(null);
      setRoute('dashboard');
      toast('Session expired (401). Please sign in again.', 'error');
    });
  }, []);

  const refreshBadges = async () => {
    if (!getAuthToken()) return;
    const [nRes, qRes, dRes] = await Promise.allSettled([
      api('/api/notices'),
      api('/api/qrs'),
      api<any>('/api/my/dashboard'),
    ]);
    const notices = nRes.status === 'fulfilled' ? unwrapList(nRes.value, ['notices']) : [];
    const qrs = qRes.status === 'fulfilled' ? unwrapList(qRes.value, ['tickets', 'qrs']) : [];
    const pendingAsm =
      dRes.status === 'fulfilled' && Array.isArray(dRes.value?.pendingAssessments)
        ? dRes.value.pendingAssessments.length
        : 0;
    setBadges({
      unreadNotices: notices.length,
      unreadMessages: 0,
      pendingHomework: 0,
      pendingAssessments: pendingAsm,
      openQrs: qrs.filter((t: any) => String(t.status || '').toLowerCase() !== 'resolved').length,
    });
  };

  // Restore token session from localStorage ("ugsot_token") via GET /api/auth/me
  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setBooting(false);
      return;
    }
    api<any>('/api/auth/me')
      .then((res) => {
        const u = normalizeUser(res?.user || res);
        setUser(u);
        setActiveCampus(u.campus === 'all' ? 'tumkur' : u.campus);
        setRoute(isStaffRole(u.role) ? 'admin' : 'dashboard');
        refreshBadges();
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => setBooting(false));
  }, []);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const handleAuth = (u: User) => {
    setUser(u);
    setActiveCampus(u.campus === 'all' ? 'tumkur' : u.campus);
    setRoute(isStaffRole(u.role) ? 'admin' : 'dashboard');
    refreshBadges();
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setUser(null);
    setRoute('dashboard');
    setSelectedCourse(null);
    setBadges({
      unreadNotices: 0,
      unreadMessages: 0,
      pendingHomework: 0,
      pendingAssessments: 0,
      openQrs: 0,
    });
  };

  const navigate = (nextRoute: PageRoute, nextCourseId?: string, nextTab?: string, courseObj?: any) => {
    setRoute(nextRoute);
    if (nextCourseId) setCourseId(nextCourseId);
    if (courseObj) setSelectedCourse(courseObj);
    if (nextTab) setCourseTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] dark:bg-[#0A0A0A]">
        <div className="text-center space-y-2">
          <div className="font-display font-extrabold text-2xl">
            <span className="text-[#DC2626]">upGrad</span>{' '}
            <span className="text-[#0A0A0A] dark:text-white">School of Technology</span>
          </div>
          <div className="text-xs font-mono text-neutral-500">Connecting to backend…</div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage onAuth={handleAuth} />;
  }

  const renderPage = () => {
    switch (route) {
      case 'dashboard':
        return <DashboardPage user={user} activeCampus={activeCampus} onNavigate={navigate} />;
      case 'courses':
        return (
          <CoursesPage
            activeCampus={activeCampus}
            onOpenCourse={(id, t, obj) => navigate('course-detail', id, t, obj)}
            onNavigate={navigate}
          />
        );
      case 'revise':
        return (
          <CoursesPage
            activeCampus={activeCampus}
            initialRevise
            onOpenCourse={(id, t, obj) => navigate('course-detail', id, t, obj)}
            onNavigate={navigate}
          />
        );
      case 'course-detail':
        return (
          <CourseDetailPage
            courseId={courseId}
            initialCourse={selectedCourse}
            initialTab={courseTab}
            onBack={() => navigate('courses')}
          />
        );
      case 'homework':
        return <HomeworkPage />;
      case 'ai-chat':
        return <AiChatPage />;
      case 'library':
        return <LibraryPage />;
      case 'calendar':
        return <CalendarPage activeCampus={activeCampus} />;
      case 'attendance':
        return <AttendancePage />;
      case 'exams':
        return <ExamsPage />;
      case 'coding-lab':
        return <CodingLabPage />;
      case 'dsa-anime':
        return <DsaAnimePage />;
      case 'upstart-labs':
        return <UpstartLabsPage />;
      case 'icpc':
        return <IcpcPage />;
      case 'open-source':
        return <OpenSourcePage />;
      case 'leaderboard':
        return <LeaderboardPage user={user} />;
      case 'notice':
        return <NoticePage activeCampus={activeCampus} onChanged={refreshBadges} />;
      case 'messages':
        return <MessagesPage user={user} onChanged={refreshBadges} />;
      case 'mentor':
        return <MentorPage />;
      case 'office-hours':
        return <OfficeHoursPage activeCampus={activeCampus} />;
      case 'leave':
        return <LeavePage />;
      case 'qrs':
        return <QrsPage activeCampus={activeCampus} onChanged={refreshBadges} />;
      case 'badges':
        return <BadgesPage />;
      case 'arena':
        return <ArenaPage />;
      case 'events':
        return <EventsPage activeCampus={activeCampus} user={user} />;
      case 'fees':
        return <FeesPage />;
      case 'hostel':
        return <HostelPage activeCampus={activeCampus} />;
      case 'documents':
        return <DocumentsPage />;
      case 'whats-new':
        return <WhatsNewPage />;
      case 'support':
        return <SupportPage activeCampus={activeCampus} />;
      case 'profile':
        return <ProfilePage user={user} onUserUpdate={setUser} />;
      case 'settings':
        return <SettingsPage darkMode={darkMode} onToggleDark={() => setDarkMode((d) => !d)} />;
      case 'admin':
        return isStaffRole(user.role) ? (
          <AdminPortal user={user} activeCampus={activeCampus} onNavigate={navigate} onBadgesRefresh={refreshBadges} />
        ) : (
          <DashboardPage user={user} activeCampus={activeCampus} onNavigate={navigate} />
        );
      default:
        return <DashboardPage user={user} activeCampus={activeCampus} onNavigate={navigate} />;
    }
  };

  return (
    <Shell
      user={user}
      route={route}
      activeCampus={activeCampus}
      onCampusChange={setActiveCampus}
      onNavigate={navigate}
      darkMode={darkMode}
      onToggleDark={() => setDarkMode((d) => !d)}
      onSignOut={handleSignOut}
      badges={badges}
    >
      {renderPage()}
    </Shell>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <UgSotApp />
    </ToastProvider>
  );
}
