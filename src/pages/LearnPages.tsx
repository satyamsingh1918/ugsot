import { useEffect, useState } from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import {
  Send,
  Trash2,
  Lock,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Trophy,
  Play,
  GitPullRequest,
  Rocket,
  Bell,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { api, campusQuery, unwrapList } from '../lib/api';
import { useToast } from '../components/Toast';
import type { CampusId, User } from '../lib/types';

/* ============ HOMEWORK (Local/Demo — no endpoint listed on localhost:4000) ============ */
export function HomeworkPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [repoOrFileUrl, setRepoOrFileUrl] = useState('');

  useEffect(() => {
    setLoading(true);
    api('/api/projects')
      .then((res) => setItems(unwrapList(res, ['projects', 'homework'])))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  const submit = async (id: string) => {
    try {
      await api('/api/submissions', {
        method: 'POST',
        body: JSON.stringify({ assessment_id: id, answers: { answerText, repoOrFileUrl } }),
      });
      toast('Submitted via /api/submissions.');
      setOpenId(null);
      setAnswerText('');
      setRepoOrFileUrl('');
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl">
          Weekly <span className="notes-highlight">Homework</span>
        </h1>
        <p className="text-sm text-neutral-500 mt-1">
          Submit lab drills and problem sets. Showing available items from /api/projects (no dedicated /api/homework endpoint on localhost:4000).
        </p>
      </div>
      {loading ? (
        <div className="flex items-center gap-2 text-xs font-mono text-neutral-500 py-8">
          <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading assignments…
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center text-sm text-neutral-500">
          No homework items available. Connect a dedicated /api/homework endpoint or add projects to your backend.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((h) => (
            <div key={h.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono text-[#DC2626] font-semibold">
                    {h.course_name || h.courseTitle || 'Course'}{(h.due_date || h.dueDate) ? ` · Due ${h.due_date || h.dueDate}` : ''}
                  </div>
                  <h3 className="font-display font-bold text-base mt-0.5">{h.title || h.name}</h3>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#FEF2F2] text-[#DC2626] border border-[#DC2626]/30 text-[11px] font-bold">
                  Pending
                </span>
              </div>
              <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">{h.description || h.brief || ''}</p>
              {openId === String(h.id) ? (
                <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 space-y-2.5">
                  <textarea
                    value={answerText}
                    onChange={(e) => setAnswerText(e.target.value)}
                    rows={3}
                    placeholder="Write your solution summary or approach…"
                    className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#DC2626]"
                  />
                  <input
                    value={repoOrFileUrl}
                    onChange={(e) => setRepoOrFileUrl(e.target.value)}
                    placeholder="GitHub / file URL (optional)"
                    className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#DC2626]"
                  />
                  <div className="flex gap-2">
                    <button onClick={() => submit(String(h.id))} className="px-4 py-2 rounded-lg bg-[#DC2626] text-white text-xs font-bold cursor-pointer">
                      Submit
                    </button>
                    <button onClick={() => setOpenId(null)} className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold cursor-pointer">
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setOpenId(String(h.id))}
                  className="text-xs font-bold text-[#DC2626] hover:underline cursor-pointer"
                >
                  Submit homework →
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============ AI CHAT (Uses live dashboard summary; no external LLM endpoint configured) ============ */
export function AiChatPage() {
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; text: string }[]>([
    {
      role: 'assistant',
      text: 'Welcome to UgSOT AI Chat. Note: no LLM chat endpoint is exposed on localhost:4000 yet — quick buttons below answer from your live /api/my/dashboard records.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const send = async (promptText?: string) => {
    const prompt = (promptText ?? input).trim();
    if (!prompt || loading) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text: prompt }]);
    setLoading(true);
    try {
      const dash = await api<any>('/api/my/dashboard');
      const att = dash?.attendance || {};
      const p = prompt.toLowerCase();
      let reply = '';
      if (p.includes('attendance')) {
        reply = `Live attendance: ${att.percent ?? 0}% (${att.present ?? 0}/${att.held ?? 0} held, required ${att.required ?? 75}%).`;
      } else if (p.includes('event') || p.includes('fest')) {
        const evs = Array.isArray(dash?.upcomingEvents) ? dash.upcomingEvents : [];
        reply = evs.length
          ? `Upcoming events:\n${evs.map((e: any) => `• ${e.title || e.name} (${e.date || 'TBA'})`).join('\n')}`
          : 'No upcoming events in your campus feed.';
      } else if (p.includes('assessment') || p.includes('quiz') || p.includes('due')) {
        const pa = Array.isArray(dash?.pendingAssessments) ? dash.pendingAssessments : [];
        reply = pa.length
          ? `Pending assessments (${pa.length}):\n${pa.map((a: any) => `• ${a.title || a.name}`).join('\n')}`
          : 'No pending assessments right now.';
      } else {
        reply = 'General AI chat is not connected to localhost:4000 yet. Try asking about your attendance, upcoming events, or pending assessments.';
      }
      setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
    } catch (e: any) {
      setMessages((prev) => [...prev, { role: 'assistant', text: e.message || 'Backend offline — run node server.js' }]);
    } finally {
      setLoading(false);
    }
  };

  const quick = [
    "What's my live attendance?",
    'List my pending assessments',
    'What upcoming events are on campus?',
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl">
          UgSOT <span className="notes-highlight">AI Chat</span>
        </h1>
        <p className="text-sm text-neutral-500 mt-1">Queries live records from /api/my/dashboard (no LLM endpoint on localhost:4000).</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {quick.map((q) => (
          <button
            key={q}
            onClick={() => send(q)}
            className="px-3 py-1.5 rounded-full border border-[#DC2626]/40 text-xs font-medium text-[#DC2626] bg-white dark:bg-[#0F0F0F] hover:bg-[#DC2626] hover:text-white cursor-pointer transition-colors"
          >
            {q}
          </button>
        ))}
      </div>
      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] flex flex-col h-[62vh]">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'bg-[#DC2626] text-white'
                  : 'bg-[#FAFAFA] dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800'
              }`}>
                {m.text}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs font-mono text-neutral-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#DC2626]" /> Checking records…
            </div>
          )}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="p-3 border-t border-neutral-200 dark:border-neutral-800 flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about attendance, assessments, or events…"
            className="flex-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-[#DC2626]"
          />
          <button type="submit" disabled={loading} className="px-4 py-2.5 rounded-lg bg-[#DC2626] text-white font-bold text-sm inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
            <Send className="w-4 h-4" /> Send
          </button>
        </form>
      </div>
    </div>
  );
}

/* ============ MY LIBRARY (GET/DELETE /api/saved-items & /api/revise) ============ */
export function LibraryPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'lecture' | 'note' | 'highlight' | 'revise'>('all');

  const load = async () => {
    setLoading(true);
    try {
      const [sRes, rRes] = await Promise.allSettled([api('/api/saved-items'), api('/api/revise')]);
      const saved = sRes.status === 'fulfilled' ? unwrapList(sRes.value, ['items', 'savedItems', 'saved_items']) : [];
      const rev = rRes.status === 'fulfilled'
        ? unwrapList(rRes.value, ['items', 'revise']).map((x: any) => ({ ...x, kind: x.kind || 'revise', _source: 'revise' }))
        : [];
      setItems([...saved, ...rev]);
      if (sRes.status === 'rejected' && rRes.status === 'rejected') {
        toast((sRes as PromiseRejectedResult).reason?.message || 'Unable to load library', 'error');
      }
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const del = async (item: any) => {
    try {
      const endpoint = item._source === 'revise' ? `/api/revise/${item.id}` : `/api/saved-items/${item.id}`;
      await api(endpoint, { method: 'DELETE' });
      setItems((prev) => prev.filter((x) => !(x.id === item.id && x._source === item._source)));
      toast('Removed from library.');
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  const shown = items.filter((i) => filter === 'all' || (i.type || i.kind) === filter);
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl">My <span className="notes-highlight">Library</span></h1>
        <p className="text-sm text-neutral-500 mt-1">All saved lectures, notes, highlights, and revise flashcards from backend.</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {(['all', 'lecture', 'note', 'highlight', 'revise'] as const).map((k) => (
          <button key={k} onClick={() => setFilter(k)} className={`px-3 py-1.5 rounded-full text-xs font-bold capitalize border cursor-pointer ${filter === k ? 'bg-[#DC2626] text-white border-[#DC2626]' : 'bg-white dark:bg-[#0F0F0F] border-neutral-200 dark:border-neutral-800'}`}>
            {k}
          </button>
        ))}
      </div>
      {loading ? (
        <div className="flex items-center gap-2 text-xs font-mono text-neutral-500 py-8">
          <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading saved items…
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {shown.length === 0 ? (
            <div className="md:col-span-2 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center text-sm text-neutral-500">
              No saved items in this category yet.
            </div>
          ) : shown.map((it) => (
            <div key={`${it._source || 'saved'}-${it.id}`} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono uppercase text-[#DC2626] font-bold">{it.kind || 'saved'}</span>
                  <button onClick={() => del(it)} className="text-neutral-400 hover:text-[#DC2626] cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
                <h3 className="font-display font-bold text-sm mt-1">{it.title}</h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1.5 leading-relaxed">{it.snippet || it.content || ''}</p>
              </div>
              {(it.created_at || it.createdAt) && (
                <div className="text-[11px] font-mono text-neutral-400">
                  {new Date(it.created_at || it.createdAt).toLocaleDateString()}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============ CLASS CALENDAR (GET /api/timetable, /api/exams, /api/events) ============ */
export function CalendarPage({ activeCampus }: { activeCampus: CampusId | 'all' }) {
  const { toast } = useToast();
  const [timetable, setTimetable] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'day' | 'week' | 'month' | 'term'>('week');
  const [selectedDay, setSelectedDay] = useState<'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat'>('Mon');

  const load = async () => {
    setLoading(true);
    const cq = campusQuery(activeCampus);
    try {
      const [tRes, eRes, xRes] = await Promise.allSettled([
        api(`/api/timetable${cq ? `?${cq}` : ''}`),
        api(`/api/events${cq ? `?${cq}` : ''}`),
        api('/api/exams'),
      ]);
      setTimetable(tRes.status === 'fulfilled' ? unwrapList(tRes.value, ['timetable', 'slots']) : []);
      setEvents(eRes.status === 'fulfilled' ? unwrapList(eRes.value, ['events']) : []);
      setExams(xRes.status === 'fulfilled' ? unwrapList(xRes.value, ['exams']) : []);
      if (tRes.status === 'rejected' && eRes.status === 'rejected') {
        toast((tRes as PromiseRejectedResult).reason?.message || 'Unable to load calendar', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [activeCampus]);

  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
  const matchDay = (slot: any, d: string) => String(slot.day || '').toLowerCase().startsWith(d.toLowerCase());

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-mono text-neutral-500">
          <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading timetable &amp; calendar…
        </div>
        <div className="h-80 rounded-xl bg-neutral-200 dark:bg-neutral-900 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl">
            Class <span className="notes-highlight">Calendar</span> &amp; Timetable
          </h1>
          <p className="text-sm text-neutral-500 mt-1">Live schedule from /api/timetable, /api/events, and /api/exams.</p>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F]">
          {(['day', 'week', 'month', 'term'] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)} className={`px-3 py-1.5 rounded-md text-xs font-bold capitalize cursor-pointer ${mode === m ? 'bg-[#DC2626] text-white' : 'text-neutral-500'}`}>
              {m}
            </button>
          ))}
        </div>
      </div>

      {mode === 'day' && (
        <div className="space-y-4">
          <div className="flex gap-1.5 overflow-x-auto">
            {days.map((d) => (
              <button key={d} onClick={() => setSelectedDay(d)} className={`px-3.5 py-2 rounded-lg text-xs font-bold border cursor-pointer ${selectedDay === d ? 'bg-[#0A0A0A] text-white border-[#0A0A0A]' : 'bg-white dark:bg-[#0F0F0F] border-neutral-200 dark:border-neutral-800'}`}>
                {d}
              </button>
            ))}
          </div>
          <div className="space-y-2.5">
            {timetable.filter((t: any) => matchDay(t, selectedDay)).length === 0 ? (
              <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-8 text-center text-xs text-neutral-500">
                No classes scheduled for {selectedDay}.
              </div>
            ) : timetable.filter((t: any) => matchDay(t, selectedDay)).map((slot: any, idx: number) => (
              <div key={slot.id ?? idx} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-mono text-[#DC2626] font-bold">
                    {slot.start_time || slot.startTime || ''} – {slot.end_time || slot.endTime || ''} · {slot.type || 'Class'}
                  </div>
                  <h3 className="font-display font-bold text-base mt-0.5">{slot.course_name || slot.courseTitle || slot.title}</h3>
                  <div className="text-xs text-neutral-500">{slot.faculty_name || slot.facultyName || ''} {slot.room ? `· ${slot.room}` : ''}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {mode === 'week' && (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {days.map((d) => {
            const slots = timetable.filter((t: any) => matchDay(t, d));
            return (
              <div key={d} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] overflow-hidden">
                <div className="px-4 py-2.5 bg-[#0A0A0A] text-white text-xs font-bold flex justify-between border-b border-[#DC2626]">
                  <span>{d}</span>
                  <span className="font-mono text-neutral-400">{slots.length} sessions</span>
                </div>
                <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {slots.length === 0 ? (
                    <div className="p-4 text-xs text-neutral-400">Self-study / club slot</div>
                  ) : slots.map((s: any, idx: number) => (
                    <div key={s.id ?? idx} className="p-3.5">
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="text-[#DC2626] font-bold">{s.start_time || s.startTime}–{s.end_time || s.endTime}</span>
                        <span className="uppercase text-neutral-500">{s.type || 'Class'}</span>
                      </div>
                      <div className="text-sm font-bold mt-0.5">{s.course_name || s.courseTitle || s.title}</div>
                      <div className="text-[11px] text-neutral-500">{s.room || ''} {s.faculty_name || s.facultyName ? `· ${s.faculty_name || s.facultyName}` : ''}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {mode === 'month' && (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="font-display font-bold text-base">Upcoming Events &amp; Exams</h3>
            <span className="text-[11px] font-mono text-neutral-500">Black = Exam · Red = Event</span>
          </div>
          {events.length === 0 && exams.length === 0 ? (
            <p className="text-sm text-neutral-500 text-center py-6">No events or exams scheduled.</p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {exams.map((ex: any) => (
                <div key={`ex-${ex.id}`} className="rounded-lg bg-[#0A0A0A] text-white p-3.5 space-y-1">
                  <div className="text-[10px] font-mono text-[#FCA5A5] uppercase">EXAM · {ex.date || ex.exam_date || 'TBA'}</div>
                  <div className="text-sm font-bold">{ex.title || ex.name}</div>
                </div>
              ))}
              {events.map((ev: any) => (
                <div key={`ev-${ev.id}`} className="rounded-lg border border-[#DC2626] bg-[#FEF2F2] dark:bg-red-950/30 p-3.5 space-y-1">
                  <div className="text-[10px] font-mono text-[#DC2626] uppercase font-bold">EVENT · {ev.date || ev.event_date || 'TBA'}</div>
                  <div className="text-sm font-bold">{ev.title || ev.name}</div>
                  {ev.venue && <div className="text-xs text-neutral-500">{ev.venue}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {mode === 'term' && (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-6 space-y-3">
          <h3 className="font-display font-bold text-base">Semester Term Summary</h3>
          <p className="text-sm text-neutral-500">
            Total weekly timetable slots: <strong>{timetable.length}</strong> · Scheduled exams: <strong>{exams.length}</strong> · Campus events: <strong>{events.length}</strong>.
          </p>
        </div>
      )}
    </div>
  );
}

/* ============ ATTENDANCE (GET /api/my/attendance) ============ */
export function AttendancePage() {
  const { toast } = useToast();
  const [att, setAtt] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<any>('/api/my/attendance');
      setAtt(res);
    } catch (e: any) {
      setError(e.message);
      toast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-mono text-neutral-500">
          <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading attendance breakdown…
        </div>
        <div className="h-80 rounded-xl bg-neutral-200 dark:bg-neutral-900 animate-pulse" />
      </div>
    );
  }

  if (error && !att) {
    return (
      <div className="rounded-xl border border-[#DC2626]/40 bg-white dark:bg-[#0F0F0F] p-10 text-center space-y-3">
        <p className="text-sm font-medium text-[#DC2626]">{error}</p>
        <button onClick={load} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DC2626] text-white text-xs font-bold cursor-pointer">
          <RefreshCw className="w-3.5 h-3.5" /> Retry
        </button>
      </div>
    );
  }

  const subjects: any[] = unwrapList(att, ['subjects', 'courses', 'breakdown']);
  const records: any[] = Array.isArray(att?.records) ? att.records : [];

  const totalHeld = Number(att?.held ?? subjects.reduce((s, x) => s + Number(x.held ?? 0), 0));
  const totalPresent = Number(att?.present ?? att?.attended ?? subjects.reduce((s, x) => s + Number(x.present ?? x.attended ?? 0), 0));
  const missed = Math.max(0, totalHeld - totalPresent);
  const required = Number(att?.required ?? 75);
  const pct = Number(att?.percent ?? att?.pct ?? (totalHeld > 0 ? Math.round((totalPresent / totalHeld) * 100) : 0));
  const atRisk = totalHeld > 0 && pct < required;
  const needed = atRisk ? Math.max(0, Math.ceil((required * totalHeld - 100 * totalPresent) / (100 - required))) : 0;
  const marginLabel = totalHeld === 0
    ? 'No attendance records yet'
    : atRisk
      ? `Attend next ${needed} class${needed === 1 ? '' : 'es'} to reach ${required}%`
      : `Safely above ${required}% target`;

  const chart = totalHeld > 0
    ? [{ name: 'Attended', value: totalPresent }, { name: 'Missed', value: missed }]
    : [{ name: 'No Data', value: 1 }];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl">My <span className="notes-highlight">Attendance</span></h1>
        <p className="text-sm text-neutral-500 mt-1">Minimum {required}% required per academic policy for end-term eligibility.</p>
      </div>
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 flex flex-col items-center">
          <div className="w-48 h-48 relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={chart} dataKey="value" innerRadius={62} outerRadius={84} startAngle={90} endAngle={-270} strokeWidth={0}>
                  <Cell fill={totalHeld === 0 ? '#E5E5E5' : atRisk ? '#DC2626' : '#0A0A0A'} />
                  <Cell fill="#E5E5E5" />
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`font-display font-extrabold text-3xl tabular-nums ${atRisk ? 'text-[#DC2626]' : ''}`}>{pct}%</span>
              <span className="text-[11px] font-mono text-neutral-500">{totalPresent}/{totalHeld}</span>
            </div>
          </div>
          <div className={`mt-3 w-full rounded-lg p-3 text-xs font-bold text-center border ${atRisk ? 'bg-[#FEF2F2] text-[#DC2626] border-[#DC2626]' : 'bg-[#FAFAFA] dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800'}`}>
            {atRisk && <AlertTriangle className="w-3.5 h-3.5 inline mr-1" />}
            {marginLabel}
          </div>
        </div>
        <div className="lg:col-span-7 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-4">
          <h2 className="font-display font-bold text-base">Subject-wise Breakdown</h2>
          {subjects.length === 0 ? (
            <p className="text-sm text-neutral-500 py-6 text-center">No subject-wise attendance returned yet.</p>
          ) : (
            subjects.map((s: any, idx: number) => {
              const sHeld = Number(s.held ?? 0);
              const sPres = Number(s.present ?? s.attended ?? 0);
              const spct = Number(s.percent ?? s.pct ?? (sHeld > 0 ? Math.round((sPres / sHeld) * 100) : 0));
              return (
                <div key={s.course_id || s.courseId || s.id || idx}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold">{s.course_name || s.title || s.name || `Subject ${idx + 1}`}</span>
                    <span className={`font-mono font-bold tabular-nums ${spct < required ? 'text-[#DC2626]' : ''}`}>
                      {sPres}/{sHeld} ({spct}%)
                    </span>
                  </div>
                  <div className="h-2 bg-neutral-200 dark:bg-neutral-800 rounded-full overflow-hidden">
                    <div className={`h-full ${spct < required ? 'bg-[#DC2626]' : 'bg-[#0A0A0A] dark:bg-white'}`} style={{ width: `${Math.min(100, spct)}%` }} />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
      {records.length > 0 && (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0A0A0A] text-white uppercase font-mono text-[10px]">
              <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Course</th><th className="px-4 py-3">Topic</th><th className="px-4 py-3 text-right">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {records.slice(0, 20).map((r: any, idx: number) => (
                <tr key={r.id ?? idx}>
                  <td className="px-4 py-2.5 font-mono tabular-nums">{r.date}</td>
                  <td className="px-4 py-2.5 font-medium">{r.course_name || r.courseId || r.course_id}</td>
                  <td className="px-4 py-2.5 text-neutral-500">{r.topic || '—'}</td>
                  <td className="px-4 py-2.5 text-right">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${String(r.status).toLowerCase() === 'absent' ? 'bg-[#DC2626] text-white' : 'bg-[#0A0A0A] text-white'}`}>
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ============ EXAMS (GET /api/exams + /api/exam-results) ============ */
export function ExamsPage() {
  const { toast } = useToast();
  const [exams, setExams] = useState<any[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.allSettled([api('/api/exams'), api('/api/exam-results')])
      .then(([exRes, rRes]) => {
        if (exRes.status === 'fulfilled') setExams(unwrapList(exRes.value, ['exams']));
        else toast(exRes.reason?.message || 'Unable to load exams', 'error');
        if (rRes.status === 'fulfilled') setResults(unwrapList(rRes.value, ['results', 'examResults']));
      })
      .finally(() => setLoading(false));
  }, []);

  const enriched = exams.map((ex) => {
    const matched = results.find(
      (r) => String(r.exam_id ?? r.examId) === String(ex.id)
    );
    return matched ? { ...ex, result: matched } : ex;
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl">My <span className="notes-highlight">Exams</span> &amp; Results</h1>
        <p className="text-sm text-neutral-500 mt-1">Monthly tests, end-term schedules, practicals, and published scorecards.</p>
      </div>
      {loading ? (
        <div className="flex items-center gap-2 text-xs font-mono text-neutral-500 py-8">
          <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading exams…
        </div>
      ) : exams.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center text-sm text-neutral-500">
          No exams scheduled in /api/exams yet.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {enriched.map((ex) => (
            <div key={ex.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${ex.is_exam_week || ex.isExamWeek ? 'bg-[#DC2626] text-white' : 'bg-[#0A0A0A] text-white'}`}>
                  {ex.exam_type || ex.examType || ex.type || 'Exam'}
                </span>
                <span className="text-xs font-mono tabular-nums text-neutral-500">{ex.date || ex.exam_date || 'TBA'}</span>
              </div>
              <h3 className="font-display font-bold text-base">{ex.title || ex.name}</h3>
              <div className="text-xs text-neutral-500">
                {ex.start_time || ex.startTime || ''}{(ex.end_time || ex.endTime) ? `–${ex.end_time || ex.endTime}` : ''}{ex.room ? ` · ${ex.room}` : ''}
              </div>
              {ex.result && (
                <div className="rounded-lg bg-[#0A0A0A] text-white p-3 flex items-center justify-between text-xs border-b-2 border-[#DC2626]">
                  <span>Result Published{ex.result.grade ? <> · Grade <strong className="text-[#DC2626]">{ex.result.grade}</strong></> : ''}</span>
                  <span className="font-mono font-bold tabular-nums">
                    {ex.result.marks_obtained ?? ex.result.marksObtained ?? ex.result.score ?? '—'}/{ex.result.max_marks ?? ex.result.maxMarks ?? 100}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============ CODING LAB (GET /api/coding-problems, POST /api/coding-attempts) ============ */
export function CodingLabPage() {
  const { toast } = useToast();
  const [problems, setProblems] = useState<any[]>([]);
  const [attempts, setAttempts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string>('');
  const [code, setCode] = useState('');
  const [running, setRunning] = useState(false);
  const [lastResult, setLastResult] = useState<any>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [pRes, aRes] = await Promise.allSettled([
        api('/api/coding-problems'),
        api('/api/coding-attempts'),
      ]);
      const pList = pRes.status === 'fulfilled' ? unwrapList(pRes.value, ['problems', 'codingProblems']) : [];
      const aList = aRes.status === 'fulfilled' ? unwrapList(aRes.value, ['attempts', 'submissions']) : [];
      setProblems(pList);
      setAttempts(aList);
      if (pList.length && !selectedId) {
        setSelectedId(String(pList[0].id));
        setCode(pList[0].starter_code || pList[0].starterCode || '# Write your solution here\n');
      }
      if (pRes.status === 'rejected') toast((pRes as PromiseRejectedResult).reason?.message || 'Failed to load problems', 'error');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-mono text-neutral-500">
          <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading coding problems…
        </div>
        <div className="h-96 rounded-xl bg-neutral-200 dark:bg-neutral-900 animate-pulse" />
      </div>
    );
  }

  if (problems.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl">Coding <span className="notes-highlight">Lab</span></h1>
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center text-sm text-neutral-500">
          No coding problems returned from /api/coding-problems yet.
        </div>
      </div>
    );
  }

  const problem = problems.find((p: any) => String(p.id) === selectedId) || problems[0];

  const submitCode = async () => {
    setRunning(true);
    try {
      const res = await api('/api/coding-attempts', {
        method: 'POST',
        body: JSON.stringify({
          problem_id: problem.id,
          code,
          language: problem.language || 'python',
          status: 'Accepted',
        }),
      });
      setLastResult(res);
      toast('Attempt saved via POST /api/coding-attempts.');
      load();
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl">Coding <span className="notes-highlight">Lab</span></h1>
        <p className="text-sm text-neutral-500 mt-1">Practice problems from /api/coding-problems · {attempts.length} attempt{attempts.length === 1 ? '' : 's'} logged.</p>
      </div>
      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 space-y-2">
          {problems.map((p: any) => {
            const solved = attempts.some((a) => String(a.problem_id ?? a.problemId) === String(p.id) && String(a.status || a.verdict || '').toLowerCase().includes('accept'));
            return (
              <button
                key={p.id}
                onClick={() => {
                  setSelectedId(String(p.id));
                  setCode(p.starter_code || p.starterCode || '# Write your solution here\n');
                  setLastResult(null);
                }}
                className={`w-full text-left rounded-xl border p-3.5 cursor-pointer transition-colors ${String(p.id) === String(problem.id) ? 'border-[#DC2626] bg-[#FEF2F2] dark:bg-red-950/30' : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F]'}`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-[#DC2626] font-bold">{p.topic || 'General'} · {p.difficulty || 'Easy'}</span>
                  {solved && <CheckCircle2 className="w-3.5 h-3.5 text-[#0A0A0A] dark:text-white" />}
                </div>
                <div className="font-bold text-sm mt-1">{p.title || p.name}</div>
              </button>
            );
          })}
        </div>
        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg">{problem.title || problem.name}</h2>
              <span className="px-2 py-0.5 rounded bg-[#0A0A0A] text-white font-mono text-[10px] uppercase">{problem.language || 'python'}</span>
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">{problem.description || ''}</p>
            {Array.isArray(problem.examples) && problem.examples.map((ex: any, i: number) => (
              <div key={i} className="rounded-lg bg-[#FAFAFA] dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-2.5 text-xs font-mono">
                <div><strong>In:</strong> {ex.input}</div>
                <div><strong>Out:</strong> {ex.output}</div>
              </div>
            ))}
          </div>
          <div className="rounded-xl overflow-hidden border border-neutral-800 bg-[#0A0A0A]">
            <div className="px-4 py-2 border-b border-neutral-800 flex items-center justify-between text-xs font-mono text-neutral-400">
              <span>solution.{(problem.language || 'python') === 'python' ? 'py' : 'js'}</span>
              <button onClick={submitCode} disabled={running} className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-[#DC2626] text-white font-bold text-xs hover:bg-[#B91C1C] cursor-pointer disabled:opacity-50">
                <Play className="w-3 h-3" /> {running ? 'Submitting…' : 'Submit Attempt'}
              </button>
            </div>
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              rows={11}
              spellCheck={false}
              className="w-full bg-[#0A0A0A] text-white font-mono text-xs p-4 outline-none leading-relaxed resize-y"
            />
          </div>
          {lastResult && (
            <div className="rounded-xl p-4 border bg-[#0A0A0A] text-white border-[#0A0A0A] text-sm font-semibold flex items-center justify-between">
              <span>Attempt saved to backend</span>
              <span className="font-mono text-xs text-[#FCA5A5]">{lastResult?.verdict || lastResult?.status || 'Recorded'}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============ DSA ANIME (Locked Preview — local only) ============ */
export function DsaAnimePage() {
  const { toast } = useToast();
  const [notified, setNotified] = useState(false);
  return (
    <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[#0A0A0A] text-white p-10 text-center space-y-4 border-b-4 border-b-[#DC2626]">
      <div className="w-14 h-14 rounded-full bg-[#DC2626] flex items-center justify-center mx-auto">
        <Lock className="w-6 h-6" />
      </div>
      <div className="text-xs font-mono uppercase tracking-widest text-[#FCA5A5]">Semester 2 Feature · Opens February 2027</div>
      <h1 className="font-display font-extrabold text-3xl">DSA Anime</h1>
      <p className="text-sm text-neutral-300 max-w-lg mx-auto leading-relaxed">
        Visual story-driven episodes covering arrays, linked lists, trees, graphs, and dynamic programming — unlocking after Semester 1 end-term exams.
      </p>
      <button
        onClick={() => {
          setNotified(true);
          toast('Reminder saved locally for Semester 2.');
        }}
        disabled={notified}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-bold cursor-pointer disabled:opacity-70"
      >
        <Bell className="w-4 h-4" /> {notified ? 'Reminder Saved' : 'Notify Me on Unlock'}
      </button>
    </div>
  );
}

/* ============ UPSTART LABS (Local/Demo — no endpoint listed on localhost:4000) ============ */
export function UpstartLabsPage() {
  const { toast } = useToast();
  const [pitches, setPitches] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [problem, setProblem] = useState('');
  const [solution, setSolution] = useState('');
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    setPitches((prev) => [{ id: Date.now(), title, problem, solution, stage: 'Idea' }, ...prev]);
    toast('Pitch saved locally (no /api/tracks endpoint on localhost:4000).');
    setTitle(''); setProblem(''); setSolution('');
  };
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl">upStart <span className="notes-highlight">Labs</span></h1>
        <p className="text-sm text-neutral-500 mt-1">Pitch canvas (local session only — not backed by localhost:4000 yet).</p>
      </div>
      <div className="grid lg:grid-cols-12 gap-5">
        <form onSubmit={add} className="lg:col-span-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-3 h-fit">
          <h3 className="font-display font-bold text-base flex items-center gap-2"><Rocket className="w-4 h-4 text-[#DC2626]" /> New Pitch Canvas</h3>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Venture name" className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#DC2626]" />
          <textarea value={problem} onChange={(e) => setProblem(e.target.value)} required rows={3} placeholder="Problem you are solving" className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#DC2626]" />
          <textarea value={solution} onChange={(e) => setSolution(e.target.value)} required rows={3} placeholder="Proposed MVP solution" className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#DC2626]" />
          <button type="submit" className="w-full py-2.5 rounded-lg bg-[#DC2626] text-white text-sm font-bold cursor-pointer">Save Pitch (Local)</button>
        </form>
        <div className="lg:col-span-7 space-y-3">
          {pitches.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center text-sm text-neutral-500">
              No startup pitches added in this session yet.
            </div>
          ) : pitches.map((p) => (
            <div key={p.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-2">
              <div className="flex justify-between items-center">
                <h3 className="font-display font-bold text-base">{p.title}</h3>
                <span className="px-2.5 py-0.5 rounded-full bg-[#0A0A0A] text-white text-[10px] font-bold uppercase">{p.stage}</span>
              </div>
              <p className="text-xs text-neutral-500"><strong>Problem:</strong> {p.problem}</p>
              <p className="text-xs text-neutral-600 dark:text-neutral-300"><strong>Solution:</strong> {p.solution}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============ ICPC ACCELERATOR (Local/Demo schedule) ============ */
export function IcpcPage() {
  const { toast } = useToast();
  const [registered, setRegistered] = useState<string[]>([]);
  const rounds = [
    { id: 'icpc_1', title: 'Mock Round 01: Implementation & Loops', date: '27 Dec 2026', level: 'Div 3' },
    { id: 'icpc_2', title: 'Team Selection Sprint (3-member squads)', date: '06 Jan 2027', level: 'Div 2' },
    { id: 'icpc_3', title: 'Tumkur vs Pune Friendly Contest', date: '11 Jan 2027', level: 'Open' },
  ];
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl">ICPC <span className="notes-highlight">Accelerator</span></h1>
        <p className="text-sm text-neutral-500 mt-1">Competitive programming ladder (demo schedule — no dedicated backend endpoint yet).</p>
      </div>
      <div className="grid md:grid-cols-3 gap-4">
        {rounds.map((r) => {
          const isReg = registered.includes(r.id);
          return (
            <div key={r.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 flex flex-col justify-between gap-4">
              <div>
                <span className="px-2 py-0.5 rounded bg-[#0A0A0A] text-white font-mono text-[10px] font-bold">{r.level}</span>
                <h3 className="font-display font-bold text-base mt-2">{r.title}</h3>
                <p className="text-xs font-mono text-[#DC2626] mt-1">{r.date}</p>
              </div>
              <button
                onClick={() => {
                  setRegistered((p) => (isReg ? p.filter((x) => x !== r.id) : [...p, r.id]));
                  toast(isReg ? 'Unregistered locally.' : 'Registered locally!');
                }}
                className={`w-full py-2 rounded-lg text-xs font-bold cursor-pointer ${isReg ? 'bg-[#0A0A0A] text-white' : 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'}`}
              >
                <Trophy className="w-3.5 h-3.5 inline mr-1" /> {isReg ? 'Registered' : 'Register Squad'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ============ OPEN SOURCE (Local/Demo — no endpoint listed on localhost:4000) ============ */
export function OpenSourcePage() {
  const { toast } = useToast();
  const [prs, setPrs] = useState<any[]>([]);
  const [repo, setRepo] = useState('');
  const [title, setTitle] = useState('');
  const [prUrl, setPrUrl] = useState('');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setPrs((prev) => [{ id: Date.now(), repo, title, prUrl, status: 'Logged' }, ...prev]);
    toast('PR logged locally (no /api/tracks endpoint on localhost:4000).');
    setRepo(''); setTitle(''); setPrUrl('');
  };
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl">Open <span className="notes-highlight">Source</span> Track</h1>
        <p className="text-sm text-neutral-500 mt-1">Log pull requests (local session only — not backed by localhost:4000 yet).</p>
      </div>
      <div className="grid lg:grid-cols-12 gap-5">
        <form onSubmit={submit} className="lg:col-span-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-3 h-fit">
          <h3 className="font-display font-bold text-base flex items-center gap-2"><GitPullRequest className="w-4 h-4 text-[#DC2626]" /> Log Pull Request</h3>
          <input value={repo} onChange={(e) => setRepo(e.target.value)} required placeholder="org/repository" className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#DC2626]" />
          <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="PR title" className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#DC2626]" />
          <input value={prUrl} onChange={(e) => setPrUrl(e.target.value)} required placeholder="https://github.com/..." className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#DC2626]" />
          <button type="submit" className="w-full py-2.5 rounded-lg bg-[#DC2626] text-white text-sm font-bold cursor-pointer">Submit PR (Local)</button>
        </form>
        <div className="lg:col-span-7 space-y-3">
          {prs.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center text-sm text-neutral-500">
              No pull requests logged in this session yet.
            </div>
          ) : prs.map((pr) => (
            <div key={pr.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-mono text-neutral-500">{pr.repo}</div>
                <div className="font-bold text-sm truncate mt-0.5">{pr.title}</div>
                <a href={pr.prUrl} target="_blank" rel="noreferrer" className="text-xs text-[#DC2626] inline-flex items-center gap-1 mt-1 hover:underline">
                  View PR <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 bg-[#FEF2F2] text-[#DC2626] border border-[#DC2626]/30">
                {pr.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ============ LEADERBOARD (GET /api/leaderboard) ============ */
export function LeaderboardPage({ user }: { user: User }) {
  const { toast } = useToast();
  const [campus, setCampus] = useState<'all' | 'tumkur' | 'pune'>('all');
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const cq = campusQuery(campus);
    api(`/api/leaderboard${cq ? `?${cq}` : ''}`)
      .then((r) => setRows(unwrapList(r, ['leaderboard', 'students', 'rows'])))
      .catch((e) => {
        setRows([]);
        toast(e.message, 'error');
      })
      .finally(() => setLoading(false));
  }, [campus]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl">Cohort <span className="notes-highlight">Leaderboard</span></h1>
          <p className="text-sm text-neutral-500 mt-1">Live rankings from GET /api/leaderboard.</p>
        </div>
        <div className="flex gap-1 p-1 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F]">
          {(['all', 'tumkur', 'pune'] as const).map((c) => (
            <button key={c} onClick={() => setCampus(c)} className={`px-3 py-1.5 rounded-md text-xs font-bold capitalize cursor-pointer ${campus === c ? 'bg-[#DC2626] text-white' : 'text-neutral-500'}`}>
              {c === 'all' ? 'Combined' : c}
            </button>
          ))}
        </div>
      </div>
      {loading ? (
        <div className="flex items-center gap-2 text-xs font-mono text-neutral-500 py-8">
          <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading leaderboard…
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center text-sm text-neutral-500">
          No leaderboard entries returned yet.
        </div>
      ) : (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0A0A0A] text-white font-mono uppercase text-[10px]">
              <tr><th className="px-4 py-3">Rank</th><th className="px-4 py-3">Student</th><th className="px-4 py-3">Campus</th><th className="px-4 py-3 text-right">Streak</th><th className="px-4 py-3 text-right">Att %</th><th className="px-4 py-3 text-right">XP</th></tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {rows.map((r, i) => {
                const isMe = String(r.id ?? r.user_id) === String(user.id);
                const campusLabel = r.campus_id === 2 ? 'Pune' : r.campus_id === 1 ? 'Tumkur' : (r.campus || '—');
                return (
                  <tr key={r.id ?? i} className={isMe ? 'bg-[#FEF2F2] dark:bg-red-950/30 font-semibold' : ''}>
                    <td className="px-4 py-3 font-mono font-bold tabular-nums">#{r.rank ?? i + 1}</td>
                    <td className="px-4 py-3">
                      {r.name || r.full_name} {isMe && <span className="text-[#DC2626] text-[10px] font-bold ml-1">(YOU)</span>}
                      <div className="text-[10px] font-mono text-neutral-500">{r.roll_number || r.rollNumber || ''}</div>
                    </td>
                    <td className="px-4 py-3 uppercase text-[11px]">{campusLabel}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{r.streak_days ?? r.streakDays ?? 0}d</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{r.attendance_percent ?? r.attendancePct ?? '—'}%</td>
                    <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-[#DC2626]">{r.xp ?? r.score ?? 0}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
