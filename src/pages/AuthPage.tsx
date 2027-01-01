import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { Activity, ArrowLeft, CheckCircle2, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { springs } from '../lib/motionTokens';
import { ErrorShake } from '../components/MicroInteractions';
import { Card } from '../components/UiPrimitives';

export const AuthPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    signIn,
    signUp,
    enterGuestMode,
    passwordRecoveryMode,
    requestPasswordReset,
    completePasswordReset,
    clearPasswordRecovery,
  } = useAuth();

  const initialMode =
    passwordRecoveryMode || searchParams.get('mode') === 'recovery'
      ? 'recovery'
      : searchParams.get('mode') === 'signup'
        ? 'signup'
        : searchParams.get('mode') === 'forgot'
          ? 'forgot'
          : 'signin';
  const presetChallenge = searchParams.get('challenge');
  const presetIntensity = searchParams.get('intensity');

  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot' | 'recovery'>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [passwordUpdated, setPasswordUpdated] = useState(false);

  React.useEffect(() => {
    if (passwordRecoveryMode) {
      setMode('recovery');
    }
  }, [passwordRecoveryMode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'forgot') {
      if (!email.trim() || !email.includes('@')) {
        setError('Please enter your account email address.');
        return;
      }
      setBusy(true);
      try {
        const res = await requestPasswordReset(email.trim());
        if (!res.ok) {
          setError(res.error ?? 'Could not send password reset email.');
          return;
        }
        setResetEmailSent(true);
      } finally {
        setBusy(false);
      }
      return;
    }

    if (mode === 'recovery') {
      if (password.length < 6) {
        setError('New password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setBusy(true);
      try {
        const res = await completePasswordReset(password);
        if (!res.ok) {
          setError(res.error ?? 'Could not update password. Try requesting a fresh reset link.');
          return;
        }
        setPasswordUpdated(true);
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signin') {
        const res = await signIn(email.trim(), password);
        if (res.error) {
          setError(res.error);
          return;
        }
        navigate('/', { replace: true });
      } else {
        const res = await signUp(email.trim(), password, displayName.trim() || undefined);
        if (res.error) {
          setError(res.error);
          return;
        }
        if (res.needsConfirmation) {
          setConfirmationSent(true);
        } else {
          const qs = new URLSearchParams();
          if (presetChallenge) qs.set('challenge', presetChallenge);
          if (presetIntensity) qs.set('intensity', presetIntensity);
          navigate(`/onboarding${qs.toString() ? `?${qs.toString()}` : ''}`, { replace: true });
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090A0C] text-white flex flex-col items-center justify-center px-4 py-10 relative overflow-hidden">
      <div
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[300px] rounded-full bg-[#9FE823]/10 blur-[120px]"
        aria-hidden="true"
      />

      <div className="w-full max-w-md space-y-5 relative z-10">
        <div className="flex items-center justify-between">
          <Link
            to="/welcome"
            className="pressable inline-flex items-center gap-1.5 text-xs font-medium text-[#A5A5AA] hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Overview
          </Link>
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#9FE823]" />
            <span className="font-display font-extrabold text-lg tracking-tight">
              Calisthenics <span className="text-[#9FE823]">365</span>
            </span>
          </div>
        </div>

        <Card className="p-6 space-y-5 border-[#262930] shadow-2xl">
          <div>
            <h1 className="text-3xl font-display font-extrabold tracking-tight text-white">
              {mode === 'signin'
                ? 'Welcome Back'
                : mode === 'signup'
                  ? 'Create Your Account'
                  : mode === 'forgot'
                    ? 'Reset Password'
                    : 'Set New Password'}
            </h1>
            <p className="text-xs text-[#A5A5AA] mt-1.5 leading-relaxed">
              {mode === 'signin'
                ? 'Sign in to load your personalized workouts, protein targets, and cloud history.'
                : mode === 'signup'
                  ? 'Personalize your own 3, 6, or 12-month bodyweight journey and sync across devices.'
                  : mode === 'forgot'
                    ? 'Enter your email and we will send a secure password recovery link.'
                    : 'Choose a new password for your Calisthenics 365 cloud sync account.'}
            </p>
          </div>

          {/* Gliding Mode Switcher */}
          {(mode === 'signin' || mode === 'signup') && (
            <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#060709] border border-[#262930]">
              {(['signin', 'signup'] as const).map((tab) => {
                const active = mode === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => {
                      setMode(tab);
                      setError(null);
                      setConfirmationSent(false);
                      setResetEmailSent(false);
                    }}
                    className={`pressable relative min-h-[42px] rounded-full text-xs font-bold ${
                      active ? 'text-[#090A0C]' : 'text-[#A5A5AA] hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="auth-mode-pill"
                        transition={springs.snappy}
                        className="absolute inset-0 rounded-full bg-[#9FE823]"
                      />
                    )}
                    <span className="relative z-10">
                      {tab === 'signin' ? 'Sign In' : 'Create Account'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {passwordUpdated ? (
            <div className="rounded-2xl bg-[#121710] border border-[#9FE823]/40 p-4 space-y-2.5 text-center">
              <CheckCircle2 className="w-8 h-8 text-[#9FE823] mx-auto" />
              <h2 className="text-lg font-display font-bold text-white">Password Updated</h2>
              <p className="text-xs text-[#D1D5DB] leading-relaxed">
                Your new password is saved and your account is ready.
              </p>
              <button
                type="button"
                onClick={() => {
                  clearPasswordRecovery();
                  navigate('/', { replace: true });
                }}
                className="pressable btn-electric-lime min-h-[42px] px-5 rounded-full text-xs mt-2"
              >
                Continue to Calisthenics 365
              </button>
            </div>
          ) : resetEmailSent ? (
            <div className="rounded-2xl bg-[#121710] border border-[#9FE823]/40 p-4 space-y-2.5 text-center">
              <CheckCircle2 className="w-8 h-8 text-[#9FE823] mx-auto" />
              <h2 className="text-lg font-display font-bold text-white">Reset Link Sent</h2>
              <p className="text-xs text-[#D1D5DB] leading-relaxed">
                We sent a password recovery link to <strong>{email}</strong>. Open the link from
                your inbox to set a new password.
              </p>
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setResetEmailSent(false);
                }}
                className="pressable btn-electric-lime min-h-[42px] px-5 rounded-full text-xs mt-2"
              >
                Back to Sign In
              </button>
            </div>
          ) : confirmationSent ? (
            <div className="rounded-2xl bg-[#121710] border border-[#9FE823]/40 p-4 space-y-2.5 text-center">
              <CheckCircle2 className="w-8 h-8 text-[#9FE823] mx-auto" />
              <h2 className="text-lg font-display font-bold text-white">
                Check Your Email
              </h2>
              <p className="text-xs text-[#D1D5DB] leading-relaxed">
                We sent a confirmation link to <strong>{email}</strong>. Click the link, then
                return here to sign in and personalize your profile.
              </p>
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setConfirmationSent(false);
                }}
                className="pressable btn-electric-lime min-h-[42px] px-5 rounded-full text-xs mt-2"
              >
                Go to Sign In
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'signup' && (
                <div>
                  <label className="block text-xs text-[#A5A5AA] mb-1">Your Name</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g. Alex, Marco, Bea"
                      className="w-full min-h-[46px] rounded-xl bg-[#060709] border border-[#262930] pl-10 pr-3.5 text-sm text-white"
                    />
                  </div>
                </div>
              )}

              {mode !== 'recovery' && (
                <div>
                  <label className="block text-xs text-[#A5A5AA] mb-1">Email</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full min-h-[46px] rounded-xl bg-[#060709] border border-[#262930] pl-10 pr-3.5 text-sm text-white"
                    />
                  </div>
                </div>
              )}

              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs text-[#A5A5AA]">
                      {mode === 'recovery' ? 'New Password' : 'Password'}
                    </label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setError(null);
                          setResetEmailSent(false);
                        }}
                        className="text-[11px] font-medium text-[#9FE823] hover:underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full min-h-[46px] rounded-xl bg-[#060709] border border-[#262930] pl-10 pr-3.5 text-sm text-white"
                    />
                  </div>
                </div>
              )}

              {mode === 'recovery' && (
                <div>
                  <label className="block text-xs text-[#A5A5AA] mb-1">Confirm New Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repeat new password"
                      className="w-full min-h-[46px] rounded-xl bg-[#060709] border border-[#262930] pl-10 pr-3.5 text-sm text-white"
                    />
                  </div>
                </div>
              )}

              <ErrorShake error={error} />

              <button
                type="submit"
                disabled={busy}
                className="pressable btn-electric-lime w-full min-h-[48px] rounded-full disabled:opacity-50 text-sm"
              >
                {busy
                  ? 'Please wait...'
                  : mode === 'signin'
                    ? 'Sign In & Sync'
                    : mode === 'signup'
                      ? 'Create Account & Personalize'
                      : mode === 'forgot'
                        ? 'Send Reset Link'
                        : 'Save New Password'}
              </button>

              {(mode === 'forgot' || mode === 'recovery') && (
                <button
                  type="button"
                  onClick={() => {
                    clearPasswordRecovery();
                    setMode('signin');
                    setError(null);
                  }}
                  className="w-full text-center text-xs font-medium text-[#A5A5AA] hover:text-white pt-1"
                >
                  Back to Sign In
                </button>
              )}
            </form>
          )}

          <div className="pt-3 border-t border-[#262930] text-center">
            <button
              type="button"
              onClick={() => {
                enterGuestMode();
                navigate('/');
              }}
              className="pressable text-xs font-medium text-[#A5A5AA] hover:text-[#D4FF94]"
            >
              Or continue offline on this device without an account
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
};
