import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  Calendar,
  Compass,
  Download,
  Dumbbell,
  HeartPulse,
  Home,
  LogIn,
  LogOut,
  Menu,
  Play,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  TrendingUp,
  Utensils,
  WifiOff,
  X,
} from 'lucide-react';
import { EXERCISES } from '../data/exercises';
import { useAuth } from '../context/AuthContext';
import {
  useAchievementRecords,
  useProfile,
  useRecoveryLogs,
  useScheduleOverrides,
  useSetLogs,
  useWorkoutSessions,
} from '../hooks/useAppData';
import { motionTokens, springs } from '../lib/motionTokens';
import { evaluateAchievements } from '../services/achievements';
import { calculateAthleteXp, getScheduledTemplateForDate } from '../services/metrics';
import { getLocalDateString } from '../utils/dates';
import { BlurIconSwap } from './MicroInteractions';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DESKTOP_NAV = [
  { to: '/', label: 'Dashboard', icon: Home, end: true },
  { to: '/workouts', label: 'Workouts', icon: Dumbbell },
  { to: '/program', label: 'Program', icon: Compass },
  { to: '/progress', label: 'Progress', icon: TrendingUp },
  { to: '/nutrition', label: 'Nutrition', icon: Utensils },
  { to: '/recovery', label: 'Recovery', icon: HeartPulse },
  { to: '/calendar', label: 'Calendar', icon: Calendar },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const MOBILE_NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/workouts', label: 'Train', icon: Dumbbell },
  { to: '/progress', label: 'Progress', icon: TrendingUp },
  { to: '/nutrition', label: 'Nutrition', icon: Utensils },
  { to: '/settings', label: 'Profile', icon: Settings },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/workouts': 'Workouts',
  '/program': '365 Program',
  '/progress': 'Progress',
  '/nutrition': 'Nutrition',
  '/recovery': 'Recovery',
  '/calendar': 'Calendar',
  '/settings': 'Settings',
};

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const reduced = useReducedMotion();
  const { user, signOut, guestMode, demoDataActive, resetDemoData } = useAuth();
  const [resettingDemo, setResettingDemo] = useState(false);
  const profile = useProfile();
  const overrides = useScheduleOverrides();
  const sessions = useWorkoutSessions();
  const setLogs = useSetLogs();
  const recoveryLogs = useRecoveryLogs();
  const achievementRecords = useAchievementRecords();

  const athleteXp = useMemo(() => {
    const completedWorkoutsCount = sessions.filter((s) => s.status === 'completed').length;
    const unlockedAchievementsCount = profile
      ? evaluateAchievements(profile, sessions, setLogs, achievementRecords).filter((a) => a.unlocked)
          .length
      : achievementRecords.length;
    return calculateAthleteXp({
      completedWorkoutsCount,
      recoveryLogsCount: recoveryLogs.length,
      unlockedAchievementsCount,
    });
  }, [profile, sessions, setLogs, recoveryLogs, achievementRecords]);

  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installDismissed, setInstallDismissed] = useState(() => {
    try {
      return window.localStorage.getItem('cali365_pwa_dismissed') === '1';
    } catch {
      return false;
    }
  });

  // Mobile UX features from Image 1:
  // #4 Shrinks as you scroll, #5 Collapsing title, #2 Thumb search / #8 Bar becomes a menu, #7 Long-press shortcuts, #9 Slide-over side menu
  const [pillCompact, setPillCompact] = useState(false);
  const [showCollapsedTitle, setShowCollapsedTitle] = useState(false);
  const [barMode, setBarMode] = useState<'nav' | 'search' | 'shortcuts'>('nav');
  const [thumbQuery, setThumbQuery] = useState('');
  const [sideMenuOpen, setSideMenuOpen] = useState(false);

  const lastScrollY = useRef(0);
  const longPressTimer = useRef<number | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onScroll = () => {
      const y = window.scrollY;
      setShowCollapsedTitle(y > 56);
      if (y > lastScrollY.current + 12 && y > 80) {
        setPillCompact(true);
      } else if (y < lastScrollY.current - 12 || y <= 40) {
        setPillCompact(false);
      }
      lastScrollY.current = y;
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Reset mobile expanded bar & side drawer on route change
  useEffect(() => {
    setBarMode('nav');
    setThumbQuery('');
    setSideMenuOpen(false);
  }, [location.pathname]);

  const todayStr = getLocalDateString();
  const todayTemplate = profile
    ? getScheduledTemplateForDate(todayStr, profile, overrides)
    : null;

  const thumbResults = useMemo(() => {
    const q = thumbQuery.trim().toLowerCase();
    if (!q) {
      return [
        { label: 'Start Workout A — Full Body', to: '/workouts?start=workout-a', tag: 'Workout' },
        { label: 'Start Workout B — Athletic', to: '/workouts?start=workout-b', tag: 'Workout' },
        { label: 'Daily Recovery Check-In', to: '/recovery', tag: 'Recovery' },
        { label: '365-Day Program Roadmap', to: '/program', tag: 'Program' },
        { label: 'Calendar & Reschedule', to: '/calendar', tag: 'Plan' },
      ];
    }
    const pageMatches = DESKTOP_NAV.filter((n) =>
      n.label.toLowerCase().includes(q)
    ).map((n) => ({ label: n.label, to: n.to, tag: 'Page' }));

    const exMatches = EXERCISES.filter(
      (ex) =>
        ex.name.toLowerCase().includes(q) ||
        ex.category.toLowerCase().includes(q) ||
        ex.primaryMuscles.some((m) => m.toLowerCase().includes(q))
    )
      .slice(0, 4)
      .map((ex) => ({
        label: ex.name,
        to: '/workouts',
        tag: ex.category,
      }));

    return [...pageMatches, ...exMatches].slice(0, 6);
  }, [thumbQuery]);

  const handleQuickStart = () => {
    if (todayTemplate && todayTemplate.type !== 'rest') {
      navigate(`/workouts?start=${todayTemplate.id}`);
    } else {
      navigate('/workouts');
    }
  };

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === 'accepted') setInstallPrompt(null);
  };

  const handleDismissInstall = () => {
    setInstallDismissed(true);
    try {
      window.localStorage.setItem('cali365_pwa_dismissed', '1');
    } catch {
      // ignore
    }
  };

  // Image 1 #6 Swipe to switch tabs & #10 Swipe back anywhere on mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    if (window.innerWidth >= 1024) return;
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (window.innerWidth >= 1024 || !touchStartRef.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    const startX = touchStartRef.current.x;
    touchStartRef.current = null;

    // Ignore vertical scrolls or gentle nudges
    if (Math.abs(dx) < 75 || Math.abs(dx) < Math.abs(dy) * 1.6) return;

    // Left-edge swipe right -> Swipe back anywhere (Image 1 #10)
    if (startX < 36 && dx > 75 && location.pathname !== '/') {
      navigate(-1);
      return;
    }

    // Horizontal swipe to switch primary tabs (Image 1 #6)
    const tabPaths = MOBILE_NAV.map((m) => m.to);
    const idx = tabPaths.indexOf(location.pathname);
    if (idx === -1) return;
    if (dx < -75 && idx < tabPaths.length - 1) {
      navigate(tabPaths[idx + 1]);
    } else if (dx > 75 && idx > 0) {
      navigate(tabPaths[idx - 1]);
    }
  };

  // Image 1 #7 Long-press shortcuts on Train tab
  const startLongPress = () => {
    longPressTimer.current = window.setTimeout(() => {
      setBarMode('shortcuts');
    }, 450);
  };
  const cancelLongPress = () => {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const currentTitle = ROUTE_TITLES[location.pathname] ?? 'Calisthenics 365';

  return (
    <div
      className="min-h-screen flex bg-[#090A0C] text-white"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0B0D10] border-r border-[#262930]">
        <div className="px-5 pt-6 pb-5 border-b border-[#262930]">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-full bg-[#121418] border border-[#9FE823]/40 flex items-center justify-center shadow-[0_0_20px_-6px_rgba(159,232,35,0.45)]">
              <Activity className="w-5 h-5 text-[#9FE823]" />
            </div>
            <div>
              <span className="font-display font-extrabold text-lg tracking-tight text-white block leading-none">
                Calisthenics <span className="text-[#9FE823]">365</span>
              </span>
              <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#A5A5AA] block mt-1">
                Personal Bodyweight
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleQuickStart}
            className="pressable btn-electric-lime mt-4 w-full min-h-[44px] flex items-center justify-center gap-2 rounded-full text-sm py-2.5 px-4"
          >
            <Play className="w-4 h-4 fill-current translate-x-[0.5px]" />
            Start Today&apos;s Workout
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {DESKTOP_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `pressable relative flex items-center gap-3 px-3.5 min-h-[42px] rounded-xl text-sm font-medium ${
                    isActive
                      ? 'text-[#D4FF94]'
                      : 'text-[#A5A5AA] hover:text-white hover:bg-[#16191E]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="desktop-nav-pill"
                        transition={springs.snappy}
                        className="absolute inset-0 rounded-xl bg-[#213600]/65 border border-[#9FE823]/35"
                      />
                    )}
                    <Icon className="w-4 h-4 shrink-0 relative z-10" />
                    <span className="relative z-10">{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#262930] space-y-2.5">
          {!isOnline && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-3 py-2 flex items-center gap-2 text-xs text-amber-300">
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>Offline mode · Saved locally</span>
            </div>
          )}
          {profile && (
            <div className="surface-inset rounded-xl px-3.5 py-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{profile.name}</p>
                  <p className="text-[11px] text-[#A5A5AA] mt-0.5 truncate">
                    {user ? user.email : `${profile.experience} · Offline Guest`}
                  </p>
                </div>
                <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#213600]/80 border border-[#9FE823]/35 px-2 py-0.5 text-[10px] font-mono font-bold text-[#9FE823] tabular-nums">
                  <Sparkles className="w-2.5 h-2.5" />
                  Lv.{athleteXp.level}
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-[#A5A5AA] truncate">{athleteXp.rankTitle}</span>
                  <span className="text-[#D4FF94] tabular-nums">{athleteXp.totalXp} XP</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#1E2229] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#9FE823] transition-all duration-300"
                    style={{ width: `${Math.max(4, athleteXp.levelPercent)}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 pt-1.5 border-t border-[#262930]">
                {user ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await signOut();
                      navigate('/welcome');
                    }}
                    className="pressable w-full py-1.5 rounded-lg bg-[#16191E] hover:bg-[#1E2229] text-[11px] font-semibold text-[#A5A5AA] hover:text-white inline-flex items-center justify-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign Out
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate('/auth')}
                    className="pressable w-full py-1.5 rounded-lg bg-[#213600]/80 hover:bg-[#213600] border border-[#9FE823]/30 text-[11px] font-semibold text-[#D4FF94] inline-flex items-center justify-center gap-1.5"
                  >
                    <LogIn className="w-3.5 h-3.5" /> Sign In / Sync
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Mobile Collapsing Header (#5 Collapsing Title + #9 Slide-Over Side Menu Trigger) */}
        <header className="lg:hidden sticky top-0 z-30 bg-[#090A0C]/92 backdrop-blur-xl border-b border-[#262930] px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSideMenuOpen(true)}
              aria-label="Open side navigation menu"
              className="pressable w-10 h-10 shrink-0 rounded-xl bg-[#121418] border border-[#262930] flex items-center justify-center text-white"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0 overflow-hidden">
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={showCollapsedTitle ? currentTitle : 'brand'}
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  transition={{ duration: motionTokens.duration.fast }}
                  className="font-display font-extrabold text-base tracking-tight text-white leading-none block truncate"
                >
                  {showCollapsedTitle ? currentTitle : 'Calisthenics 365'}
                </motion.span>
              </AnimatePresence>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isOnline && (
              <span className="p-2 rounded-lg bg-amber-500/12 text-amber-300" title="Offline mode">
                <WifiOff className="w-3.5 h-3.5" />
              </span>
            )}
            <NavLink
              to="/program"
              className={({ isActive }) =>
                `pressable px-2.5 py-2 rounded-full text-xs font-medium ${
                  isActive
                    ? 'bg-[#213600]/80 text-[#D4FF94] border border-[#9FE823]/40'
                    : 'text-[#A5A5AA] bg-[#121418] border border-[#262930]'
                }`
              }
            >
              Program
            </NavLink>
            <NavLink
              to="/recovery"
              className={({ isActive }) =>
                `pressable px-2.5 py-2 rounded-full text-xs font-medium ${
                  isActive
                    ? 'bg-[#213600]/80 text-[#D4FF94] border border-[#9FE823]/40'
                    : 'text-[#A5A5AA] bg-[#121418] border border-[#262930]'
                }`
              }
            >
              Recovery
            </NavLink>
          </div>
        </header>

        {/* Dismissible PWA Install Banner */}
        <AnimatePresence>
          {installPrompt && !installDismissed && (
            <motion.div
              key="pwa-install-banner"
              initial={{ opacity: 0, y: -motionTokens.distance.sm }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -motionTokens.distance.sm }}
              transition={springs.snappy}
              className="mx-4 sm:mx-6 lg:mx-8 mt-4 max-w-6xl lg:self-center w-[calc(100%-2rem)] sm:w-[calc(100%-3rem)]"
            >
              <div className="rounded-2xl bg-[#121710] border border-[#9FE823]/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Download className="w-4 h-4 text-[#9FE823] shrink-0" />
                  <p className="text-xs text-[#E5E7EB]">
                    <strong>Install Calisthenics 365</strong> for full-screen offline workouts on your device.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleInstallPwa}
                    className="pressable btn-electric-lime px-3.5 py-1.5 rounded-full text-xs"
                  >
                    Install App
                  </button>
                  <button
                    type="button"
                    onClick={handleDismissInstall}
                    aria-label="Dismiss install prompt"
                    className="pressable p-1.5 rounded-lg text-[#A5A5AA] hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Subtle Offline Preview Data Pill with 1-Tap Reset to Fresh Start */}
        {!user && guestMode && demoDataActive && (
          <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 max-w-6xl lg:self-center w-[calc(100%-2rem)] sm:w-[calc(100%-3rem)]">
            <div className="rounded-2xl bg-[#11150F] border border-[#9FE823]/25 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-[#9FE823] shrink-0" />
                <p className="text-xs text-[#D1D5DB]">
                  <strong className="text-[#D4FF94]">Interactive Offline Preview</strong> · 4 weeks of
                  sample workouts, PR curves, protein &amp; recovery logs loaded.
                </p>
              </div>
              <button
                type="button"
                disabled={resettingDemo}
                onClick={async () => {
                  setResettingDemo(true);
                  try {
                    await resetDemoData();
                  } finally {
                    setResettingDemo(false);
                  }
                }}
                className="pressable shrink-0 inline-flex items-center gap-1.5 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-50"
              >
                <RotateCcw className="w-3 h-3 text-[#9FE823]" />
                {resettingDemo ? 'Resetting...' : 'Reset to Fresh Start (0 XP)'}
              </button>
            </div>
          </div>
        )}

        {/* Page Container */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-28 lg:pb-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: motionTokens.distance.xs }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -motionTokens.distance.xs }}
              transition={{
                duration: reduced ? motionTokens.duration.instant : motionTokens.duration.fast,
                ease: motionTokens.easing.smooth,
              }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* #9 Mobile Slide-Over Side Menu Drawer with Rubber-Band Drag */}
      <AnimatePresence>
        {sideMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <motion.div
              key="drawer-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSideMenuOpen(false)}
              className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            />
            <motion.aside
              key="drawer-panel"
              drag={reduced ? false : 'x'}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={{ left: 0.35, right: 0.05 }}
              onDragEnd={(_, info) => {
                if (info.offset.x < -80 || info.velocity.x < -400) {
                  setSideMenuOpen(false);
                }
              }}
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={springs.gentle}
              className="relative z-10 w-72 max-w-[82vw] h-full bg-[#0B0D10] border-r border-[#262930] p-5 flex flex-col justify-between shadow-2xl"
            >
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div className="flex items-center gap-2">
                    <Activity className="w-5 h-5 text-[#9FE823]" />
                    <span className="font-display font-extrabold text-lg tracking-tight text-white">
                      Calisthenics <span className="text-[#9FE823]">365</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSideMenuOpen(false)}
                    aria-label="Close side menu"
                    className="pressable w-10 h-10 rounded-xl bg-[#16191E] flex items-center justify-center text-[#A5A5AA]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1">
                  {DESKTOP_NAV.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        className={({ isActive }) =>
                          `pressable flex items-center gap-3 px-3.5 min-h-[44px] rounded-xl text-sm font-medium ${
                            isActive
                              ? 'bg-[#213600]/75 text-[#D4FF94] border border-[#9FE823]/35'
                              : 'text-[#D1D5DB] hover:bg-[#16191E]'
                          }`
                        }
                      >
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              </div>

              {profile && (
                <div className="surface-inset rounded-xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{profile.name}</p>
                      <p className="text-[11px] text-[#A5A5AA] mt-0.5 truncate">
                        {user ? user.email : `${profile.weightKg} kg · Local Guest`}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#213600]/80 border border-[#9FE823]/35 px-2 py-0.5 text-[10px] font-mono font-bold text-[#9FE823] tabular-nums">
                      Lv.{athleteXp.level} · {athleteXp.totalXp} XP
                    </span>
                  </div>
                  {user ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await signOut();
                        navigate('/welcome');
                      }}
                      className="pressable w-full min-h-[40px] rounded-full bg-[#16191E] text-xs font-semibold text-[#D1D5DB] inline-flex items-center justify-center gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Sign Out
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => navigate('/auth')}
                      className="pressable btn-electric-lime w-full min-h-[40px] rounded-full text-xs inline-flex items-center justify-center gap-1.5"
                    >
                      <LogIn className="w-3.5 h-3.5" /> Sign In / Sync Account
                    </button>
                  )}
                </div>
              )}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* #1 Floating Pill Mobile Nav + #2 Thumb Search + #3 Animated Icons + #4 Shrinks on Scroll + #7 Long-Press Shortcuts + #8 Bar Becomes a Menu */}
      <div className="lg:hidden fixed bottom-3 inset-x-0 z-40 px-3 pointer-events-none safe-bottom">
        <div className="max-w-md mx-auto pointer-events-auto">
          <motion.div
            layout
            transition={springs.snappy}
            className="rounded-3xl bg-[#121418]/94 backdrop-blur-xl border border-[#262930] shadow-[0_14px_38px_-10px_rgba(0,0,0,0.9)] overflow-hidden"
          >
            {/* Expanded Bar Modes: Thumb Search (#2/#8) or Long-Press Quick Shortcuts (#7) */}
            <AnimatePresence mode="wait">
              {barMode === 'search' && (
                <motion.div
                  key="thumb-search"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ duration: motionTokens.duration.fast }}
                  className="p-3 space-y-2 border-b border-[#262930]"
                >
                  <div className="flex items-center gap-2">
                    <Search className="w-4 h-4 text-[#9FE823] shrink-0" />
                    <input
                      autoFocus
                      type="search"
                      value={thumbQuery}
                      onChange={(e) => setThumbQuery(e.target.value)}
                      placeholder="Jump to workout, page, or exercise..."
                      className="flex-1 bg-transparent text-sm text-white placeholder:text-[#71717A] focus:outline-none"
                    />
                    {thumbQuery && (
                      <button
                        type="button"
                        onClick={() => setThumbQuery('')}
                        className="pressable text-[11px] text-[#A5A5AA] px-1.5"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="space-y-1 max-h-44 overflow-y-auto">
                    {thumbResults.map((res) => (
                      <button
                        key={res.label}
                        type="button"
                        onClick={() => navigate(res.to)}
                        className="pressable w-full flex items-center justify-between px-2.5 py-2 rounded-xl bg-[#060709] hover:bg-[#1E2229] text-left text-xs"
                      >
                        <span className="text-[#E5E7EB] font-medium truncate">{res.label}</span>
                        <span className="text-[10px] font-mono text-[#9FE823] ml-2 shrink-0">
                          {res.tag}
                        </span>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}

              {barMode === 'shortcuts' && (
                <motion.div
                  key="long-press-shortcuts"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ duration: motionTokens.duration.fast }}
                  className="p-3 border-b border-[#262930]"
                >
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#9FE823] mb-2">
                    Quick Launch Shortcuts
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => navigate('/workouts?start=workout-a')}
                      className="pressable py-2 px-3 rounded-xl bg-[#9FE823] text-[#090A0C] text-xs font-bold text-left"
                    >
                      ▶ Workout A
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/workouts?start=workout-b')}
                      className="pressable py-2 px-3 rounded-xl bg-[#1E2229] text-white text-xs font-semibold text-left"
                    >
                      ▶ Workout B
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/recovery')}
                      className="pressable py-2 px-3 rounded-xl bg-[#060709] text-[#D1D5DB] text-xs font-medium text-left"
                    >
                      Recovery Check-In
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/calendar')}
                      className="pressable py-2 px-3 rounded-xl bg-[#060709] text-[#D1D5DB] text-xs font-medium text-left"
                    >
                      Calendar Plan
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Primary Floating Pill Bar */}
            <nav
              aria-label="Mobile floating navigation"
              className={`flex items-center justify-between px-2 transition-all duration-200 ${
                pillCompact && barMode === 'nav' ? 'py-1.5' : 'py-2'
              }`}
            >
              {MOBILE_NAV.map((item) => {
                const Icon = item.icon;
                const isTrain = item.to === '/workouts';
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onPointerDown={isTrain ? startLongPress : undefined}
                    onPointerUp={isTrain ? cancelLongPress : undefined}
                    onPointerLeave={isTrain ? cancelLongPress : undefined}
                    className={({ isActive }) =>
                      `pressable relative flex-1 flex flex-col items-center justify-center rounded-2xl transition-colors ${
                        pillCompact && barMode === 'nav' ? 'min-h-[42px]' : 'min-h-[48px]'
                      } ${isActive ? 'text-[#9FE823]' : 'text-[#A5A5AA]'}`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <motion.span
                            layoutId="mobile-floating-pill"
                            transition={springs.snappy}
                            className="absolute inset-0.5 rounded-2xl bg-[#213600]/75 border border-[#9FE823]/35"
                          />
                        )}
                        <motion.span
                          animate={isActive && !reduced ? { scale: [1, 1.16, 1] } : { scale: 1 }}
                          transition={springs.bouncy}
                          className="relative z-10"
                        >
                          <Icon className="w-[19px] h-[19px]" />
                        </motion.span>
                        {(!pillCompact || barMode !== 'nav') && (
                          <span className="relative z-10 text-[10px] font-medium mt-0.5 leading-none">
                            {item.label}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}

              {/* Thumb Search / Bar-Becomes-Menu Trigger (#2 & #8) */}
              <button
                type="button"
                aria-label={barMode === 'nav' ? 'Open thumb search and quick menu' : 'Close search bar'}
                onClick={() => setBarMode((m) => (m === 'nav' ? 'search' : 'nav'))}
                className={`pressable shrink-0 ml-1 w-11 h-11 rounded-2xl flex items-center justify-center border ${
                  barMode !== 'nav'
                    ? 'bg-[#9FE823] border-[#9FE823] text-[#090A0C]'
                    : 'bg-[#16191E] border-[#262930] text-white'
                }`}
              >
                <BlurIconSwap stateKey={barMode === 'nav' ? 'search' : 'close'}>
                  {barMode === 'nav' ? (
                    <Search className="w-4 h-4" />
                  ) : (
                    <X className="w-4 h-4" />
                  )}
                </BlurIconSwap>
              </button>
            </nav>
          </motion.div>
        </div>
      </div>
    </div>
  );
};
