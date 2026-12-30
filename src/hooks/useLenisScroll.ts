import { useEffect } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * Integrates Lenis momentum smooth scrolling with GSAP ScrollTrigger on a single
 * shared RAF loop (gsap.ticker). Respects prefers-reduced-motion, handles #hash
 * anchor scrolling smoothly, and optionally updates a GPU scroll-progress bar.
 */
export function useLenisScroll(progressBarRef?: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const updateProgressBar = (progress: number) => {
      if (progressBarRef?.current) {
        progressBarRef.current.style.transform = `scaleX(${Math.min(Math.max(progress, 0), 1)})`;
      }
    };

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      const onNativeScroll = () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        updateProgressBar(max > 0 ? window.scrollY / max : 0);
      };
      window.addEventListener('scroll', onNativeScroll, { passive: true });
      onNativeScroll();
      return () => window.removeEventListener('scroll', onNativeScroll);
    }

    const lenis = new Lenis({
      autoRaf: false,
      lerp: 0.09,
      smoothWheel: true,
      syncTouch: false,
    });

    lenis.on('scroll', (e: { progress: number }) => {
      ScrollTrigger.update();
      updateProgressBar(e.progress);
    });

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    // Smooth anchor links (#journey, #phases, #start, etc.)
    const onAnchorClick = (event: MouseEvent) => {
      const target = (event.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!target) return;
      const hash = target.getAttribute('href');
      if (!hash || hash.length <= 1) return;
      const dest = document.querySelector<HTMLElement>(hash);
      if (!dest) return;
      event.preventDefault();
      lenis.scrollTo(dest, { offset: -64, duration: 1.05 });
    };
    document.addEventListener('click', onAnchorClick);

    return () => {
      document.removeEventListener('click', onAnchorClick);
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [progressBarRef]);
}
