import React, { useEffect, useRef } from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react';
import { AlertTriangle, RotateCcw, X } from 'lucide-react';
import { motionTokens, springs } from '../lib/motionTokens';

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`surface-card rounded-2xl p-5 ${className}`}>{children}</div>
);

export const SectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}> = ({ title, subtitle, action }) => (
  <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
    <div>
      <h1 className="text-3xl sm:text-4xl font-display font-extrabold tracking-tight text-white leading-tight">
        {title}
      </h1>
      {subtitle && (
        <p className="text-sm text-[#A5A5AA] mt-2 max-w-2xl leading-relaxed">
          {subtitle}
        </p>
      )}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: 'lime' | 'neutral' | 'amber' | 'rose' | 'sky';
  className?: string;
}> = ({ children, tone = 'neutral', className = '' }) => {
  const styles: Record<string, string> = {
    lime: 'bg-[#213600]/80 text-[#D4FF94] border-[#9FE823]/40',
    neutral: 'bg-[#16191E] text-[#D1D5DB] border-[#262930]',
    amber: 'bg-amber-500/12 text-amber-300 border-amber-500/25',
    rose: 'bg-rose-500/12 text-rose-300 border-rose-500/25',
    sky: 'bg-[#1C2115] text-[#C4F970] border-[#9FE823]/25',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold border ${styles[tone]} ${className}`}
    >
      {children}
    </span>
  );
};

export const StatTile: React.FC<{
  label: string;
  value: string | number;
  sublabel?: string;
  accent?: boolean;
}> = ({ label, value, sublabel, accent = false }) => (
  <div className="surface-inset rounded-xl p-4 h-full">
    <p className="text-xs font-medium text-[#A5A5AA]">{label}</p>
    <p
      className={`text-2xl sm:text-3xl font-extrabold font-display tabular-nums leading-tight mt-1 ${
        accent ? 'text-[#9FE823]' : 'text-white'
      }`}
    >
      {value}
    </p>
    {sublabel && <p className="text-[11px] text-[#71717A] mt-1">{sublabel}</p>}
  </div>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="rounded-xl border border-dashed border-[#262930] bg-[#060709]/80 px-6 py-9 text-center flex flex-col items-center">
    <div className="w-11 h-11 rounded-xl bg-[#16191E] border border-[#262930] flex items-center justify-center text-[#A5A5AA] mb-3">
      {icon}
    </div>
    <h3 className="text-sm font-semibold text-white">{title}</h3>
    <p className="text-xs text-[#A5A5AA] mt-1 max-w-sm leading-relaxed">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

/**
 * Animated SVG stroke progress ring (motion-advanced pattern).
 */
export const ProgressRing: React.FC<{
  percent: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  label: string;
  valueText: string;
  subText?: string;
}> = ({
  percent,
  size = 112,
  strokeWidth = 8,
  color = '#9FE823',
  trackColor = '#1E2229',
  label,
  valueText,
  subText,
}) => {
  const reduced = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={`${label}: ${valueText}`}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={trackColor}
            strokeWidth={strokeWidth}
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={false}
            animate={{ strokeDashoffset: targetOffset }}
            transition={
              reduced
                ? { duration: motionTokens.duration.instant }
                : { duration: motionTokens.duration.slow, ease: motionTokens.easing.smooth }
            }
            style={{ rotate: -90, transformOrigin: 'center' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
          <span className="font-display text-2xl font-bold tabular-nums text-[#F3F4F6] leading-none">
            {valueText}
          </span>
          {subText && (
            <span className="text-[10px] text-[#9CA3AF] mt-1 leading-none">{subText}</span>
          )}
        </div>
      </div>
      <span className="text-xs font-medium text-[#9CA3AF] mt-2">{label}</span>
    </div>
  );
};

/**
 * Animated number counter roll-up (motion-advanced).
 */
export const AnimatedCounter: React.FC<{
  to: number;
  suffix?: string;
  className?: string;
}> = ({ to, suffix = '', className = '' }) => {
  const nodeRef = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!nodeRef.current) return;
    if (reduced) {
      nodeRef.current.textContent = `${Math.round(to)}${suffix}`;
      return;
    }
    const controls = animate(0, to, {
      duration: motionTokens.duration.slow,
      ease: motionTokens.easing.smooth,
      onUpdate: (v) => {
        if (nodeRef.current) {
          nodeRef.current.textContent = `${Math.round(v)}${suffix}`;
        }
      },
    });
    return () => controls.stop();
  }, [to, suffix, reduced]);

  return (
    <span ref={nodeRef} className={`tabular-nums ${className}`}>
      {Math.round(to)}
      {suffix}
    </span>
  );
};

/**
 * Animated SVG Checkmark draw-on for workout completion summary.
 */
export const AnimatedCheckmark: React.FC<{ size?: number }> = ({ size = 48 }) => {
  const reduced = useReducedMotion();
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 52 52"
      fill="none"
      aria-hidden="true"
    >
      <motion.circle
        cx="26"
        cy="26"
        r="23"
        stroke="#9FE823"
        strokeWidth="3"
        fill="rgba(159, 232, 35, 0.14)"
        initial={{ pathLength: reduced ? 1 : 0, opacity: reduced ? 1 : 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: motionTokens.duration.normal, ease: motionTokens.easing.smooth }}
      />
      <motion.path
        d="M16 26.5L23 33.5L36.5 19"
        stroke="#9FE823"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: reduced ? 1 : 0 }}
        animate={{ pathLength: 1 }}
        transition={{
          duration: motionTokens.duration.normal,
          delay: reduced ? 0 : 0.18,
          ease: motionTokens.easing.smooth,
        }}
      />
    </svg>
  );
};

/**
 * Accessible Modal with Escape-key close, body scroll lock, focus restoration,
 * and mobile drag-to-dismiss bottom sheet feel (motion-patterns Rule 6 & motion-advanced).
 */
export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}> = ({ open, onClose, title, subtitle, children, maxWidthClass = 'max-w-xl' }) => {
  const reduced = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const dragY = useMotionValue(0);
  const backdropOpacity = useTransform(dragY, [0, 220], [1, 0.3]);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    // Focus modal dialog cleanly
    window.requestAnimationFrame(() => {
      dialogRef.current?.focus();
    });

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            key="modal-backdrop"
            style={{ opacity: backdropOpacity }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: motionTokens.duration.fast }}
            onClick={onClose}
            className="fixed inset-0 bg-black/75 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          <motion.div
            key="modal-panel"
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            drag={reduced ? false : 'y'}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.35 }}
            style={{ y: dragY }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 450) {
                onClose();
              }
            }}
            initial={
              reduced
                ? { opacity: 0 }
                : { opacity: 0, scale: motionTokens.scale.press, y: motionTokens.distance.md }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              reduced
                ? { opacity: 0 }
                : { opacity: 0, scale: motionTokens.scale.subtle, y: motionTokens.distance.sm }
            }
            transition={
              reduced
                ? { duration: motionTokens.duration.instant }
                : springs.gentle
            }
            className={`relative z-10 w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#121418] border border-[#262930] p-5 sm:p-6 shadow-2xl focus:outline-none`}
          >
            {/* Mobile grab handle */}
            <div className="sm:hidden w-10 h-1 rounded-full bg-[#373E4D] mx-auto mb-4" />

            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h2 className="text-xl font-display font-bold tracking-tight text-white">
                  {title}
                </h2>
                {subtitle && <p className="text-xs text-[#A5A5AA] mt-0.5">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className="pressable min-w-[44px] min-h-[44px] -mr-2 -mt-2 rounded-xl flex items-center justify-center text-[#A5A5AA] hover:text-white hover:bg-[#1E2229]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export const PageSkeleton: React.FC = () => (
  <div className="space-y-5 animate-pulse" aria-label="Loading page">
    <div className="h-9 w-56 rounded-xl bg-[#16191E]" />
    <div className="grid lg:grid-cols-12 gap-5">
      <div className="lg:col-span-7 h-56 rounded-2xl bg-[#121418] border border-[#262930]" />
      <div className="lg:col-span-5 h-56 rounded-2xl bg-[#121418] border border-[#262930]" />
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-24 rounded-xl bg-[#121418] border border-[#262930]" />
      ))}
    </div>
  </div>
);

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Unexpected rendering error.' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Calisthenics 365 ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#090A0C] p-6">
          <div className="max-w-md w-full surface-card rounded-2xl p-6 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-500/12 border border-rose-500/25 flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-display font-bold text-white">
                Something Went Wrong
              </h1>
              <p className="text-xs text-[#A5A5AA] mt-1">
                Your local IndexedDB data is safe. Reload to recover cleanly.
              </p>
              <p className="text-[11px] font-mono text-rose-300/80 mt-2 break-words">
                {this.state.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="pressable btn-electric-lime inline-flex items-center justify-center gap-2 rounded-full text-sm px-5 py-3"
            >
              <RotateCcw className="w-4 h-4" /> Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
