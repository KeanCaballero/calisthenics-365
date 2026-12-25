import React, { useEffect, useState } from 'react';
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
  Play,
  Settings,
  TrendingUp,
  Utensils,
  WifiOff,
  X,
} from 'lucide-react';
import { useProfile, useScheduleOverrides } from '../hooks/useAppData';
import { motionTokens, springs } from '../lib/motionTokens';
import { getScheduledTemplateForDate } from '../services/metrics';
import { getLocalDateString } from '../utils/dates';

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

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const reduced = useReducedMotion();
  const profile = useProfile();
  const overrides = useScheduleOverrides();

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

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  const todayStr = getLocalDateString();
  const todayTemplate = profile
    ? getScheduledTemplateForDate(todayStr, profile, overrides)
    : null;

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
    if (res.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const handleDismissInstall = () => {
    setInstallDismissed(true);
    try {
      window.localStorage.setItem('cali365_pwa_dismissed', '1');
    } catch {
      // ignore
    }
  };

  return (
    <div className="min-h-screen flex bg-[#0E1013] text-[#F3F4F6]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#12151A] border-r border-[#212630]">
        <div className="px-5 pt-6 pb-5 border-b border-[#212630]">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#1A1E25] border border-[#2B3240] flex items-center justify-center shadow-inner">
              <Activity className="w-5 h-5 text-[#A3E635]" />
            </div>
            <div>
              <span className="font-display font-bold text-xl uppercase tracking-wider block leading-none">
                Calisthenics 365
              </span>
              <span className="text-[11px] text-[#9CA3AF] block mt-1">
                Your Body. Your Journey.
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleQuickStart}
            className="pressable mt-4 w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#0E1013] font-semibold text-sm py-2.5 px-3 shadow-[0_6px_20px_-8px_rgba(163,230,53,0.55)]"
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
                      ? 'text-[#BEF264]'
                      : 'text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191D24]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="desktop-nav-pill"
                        transition={springs.snappy}
                        className="absolute inset-0 rounded-xl bg-[#A3E635]/12 border border-[#A3E635]/25"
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

        <div className="p-4 border-t border-[#212630] space-y-2.5">
          {!isOnline && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-3 py-2 flex items-center gap-2 text-xs text-amber-300">
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>Offline mode · Saved locally</span>
            </div>
          )}
          {profile && (
            <div className="surface-inset rounded-xl px-3.5 py-2.5">
              <p className="text-xs font-semibold text-[#F3F4F6]">{profile.name}</p>
              <p className="text-[11px] text-[#9CA3AF] mt-0.5">
                {profile.experience} · {profile.trainingLocation} · Local-First
              </p>
            </div>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 bg-[#0E1013]/92 backdrop-blur-md border-b border-[#212630] px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#1A1E25] border border-[#2B3240] flex items-center justify-center">
              <Activity className="w-4 h-4 text-[#A3E635]" />
            </div>
            <span className="font-display font-bold text-lg uppercase tracking-wider leading-none">
              Calisthenics 365
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {!isOnline && (
              <span
                className="p-2 rounded-lg bg-amber-500/12 text-amber-300"
                title="Offline mode"
              >
                <WifiOff className="w-3.5 h-3.5" />
              </span>
            )}
            {[
              { to: '/program', label: 'Program' },
              { to: '/recovery', label: 'Recovery' },
              { to: '/calendar', label: 'Plan' },
            ].map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `pressable px-2.5 py-2 rounded-lg text-xs font-medium ${
                    isActive
                      ? 'bg-[#A3E635]/15 text-[#BEF264] border border-[#A3E635]/30'
                      : 'text-[#9CA3AF] bg-[#15181D] border border-[#242934]'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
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
              <div className="rounded-2xl bg-[#161B17] border border-[#A3E635]/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Download className="w-4 h-4 text-[#A3E635] shrink-0" />
                  <p className="text-xs text-[#E5E7EB]">
                    <strong>Install Calisthenics 365</strong> for full-screen offline workouts on your device.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleInstallPwa}
                    className="pressable px-3.5 py-1.5 rounded-lg bg-[#A3E635] text-[#0E1013] font-semibold text-xs"
                  >
                    Install App
                  </button>
                  <button
                    type="button"
                    onClick={handleDismissInstall}
                    aria-label="Dismiss install prompt"
                    className="pressable p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#F3F4F6]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Page Container with Smooth Route Transition */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={
                reduced
                  ? { opacity: 0 }
                  : { opacity: 0, y: motionTokens.distance.xs }
              }
              animate={{ opacity: 1, y: 0 }}
              exit={
                reduced
                  ? { opacity: 0 }
                  : { opacity: 0, y: -motionTokens.distance.xs }
              }
              transition={{
                duration: reduced
                  ? motionTokens.duration.instant
                  : motionTokens.duration.fast,
                ease: motionTokens.easing.smooth,
              }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#12151A]/95 backdrop-blur-md border-t border-[#212630] safe-bottom"
      >
        <div className="grid grid-cols-5 max-w-lg mx-auto px-1.5 pt-1.5">
          {MOBILE_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `pressable relative flex flex-col items-center justify-center gap-1 min-h-[48px] rounded-xl text-[11px] font-medium ${
                    isActive ? 'text-[#A3E635]' : 'text-[#9CA3AF]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="mobile-nav-indicator"
                        transition={springs.snappy}
                        className="absolute top-0.5 w-8 h-0.5 rounded-full bg-[#A3E635]"
                      />
                    )}
                    <Icon className="w-5 h-5" />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
