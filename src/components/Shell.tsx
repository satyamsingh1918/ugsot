import { useState, type ReactNode } from 'react';
import {
  Search,
  LayoutDashboard,
  BookOpen,
  ClipboardList,
  MessageSquareText,
  Bookmark,
  Calendar,
  CheckSquare,
  FileText,
  Code2,
  Lock,
  Rocket,
  Trophy,
  GitBranch,
  Medal,
  Bell,
  Mail,
  Users,
  Clock,
  CalendarOff,
  HelpCircle,
  Award,
  Flame,
  PartyPopper,
  Receipt,
  Building2,
  FolderOpen,
  Megaphone,
  LifeBuoy,
  User as UserIcon,
  Settings,
  Moon,
  Sun,
  LogOut,
  MoreHorizontal,
  X,
  ShieldCheck,
  MessageSquarePlus,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { SearchModal } from './SearchModal';
import { AssistantDrawer } from './AssistantDrawer';
import { FeedbackModal } from './FeedbackModal';
import { OfflineIndicator, PWAInstallButton } from './PWAControls';
import { BackendOfflineBanner } from './BackendOfflineBanner';
import { isStaffRole, ROLE_LABELS, type CampusId, type NavBadgeCounts, type PageRoute, type User } from '../lib/types';

interface NavEntry {
  id: PageRoute | 'search';
  label: string;
  icon: any;
  locked?: boolean;
  badgeKey?: keyof NavBadgeCounts;
}

const LEARN_NAV: NavEntry[] = [
  { id: 'courses', label: 'My Courses', icon: BookOpen },
  { id: 'homework', label: 'Homework', icon: ClipboardList, badgeKey: 'pendingHomework' },
  { id: 'ai-chat', label: 'AI Chat', icon: MessageSquareText },
  { id: 'library', label: 'My Library', icon: Bookmark },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'attendance', label: 'Attendance', icon: CheckSquare },
  { id: 'exams', label: 'My Exams', icon: FileText },
  { id: 'coding-lab', label: 'Coding Lab', icon: Code2 },
  { id: 'dsa-anime', label: 'DSA Anime', icon: Lock, locked: true },
  { id: 'upstart-labs', label: 'upStart Labs', icon: Rocket },
  { id: 'icpc', label: 'ICPC Accel.', icon: Trophy },
  { id: 'open-source', label: 'Open Source', icon: GitBranch },
  { id: 'leaderboard', label: 'Leaderboard', icon: Medal },
];

const CAMPUS_NAV: NavEntry[] = [
  { id: 'notice', label: 'Notice', icon: Bell, badgeKey: 'unreadNotices' },
  { id: 'messages', label: 'Messages', icon: Mail, badgeKey: 'unreadMessages' },
  { id: 'mentor', label: 'Mentor', icon: Users },
  { id: 'office-hours', label: 'Office hrs', icon: Clock },
  { id: 'leave', label: 'Leave', icon: CalendarOff },
  { id: 'qrs', label: 'QRS', icon: HelpCircle, badgeKey: 'openQrs' },
];

const ACCOUNT_NAV: NavEntry[] = [
  { id: 'badges', label: 'Badges', icon: Award },
  { id: 'arena', label: 'Arena', icon: Flame },
  { id: 'events', label: 'Events', icon: PartyPopper },
  { id: 'fees', label: 'Fee Details', icon: Receipt },
  { id: 'hostel', label: 'Hostel', icon: Building2 },
  { id: 'documents', label: 'Documents', icon: FolderOpen },
  { id: 'whats-new', label: "What's new", icon: Megaphone },
  { id: 'support', label: 'Support', icon: LifeBuoy },
  { id: 'profile', label: 'Profile', icon: UserIcon },
];

export function Shell({
  user,
  route,
  activeCampus,
  onCampusChange,
  onNavigate,
  darkMode,
  onToggleDark,
  onSignOut,
  badges,
  children,
}: {
  user: User;
  route: PageRoute;
  activeCampus: CampusId | 'all';
  onCampusChange: (c: CampusId | 'all') => void;
  onNavigate: (route: PageRoute, courseId?: string) => void;
  darkMode: boolean;
  onToggleDark: () => void;
  onSignOut: () => void;
  badges: NavBadgeCounts;
  children: ReactNode;
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const staff = isStaffRole(user.role);

  const isRouteActive = (id: PageRoute | 'search') => {
    if (id === 'courses' && (route === 'course-detail' || route === 'revise')) return true;
    return route === id;
  };

  const renderRailItem = (item: NavEntry) => {
    const Icon = item.icon;
    const active = isRouteActive(item.id);
    const badgeVal = item.badgeKey ? badges[item.badgeKey] : 0;

    return (
      <button
        key={item.id}
        onClick={() => {
          if (item.id === 'search') setSearchOpen(true);
          else onNavigate(item.id);
        }}
        title={item.label}
        className={`relative w-full flex flex-col items-center justify-center gap-0.5 py-2 px-1 rounded-lg transition-colors cursor-pointer group ${
          active
            ? 'bg-[#FEF2F2] dark:bg-red-950/50 text-[#DC2626]'
            : item.locked
              ? 'text-neutral-400 dark:text-neutral-600 hover:bg-neutral-50 dark:hover:bg-neutral-900'
              : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-900 hover:text-[#0A0A0A] dark:hover:text-white'
        }`}
      >
        <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
        <span className="text-[9.5px] leading-[1.15] font-medium text-center truncate max-w-[68px]">
          {item.label}
        </span>
        {badgeVal > 0 && (
          <span className="absolute top-1 right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[#DC2626] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
            {badgeVal > 9 ? '9+' : badgeVal}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#FAFAFA] dark:bg-[#0A0A0A] text-[#0A0A0A] dark:text-[#FAFAFA]">
      {/* Desktop Narrow White Icon Rail (Exact campus.ugsot.com order) */}
      <aside className="hidden md:flex flex-col w-[78px] shrink-0 bg-white dark:bg-[#0D0D0D] border-r border-neutral-200 dark:border-neutral-800 sticky top-0 h-screen z-30">
        {/* Brand Top */}
        <button
          onClick={() => onNavigate(staff ? 'admin' : 'dashboard')}
          className="flex flex-col items-center justify-center py-3 border-b border-neutral-100 dark:border-neutral-900 cursor-pointer shrink-0"
          title="UgSOT — upGrad School of Technology"
        >
          <BrandLogo compact />
        </button>

        {/* Scrollable Nav */}
        <div className="flex-1 overflow-y-auto px-1.5 py-2 space-y-2">
          {staff && (
            <button
              onClick={() => onNavigate('admin')}
              className={`w-full flex flex-col items-center justify-center gap-0.5 py-2 px-1 rounded-lg border cursor-pointer transition-colors ${
                route === 'admin'
                  ? 'bg-[#DC2626] border-[#DC2626] text-white'
                  : 'bg-[#0A0A0A] dark:bg-neutral-900 border-neutral-800 text-white hover:border-[#DC2626]'
              }`}
              title="Teacher / Admin Command Center"
            >
              <ShieldCheck className="w-[18px] h-[18px]" />
              <span className="text-[9.5px] font-semibold">Admin</span>
            </button>
          )}

          <div className="space-y-0.5">
            {renderRailItem({ id: 'search', label: 'Search', icon: Search })}
            {renderRailItem({ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard })}
          </div>

          <div className="pt-1 border-t border-neutral-100 dark:border-neutral-900">
            <div className="text-[9px] font-bold tracking-[0.08em] uppercase text-neutral-400 text-center mb-1">
              Learn
            </div>
            <div className="space-y-0.5">{LEARN_NAV.map(renderRailItem)}</div>
          </div>

          <div className="pt-1 border-t border-neutral-100 dark:border-neutral-900">
            <div className="text-[9px] font-bold tracking-[0.08em] uppercase text-neutral-400 text-center mb-1">
              Campus
            </div>
            <div className="space-y-0.5">{CAMPUS_NAV.map(renderRailItem)}</div>
          </div>

          <div className="pt-1 border-t border-neutral-100 dark:border-neutral-900">
            <div className="text-[9px] font-bold tracking-[0.08em] uppercase text-neutral-400 text-center mb-1">
              Account
            </div>
            <div className="space-y-0.5">{ACCOUNT_NAV.map(renderRailItem)}</div>
          </div>
        </div>

        {/* Pinned Footer: Settings, Dark, Sign out */}
        <div className="border-t border-neutral-200 dark:border-neutral-800 p-1.5 space-y-0.5 shrink-0 bg-white dark:bg-[#0D0D0D]">
          <button
            onClick={() => onNavigate('settings')}
            className={`w-full flex flex-col items-center gap-0.5 py-1.5 rounded-lg cursor-pointer ${
              route === 'settings' ? 'bg-[#FEF2F2] text-[#DC2626]' : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-900'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span className="text-[9px] font-medium">Settings</span>
          </button>
          <button
            onClick={onToggleDark}
            className="w-full flex flex-col items-center gap-0.5 py-1.5 rounded-lg text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-900 cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span className="text-[9px] font-medium">{darkMode ? 'Light' : 'Dark'}</span>
          </button>
          <button
            onClick={onSignOut}
            className="w-full flex flex-col items-center gap-0.5 py-1.5 rounded-lg text-neutral-600 dark:text-neutral-400 hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span className="text-[9px] font-medium">Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <BackendOfflineBanner />
        {/* Compact Responsive Top Utility Bar */}
        <header className="sticky top-0 z-20 h-14 bg-white/95 dark:bg-[#0D0D0D]/95 backdrop-blur border-b border-neutral-200 dark:border-neutral-800 px-4 md:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="md:hidden">
              <BrandLogo compact />
            </div>
            <div className="hidden sm:block">
              <div className="font-display font-bold text-sm leading-none whitespace-nowrap">
                <span className="text-[#DC2626]">upGrad</span>{' '}
                <span className="text-[#0A0A0A] dark:text-white">School of Technology</span>
              </div>
              <div className="text-[11px] font-mono text-neutral-500 mt-0.5 truncate">
                {ROLE_LABELS[user.role]}
                {user.rollNumber ? ` · ${user.rollNumber}` : ''}
                {user.isDemo ? ' · DEMO' : ''}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Campus Switch */}
            <div className="flex items-center rounded-lg border border-neutral-200 dark:border-neutral-800 bg-[#FAFAFA] dark:bg-neutral-900 p-0.5">
              {user.role === 'super_admin' && (
                <button
                  onClick={() => onCampusChange('all')}
                  className={`px-2 py-1 text-[11px] font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                    activeCampus === 'all' ? 'bg-[#0A0A0A] dark:bg-white text-white dark:text-[#0A0A0A]' : 'text-neutral-500 hover:text-[#0A0A0A] dark:hover:text-white'
                  }`}
                >
                  All
                </button>
              )}
              {(['tumkur', 'pune'] as CampusId[]).map((c) => (
                <button
                  key={c}
                  onClick={() => onCampusChange(c)}
                  title={c === 'tumkur' ? 'Tumkur Campus (SSIT · campus_id=1)' : 'Pune Campus (DY Patil · campus_id=2)'}
                  className={`px-2 py-1 text-[11px] font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                    activeCampus === c
                      ? 'bg-[#DC2626] text-white'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-[#0A0A0A] dark:hover:text-white'
                  }`}
                >
                  {c === 'tumkur' ? 'Tumkur' : 'Pune'}
                </button>
              ))}
            </div>

            <button
              onClick={() => setSearchOpen(true)}
              className="hidden lg:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-[#FAFAFA] dark:bg-neutral-900 text-xs text-neutral-500 hover:border-[#DC2626] cursor-pointer whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" />
              Search courses…
              <kbd className="font-mono text-[10px] px-1 rounded bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">⌘K</kbd>
            </button>

            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>

            <button
              onClick={() => onNavigate('profile')}
              className="w-8 h-8 rounded-full bg-[#0A0A0A] dark:bg-white text-white dark:text-[#0A0A0A] text-xs font-bold flex items-center justify-center shrink-0 cursor-pointer border border-[#DC2626]/60"
              title={user.name}
            >
              {user.avatarInitials}
            </button>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 md:px-6 py-5 pb-24 md:pb-8">
          {children}
        </main>
      </div>

      {/* Floating Red Feedback Tab (Right edge desktop) */}
      <button
        onClick={() => setFeedbackOpen(true)}
        className="hidden md:flex fixed right-0 top-1/2 -translate-y-1/2 z-40 items-center gap-1.5 bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold tracking-wider uppercase px-2 py-3 rounded-l-lg shadow-lg cursor-pointer [writing-mode:vertical-rl] rotate-180"
      >
        <MessageSquarePlus className="w-3.5 h-3.5 rotate-90" />
        Feedback
      </button>

      {/* Floating Red Assistant Button */}
      <button
        onClick={() => setAssistantOpen(true)}
        className="fixed right-4 bottom-20 md:bottom-5 z-40 flex items-center gap-2 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white px-4 py-3 text-sm font-bold shadow-xl border border-black/10 cursor-pointer transition-transform active:scale-95"
      >
        <MessageSquareText className="w-4 h-4" />
        <span className="hidden sm:inline">Assistant</span>
      </button>

      {/* Mobile Bottom Navigation with More Menu */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-[#0D0D0D] border-t border-neutral-200 dark:border-neutral-800 pb-safe">
        <div className="grid grid-cols-5 h-14 items-center">
          {[
            { id: 'dashboard' as PageRoute, label: 'Home', icon: LayoutDashboard },
            { id: 'courses' as PageRoute, label: 'Courses', icon: BookOpen },
            { id: 'calendar' as PageRoute, label: 'Calendar', icon: Calendar },
            { id: 'events' as PageRoute, label: 'Events', icon: PartyPopper },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = isRouteActive(tab.id);
            return (
              <button
                key={tab.id}
                onClick={() => onNavigate(tab.id)}
                className={`flex flex-col items-center justify-center h-full gap-0.5 cursor-pointer ${
                  active ? 'text-[#DC2626]' : 'text-neutral-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium">{tab.label}</span>
              </button>
            );
          })}
          <button
            onClick={() => setMobileMoreOpen(true)}
            className="flex flex-col items-center justify-center h-full gap-0.5 text-neutral-600 dark:text-neutral-300 cursor-pointer"
          >
            <MoreHorizontal className="w-5 h-5" />
            <span className="text-[10px] font-medium">More</span>
          </button>
        </div>
      </nav>

      {/* Mobile More Drawer */}
      {mobileMoreOpen && (
        <div className="fixed inset-0 z-[60] bg-black/60 md:hidden flex items-end" onClick={() => setMobileMoreOpen(false)}>
          <div
            className="w-full max-h-[82vh] bg-white dark:bg-[#0F0F0F] rounded-t-2xl border-t border-neutral-200 dark:border-neutral-800 overflow-y-auto p-4 pb-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-800 mb-3">
              <span className="font-display font-bold text-sm">All UgSOT Sections</span>
              <button onClick={() => setMobileMoreOpen(false)} className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex gap-2 mb-4">
              <button
                onClick={() => { setMobileMoreOpen(false); setSearchOpen(true); }}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 text-xs font-semibold"
              >
                <Search className="w-3.5 h-3.5 text-[#DC2626]" /> Search
              </button>
              <button
                onClick={() => { setMobileMoreOpen(false); setFeedbackOpen(true); }}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#DC2626] text-white text-xs font-semibold"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" /> Feedback
              </button>
            </div>
            {staff && (
              <button
                onClick={() => { setMobileMoreOpen(false); onNavigate('admin'); }}
                className="w-full mb-4 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#0A0A0A] text-white text-xs font-bold border border-[#DC2626]"
              >
                <ShieldCheck className="w-4 h-4 text-[#DC2626]" /> Open Teacher / Admin App
              </button>
            )}
            {[
              { title: 'LEARN', items: LEARN_NAV },
              { title: 'CAMPUS', items: CAMPUS_NAV },
              { title: 'ACCOUNT', items: ACCOUNT_NAV },
            ].map((grp) => (
              <div key={grp.title} className="mb-4">
                <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-2">{grp.title}</div>
                <div className="grid grid-cols-3 gap-2">
                  {grp.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          setMobileMoreOpen(false);
                          if (item.id !== 'search') onNavigate(item.id);
                        }}
                        className={`flex flex-col items-center gap-1 p-2.5 rounded-lg border text-[11px] font-medium ${
                          route === item.id ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]' : 'border-neutral-200 dark:border-neutral-800'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span className="truncate max-w-full">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-neutral-200 dark:border-neutral-800">
              <button onClick={() => { setMobileMoreOpen(false); onNavigate('settings'); }} className="py-2 rounded-lg border border-neutral-200 dark:border-neutral-800 text-xs font-medium flex items-center justify-center gap-1">
                <Settings className="w-3.5 h-3.5" /> Settings
              </button>
              <button onClick={onToggleDark} className="py-2 rounded-lg border border-neutral-200 dark:border-neutral-800 text-xs font-medium flex items-center justify-center gap-1">
                {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />} Theme
              </button>
              <button onClick={onSignOut} className="py-2 rounded-lg border border-[#DC2626]/40 text-[#DC2626] text-xs font-semibold flex items-center justify-center gap-1">
                <LogOut className="w-3.5 h-3.5" /> Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} onNavigate={onNavigate} />
      <AssistantDrawer
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        onOpenFullChat={() => onNavigate('ai-chat')}
      />
      <FeedbackModal open={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
      <OfflineIndicator />
    </div>
  );
}
