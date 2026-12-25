import React, { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  LogOut,
} from 'lucide-react';
import {
  getCloudUser,
  isCloudSyncConfigured,
  pullCloudSnapshotToLocal,
  pushLocalSnapshotToCloud,
  signInWithEmail,
  signOutCloud,
  signUpWithEmail,
} from '../services/cloudSync';
import { Badge, Card } from './UiPrimitives';

export const CloudSyncCard: React.FC = () => {
  const configured = isCloudSyncConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!configured) return;
    getCloudUser().then(setUser);
  }, [configured]);

  if (!configured) return null;

  const handleAuth = async (mode: 'signin' | 'signup') => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (!email.trim() || password.length < 6) {
      setErrorMsg('Enter a valid email and a password of at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      const res =
        mode === 'signin'
          ? await signInWithEmail(email.trim(), password)
          : await signUpWithEmail(email.trim(), password);
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        setUser(res.user);
        setPassword('');
        setStatusMsg(
          mode === 'signup'
            ? 'Account created! Check your email if confirmation is enabled, or sync now.'
            : 'Signed in for optional cloud sync.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePush = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await pushLocalSnapshotToCloud();
      if (!res.ok) setErrorMsg(res.error ?? 'Cloud upload failed.');
      else setStatusMsg('Local records synced safely to Supabase.');
    } finally {
      setBusy(false);
    }
  };

  const handlePull = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await pullCloudSnapshotToLocal('merge');
      if (!res.ok) setErrorMsg(res.error ?? 'Cloud download failed.');
      else setStatusMsg('Cloud snapshot merged into your local database.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutCloud();
    setUser(null);
    setStatusMsg('Signed out. All local records remain intact on this device.');
  };

  return (
    <Card className="space-y-4 border-[#2D323D]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#F3F4F6] flex items-center gap-2">
            <Cloud className="w-5 h-5 text-[#A3E635]" />
            Optional Cloud Sync (Supabase)
          </h2>
          <p className="text-xs text-[#9CA3AF] mt-1 max-w-2xl">
            Completely optional. Calisthenics 365 works 100% offline without an account. Sign in
            only if you want to sync your workouts, nutrition, and recovery records across phone
            and desktop with Row-Level Security.
          </p>
        </div>
        <Badge tone={user ? 'lime' : 'neutral'}>
          {user ? `Signed in: ${user.email}` : 'Local-only mode'}
        </Badge>
      </div>

      {user ? (
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={handlePush}
            className="pressable inline-flex items-center gap-2 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] disabled:opacity-50 text-[#111214] font-semibold text-sm px-4 py-2.5"
          >
            <CloudUpload className="w-4 h-4" /> Push Local to Cloud
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handlePull}
            className="pressable inline-flex items-center gap-2 rounded-xl bg-[#232730] hover:bg-[#2C313D] disabled:opacity-50 text-[#F3F4F6] font-semibold text-sm px-4 py-2.5"
          >
            <CloudDownload className="w-4 h-4 text-[#A3E635]" /> Pull & Merge from Cloud
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleSignOut}
            className="pressable inline-flex items-center gap-1.5 rounded-xl bg-[#14161A] border border-[#2C313D] text-[#9CA3AF] hover:text-[#F3F4F6] text-xs font-medium px-3.5 py-2.5"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-3 gap-2.5 items-end">
          <div>
            <label className="block text-xs text-[#9CA3AF] mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl bg-[#14161A] border border-[#272B33] px-3 py-2 text-sm text-[#F3F4F6]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#9CA3AF] mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 6 characters"
              className="w-full rounded-xl bg-[#14161A] border border-[#272B33] px-3 py-2 text-sm text-[#F3F4F6]"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleAuth('signin')}
              className="pressable flex-1 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#111214] font-semibold text-xs py-2.5"
            >
              Sign In
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleAuth('signup')}
              className="pressable flex-1 rounded-xl bg-[#232730] hover:bg-[#2C313D] text-[#F3F4F6] font-semibold text-xs py-2.5"
            >
              Create Account
            </button>
          </div>
        </div>
      )}

      {statusMsg && (
        <p className="text-xs text-[#BEF264] flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" />
          {statusMsg}
        </p>
      )}
      {errorMsg && (
        <p className="text-xs text-rose-400 flex items-center gap-1.5">
          <AlertTriangle className="w-4 h-4" />
          {errorMsg}
        </p>
      )}
    </Card>
  );
};
