import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';

interface MagneticActionProps {
  children: React.ReactNode;
  className?: string;
  to?: string;
  href?: string;
  onClick?: () => void;
  strength?: number;
  ariaLabel?: string;
}

/**
 * Magnetic CTA button/link using gsap.quickTo() (gsap-performance + ui-ux-pro-max).
 * Automatically disables magnetic pull on touch devices and prefers-reduced-motion.
 */
export const MagneticAction: React.FC<MagneticActionProps> = ({
  children,
  className = '',
  to,
  href,
  onClick,
  strength = 0.24,
  ariaLabel,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;

    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!canHover || reduced) return;

    const xTo = gsap.quickTo(el, 'x', { duration: 0.42, ease: 'power3.out' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.42, ease: 'power3.out' });

    const onMove = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const dx = (e.clientX - rect.left - rect.width / 2) * strength;
      const dy = (e.clientY - rect.top - rect.height / 2) * strength;
      xTo(dx);
      yTo(dy);
    };

    const onLeave = () => {
      xTo(0);
      yTo(0);
    };

    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);

    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      gsap.set(el, { x: 0, y: 0 });
    };
  }, [strength]);

  const sharedClasses = `pressable inline-flex items-center justify-center gap-2 ${className}`;

  return (
    <div ref={wrapRef} className="inline-block will-change-transform">
      {to ? (
        <Link to={to} aria-label={ariaLabel} className={sharedClasses}>
          {children}
        </Link>
      ) : href ? (
        <a href={href} aria-label={ariaLabel} className={sharedClasses}>
          {children}
        </a>
      ) : (
        <button type="button" onClick={onClick} aria-label={ariaLabel} className={sharedClasses}>
          {children}
        </button>
      )}
    </div>
  );
};
