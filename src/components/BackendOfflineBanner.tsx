import { useEffect, useState } from 'react';
import { WifiOff, RefreshCw } from 'lucide-react';
import { API_BASE, isBackendOffline, subscribeOffline, setBackendOffline } from '../lib/api';

export function BackendOfflineBanner() {
  const [offline, setOffline] = useState(isBackendOffline());
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    return subscribeOffline(() => setOffline(isBackendOffline()));
  }, []);

  if (!offline) return null;

  const retry = async () => {
    setChecking(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/me`, { method: 'GET' });
      // Any HTTP response means the backend is reachable
      if (res.status > 0) setBackendOffline(false);
    } catch {
      setBackendOffline(true);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      role="alert"
      className="w-full bg-[#DC2626] text-white px-4 py-2.5 text-xs font-semibold flex flex-wrap items-center justify-center gap-3 border-b border-[#0A0A0A] z-50"
    >
      <div className="flex items-center gap-2">
        <WifiOff className="w-4 h-4 shrink-0" />
        <span>Backend offline — run <code className="font-mono bg-[#0A0A0A] px-1.5 py-0.5 rounded">node server.js</code> ({API_BASE})</span>
      </div>
      <button
        onClick={retry}
        disabled={checking}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0A0A0A] hover:bg-neutral-800 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
      >
        <RefreshCw className={`w-3 h-3 ${checking ? 'animate-spin' : ''}`} />
        {checking ? 'Checking…' : 'Retry'}
      </button>
    </div>
  );
}
