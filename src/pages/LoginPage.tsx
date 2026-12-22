import { useState } from 'react';
import { ArrowRight, ShieldCheck, GraduationCap, Building2, Loader2 } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { BackendOfflineBanner } from '../components/BackendOfflineBanner';
import { api, campusToId, setAuthToken } from '../lib/api';
import { useToast } from '../components/Toast';
import { normalizeUser, type CampusId, type User } from '../lib/types';

const DEMO_LOGINS = [
  { label: 'Student', email: 'student@ugsot.demo', pass: 'demo1234', note: 'student@ugsot.demo' },
  { label: 'Teacher', email: 'teacher@ugsot.demo', pass: 'demo1234', note: 'teacher@ugsot.demo' },
  { label: 'Admin', email: 'admin@ugsot.demo', pass: 'demo1234', note: 'admin@ugsot.demo' },
];

export function LoginPage({ onAuth }: { onAuth: (user: User) => void }) {
  const { toast } = useToast();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('student@ugsot.demo');
  const [password, setPassword] = useState('demo1234');
  const [name, setName] = useState('');
  const [campus, setCampus] = useState<CampusId>('tumkur');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === 'login') {
        const data = await api<any>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        if (data?.token) setAuthToken(data.token);
        const user = normalizeUser(data?.user || data);
        toast(`Welcome back, ${user.name}`);
        onAuth(user);
      } else {
        const campus_id = campusToId(campus);
        const data = await api<any>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name, email, password, campus_id }),
        });
        let token = data?.token;
        let rawUser = data?.user;
        if (!token) {
          const loginData = await api<any>('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
          });
          token = loginData?.token;
          rawUser = loginData?.user || rawUser;
        }
        if (token) setAuthToken(token);
        const user = normalizeUser(rawUser || { name, email, campus_id, role: 'student' });
        toast(`Account created — welcome, ${user.name}`);
        onAuth(user);
      }
    } catch (err: any) {
      toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (d: (typeof DEMO_LOGINS)[number]) => {
    setMode('login');
    setEmail(d.email);
    setPassword(d.pass);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] dark:bg-[#0A0A0A]">
      <BackendOfflineBanner />
      <div className="flex-1 grid lg:grid-cols-12">
        {/* Left Architectural Hero */}
        <div className="lg:col-span-7 relative flex flex-col justify-between bg-[#0A0A0A] text-white overflow-hidden min-h-[340px] lg:min-h-screen border-b lg:border-b-0 lg:border-r-2 border-[#DC2626]">
          <img
            src="/src/assets/images/campus_tumkur_hero_1797855956830.jpg"
            alt="UgSOT Campus Architecture"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-black/40" />

          <div className="relative z-10 p-6 md:p-10">
            <BrandLogo onDark />
          </div>

          <div className="relative z-10 p-6 md:p-10 space-y-6 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#DC2626] px-3 py-1 text-[11px] font-bold tracking-wider uppercase">
              First Batch · Orientation 5 September 2026
            </div>
            <h1 className="font-display font-extrabold text-3xl sm:text-5xl leading-[1.08] tracking-tight">
              One identity.{' '}
              <span className="text-[#DC2626] underline decoration-[#FCA5A5] decoration-4 underline-offset-4">
                Two campuses.
              </span>{' '}
              Built for AI &amp; ML engineers.
            </h1>
            <p className="text-neutral-300 text-sm sm:text-base leading-relaxed max-w-xl">
              Academic LMS, attendance tracking, coding lab, clubs, fests, QR event passes, and full faculty governance — unified under strict UgSOT independence from host colleges.
            </p>

            <div className="grid sm:grid-cols-2 gap-3 pt-2">
              <div className="rounded-xl border border-neutral-800 bg-black/70 p-4">
                <div className="flex items-center gap-2 text-xs font-mono text-[#DC2626] uppercase">
                  <Building2 className="w-3.5 h-3.5" /> Tumkur Campus
                </div>
                <div className="font-display font-bold text-base mt-1">SSIT Wing · 300 Students</div>
                <div className="text-xs text-neutral-400 mt-0.5">15 Faculty · Independent Fests &amp; Clubs</div>
              </div>
              <div className="rounded-xl border border-neutral-800 bg-black/70 p-4">
                <div className="flex items-center gap-2 text-xs font-mono text-[#DC2626] uppercase">
                  <Building2 className="w-3.5 h-3.5" /> Pune Campus
                </div>
                <div className="font-display font-bold text-base mt-1">DY Patil Wing · 150 Students</div>
                <div className="text-xs text-neutral-400 mt-0.5">15 Faculty · Independent Fests &amp; Clubs</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Auth Form */}
        <div className="lg:col-span-5 flex flex-col justify-center p-6 sm:p-10 bg-white dark:bg-[#0D0D0D]">
          <div className="w-full max-w-md mx-auto space-y-6">
            <div>
              <h2 className="font-display font-extrabold text-2xl tracking-tight text-[#0A0A0A] dark:text-white">
                Sign in to <span className="notes-highlight">campus</span> portal
              </h2>
              <p className="text-xs text-neutral-500 mt-1.5">
                Each student sees only their own authenticated records. Teacher actions are enforced server-side.
              </p>
            </div>

            {/* Mode Toggle */}
            <div className="grid grid-cols-2 rounded-lg border border-neutral-200 dark:border-neutral-800 p-1 bg-[#FAFAFA] dark:bg-neutral-900">
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`py-2 text-xs font-bold rounded-md cursor-pointer transition-colors ${
                  mode === 'login' ? 'bg-[#0A0A0A] dark:bg-white text-white dark:text-[#0A0A0A]' : 'text-neutral-500'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`py-2 text-xs font-bold rounded-md cursor-pointer transition-colors ${
                  mode === 'register' ? 'bg-[#0A0A0A] dark:bg-white text-white dark:text-[#0A0A0A]' : 'text-neutral-500'
                }`}
              >
                Register Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Full Name</label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Riya Nair"
                      className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-[#DC2626]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Campus</label>
                    <select
                      value={campus}
                      onChange={(e) => setCampus(e.target.value as CampusId)}
                      className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-[#0D0D0D] px-3 py-2.5 text-sm outline-none focus:border-[#DC2626]"
                    >
                      <option value="tumkur">Tumkur (SSIT) — campus_id: 1</option>
                      <option value="pune">Pune (DY Patil) — campus_id: 2</option>
                    </select>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold mb-1">UgSOT Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@ugsot.demo"
                  className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-[#DC2626]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="demo1234"
                  className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-[#DC2626]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white py-2.5 text-sm font-bold cursor-pointer disabled:opacity-50 transition-colors"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {loading ? 'Authenticating…' : mode === 'login' ? 'Enter Portal' : 'Create Student Account'}
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            {/* Demo Accounts Quick-Fill */}
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-[#FAFAFA] dark:bg-neutral-950 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#DC2626]">
                  Quick Demo Logins (password: demo1234)
                </span>
                <span className="text-[10px] font-mono text-neutral-500">Tap to fill</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {DEMO_LOGINS.map((d) => (
                  <button
                    key={d.email}
                    type="button"
                    onClick={() => quickFill(d)}
                    className="flex items-center justify-between px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0D0D0D] hover:border-[#DC2626] text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {d.label === 'Student' ? (
                        <GraduationCap className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
                      ) : (
                        <ShieldCheck className="w-3.5 h-3.5 text-[#0A0A0A] dark:text-white shrink-0" />
                      )}
                      <div className="truncate">
                        <span className="text-xs font-bold">{d.label}</span>
                        <span className="text-[11px] text-neutral-500 ml-1.5 font-mono">{d.note}</span>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-neutral-400 shrink-0 ml-2">Use</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
