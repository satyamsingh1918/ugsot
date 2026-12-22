import { useState } from 'react';
import { X, Star } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from './Toast';

export function FeedbackModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { toast } = useToast();
  const [category, setCategory] = useState<'UI/UX' | 'Course Content' | 'Bug' | 'Campus Life' | 'Feature Request'>('UI/UX');
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 3) {
      toast('Please enter a short feedback note.', 'error');
      return;
    }
    setSaving(true);
    try {
      await api('/api/qrs', {
        method: 'POST',
        body: JSON.stringify({
          campus_id: 1,
          category: 'Tech/LMS',
          title: `Feedback (${category} · ${rating}/5)`,
          body: message.trim(),
        }),
      });
      toast('Feedback submitted via QRS.');
      setMessage('');
      onClose();
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F0F0F] overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#0A0A0A] text-white border-b-2 border-[#DC2626]">
          <h3 className="font-display font-bold text-sm">Share Campus &amp; LMS Feedback</h3>
          <button onClick={onClose} className="p-1 hover:bg-neutral-800 rounded cursor-pointer" aria-label="Close feedback">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={submit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-1.5">Category</label>
            <div className="flex flex-wrap gap-1.5">
              {(['UI/UX', 'Course Content', 'Bug', 'Campus Life', 'Feature Request'] as const).map((cat) => (
                <button
                  type="button"
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border cursor-pointer ${
                    category === cat
                      ? 'bg-[#DC2626] text-white border-[#DC2626]'
                      : 'border-neutral-200 dark:border-neutral-700 hover:border-[#DC2626]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-1.5">Rating</label>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  onClick={() => setRating(n)}
                  className={`p-2 rounded-lg border cursor-pointer transition-colors ${
                    n <= rating ? 'bg-[#FEF2F2] border-[#DC2626] text-[#DC2626]' : 'border-neutral-200 dark:border-neutral-800 text-neutral-400'
                  }`}
                >
                  <Star className={`w-4 h-4 ${n <= rating ? 'fill-[#DC2626]' : ''}`} />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-1.5">Your note</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              placeholder="Tell us what's working or what should improve for Batch 2026…"
              className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3 py-2 text-sm outline-none focus:border-[#DC2626]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 text-sm font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#DC2626] text-white text-sm font-semibold hover:bg-[#B91C1C] cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Sending…' : 'Send Feedback'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
