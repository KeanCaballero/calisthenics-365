import React, { useEffect, useRef, useState } from 'react';

interface CinematicVideoStageProps {
  src: string;
  poster: string;
  ariaLabel: string;
  className?: string;
  videoClassName?: string;
  /** Load immediately without waiting for scroll proximity (true ONLY for Hero above-the-fold) */
  priority?: boolean;
  /** Seamless feathered obsidian backdrop color so video edges melt organically into the page */
  fadeBgColor?: '#090A0C' | '#060709';
  /** Feather all 4 edges so the video behaves as a borderless 3D motion environment, never a boxed player */
  featherEdges?: boolean;
}

/**
 * Borderless Awwwards-style 3D Motion-Site Video Stage:
 * - Zero visible player controls, zero pause buttons, zero hard box borders
 * - Soft directional & radial obsidian edge feathering melts 3D scenes into the page canvas
 * - Lazy-loads below-the-fold sources via IntersectionObserver (rootMargin 300px)
 * - Auto-plays muted & looped while visible in viewport and auto-pauses when offscreen or tab hidden
 * - Respects prefers-reduced-motion cleanly (displays crisp peak HD poster frame with zero playback)
 */
export const CinematicVideoStage: React.FC<CinematicVideoStageProps> = ({
  src,
  poster,
  ariaLabel,
  className = '',
  videoClassName = 'w-full h-full object-cover',
  priority = false,
  fadeBgColor = '#090A0C',
  featherEdges = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [prefersReduced, setPrefersReduced] = useState(false);
  const [shouldLoad, setShouldLoad] = useState(priority);
  const [inView, setInView] = useState(priority);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPrefersReduced(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const loadObserver = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShouldLoad(true);
          loadObserver.disconnect();
        }
      },
      { rootMargin: '300px 0px' }
    );
    if (!priority) loadObserver.observe(el);

    const playObserver = new IntersectionObserver(
      (entries) => {
        setInView(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.1 }
    );
    playObserver.observe(el);

    return () => {
      loadObserver.disconnect();
      playObserver.disconnect();
    };
  }, [priority]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !shouldLoad) return;

    const syncPlayback = () => {
      const tabHidden = document.visibilityState === 'hidden';
      if (inView && !tabHidden && !prefersReduced) {
        const playPromise = video.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {});
        }
      } else {
        video.pause();
      }
    };

    syncPlayback();
    document.addEventListener('visibilitychange', syncPlayback);
    return () => {
      document.removeEventListener('visibilitychange', syncPlayback);
    };
  }, [inView, shouldLoad, prefersReduced]);

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden select-none pointer-events-none ${className}`}
    >
      {/* Instant peak-frame poster guarantees zero CLS and crisp reduced-motion fallback */}
      <img
        src={poster}
        alt=""
        aria-hidden="true"
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : undefined}
        className={`absolute inset-0 ${videoClassName}`}
      />

      {shouldLoad && !prefersReduced && (
        <video
          ref={videoRef}
          src={src}
          poster={poster}
          muted
          playsInline
          loop
          autoPlay
          preload={priority ? 'auto' : 'metadata'}
          aria-label={ariaLabel}
          onCanPlay={() => setReady(true)}
          className={`relative z-[1] transition-opacity duration-700 ${
            ready ? 'opacity-100' : 'opacity-0'
          } ${videoClassName}`}
        />
      )}

      {/* Seamless 4-sided obsidian edge feathering (eliminates video-player rectangle feel) */}
      {featherEdges && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-24 z-[2]"
            style={{
              background: `linear-gradient(to bottom, ${fadeBgColor} 0%, transparent 100%)`,
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 z-[2]"
            style={{
              background: `linear-gradient(to top, ${fadeBgColor} 0%, transparent 100%)`,
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-20 sm:w-32 z-[2]"
            style={{
              background: `linear-gradient(to right, ${fadeBgColor} 0%, transparent 100%)`,
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-20 sm:w-32 z-[2]"
            style={{
              background: `linear-gradient(to left, ${fadeBgColor} 0%, transparent 100%)`,
            }}
          />
        </>
      )}
    </div>
  );
};
