import React, { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  phase: number;
}

/**
 * Whisper-light (<2.5 KB, zero WebGL overhead) atmospheric electric-lime (#9FE823)
 * particle canvas with smooth cursor parallax, ResizeObserver, offscreen & hidden-tab pause,
 * and automatic prefers-reduced-motion bypass.
 */
export const AmbientLimeParticles: React.FC<{ className?: string }> = ({ className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = Math.max(canvas.clientWidth, 1);
    let height = Math.max(canvas.clientHeight, 1);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = (w: number, h: number) => {
      width = Math.max(w, 1);
      height = Math.max(h, 1);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize(width, height);

    const count = width < 768 ? 22 : 46;
    const particles: Particle[] = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.1 + Math.random() * 2.1,
      vy: 10 + Math.random() * 22,
      vx: (Math.random() - 0.5) * 8,
      alpha: 0.22 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
    }));

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 18;
      pointer.ty = (e.clientY / window.innerHeight - 0.5) * 12;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let rafId: number | null = null;
    let lastTime = performance.now();
    let inView = true;

    const draw = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const t = now * 0.001;

      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;

      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.y -= p.vy * dt;
        p.x += (p.vx + Math.sin(t + p.phase) * 7) * dt;

        if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;

        const px = p.x + pointer.x * (p.r * 0.45);
        const py = p.y + pointer.y * (p.r * 0.45);
        const glowAlpha = p.alpha * (0.72 + Math.sin(t * 1.8 + p.phase) * 0.28);

        ctx.beginPath();
        ctx.arc(px, py, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(159, 232, 35, ${glowAlpha.toFixed(3)})`;
        ctx.shadowColor = 'rgba(159, 232, 35, 0.75)';
        ctx.shadowBlur = p.r * 4;
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(draw);
    };

    const start = () => {
      if (rafId !== null || !inView || document.visibilityState === 'hidden') return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(draw);
    };

    const stop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) resize(rect.width, rect.height);
    });
    ro.observe(canvas);

    const io = new IntersectionObserver(
      (entries) => {
        inView = Boolean(entries[0]?.isIntersecting);
        if (inView) start();
        else stop();
      },
      { threshold: 0.02 }
    );
    io.observe(canvas);

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') stop();
      else start();
    };
    document.addEventListener('visibilitychange', onVisibility);

    start();

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 w-full h-full ${className}`}
    />
  );
};
