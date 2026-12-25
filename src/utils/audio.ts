/**
 * Zero-dependency Web Audio API athletic timer cues + safe mobile haptics.
 */
export function playRestCompleteChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    };

    // Crisp double chime (A5 -> E6)
    playTone(880, now, 0.14);
    playTone(1318.5, now + 0.16, 0.24);

    window.setTimeout(() => {
      void ctx.close();
    }, 600);
  } catch {
    // Ignore autoplay or unavailable AudioContext errors gracefully
  }
}

export function triggerHaptic(pattern: number | number[] = [90, 50, 90]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Safe no-op on unsupported browsers
    }
  }
}
