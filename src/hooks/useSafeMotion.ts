import { useReducedMotion } from 'motion/react';
import { motionTokens } from '../lib/motionTokens';

export function useSafeMotion(distance: number = motionTokens.distance.sm) {
  const reduced = useReducedMotion();
  return {
    reduced: Boolean(reduced),
    initial: { opacity: 0, y: reduced ? 0 : distance },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: reduced ? 0 : -Math.round(distance / 2) },
  };
}
