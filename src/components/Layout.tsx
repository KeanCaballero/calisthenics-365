import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  Calendar,
  Compass,
  Dumbbell,
  HeartPulse,
  Home,
  Play,
  Settings,
  TrendingUp,
  Utensils,
} from 'lucide-react';
import { useProfile, useScheduleOverrides } from '../hooks/useAppData';
import { getScheduledTemplateForDate } from '../services/metrics';
import { getLocalDateString } from '../utils/dates';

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
  const profile = useProfile();
  const overrides = useScheduleOverrides();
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

  return (
    <div className="min-h-screen flex bg-[#111214] text-[#F3F4F6]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#14161A] border-r border-[#232730]">
        <div className="px-5 pt-6 pb-5 border-b border-[#232730]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#1D2129] border border-[#2D3340] flex items-center justify-center">
              <Activity className="w-5 h-5 text-[#A3E635]" />
            </div>
            <div>
              <span className="font-display font-bold text-base tracking-tight block leading-none">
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
            className="pressable mt-4 w-full flex items-center justify-center gap-2 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#111214] font-semibold text-sm py-2.5 px-3"
          >
            <Play className="w-4 h-4 fill-current" />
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
                  `pressable flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                    isActive
                      ? 'bg-[#A3E635]/12 text-[#BEF264] border border-[#A3E635]/20'
                      : 'text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#1C1F26] border border-transparent'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {profile && (
          <div className="p-4 border-t border-[#232730]">
            <div className="rounded-xl bg-[#181B20] border border-[#262A34] px-3.5 py-2.5">
              <p className="text-xs font-semibold text-[#F3F4F6]">{profile.name}</p>
              <p className="text-[11px] text-[#9CA3AF] mt-0.5">
                {profile.experience} · {profile.trainingLocation} · Local-First
              </p>
            </div>
          </div>
        )}
      </aside>

      {/* Mobile Top Bar */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="lg:hidden sticky top-0 z-30 bg-[#111214]/95 backdrop-blur border-b border-[#232730] px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#1C1F26] border border-[#2C313D] flex items-center justify-center">
              <Activity className="w-4 h-4 text-[#A3E635]" />
            </div>
            <span className="font-display font-bold text-sm tracking-tight">
              Calisthenics 365
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <NavLink
              to="/program"
              className={({ isActive }) =>
                `px-2.5 py-1.5 rounded-lg text-xs font-medium ${
                  isActive ? 'bg-[#A3E635]/15 text-[#BEF264]' : 'text-[#9CA3AF] bg-[#181A1E]'
                }`
              }
            >
              Program
            </NavLink>
            <NavLink
              to="/recovery"
              className={({ isActive }) =>
                `px-2.5 py-1.5 rounded-lg text-xs font-medium ${
                  isActive ? 'bg-[#A3E635]/15 text-[#BEF264]' : 'text-[#9CA3AF] bg-[#181A1E]'
                }`
              }
            >
              Recovery
            </NavLink>
            <NavLink
              to="/calendar"
              className={({ isActive }) =>
                `px-2.5 py-1.5 rounded-lg text-xs font-medium ${
                  isActive ? 'bg-[#A3E635]/15 text-[#BEF264]' : 'text-[#9CA3AF] bg-[#181A1E]'
                }`
              }
            >
              Plan
            </NavLink>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#14161A]/95 backdrop-blur border-t border-[#232730] safe-bottom"
      >
        <div className="grid grid-cols-5 max-w-lg mx-auto px-1 pt-1.5">
          {MOBILE_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `pressable flex flex-col items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium ${
                    isActive ? 'text-[#A3E635]' : 'text-[#9CA3AF]'
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
