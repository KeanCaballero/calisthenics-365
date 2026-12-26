import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, ChevronDown } from 'lucide-react';
import { motionTokens, springs } from '../lib/motionTokens';

/**
 * 1) Toggle Squash — tactile iOS/spring squash switch (Image 4 #1)
 */
export const SquashToggle: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
}> = ({ checked, onChange, label, description }) => {
  const [pressed, setPressed] = useState(false);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      onClick={() => onChange(!checked)}
      className="pressable w-full flex items-center justify-between gap-3 rounded-xl bg-[#060709] border border-[#262930] hover:border-[#4A4E57] px-3.5 py-2.5 text-left min-h-[46px]"
    >
      <div className="min-w-0">
        <span className="text-xs font-semibold text-white block">{label}</span>
        {description && (
          <span className="text-[11px] text-[#A5A5AA] block mt-0.5">{description}</span>
        )}
      </div>

      <span
        className={`relative inline-flex items-center shrink-0 w-12 h-7 rounded-full p-1 transition-colors duration-200 ${
          checked ? 'bg-[#9FE823]' : 'bg-[#262B33]'
        }`}
      >
        <motion.span
          layout
          transition={springs.bouncy}
          animate={{
            width: pressed ? 24 : 20,
            x: checked ? (pressed ? 16 : 20) : 0,
          }}
          className={`h-5 rounded-full shadow-sm ${
            checked ? 'bg-[#090A0C]' : 'bg-[#E5E7EB]'
          }`}
        />
      </span>
    </button>
  );
};

/**
 * 2) Hold to Confirm — clip-path inset fill bar for destructive/critical actions (Image 4 #2 & emil-design-eng)
 */
export const HoldToConfirmButton: React.FC<{
  label: string;
  holdingLabel?: string;
  holdMs?: number;
  onConfirm: () => void;
  tone?: 'rose' | 'lime';
  className?: string;
}> = ({
  label,
  holdingLabel = 'Hold to confirm...',
  holdMs = 1100,
  onConfirm,
  tone = 'rose',
  className = '',
}) => {
  const [holding, setHolding] = useState(false);
  const timerRef = useRef<number | null>(null);

  const startHold = () => {
    setHolding(true);
    timerRef.current = window.setTimeout(() => {
      setHolding(false);
      onConfirm();
    }, holdMs);
  };

  const cancelHold = () => {
    setHolding(false);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => cancelHold, []);

  const baseStyle =
    tone === 'rose'
      ? 'bg-rose-500/12 border-rose-500/30 text-rose-300'
      : 'bg-[#213600]/80 border-[#9FE823]/40 text-[#D4FF94]';
  const fillStyle =
    tone === 'rose' ? 'bg-rose-500 text-white' : 'bg-[#9FE823] text-[#090A0C]';

  return (
    <button
      type="button"
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onConfirm();
        }
      }}
      className={`pressable relative overflow-hidden select-none min-h-[44px] px-4 py-2 rounded-xl border text-sm font-semibold ${baseStyle} ${className}`}
    >
      <span className="relative z-10">{holding ? holdingLabel : label}</span>
      <span
        aria-hidden="true"
        style={{
          clipPath: holding ? 'inset(0 0% 0 0)' : 'inset(0 100% 0 0)',
          transition: holding
            ? `clip-path ${holdMs}ms linear`
            : 'clip-path 180ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className={`absolute inset-0 flex items-center justify-center font-semibold ${fillStyle}`}
      >
        {holdingLabel}
      </span>
    </button>
  );
};

/**
 * 3) Number Pop-In — animated numeric flip/pop on value change (Image 3 #2)
 */
export const NumberPop: React.FC<{ value: number | string; className?: string }> = ({
  value,
  className = '',
}) => {
  const reduced = useReducedMotion();
  return (
    <span className={`inline-flex overflow-hidden relative ${className}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={String(value)}
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.88 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.88 }}
          transition={springs.snappy}
          className="inline-block tabular-nums"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
};

/**
 * 4) Crossfade Icons with Blur (Image 2 #3 & Image 3 #6 & emil-design-eng)
 */
export const BlurIconSwap: React.FC<{
  stateKey: string;
  children: React.ReactNode;
}> = ({ stateKey, children }) => {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={stateKey}
        initial={
          reduced
            ? { opacity: 0 }
            : { opacity: 0, scale: 0.78, filter: 'blur(3px)' }
        }
        animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
        exit={
          reduced
            ? { opacity: 0 }
            : { opacity: 0, scale: 0.78, filter: 'blur(3px)' }
        }
        transition={{ duration: motionTokens.duration.fast, ease: motionTokens.easing.smooth }}
        className="inline-flex items-center justify-center"
      >
        {children}
      </motion.span>
    </AnimatePresence>
  );
};

/**
 * 5) Pulse to Confirm wrapper (Image 2 #1) — emits an expanding lime confirmation ring when `active` flips true.
 */
export const PulseConfirmButton: React.FC<{
  active: boolean;
  onClick: () => void;
  ariaLabel: string;
  className?: string;
  children: React.ReactNode;
}> = ({ active, onClick, ariaLabel, className = '', children }) => {
  const reduced = useReducedMotion();
  const [pulseKey, setPulseKey] = useState(0);

  const handleClick = () => {
    if (!active) setPulseKey((k) => k + 1);
    onClick();
  };

  return (
    <motion.button
      type="button"
      whileTap={reduced ? undefined : { scale: motionTokens.scale.press }}
      transition={springs.snappy}
      onClick={handleClick}
      aria-label={ariaLabel}
      className={`relative cursor-pointer ${className}`}
    >
      <AnimatePresence>
        {active && pulseKey > 0 && !reduced && (
          <motion.span
            key={pulseKey}
            aria-hidden="true"
            initial={{ scale: 0.9, opacity: 0.75 }}
            animate={{ scale: 1.55, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.48, ease: motionTokens.easing.smooth }}
            className="pointer-events-none absolute inset-0 rounded-xl border-2 border-[#9FE823]"
          />
        )}
      </AnimatePresence>
      {children}
    </motion.button>
  );
};

/**
 * 6) Origin-Aware Morphing Effort / Option Menu (Image 3 #16 & Image 4 #7)
 * Replaces ugly OS-misaligned native <select> with a clean origin-aware popover!
 */
export const OriginMenuSelect: React.FC<{
  value: string;
  options: { value: string; label: string; tone?: string }[];
  onChange: (value: string) => void;
  ariaLabel: string;
  menuWidthClass?: string;
}> = ({ value, options, onChange, ariaLabel, menuWidthClass = 'w-36' }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const current = options.find((o) => o.value === value) ?? options[0];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((o) => !o)}
        className="pressable h-11 min-w-[112px] rounded-xl bg-[#121418] hover:bg-[#1E2229] border border-[#262930] px-3 text-xs font-medium text-white flex items-center justify-between gap-2"
      >
        <span className="truncate">{current?.label}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 text-[#A5A5AA] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="listbox"
            initial={
              reduced
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.92, y: -4 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              reduced
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.94, y: -4 }
            }
            transition={springs.snappy}
            style={{ transformOrigin: 'top right' }}
            className={`absolute right-0 mt-1.5 z-40 ${menuWidthClass} rounded-xl bg-[#121418] border border-[#262930] shadow-2xl p-1 space-y-0.5`}
          >
            {options.map((opt) => {
              const selected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`pressable w-full px-2.5 py-2 rounded-lg text-xs text-left flex items-center justify-between gap-2 ${
                    selected
                      ? 'bg-[#213600]/80 text-[#D4FF94] font-semibold'
                      : 'text-[#D1D5DB] hover:bg-[#1E2229]'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {selected && <Check className="w-3.5 h-3.5 shrink-0 text-[#9FE823]" />}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

/**
 * 7) Animated SVG Checkbox Check (Image 3 #20)
 */
export const AnimatedCheckbox: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  tone?: 'lime' | 'rose';
}> = ({ checked, onChange, label, tone = 'lime' }) => {
  const reduced = useReducedMotion();
  const accentBox =
    tone === 'rose'
      ? checked
        ? 'bg-rose-500 border-rose-500'
        : 'bg-[#060709] border-[#262930]'
      : checked
        ? 'bg-[#9FE823] border-[#9FE823]'
        : 'bg-[#060709] border-[#262930]';

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="pressable w-full flex items-center gap-3 text-left min-h-[40px] py-1"
    >
      <span
        className={`w-5 h-5 shrink-0 rounded-md border flex items-center justify-center transition-colors duration-150 ${accentBox}`}
      >
        <svg viewBox="0 0 16 16" className="w-3.5 h-3.5" fill="none">
          <motion.path
            d="M3.5 8.5L6.5 11.5L12.5 4.5"
            stroke={tone === 'rose' ? '#FFFFFF' : '#0E1013'}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={false}
            animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
            transition={{ duration: reduced ? 0.05 : 0.2, ease: motionTokens.easing.smooth }}
          />
        </svg>
      </span>
      <span className={`text-xs ${tone === 'rose' ? 'text-rose-300' : 'text-[#D1D5DB]'}`}>
        {label}
      </span>
    </button>
  );
};

/**
 * 8) Error Shake Wrapper (Image 3 #10)
 */
export const ErrorShake: React.FC<{
  error: string | null;
  className?: string;
}> = ({ error, className = '' }) => {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence>
      {error && (
        <motion.p
          key={error}
          role="alert"
          initial={{ opacity: 0, x: 0 }}
          animate={
            reduced
              ? { opacity: 1 }
              : { opacity: 1, x: [0, -6, 6, -4, 4, 0] }
          }
          exit={{ opacity: 0 }}
          transition={{ duration: 0.32 }}
          className={`text-xs text-rose-400 font-medium ${className}`}
        >
          {error}
        </motion.p>
      )}
    </AnimatePresence>
  );
};
