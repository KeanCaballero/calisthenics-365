export const motionTokens = {
  duration: {
    instant: 0.08,
    fast: 0.16,
    normal: 0.28,
    slow: 0.5,
    crawl: 0.9,
  },
  easing: {
    smooth: [0.22, 1, 0.36, 1] as const,
    sharp: [0.4, 0, 0.2, 1] as const,
    bounce: [0.34, 1.56, 0.64, 1] as const,
    linear: [0, 0, 1, 1] as const,
  },
  distance: {
    xs: 4,
    sm: 8,
    md: 14,
    lg: 22,
    xl: 40,
  },
  scale: {
    subtle: 0.985,
    press: 0.96,
    pop: 1.02,
  },
} as const;

export const springs = {
  snappy: { type: 'spring' as const, stiffness: 360, damping: 32 },
  gentle: { type: 'spring' as const, stiffness: 170, damping: 20 },
  bouncy: { type: 'spring' as const, stiffness: 380, damping: 16 },
  instant: { type: 'spring' as const, stiffness: 580, damping: 36 },
  release: { type: 'spring' as const, stiffness: 220, damping: 22, restDelta: 0.001 },
};
