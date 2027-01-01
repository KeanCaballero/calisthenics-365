import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  isCloudSyncConfigured,
  pullCloudSnapshotToLocal,
  pushLocalSnapshotToCloud,
} from '../services/cloudSync';
import { Badge, Card } from './UiPrimitives';

export const CloudSyncCard: React.FC = () => {
  const configured = isCloudSyncConfigured();
  const { user, signIn, signUp, signOut, requestPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!configured) return null;

  const handleAuth = async (mode: 'signin' | 'signup') => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (!email.trim() || !email.includes('@') || password.length < 6) {
      setErrorMsg('Enter a valid email and a password of at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signin') {
        const res = await signIn(email.trim(), password);
        if (res.error) {
          setErrorMsg(res.error);
        } else {
          setPassword('');
          setStatusMsg('Signed in & synced safely via AuthContext.');
        }
      } else {
        const res = await signUp(email.trim(), password);
        if (res.error) {
          setErrorMsg(res.error);
        } else {
          setPassword('');
          setStatusMsg(
            res.needsConfirmation
              ? 'Account created! Check your email to confirm, then sign in.'
              : 'Account created with a clean workspace and cloud sync enabled.'
          );
        }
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
    await signOut();
    setStatusMsg('Signed out. All local records remain intact on this device.');
  };

  const handleForgotPassword = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Enter your email address above first to receive a password reset link.');
      return;
    }
    setBusy(true);
    try {
      const res = await requestPasswordReset(email.trim());
      if (!res.ok) setErrorMsg(res.error ?? 'Could not send reset email.');
      else setStatusMsg(`Password reset link sent to ${email.trim()}. Check your inbox.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="space-y-4 border-[#262930]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold tracking-tight text-white flex items-center gap-2">
            <Cloud className="w-5 h-5 text-[#9FE823]" />
            Optional Cloud Sync (Supabase)
          </h2>
          <p className="text-xs text-[#A5A5AA] mt-1 max-w-2xl">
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
            className="pressable btn-electric-lime inline-flex items-center gap-2 rounded-full disabled:opacity-50 text-sm px-5 py-2.5"
          >
            <CloudUpload className="w-4 h-4" /> Push Local to Cloud
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handlePull}
            className="pressable inline-flex items-center gap-2 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] disabled:opacity-50 text-white font-semibold text-sm px-5 py-2.5"
          >
            <CloudDownload className="w-4 h-4 text-[#9FE823]" /> Pull &amp; Merge from Cloud
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleSignOut}
            className="pressable inline-flex items-center gap-1.5 rounded-full bg-[#060709] border border-[#262930] text-[#A5A5AA] hover:text-white text-xs font-medium px-4 py-2.5"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="grid sm:grid-cols-3 gap-2.5 items-end">
            <div>
              <label className="block text-xs text-[#A5A5AA] mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-h-[44px] rounded-xl bg-[#060709] border border-[#262930] px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-[#A5A5AA] mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full min-h-[44px] rounded-xl bg-[#060709] border border-[#262930] px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAuth('signin')}
                className="pressable btn-electric-lime flex-1 min-h-[44px] rounded-full text-xs py-2.5"
              >
                Sign In
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleAuth('signup')}
                className="pressable flex-1 min-h-[44px] rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-white font-semibold text-xs py-2.5"
              >
                Create Account
              </button>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              disabled={busy}
              onClick={handleForgotPassword}
              className="text-xs font-medium text-[#9FE823] hover:underline disabled:opacity-50"
            >
              Forgot password? Send reset link
            </button>
          </div>
        </div>
      )}

      {statusMsg && (
        <p className="text-xs text-[#D4FF94] flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-[#9FE823]" />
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
