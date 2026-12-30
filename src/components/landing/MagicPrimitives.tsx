import React, { useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'motion/react';

/**
 * Magic UI-style rotating electric-lime conic light beam for elevated glass cards.
 * Uses pure CSS keyframes with reduced-motion bypass so it adds zero JS frame overhead.
 */
export const BorderBeam: React.FC<{
  className?: string;
  durationSec?: number;
}> = ({ className = '', durationSec = 7 }) => {
  return (
    <div
      aria-hidden="true"
      style={{ ['--beam-duration' as string]: `${durationSec}s` }}
      className={`ko-border-beam pointer-events-none absolute inset-0 rounded-[inherit] ${className}`}
    />
  );
};

/**
 * Magic UI-style spring-eased numeric counter triggered on viewport entry.
 * Renders final value immediately when prefers-reduced-motion is active.
 */
export const NumberTicker: React.FC<{
  value: number;
  suffix?: string;
  prefix?: string;
  durationMs?: number;
  className?: string;
}> = ({ value, suffix = '', prefix = '', durationMs = 1100, className = '' }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(reduced ? value : 0);

  useEffect(() => {
    if (!inView) return;
    if (reduced) {
      setDisplay(value);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min((now - start) / durationMs, 1);
      // Out-expo deceleration
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      setDisplay(Math.round(value * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [inView, reduced, value, durationMs]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {display.toLocaleString()}
      {suffix}
    </span>
  );
};

const MARQUEE_ITEMS = [
  { tag: '365D', label: 'Progressive Bodyweight Blueprint' },
  { tag: '0 EQUIP', label: 'No Gym or Pull-Up Bar Needed' },
  { tag: 'VOICE', label: 'Hands-Free Offline Audio Coach' },
  { tag: '4 PHASES', label: 'Foundation → Strength → Skill → Mastery' },
  { tag: 'ADAPTIVE', label: 'Easy to Max Real-Time Scaling' },
  { tag: 'PWA', label: '100% Offline-First Local Sync' },
] as const;

/**
 * Magic UI-style hover-pausable infinite ticker strip with obsidian edge masks.
 * Falls back to a clean wrapped strip when prefers-reduced-motion is enabled.
 */
export const KineticMarquee: React.FC = () => {
  return (
    <div
      aria-label="Calisthenics 365 highlights"
      className="relative w-full overflow-hidden border-y border-white/[0.07] bg-[#0B0D11]/90 py-3.5"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 sm:w-28 bg-gradient-to-r from-[#090A0C] to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 sm:w-28 bg-gradient-to-l from-[#090A0C] to-transparent"
      />

      <div className="ko-marquee-track flex w-max items-center gap-6 hover:[animation-play-state:paused]">
        {[0, 1].map((dup) => (
          <div
            key={dup}
            aria-hidden={dup === 1 ? 'true' : undefined}
            className="flex items-center gap-6 pr-6"
          >
            {MARQUEE_ITEMS.map((item) => (
              <div
                key={`${dup}-${item.tag}`}
                className="inline-flex items-center gap-2.5 rounded-full border border-white/[0.08] bg-white/[0.02] px-3.5 py-1.5"
              >
                <span className="font-ko-mono text-[10px] font-bold tracking-[0.12em] text-[#9FE823]">
                  {item.tag}
                </span>
                <span className="h-1 w-1 rounded-full bg-white/25" aria-hidden="true" />
                <span className="text-xs font-medium text-[#D1D5DB] whitespace-nowrap">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};
