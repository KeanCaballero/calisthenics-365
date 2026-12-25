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
  const { signIn, signUp, enterGuestMode } = useAuth();

  const initialMode = searchParams.get('mode') === 'signup' ? 'signup' : 'signin';
  const presetChallenge = searchParams.get('challenge');
  const presetIntensity = searchParams.get('intensity');

  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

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
    <div className="min-h-screen bg-[#0E1013] text-[#F3F4F6] flex flex-col items-center justify-center px-4 py-10 relative overflow-hidden">
      <div
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[480px] h-[280px] rounded-full bg-[#A3E635]/8 blur-[100px]"
        aria-hidden="true"
      />

      <div className="w-full max-w-md space-y-5 relative z-10">
        <div className="flex items-center justify-between">
          <Link
            to="/welcome"
            className="pressable inline-flex items-center gap-1.5 text-xs font-medium text-[#9CA3AF] hover:text-[#F3F4F6]"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Overview
          </Link>
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#A3E635]" />
            <span className="font-display font-bold text-lg uppercase tracking-wider">
              Calisthenics 365
            </span>
          </div>
        </div>

        <Card className="p-6 space-y-5 border-[#2C3342] shadow-2xl">
          <div>
            <h1 className="text-3xl font-bold uppercase tracking-wide text-[#F3F4F6]">
              {mode === 'signin' ? 'Welcome Back' : 'Create Your Account'}
            </h1>
            <p className="text-xs text-[#9CA3AF] mt-1">
              {mode === 'signin'
                ? 'Sign in to load your personalized workouts, protein targets, and cloud history.'
                : 'Personalize your own 3, 6, or 12-month bodyweight journey and sync across devices.'}
            </p>
          </div>

          {/* Gliding Mode Switcher */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#101216] border border-[#242934]">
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
                  }}
                  className={`pressable relative min-h-[42px] rounded-lg text-xs font-bold ${
                    active ? 'text-[#0E1013]' : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="auth-mode-pill"
                      transition={springs.snappy}
                      className="absolute inset-0 rounded-lg bg-[#A3E635]"
                    />
                  )}
                  <span className="relative z-10">
                    {tab === 'signin' ? 'Sign In' : 'Create Account'}
                  </span>
                </button>
              );
            })}
          </div>

          {confirmationSent ? (
            <div className="rounded-2xl bg-[#161D17] border border-[#A3E635]/35 p-4 space-y-2.5 text-center">
              <CheckCircle2 className="w-8 h-8 text-[#A3E635] mx-auto" />
              <h2 className="text-lg font-bold uppercase text-[#F3F4F6]">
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
                className="pressable min-h-[42px] px-4 rounded-xl bg-[#A3E635] text-[#0E1013] font-semibold text-xs mt-2"
              >
                Go to Sign In
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'signup' && (
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">Your Name</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g. Alex, Marco, Bea"
                      className="w-full min-h-[46px] rounded-xl bg-[#101216] border border-[#262B35] pl-10 pr-3.5 text-sm text-[#F3F4F6]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full min-h-[46px] rounded-xl bg-[#101216] border border-[#262B35] pl-10 pr-3.5 text-sm text-[#F3F4F6]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full min-h-[46px] rounded-xl bg-[#101216] border border-[#262B35] pl-10 pr-3.5 text-sm text-[#F3F4F6]"
                  />
                </div>
              </div>

              <ErrorShake error={error} />

              <button
                type="submit"
                disabled={busy}
                className="pressable w-full min-h-[48px] rounded-xl bg-[#A3E635] hover:bg-[#BEF264] disabled:opacity-50 text-[#0E1013] font-bold text-sm"
              >
                {busy
                  ? 'Please wait...'
                  : mode === 'signin'
                    ? 'Sign In & Sync'
                    : 'Create Account & Personalize'}
              </button>
            </form>
          )}

          <div className="pt-3 border-t border-[#222731] text-center">
            <button
              type="button"
              onClick={() => {
                enterGuestMode();
                navigate('/');
              }}
              className="pressable text-xs font-medium text-[#9CA3AF] hover:text-[#BEF264]"
            >
              Or continue offline on this device without an account
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
};
