import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Award,
  Flame,
  QrCode,
  X,
  Receipt,
  Building2,
  Upload,
  CheckCircle2,
  MapPin,
  Calendar,
  Loader2,
} from 'lucide-react';
import { api, campusQuery, unwrapList } from '../lib/api';
import { useToast } from '../components/Toast';
import { PWAInstallButton } from '../components/PWAControls';
import type { CampusId, User } from '../lib/types';

/* ============ BADGES (GET /api/badges + /api/student-badges) ============ */
export function BadgesPage() {
  const { toast } = useToast();
  const [badges, setBadges] = useState<any[]>([]);
  const [earnedIds, setEarnedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.allSettled([api('/api/badges'), api('/api/student-badges')])
      .then(([bRes, sbRes]) => {
        if (bRes.status === 'fulfilled') setBadges(unwrapList(bRes.value, ['badges']));
        else toast(bRes.reason?.message || 'Unable to load badges', 'error');
        if (sbRes.status === 'fulfilled') {
          const rows = unwrapList(sbRes.value, ['studentBadges', 'student_badges', 'badges']);
          setEarnedIds(new Set(rows.map((x: any) => String(x.badge_id ?? x.badgeId ?? x.id))));
        }
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      <h1 className="font-display font-extrabold text-2xl sm:text-3xl">Achievement <span className="notes-highlight">Badges</span></h1>
      {loading ? (
        <div className="flex items-center gap-2 text-xs font-mono text-neutral-500 py-8">
          <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading badges…
        </div>
      ) : badges.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center text-sm text-neutral-500">
          No badges returned from /api/badges yet.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {badges.map((b) => {
            const isEarned = Boolean(b.earned || earnedIds.has(String(b.id)));
            return (
              <div key={b.id} className={`rounded-xl border p-5 space-y-2 ${isEarned ? 'border-[#DC2626] bg-white dark:bg-[#0F0F0F]' : 'border-neutral-200 dark:border-neutral-800 bg-[#FAFAFA] dark:bg-neutral-950 opacity-85'}`}>
                <div className="flex items-center justify-between">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${isEarned ? 'bg-[#DC2626] text-white' : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-500'}`}>
                    <Award className="w-5 h-5" />
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${isEarned ? 'bg-[#0A0A0A] text-white' : 'border border-neutral-300 text-neutral-500'}`}>
                    {isEarned ? 'Earned' : 'Badge'}
                  </span>
                </div>
                <h3 className="font-display font-bold text-base">{b.name || b.title}</h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">{b.description || ''}</p>
                {b.category && <div className="text-[11px] font-mono text-neutral-500 pt-1">{b.category}</div>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ============ ARENA (GET /api/arena-puzzles + GET/POST /api/arena-attempts) ============ */
export function ArenaPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<any[]>([]);
  const [attemptedIds, setAttemptedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    Promise.allSettled([api('/api/arena-puzzles'), api('/api/arena-attempts')])
      .then(([pRes, aRes]) => {
        if (pRes.status === 'fulfilled') setItems(unwrapList(pRes.value, ['puzzles', 'challenges', 'arenaPuzzles']));
        else toast(pRes.reason?.message || 'Unable to load arena puzzles', 'error');
        if (aRes.status === 'fulfilled') {
          const rows = unwrapList(aRes.value, ['attempts', 'arenaAttempts']);
          setAttemptedIds(new Set(rows.map((x: any) => String(x.puzzle_id ?? x.puzzleId ?? x.id))));
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const attempt = async (puzzle: any) => {
    try {
      await api('/api/arena-attempts', {
        method: 'POST',
        body: JSON.stringify({ puzzle_id: puzzle.id, status: 'started' }),
      });
      setAttemptedIds((prev) => new Set([...prev, String(puzzle.id)]));
      toast('Arena attempt logged via POST /api/arena-attempts.');
    } catch (e: any) {
      toast(e.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <h1 className="font-display font-extrabold text-2xl sm:text-3xl">UgSOT <span className="notes-highlight">Arena</span></h1>
      {loading ? (
        <div className="flex items-center gap-2 text-xs font-mono text-neutral-500 py-8">
          <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading arena puzzles…
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center text-sm text-neutral-500">
          No arena puzzles returned from /api/arena-puzzles yet.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((c) => {
            const isJoined = attemptedIds.has(String(c.id));
            return (
              <div key={c.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex justify-between text-[10px] font-mono uppercase">
                    <span className="px-2 py-0.5 rounded bg-[#DC2626] text-white font-bold">{c.difficulty || c.status || 'Live'}</span>
                    <span className="text-neutral-500">{c.category || c.mode || 'Puzzle'}</span>
                  </div>
                  <h3 className="font-display font-bold text-base">{c.title || c.name}</h3>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">{c.description || c.prompt || ''}</p>
                  {(c.reward || c.points) && (
                    <div className="text-xs font-mono text-[#DC2626] font-bold">{c.reward || `+${c.points} XP`}</div>
                  )}
                </div>
                <button
                  onClick={() => attempt(c)}
                  disabled={isJoined}
                  className={`w-full py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 ${isJoined ? 'bg-[#0A0A0A] text-white opacity-80 cursor-default' : 'bg-[#DC2626] text-white hover:bg-[#B91C1C] cursor-pointer'}`}
                >
                  <Flame className="w-3.5 h-3.5" /> {isJoined ? 'Attempt Logged' : 'Join Arena'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ============ EVENTS (GET /api/events?campus_id=<id>, POST /api/event-registrations) ============ */
export function EventsPage({ activeCampus, user }: { activeCampus: CampusId | 'all'; user: User }) {
  const { toast } = useToast();
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [registeredIds, setRegisteredIds] = useState<Record<string, boolean>>({});
  const [passEvent, setPassEvent] = useState<any>(null);

  const load = async () => {
    setLoading(true);
    try {
      const cq = campusQuery(activeCampus);
      const res = await api(`/api/events${cq ? `?${cq}` : ''}`);
      setEvents(unwrapList(res, ['events']));
    } catch (e: any) {
      setEvents([]);
      toast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [activeCampus]);

  const register = async (ev: any) => {
    try {
      await api('/api/event-registrations', {
        method: 'POST',
        body: JSON.stringify({ event_id: ev.id }),
      });
      setRegisteredIds((p) => ({ ...p, [String(ev.id)]: true }));
      toast('Registered! Your QR pass is ready.');
      load();
    } catch (err: any) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] text-white px-3 py-0.5 text-[10px] font-mono uppercase font-bold mb-2">
          Independent UgSOT Campus Life · Separate from SSIT &amp; DY Patil
        </div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl">Fests, Clubs &amp; <span className="notes-highlight">Events</span></h1>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-xs font-mono text-neutral-500 py-8">
          <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading events…
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center text-sm text-neutral-500">
          No events published for this campus yet.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {events.map((ev) => {
            const isReg = Boolean(ev.is_registered || ev.isRsvped || ev.registered || registeredIds[String(ev.id)]);
            const campusLabel = ev.campus_id === 2 ? 'Pune' : ev.campus_id === 1 ? 'Tumkur' : 'Tumkur & Pune';
            return (
              <div key={ev.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] overflow-hidden flex flex-col justify-between">
                {ev.bannerImage && (
                  <div className="h-36 bg-[#0A0A0A] overflow-hidden">
                    <img src={ev.bannerImage} alt={ev.title || ev.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </div>
                )}
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-mono uppercase">
                      <span className="px-2 py-0.5 rounded bg-[#DC2626] text-white font-bold">{ev.category || 'Event'}</span>
                      <span className="text-neutral-500">{campusLabel}</span>
                    </div>
                    <h3 className="font-display font-bold text-lg leading-snug">{ev.title || ev.name}</h3>
                    {(ev.club_name || ev.clubName) && <div className="text-xs font-semibold text-[#DC2626]">{ev.club_name || ev.clubName}</div>}
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">{ev.description || ''}</p>
                    <div className="text-xs font-mono text-neutral-500 pt-1 space-y-0.5">
                      <div className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> {ev.date || ev.event_date || 'TBA'}</div>
                      {ev.venue && <div className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> {ev.venue}</div>}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-neutral-100 dark:border-neutral-800">
                    <span className="text-xs font-mono tabular-nums text-neutral-500">
                      {ev.capacity ? `Capacity ${ev.capacity}` : 'Open entry'}
                    </span>
                    <div className="flex items-center gap-2">
                      {isReg && (
                        <button onClick={() => setPassEvent(ev)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0A0A0A] dark:bg-white text-white dark:text-[#0A0A0A] text-xs font-bold cursor-pointer">
                          <QrCode className="w-3.5 h-3.5" /> QR Pass
                        </button>
                      )}
                      <button
                        onClick={() => register(ev)}
                        disabled={isReg}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${isReg ? 'border border-neutral-300 dark:border-neutral-700 opacity-75 cursor-default' : 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'}`}
                      >
                        {isReg ? 'Registered' : 'Register'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {passEvent && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4" onClick={() => setPassEvent(null)}>
          <div className="w-full max-w-sm rounded-2xl overflow-hidden border-2 border-[#DC2626] bg-white dark:bg-[#0F0F0F] shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="bg-[#0A0A0A] text-white p-4 flex items-center justify-between border-b-2 border-[#DC2626]">
              <div>
                <div className="text-[10px] font-mono text-[#FCA5A5] uppercase">UgSOT Entry Pass</div>
                <h3 className="font-display font-bold text-sm leading-tight">{passEvent.title || passEvent.name}</h3>
              </div>
              <button onClick={() => setPassEvent(null)} className="p-1 hover:bg-neutral-800 rounded cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-6 flex flex-col items-center text-center space-y-4">
              <div className="p-4 bg-white rounded-xl border border-neutral-200">
                <QRCodeSVG value={`UGSOT|${passEvent.id}|${user.rollNumber || user.id}`} size={168} fgColor="#0A0A0A" bgColor="#FFFFFF" />
              </div>
              <div>
                <div className="font-display font-bold text-base">{user.name}</div>
                <div className="font-mono text-xs text-[#DC2626] font-bold">{user.rollNumber || user.email}</div>
                <div className="text-xs text-neutral-500 mt-1">{passEvent.date || passEvent.event_date} {passEvent.venue ? `· ${passEvent.venue}` : ''}</div>
              </div>
              <button onClick={() => window.print()} className="w-full py-2.5 rounded-lg bg-[#DC2626] text-white text-xs font-bold cursor-pointer">
                Print / Save Pass
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ============ FEES (GET /api/fees) ============ */
export function FeesPage() {
  const { toast } = useToast();
  const [fees, setFees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api('/api/fees')
      .then((r) => setFees(unwrapList(r, ['fees'])))
      .catch((e) => toast(e.message, 'error'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      <h1 className="font-display font-extrabold text-2xl sm:text-3xl">Fee <span className="notes-highlight">Details</span></h1>
      {loading ? (
        <div className="flex items-center gap-2 text-xs font-mono text-neutral-500 py-8">
          <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading fee ledger…
        </div>
      ) : fees.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center text-sm text-neutral-500">
          No fee records returned from /api/fees.
        </div>
      ) : (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] divide-y divide-neutral-100 dark:divide-neutral-800">
          {fees.map((f) => {
            const paid = String(f.status || '').toLowerCase() === 'paid';
            return (
              <div key={f.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-mono text-neutral-500">
                    {f.term || 'Term'}{(f.due_date || f.dueDate) ? ` · Due ${f.due_date || f.dueDate}` : ''}
                  </div>
                  <h3 className="font-display font-bold text-base mt-0.5 flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-[#DC2626]" /> {f.title || f.label || f.name}
                  </h3>
                  {(f.receipt_no || f.receiptNo) && (
                    <div className="text-xs font-mono text-neutral-500 mt-0.5">Receipt: {f.receipt_no || f.receiptNo}</div>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono font-bold text-base tabular-nums">
                    ₹{Number(f.amount ?? 0).toLocaleString('en-IN')}
                  </span>
                  <span className={`px-3 py-1 rounded-full text-xs font-bold ${paid ? 'bg-[#0A0A0A] text-white' : 'bg-[#FEF2F2] text-[#DC2626] border border-[#DC2626]/30'}`}>
                    {f.status || 'Pending'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ============ HOSTEL (GET/POST /api/hostel) ============ */
export function HostelPage({ activeCampus }: { activeCampus: CampusId | 'all' }) {
  const { toast } = useToast();
  const [rooms, setRooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const cq = campusQuery(activeCampus);
      const res = await api(`/api/hostel${cq ? `?${cq}` : ''}`);
      setRooms(unwrapList(res, ['rooms', 'hostel']));
    } catch (e: any) {
      setRooms([]);
      toast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [activeCampus]);

  const book = async (room: any) => {
    try {
      await api('/api/hostel', {
        method: 'POST',
        body: JSON.stringify({ room_id: room.id, room_number: room.room_number || room.roomNumber }),
      });
      toast('Hostel room request sent.');
      load();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  return (
    <div className="space-y-5">
      <h1 className="font-display font-extrabold text-2xl sm:text-3xl"><span className="notes-highlight">Hostel</span> Booking</h1>
      {loading ? (
        <div className="flex items-center gap-2 text-xs font-mono text-neutral-500 py-8">
          <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading hostel rooms…
        </div>
      ) : rooms.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center text-sm text-neutral-500">
          No hostel rooms returned from /api/hostel yet.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {rooms.map((r: any) => (
            <div key={r.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 flex flex-col justify-between gap-3">
              <div>
                <div className="flex justify-between text-[11px] font-mono uppercase">
                  <span className="text-[#DC2626] font-bold">{r.occupancy || r.type || 'Room'}</span>
                  {r.total_beds != null && <span>{r.occupied_beds ?? 0}/{r.total_beds} beds</span>}
                </div>
                <h3 className="font-display font-bold text-lg mt-1 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-[#DC2626]" /> Room {r.room_number || r.roomNumber || r.name || r.id}
                </h3>
                {r.block && <p className="text-xs text-neutral-500">{r.block}</p>}
                {(r.fee_per_semester ?? r.feePerSemester) != null && (
                  <div className="text-xs font-mono font-bold mt-2">
                    ₹{Number(r.fee_per_semester ?? r.feePerSemester).toLocaleString('en-IN')} / sem
                  </div>
                )}
              </div>
              <button onClick={() => book(r)} className="w-full py-2 rounded-lg bg-[#DC2626] text-white text-xs font-bold cursor-pointer">
                Request Room
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============ DOCUMENTS (GET/POST /api/documents) ============ */
export function DocumentsPage() {
  const { toast } = useToast();
  const [docs, setDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [docType, setDocType] = useState('Aadhaar / ID Proof');
  const [fileName, setFileName] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await api('/api/documents');
      setDocs(unwrapList(res, ['documents']));
    } catch (e: any) {
      setDocs([]);
      toast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const upload = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api('/api/documents', {
        method: 'POST',
        body: JSON.stringify({ doc_type: docType, file_name: fileName }),
      });
      toast('Document uploaded for verification.');
      setFileName('');
      load();
    } catch (err: any) { toast(err.message, 'error'); }
  };

  return (
    <div className="space-y-5">
      <h1 className="font-display font-extrabold text-2xl sm:text-3xl">My <span className="notes-highlight">Documents</span></h1>
      <div className="grid lg:grid-cols-12 gap-5">
        <form onSubmit={upload} className="lg:col-span-5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-3 h-fit">
          <h3 className="font-display font-bold text-base flex items-center gap-2"><Upload className="w-4 h-4 text-[#DC2626]" /> Upload Document</h3>
          <select value={docType} onChange={(e) => setDocType(e.target.value)} className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0F0F0F] px-3 py-2 text-sm">
            {['10th Marksheet', '12th Marksheet', 'Aadhaar / ID Proof', 'Admission Letter', 'Medical Certificate', 'Migration Certificate'].map((t) => <option key={t}>{t}</option>)}
          </select>
          <input value={fileName} onChange={(e) => setFileName(e.target.value)} required placeholder="e.g. marksheet_10th.pdf" className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#DC2626]" />
          <button type="submit" className="w-full py-2.5 rounded-lg bg-[#DC2626] text-white text-sm font-bold cursor-pointer">Submit for Verification</button>
        </form>
        <div className="lg:col-span-7 space-y-3">
          {loading ? (
            <div className="flex items-center gap-2 text-xs font-mono text-neutral-500 py-8">
              <Loader2 className="w-4 h-4 animate-spin text-[#DC2626]" /> Loading documents…
            </div>
          ) : docs.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-10 text-center text-sm text-neutral-500">
              No documents returned from /api/documents yet.
            </div>
          ) : docs.map((d) => {
            const st = String(d.status || 'Pending');
            return (
              <div key={d.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-4 flex items-center justify-between gap-3">
                <div>
                  <h4 className="font-bold text-sm">{d.doc_type || d.docType || d.title || 'Document'}</h4>
                  <div className="text-xs font-mono text-neutral-500">{d.file_name || d.fileName || ''}</div>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${st.toLowerCase() === 'verified' ? 'bg-[#0A0A0A] text-white' : st.toLowerCase() === 'rejected' ? 'bg-[#DC2626] text-white' : 'bg-[#FEF2F2] text-[#DC2626]'}`}>
                  {st}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ============ WHAT'S NEW (Local demo notes) ============ */
export function WhatsNewPage() {
  const items = [
    { id: 'w1', tag: 'API', date: 'Dec 2026', title: 'Connected to External UgSOT Backend (localhost:4000)', summary: 'Auth tokens (ugsot_token), Dashboard, Courses, Attendance, Notices, Events, Leave, QRS, Fees, Documents, and Teacher Overview now hit your live REST API.' },
    { id: 'w2', tag: 'Campus', date: 'Sep 2026', title: 'Batch 2026–30 Orientation Completed', summary: 'Both Tumkur (SSIT) and Pune (DY Patil) cohorts officially kicked off Semester 1.' },
  ];
  return (
    <div className="space-y-5">
      <h1 className="font-display font-extrabold text-2xl sm:text-3xl">What&apos;s <span className="notes-highlight">New</span></h1>
      <div className="space-y-3">
        {items.map((w) => (
          <div key={w.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-1.5">
            <div className="flex items-center gap-2 text-[11px] font-mono">
              <span className="px-2 py-0.5 rounded bg-[#DC2626] text-white font-bold uppercase">{w.tag}</span>
              <span className="text-neutral-500">{w.date}</span>
            </div>
            <h3 className="font-display font-bold text-base">{w.title}</h3>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">{w.summary}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ============ SUPPORT (Routes to live QRS endpoint) ============ */
export function SupportPage({ activeCampus }: { activeCampus: CampusId | 'all' }) {
  const { toast } = useToast();
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      await api('/api/qrs', {
        method: 'POST',
        body: JSON.stringify({
          campus_id: activeCampus === 'pune' ? 2 : 1,
          category: 'Tech/LMS',
          title: subject,
          body,
        }),
      });
      toast('Support request logged as a QRS ticket.');
      setSubject('');
      setBody('');
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl">Help &amp; <span className="notes-highlight">Support</span></h1>
        <p className="text-sm text-neutral-500 mt-1">Submits directly to POST /api/qrs under Tech/LMS.</p>
      </div>
      <form onSubmit={submit} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-3 max-w-xl">
        <input value={subject} onChange={(e) => setSubject(e.target.value)} required placeholder="Subject" className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm" />
        <textarea value={body} onChange={(e) => setBody(e.target.value)} required rows={4} placeholder="How can our campus support team help?" className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm" />
        <button type="submit" disabled={sending} className="px-4 py-2 rounded-lg bg-[#DC2626] text-white text-sm font-bold cursor-pointer disabled:opacity-50">
          {sending ? 'Sending…' : 'Send Support Request'}
        </button>
      </form>
    </div>
  );
}

/* ============ PROFILE (Read from /api/auth/me; local save until profile PATCH endpoint exists) ============ */
export function ProfilePage({ user, onUserUpdate }: { user: User; onUserUpdate: (u: User) => void }) {
  const { toast } = useToast();
  const [phone, setPhone] = useState(user.phone || '');
  const [hometown, setHometown] = useState(user.hometown || '');
  const [bio, setBio] = useState(user.bio || '');
  const [githubUrl, setGithubUrl] = useState(user.githubUrl || '');
  const [linkedinUrl, setLinkedinUrl] = useState(user.linkedinUrl || '');

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    onUserUpdate({ ...user, phone, hometown, bio, githubUrl, linkedinUrl });
    toast('Profile updated in current session (no profile edit endpoint on localhost:4000).');
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <div className="rounded-xl bg-[#0A0A0A] text-white p-6 border-b-2 border-[#DC2626] flex items-center gap-4">
        <div className="w-16 h-16 rounded-full bg-[#DC2626] flex items-center justify-center font-display font-extrabold text-xl shrink-0">
          {user.avatarInitials}
        </div>
        <div>
          <h1 className="font-display font-extrabold text-2xl">{user.name}</h1>
          <div className="text-xs font-mono text-[#FCA5A5]">{user.rollNumber || user.designation || user.role} · {user.campus} · {user.department}</div>
          <div className="text-xs text-neutral-400 mt-1">{user.email}</div>
        </div>
      </div>

      <form onSubmit={save} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-4">
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Hometown</label>
            <input value={hometown} onChange={(e) => setHometown(e.target.value)} className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Bio</label>
          <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm" />
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">GitHub Portfolio URL</label>
            <input value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">LinkedIn URL</label>
            <input value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm" />
          </div>
        </div>
        <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#DC2626] text-white text-sm font-bold cursor-pointer inline-flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" /> Save Profile
        </button>
      </form>
    </div>
  );
}

/* ============ SETTINGS (Dark mode + PWA local; password endpoint not listed) ============ */
export function SettingsPage({ darkMode, onToggleDark }: { darkMode: boolean; onToggleDark: () => void }) {
  return (
    <div className="space-y-5 max-w-2xl">
      <h1 className="font-display font-extrabold text-2xl sm:text-3xl"><span className="notes-highlight">Settings</span></h1>

      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 flex items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-sm">Appearance</h3>
          <p className="text-xs text-neutral-500">Strict red, black &amp; white light or dark mode.</p>
        </div>
        <button onClick={onToggleDark} className="px-4 py-2 rounded-lg bg-[#0A0A0A] dark:bg-white text-white dark:text-[#0A0A0A] text-xs font-bold cursor-pointer">
          Switch to {darkMode ? 'Light' : 'Dark'}
        </button>
      </div>

      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 flex items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-sm">Install UgSOT App (PWA)</h3>
          <p className="text-xs text-neutral-500">Add to home screen for offline shell access and fast launch.</p>
        </div>
        <PWAInstallButton />
      </div>

      <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] p-5 space-y-1">
        <h3 className="font-bold text-sm">Backend API Target</h3>
        <p className="text-xs text-neutral-500 font-mono">Configured via API_BASE in src/lib/api.ts → http://localhost:4000</p>
      </div>
    </div>
  );
}
