import { useState } from 'react';
import { MessageSquareText, X, Send, ArrowRight, Loader2 } from 'lucide-react';
import { api, unwrapList } from '../lib/api';

const QUICK_CHIPS = [
  "What's my attendance?",
  "What's due this week?",
  "When is my next class?",
  "How many assessments are pending?",
];

interface Msg {
  role: 'user' | 'assistant';
  text: string;
}

export function AssistantDrawer({
  open,
  onClose,
  onOpenFullChat,
}: {
  open: boolean;
  onClose: () => void;
  onOpenFullChat: () => void;
}) {
  const [messages, setMessages] = useState<Msg[]>([
    {
      role: 'assistant',
      text: 'Ask about your attendance, pending assessments, or timetable. Tap a quick chip below to pull live answers from your UgSOT backend records.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const askQuickChip = async (chip: string) => {
    setMessages((prev) => [...prev, { role: 'user', text: chip }]);
    setLoading(true);
    try {
      const [dash, ttRes] = await Promise.all([
        api<any>('/api/my/dashboard'),
        api<any>('/api/timetable').catch(() => []),
      ]);
      const att = dash?.attendance || {};
      const held = att.held ?? 0;
      const present = att.present ?? 0;
      const percent = att.percent ?? (held > 0 ? Math.round((present / held) * 100) : 0);
      const req = att.required ?? 75;
      const pending = Array.isArray(dash?.pendingAssessments) ? dash.pendingAssessments : [];
      const timetable = unwrapList(ttRes, ['timetable', 'slots']);
      const events = Array.isArray(dash?.upcomingEvents) ? dash.upcomingEvents : [];

      let answer = '';
      if (chip.toLowerCase().includes('attendance')) {
        answer = `Your live attendance is ${percent}% (${present}/${held} classes present). Policy requires ${req}%.${
          percent < req ? ' You are currently below the 75% threshold — attend upcoming sessions closely.' : ' You are safely above the 75% requirement.'
        }`;
      } else if (chip.toLowerCase().includes('due this week')) {
        const lines = [
          ...pending.slice(0, 4).map((a: any) => `• ${a.title || a.name}${a.due_date || a.dueDate ? ` (due ${a.due_date || a.dueDate})` : ''}`),
          ...events.slice(0, 2).map((e: any) => `• Event: ${e.title || e.name}${e.date ? ` (${e.date})` : ''}`),
        ];
        answer = lines.length
          ? `Upcoming items from your dashboard:\n${lines.join('\n')}`
          : 'You have no pending assessments or upcoming events listed right now.';
      } else if (chip.toLowerCase().includes('next class')) {
        const next = timetable[0];
        answer = next
          ? `Next scheduled class: ${next.course_name || next.courseTitle || next.title || 'Class'} on ${next.day || ''} ${next.start_time || next.startTime || ''}${next.room ? ` in ${next.room}` : ''}.`
          : 'No timetable slots were returned from /api/timetable yet.';
      } else {
        answer = `You have ${pending.length} pending assessment${pending.length === 1 ? '' : 's'}.${
          pending.length ? ` Next up: ${pending[0].title || pending[0].name}.` : ''
        }`;
      }
      setMessages((prev) => [...prev, { role: 'assistant', text: answer }]);
    } catch (e: any) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: e.message || 'Backend offline — run node server.js' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const sendPrompt = async (text?: string) => {
    const prompt = (text ?? input).trim();
    if (!prompt || loading) return;
    setInput('');
    const matchedChip = QUICK_CHIPS.find(
      (c) => prompt.toLowerCase().includes('attendance') && c.includes('attendance')
    ) || (prompt.toLowerCase().includes('assessment') || prompt.toLowerCase().includes('pending')
      ? QUICK_CHIPS[3]
      : prompt.toLowerCase().includes('next class') || prompt.toLowerCase().includes('timetable')
        ? QUICK_CHIPS[2]
        : prompt.toLowerCase().includes('due')
          ? QUICK_CHIPS[1]
          : null);

    if (matchedChip) {
      await askQuickChip(matchedChip);
      return;
    }
    setMessages((prev) => [
      ...prev,
      { role: 'user', text: prompt },
      {
        role: 'assistant',
        text: 'Free-form AI chat endpoint is not connected on localhost:4000 yet. Use the quick chips above to query your live attendance, pending assessments, and timetable.',
      },
    ]);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[65] flex justify-end bg-black/50" onClick={onClose}>
      <div
        className="w-full max-w-md h-full bg-white dark:bg-[#0A0A0A] border-l border-neutral-200 dark:border-neutral-800 flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 bg-[#0A0A0A] text-white border-b-2 border-[#DC2626]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#DC2626] flex items-center justify-center">
              <MessageSquareText className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="text-sm font-bold leading-tight">UgSOT Assistant</h3>
              <p className="text-[11px] text-neutral-400">Live records from localhost:4000</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                onClose();
                onOpenFullChat();
              }}
              className="text-xs px-2.5 py-1 rounded border border-neutral-700 hover:border-[#DC2626] text-neutral-200 cursor-pointer flex items-center gap-1"
            >
              Full view <ArrowRight className="w-3 h-3" />
            </button>
            <button onClick={onClose} className="p-1.5 hover:bg-neutral-800 rounded cursor-pointer" aria-label="Close assistant">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 bg-[#FAFAFA] dark:bg-[#111111]">
          <p className="text-[11px] font-semibold text-neutral-500 mb-2">Quick answers</p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_CHIPS.map((chip) => (
              <button
                key={chip}
                onClick={() => askQuickChip(chip)}
                className="px-2.5 py-1.5 rounded-full text-xs font-medium border border-[#DC2626]/40 bg-white dark:bg-[#0A0A0A] text-[#DC2626] hover:bg-[#DC2626] hover:text-white transition-colors cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((m, idx) => (
            <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-[#DC2626] text-white'
                    : 'bg-[#F4F4F5] dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-[#0A0A0A] dark:text-neutral-100'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs font-mono text-neutral-500 px-1">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#DC2626]" /> Checking records…
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt();
          }}
          className="p-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center gap-2 bg-white dark:bg-[#0A0A0A]"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about attendance, due dates, next class…"
            className="flex-1 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#DC2626]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="p-2.5 rounded-lg bg-[#DC2626] text-white hover:bg-[#B91C1C] disabled:opacity-40 cursor-pointer"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
