import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useScroll } from 'motion/react';
import { Activity, ArrowRight, Menu, X } from 'lucide-react';
import { motionTokens, springs } from '../../lib/motionTokens';

interface LandingNavProps {
  isSignedIn: boolean;
}

const NAV_LINKS = [
  { href: '#journey', label: 'The Journey' },
  { href: '#phases', label: 'Training Phases' },
  { href: '#training', label: 'Workouts' },
  { href: '#progress', label: 'Progress' },
  { href: '#fuel', label: 'Fuel' },
  { href: '#showcase', label: 'App Preview' },
];

export const LandingNav: React.FC<LandingNavProps> = ({ isSignedIn }) => {
  const { scrollYProgress } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-colors duration-300 ${
        scrolled || mobileOpen
          ? 'bg-[#090A0C]/88 backdrop-blur-xl border-b border-white/[0.08]'
          : 'bg-gradient-to-b from-[#090A0C]/85 to-transparent border-b border-transparent'
      }`}
    >
      {/* Top GPU scroll progress rail in electric lime (#9FE823) */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: scrollYProgress }}
        className="h-[2px] w-full bg-gradient-to-r from-[#84CC16] via-[#9FE823] to-[#C4F970] origin-left"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Brand matching Calisthenics 365 identity */}
        <a
          href="#hero"
          className="flex items-center gap-2.5 shrink-0 group focus-visible:rounded-lg"
          aria-label="Calisthenics 365 home"
        >
          <span className="w-9 h-9 shrink-0 rounded-full bg-[#1C2115] border border-[#9FE823]/45 flex items-center justify-center shadow-[0_0_20px_-4px_rgba(159,232,35,0.55)] transition-transform duration-150 group-hover:scale-105">
            <Activity className="w-4 h-4 text-[#9FE823]" />
          </span>
          <div className="leading-none">
            <span className="font-ko-display font-extrabold text-base sm:text-lg tracking-tight text-white whitespace-nowrap block">
              CALISTHENICS <span className="text-[#9FE823]">365</span>
            </span>
            <span className="hidden xl:block text-[10px] text-[#A5A5AA] mt-0.5">
              Personal Bodyweight Progression
            </span>
          </div>
        </a>

        {/* Desktop Links */}
        <nav aria-label="Landing page sections" className="hidden lg:flex items-center gap-1">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="px-3 py-2 rounded-full text-sm font-medium whitespace-nowrap text-[#A5A5AA] hover:text-white hover:bg-white/[0.05] transition-colors duration-150"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {isSignedIn ? (
            <Link
              to="/"
              className="pressable btn-electric-lime min-h-[40px] whitespace-nowrap inline-flex items-center gap-1.5 rounded-full font-bold text-sm px-5"
            >
              Open Dashboard
              <ArrowRight className="w-4 h-4 shrink-0" />
            </Link>
          ) : (
            <>
              <Link
                to="/auth?mode=signin"
                className="pressable hidden sm:inline-flex min-h-[40px] whitespace-nowrap items-center justify-center rounded-full bg-[#16191E]/90 hover:bg-[#1E2229] border border-[#262930] text-white font-semibold text-sm px-4 transition-colors duration-150"
              >
                Sign In
              </Link>
              <Link
                to="/auth?mode=signup"
                className="pressable btn-electric-lime min-h-[40px] whitespace-nowrap inline-flex items-center justify-center rounded-full font-bold text-sm px-5"
              >
                Start Free
              </Link>
            </>
          )}

          {/* Mobile / Tablet Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="pressable lg:hidden min-w-[44px] min-h-[44px] shrink-0 rounded-full bg-[#16191E] border border-[#262930] flex items-center justify-center text-white"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            key="mobile-nav-drawer"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, y: -motionTokens.distance.sm }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -motionTokens.distance.sm }}
            transition={springs.snappy}
            className="lg:hidden border-t border-white/[0.08] bg-[#090A0C]/96 backdrop-blur-2xl px-4 py-4 space-y-1"
          >
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="block min-h-[44px] px-4 py-2.5 rounded-xl text-base font-medium text-white/90 hover:bg-white/[0.06] transition-colors"
              >
                {item.label}
              </a>
            ))}
            {!isSignedIn && (
              <div className="pt-3 mt-2 border-t border-white/[0.08] flex gap-2">
                <Link
                  to="/auth?mode=signin"
                  onClick={() => setMobileOpen(false)}
                  className="pressable flex-1 min-h-[44px] inline-flex items-center justify-center rounded-full bg-[#16191E] border border-[#262930] text-sm font-semibold text-white"
                >
                  Sign In
                </Link>
                <Link
                  to="/auth?mode=signup"
                  onClick={() => setMobileOpen(false)}
                  className="pressable btn-electric-lime flex-1 min-h-[44px] inline-flex items-center justify-center rounded-full text-sm font-bold"
                >
                  Start Free
                </Link>
              </div>
            )}
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
};
