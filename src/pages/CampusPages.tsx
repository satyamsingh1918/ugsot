import { useEffect, useState } from 'react';
import { Bell, Send, Calendar, MapPin, Loader2 } from 'lucide-react';
import { api, campusQuery, campusToId, unwrapList } from '../lib/api';
import { useToast } from '../components/Toast';
import type { CampusId, User } from '../lib/types';

/* ============ NOTICE (GET /api/notices?campus_id=<id>) ============ */
export function NoticePage({ activeCampus, onChanged }: { activeCampus: CampusId | 'all'; onChanged: () => void }) {
  const { toast } = useToast();
  const [notices, setNotices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const cq = campusQuery(activeCampus);
      const res = await api(`/api/notices${cq ? `?${cq}` : ''}`);
      setNotices(unwrapList(res, ['notices']));
      onChanged();
    } catch (e: any) {
      setNotices([]);
      toast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [activeCampus]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl">Campus <span className="notes-highlight">Notices</span></h1>
        <p className="text-sm text-neutral-500 mt-1">Official announcements published by UgSOT faculty, HODs, and leadership.</p>
      </div>
      {loading ? (
        <div className="flex items-center gap-2 text-xs font-mono text-neutral-500 py-8">
          <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading notices…
        </div>
      ) : notices.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center text-sm text-neutral-500">
          No notices published for this campus yet.
        </div>
      ) : (
        <div className="space-y-3">
          {notices.map((n) => {
            const campusLabel = n.campus_id === 2 ? 'Pune' : n.campus_id === 1 ? 'Tumkur' : n.campus === 'all' ? 'All Campuses' : n.campus || 'All Campuses';
            return (
              <div key={n.id} className={`rounded-xl border p-5 space-y-2 ${n.pinned ? 'border-[#DC2626] bg-[#FEF2F2] dark:bg-red-950/20' : 'border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F]'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[11px] font-mono">
                    <span className="px-2 py-0.5 rounded bg-[#0A0A0A] text-white uppercase font-bold">{n.category || 'Notice'}</span>
                    <span className="uppercase text-neutral-500">{campusLabel}</span>
                    {Boolean(n.pinned) && <span className="text-[#DC2626] font-bold">PINNED</span>}
                  </div>
                </div>
                <h3 className="font-display font-bold text-base flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#DC2626] shrink-0" /> {n.title}
                </h3>
                <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">{n.body}</p>
                <div className="text-[11px] font-mono text-neutral-500">
                  {(n.author_name || n.authorName) ? `By ${n.author_name || n.authorName} · ` : ''}
                  {(n.created_at || n.createdAt) ? new Date(n.created_at || n.createdAt).toLocaleString() : ''}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ============ MESSAGES (GET /api/channels, GET/POST /api/messages) ============ */
export function MessagesPage({ user, onChanged }: { user: User; onChanged: () => void }) {
  const { toast } = useToast();
  const [channels, setChannels] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string>('');
  const [body, setBody] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [chRes, msgRes] = await Promise.allSettled([api('/api/channels'), api('/api/messages')]);
      const chList = chRes.status === 'fulfilled' ? unwrapList(chRes.value, ['channels']) : [];
      const mList = msgRes.status === 'fulfilled' ? unwrapList(msgRes.value, ['messages']) : [];
      setChannels(chList);
      setMessages(mList);
      if (!selectedId && chList.length) setSelectedId(String(chList[0].id));
      onChanged();
      if (chRes.status === 'rejected' && msgRes.status === 'rejected') {
        toast((chRes as PromiseRejectedResult).reason?.message || 'Unable to load messages', 'error');
      }
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const thread = messages.filter((m) =>
    !selectedId || String(m.channel_id ?? m.channelId ?? '') === selectedId || String(m.recipient_id ?? '') === selectedId
  );
  const activeChannel = channels.find((c) => String(c.id) === selectedId);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    try {
      await api('/api/messages', {
        method: 'POST',
        body: JSON.stringify({
          channel_id: activeChannel ? activeChannel.id : undefined,
          body: body.trim(),
        }),
      });
      setBody('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="font-display font-extrabold text-2xl sm:text-3xl"><span className="notes-highlight">Messages</span></h1>
      {loading ? (
        <div className="flex items-center gap-2 text-xs font-mono text-neutral-500 py-8">
          <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading channels &amp; messages…
        </div>
      ) : (
        <div className="grid md:grid-cols-12 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] overflow-hidden min-h-[500px]">
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800 max-h-[500px] overflow-y-auto">
            {channels.length === 0 ? (
              <div className="p-6 text-xs text-neutral-500 text-center">No channels returned from /api/channels.</div>
            ) : channels.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedId(String(c.id))}
                className={`w-full px-4 py-3 text-left cursor-pointer ${selectedId === String(c.id) ? 'bg-[#FEF2F2] dark:bg-red-950/30' : 'hover:bg-neutral-50 dark:hover:bg-neutral-900'}`}
              >
                <div className="font-bold text-sm">#{c.name || c.title || `channel-${c.id}`}</div>
                {c.description && <div className="text-[11px] text-neutral-500 truncate">{c.description}</div>}
              </button>
            ))}
          </div>
          <div className="md:col-span-8 flex flex-col">
            <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 bg-[#0A0A0A] text-white">
              <div className="text-sm font-bold">{activeChannel ? `#${activeChannel.name || activeChannel.title}` : 'All Messages'}</div>
              <div className="text-[11px] text-neutral-400">Live from /api/messages</div>
            </div>
            <div className="flex-1 p-4 space-y-2.5 overflow-y-auto max-h-[380px]">
              {thread.length === 0 ? (
                <div className="text-xs text-neutral-500 text-center py-12">No messages in this channel yet. Start the conversation below.</div>
              ) : thread.map((m, idx) => {
                const mine = String(m.sender_id ?? m.senderId ?? m.user_id) === String(user.id);
                return (
                  <div key={m.id ?? idx} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] rounded-xl px-3.5 py-2 text-xs sm:text-sm ${mine ? 'bg-[#DC2626] text-white' : 'bg-[#F4F4F5] dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800'}`}>
                      {!mine && (m.sender_name || m.senderName) && (
                        <div className="text-[10px] font-bold text-[#DC2626] mb-0.5">{m.sender_name || m.senderName}</div>
                      )}
                      {m.body || m.text || m.content}
                    </div>
                  </div>
                );
              })}
            </div>
            <form onSubmit={send} className="p-3 border-t border-neutral-200 dark:border-neutral-800 flex gap-2">
              <input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Type a message…" className="flex-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#DC2626]" />
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#DC2626] text-white text-xs font-bold cursor-pointer"><Send className="w-4 h-4" /></button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============ MENTOR (GET/POST /api/mentor-sessions) ============ */
export function MentorPage() {
  const { toast } = useToast();
  const [sessions, setSessions] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [scheduledFor, setScheduledFor] = useState('2026-12-27T16:00');
  const [topic, setTopic] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [sRes, tRes] = await Promise.allSettled([api('/api/mentor-sessions'), api('/api/teachers')]);
      setSessions(sRes.status === 'fulfilled' ? unwrapList(sRes.value, ['sessions', 'mentorSessions']) : []);
      setTeachers(tRes.status === 'fulfilled' ? unwrapList(tRes.value, ['teachers']) : []);
      if (sRes.status === 'rejected') toast((sRes as PromiseRejectedResult).reason?.message || 'Unable to load mentor sessions', 'error');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const mentor = teachers[0] || null;
  const book = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api('/api/mentor-sessions', {
        method: 'POST',
        body: JSON.stringify({
          mentor_id: mentor?.id,
          scheduled_for: scheduledFor,
          topic,
        }),
      });
      toast('Mentor session booked.');
      setTopic('');
      load();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  return (
    <div className="space-y-5">
      <h1 className="font-display font-extrabold text-2xl sm:text-3xl">Faculty <span className="notes-highlight">Mentor</span></h1>
      {loading ? (
        <div className="flex items-center gap-2 text-xs font-mono text-neutral-500 py-8">
          <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading mentor sessions…
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-4">
            {mentor && (
              <div className="rounded-xl bg-[#0A0A0A] text-white p-5 border-b-2 border-[#DC2626]">
                <div className="text-[11px] font-mono uppercase text-[#FCA5A5]">Faculty Contact</div>
                <h2 className="font-display font-bold text-xl mt-1">{mentor.name || mentor.full_name}</h2>
                <p className="text-xs text-neutral-400 mt-0.5">{mentor.designation || mentor.department || 'UgSOT Faculty'}</p>
                <p className="text-xs font-mono text-neutral-400 mt-2">{mentor.email}</p>
              </div>
            )}
            <form onSubmit={book} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-3">
              <h3 className="font-display font-bold text-sm">Book 1:1 Check-in</h3>
              <input type="datetime-local" value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#DC2626]" />
              <input value={topic} onChange={(e) => setTopic(e.target.value)} required placeholder="Topic (e.g. Portfolio review, attendance)" className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#DC2626]" />
              <button type="submit" className="w-full py-2.5 rounded-lg bg-[#DC2626] text-white text-sm font-bold cursor-pointer">Schedule Session</button>
            </form>
          </div>
          <div className="lg:col-span-7 space-y-3">
            {sessions.length === 0 ? (
              <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center text-sm text-neutral-500">
                No mentor sessions scheduled yet.
              </div>
            ) : sessions.map((s: any) => (
              <div key={s.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-4 flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-mono text-[#DC2626] font-bold flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> {(s.scheduled_for || s.scheduledFor || '').replace('T', ' · ')}
                  </div>
                  <h3 className="font-bold text-sm mt-1">{s.topic}</h3>
                  <div className="text-xs text-neutral-500">{s.mentor_name || s.mentorName || ''}</div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#0A0A0A] text-white text-[10px] font-bold uppercase">{s.status || 'Scheduled'}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ============ OFFICE HOURS (GET/PUT /api/office-hours) ============ */
export function OfficeHoursPage({ activeCampus }: { activeCampus: CampusId | 'all' }) {
  const { toast } = useToast();
  const [slots, setSlots] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const cq = campusQuery(activeCampus);
      const res = await api(`/api/office-hours${cq ? `?${cq}` : ''}`);
      setSlots(unwrapList(res, ['slots', 'officeHours']));
    } catch (e: any) {
      setSlots([]);
      toast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [activeCampus]);

  const toggle = async (slot: any) => {
    try {
      await api(`/api/office-hours/${slot.id}`, {
        method: 'PUT',
        body: JSON.stringify({ booked: !slot.isBooked && !slot.booked }),
      });
      toast('Office hour booking updated.');
      load();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  return (
    <div className="space-y-5">
      <h1 className="font-display font-extrabold text-2xl sm:text-3xl">Office <span className="notes-highlight">Hours</span></h1>
      {loading ? (
        <div className="flex items-center gap-2 text-xs font-mono text-neutral-500 py-8">
          <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading office hours…
        </div>
      ) : slots.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center text-sm text-neutral-500">
          No office hour slots posted yet.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {slots.map((o) => {
            const booked = Boolean(o.isBooked || o.booked);
            return (
              <div key={o.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-[11px] font-mono uppercase text-[#DC2626] font-bold">
                    {o.day || ''} {o.time_range || o.timeRange ? `· ${o.time_range || o.timeRange}` : ''}
                  </div>
                  <h3 className="font-display font-bold text-base mt-1">{o.faculty_name || o.facultyName || o.teacher_name || 'Faculty'}</h3>
                  <p className="text-xs text-neutral-500">{o.subject || ''}</p>
                  {o.location && <p className="text-xs text-neutral-500 mt-1 flex items-center gap-1"><MapPin className="w-3 h-3" /> {o.location}</p>}
                </div>
                <div className="flex items-center justify-end pt-3 border-t border-neutral-100 dark:border-neutral-800">
                  <button onClick={() => toggle(o)} className={`px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${booked ? 'bg-[#0A0A0A] text-white' : 'bg-[#DC2626] text-white'}`}>
                    {booked ? 'Cancel Seat' : 'Book Slot'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ============ LEAVE (GET/POST /api/leave) ============ */
export function LeavePage() {
  const { toast } = useToast();
  const [leaves, setLeaves] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [type, setType] = useState<'Medical' | 'Personal' | 'Event Duty' | 'Family'>('Medical');
  const [fromDate, setFromDate] = useState('2026-12-30');
  const [toDate, setToDate] = useState('2026-12-31');
  const [reason, setReason] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await api('/api/leave');
      setLeaves(unwrapList(res, ['leaves', 'leave']));
    } catch (e: any) {
      setLeaves([]);
      toast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api('/api/leave', {
        method: 'POST',
        body: JSON.stringify({ type, from_date: fromDate, to_date: toDate, reason }),
      });
      toast('Leave request submitted.');
      setReason('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <h1 className="font-display font-extrabold text-2xl sm:text-3xl"><span className="notes-highlight">Leave</span> Requests</h1>
      <div className="grid lg:grid-cols-12 gap-5">
        <form onSubmit={submit} className="lg:col-span-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-3 h-fit">
          <h3 className="font-display font-bold text-base">Apply for Leave</h3>
          <select value={type} onChange={(e) => setType(e.target.value as any)} className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0F0F0F] px-3 py-2 text-sm">
            {['Medical', 'Personal', 'Event Duty', 'Family'].map((t) => <option key={t}>{t}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-xs" />
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-xs" />
          </div>
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} required rows={3} placeholder="Reason for leave…" className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#DC2626]" />
          <button type="submit" disabled={submitting} className="w-full py-2.5 rounded-lg bg-[#DC2626] text-white text-sm font-bold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2">
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />} Submit Request
          </button>
        </form>
        <div className="lg:col-span-7 space-y-3">
          {loading ? (
            <div className="flex items-center gap-2 text-xs font-mono text-neutral-500 py-8">
              <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading leave requests…
            </div>
          ) : leaves.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center text-sm text-neutral-500">
              No leave requests submitted yet.
            </div>
          ) : leaves.map((l) => {
            const st = String(l.status || 'pending').toLowerCase();
            return (
              <div key={l.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-4 space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-mono font-bold text-[#DC2626]">
                    {l.type} · {l.from_date || l.fromDate} → {l.to_date || l.toDate}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${st === 'approved' ? 'bg-[#0A0A0A] text-white' : st === 'rejected' ? 'bg-[#DC2626] text-white' : 'bg-[#FEF2F2] text-[#DC2626] border border-[#DC2626]/30'}`}>
                    {l.status || 'Pending'}
                  </span>
                </div>
                <p className="text-sm">{l.reason}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ============ QRS (GET/POST /api/qrs) ============ */
export function QrsPage({
  activeCampus,
  onChanged,
}: {
  activeCampus: CampusId | 'all';
  onChanged: () => void;
}) {
  const { toast } = useToast();
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [category, setCategory] = useState<'Academics' | 'Attendance' | 'Tech/LMS' | 'Hostel' | 'Fees' | 'Events'>('Academics');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await api('/api/qrs');
      setTickets(unwrapList(res, ['tickets', 'qrs']));
      onChanged();
    } catch (e: any) {
      setTickets([]);
      toast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api('/api/qrs', {
        method: 'POST',
        body: JSON.stringify({
          campus_id: campusToId(activeCampus),
          category,
          title,
          body,
        }),
      });
      toast('QRS ticket raised.');
      setTitle('');
      setBody('');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl"><span className="notes-highlight">QRS</span> — Query Resolution</h1>
        <p className="text-sm text-neutral-500 mt-1">Raise academic, attendance, hostel, or LMS tickets directly to campus faculty.</p>
      </div>
      <div className="grid lg:grid-cols-12 gap-5">
        <form onSubmit={create} className="lg:col-span-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-3 h-fit">
          <h3 className="font-display font-bold text-base">Raise New Ticket</h3>
          <select value={category} onChange={(e) => setCategory(e.target.value as any)} className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0F0F0F] px-3 py-2 text-sm">
            {['Academics', 'Attendance', 'Tech/LMS', 'Hostel', 'Fees', 'Events'].map((c) => <option key={c}>{c}</option>)}
          </select>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="Short title" className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#DC2626]" />
          <textarea value={body} onChange={(e) => setBody(e.target.value)} required rows={3} placeholder="Describe the issue clearly…" className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#DC2626]" />
          <button type="submit" disabled={submitting} className="w-full py-2.5 rounded-lg bg-[#DC2626] text-white text-sm font-bold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2">
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />} Submit Ticket
          </button>
        </form>
        <div className="lg:col-span-7 space-y-3">
          {loading ? (
            <div className="flex items-center gap-2 text-xs font-mono text-neutral-500 py-8">
              <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading QRS tickets…
            </div>
          ) : tickets.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center text-sm text-neutral-500">
              No QRS tickets raised yet.
            </div>
          ) : tickets.map((t) => {
            const resolved = String(t.status || '').toLowerCase() === 'resolved';
            return (
              <div key={t.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-2.5">
                <div className="flex justify-between items-center gap-2">
                  <span className="text-[11px] font-mono text-[#DC2626] font-bold">
                    {t.category} · {t.campus_id === 2 ? 'Pune' : t.campus_id === 1 ? 'Tumkur' : t.campus || 'Campus'}
                  </span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${resolved ? 'bg-[#0A0A0A] text-white' : 'bg-[#FEF2F2] text-[#DC2626]'}`}>
                    {t.status || 'Open'}
                  </span>
                </div>
                <h3 className="font-bold text-sm">{t.title || t.subject}</h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-300">{t.body || t.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
