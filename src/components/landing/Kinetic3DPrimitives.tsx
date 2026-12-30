import React, { useEffect, useRef } from 'react';
import { animate, createDrawable, createScope, stagger } from 'animejs';

/**
 * Anime.js v5 kinetic SVG underline accent using createDrawable + createScope.
 * Draws a crisp electric-lime energy stroke beneath the hero highlight line,
 * with automatic scope.revert() teardown and reduced-motion bypass.
 */
export const KineticHeroUnderline: React.FC<{ className?: string }> = ({ className = '' }) => {
  const wrapRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const scope = createScope({ root: el }).add(() => {
      const paths = el.querySelectorAll<SVGPathElement>('.kinetic-stroke-path');
      if (paths.length === 0) return;

      animate(createDrawable(paths), {
        draw: ['0 0', '0 1'],
        duration: 950,
        delay: stagger(140, { start: 380 }),
        ease: 'outExpo',
      });
    });

    return () => scope.revert();
  }, []);

  return (
    <span ref={wrapRef} aria-hidden="true" className={`block mt-1.5 ${className}`}>
      <svg
        viewBox="0 0 360 14"
        fill="none"
        className="w-full max-w-[340px] h-3 overflow-visible"
        preserveAspectRatio="none"
      >
        <path
          className="kinetic-stroke-path"
          d="M2 10.5C84 3.2 212 1.8 358 7.5"
          stroke="#9FE823"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          className="kinetic-stroke-path"
          d="M26 12.8C122 8.2 238 7.8 332 10.5"
          stroke="#D4FF94"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />
      </svg>
    </span>
  );
};

/**
 * Interactive 3D perspective tilt primitive powered by Anime.js v5.
 * Applies GPU-composited rotateX/rotateY + subtle electric-lime spotlight
 * on fine-pointer desktop devices; cleanly disabled on touch & reduced-motion.
 */
export const Tilt3DCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
}> = ({ children, className = '', maxTilt = 7 }) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const glareRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (reduced || !finePointer) return;

    const onMove = (e: PointerEvent) => {
      const rect = card.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const rotateY = (px - 0.5) * (maxTilt * 2);
      const rotateX = (0.5 - py) * (maxTilt * 2);

      animate(card, {
        rotateX,
        rotateY,
        duration: 220,
        ease: 'outQuad',
      });

      if (glareRef.current) {
        glareRef.current.style.opacity = '1';
        glareRef.current.style.background = `radial-gradient(240px circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(159, 232, 35, 0.16), transparent 70%)`;
      }
    };

    const onLeave = () => {
      animate(card, {
        rotateX: 0,
        rotateY: 0,
        duration: 420,
        ease: 'outExpo',
      });
      if (glareRef.current) {
        glareRef.current.style.opacity = '0';
      }
    };

    card.addEventListener('pointermove', onMove);
    card.addEventListener('pointerleave', onLeave);

    return () => {
      card.removeEventListener('pointermove', onMove);
      card.removeEventListener('pointerleave', onLeave);
    };
  }, [maxTilt]);

  return (
    <div style={{ perspective: '950px' }} className="relative">
      <div
        ref={cardRef}
        style={{ transformStyle: 'preserve-3d' }}
        className={`relative will-change-transform ${className}`}
      >
        <div
          ref={glareRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 transition-opacity duration-300 z-20"
        />
        {children}
      </div>
    </div>
  );
};
