import type { AchievementDefinition } from '../types';

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  // Consistency
  {
    id: 'first-workout',
    category: 'Consistency',
    title: 'Day One Complete',
    description: 'Completed your very first workout session in Calisthenics 365.',
    requirementText: 'Complete 1 workout session',
    target: 1,
  },
  {
    id: 'first-full-week',
    category: 'Consistency',
    title: 'First Full Training Week',
    description: 'Completed 3 strength sessions within a single calendar week.',
    requirementText: '3 strength workouts in 1 week',
    target: 3,
  },
  {
    id: 'seven-workouts',
    category: 'Consistency',
    title: 'Seven Sessions Strong',
    description: 'Logged 7 total completed workout sessions.',
    requirementText: 'Complete 7 workout sessions',
    target: 7,
  },
  {
    id: 'first-full-month',
    category: 'Consistency',
    title: 'First Full Month',
    description: 'Completed at least 12 strength workouts across your journey.',
    requirementText: 'Complete 12 strength workouts',
    target: 12,
  },

  // Strength
  {
    id: 'pushups-10',
    category: 'Strength',
    title: '10 Clean Push-ups',
    description: 'Logged a single set of 10 or more Standard Push-ups.',
    requirementText: '10+ reps in one Standard Push-ups set',
    target: 10,
  },
  {
    id: 'pushups-20',
    category: 'Strength',
    title: '20 Clean Push-ups',
    description: 'Logged a single set of 20 or more Standard Push-ups.',
    requirementText: '20+ reps in one Standard Push-ups set',
    target: 20,
  },
  {
    id: 'side-plank-30',
    category: 'Strength',
    title: '30-Second Side Plank',
    description: 'Held a Side Plank for 30 seconds or more per side.',
    requirementText: '30+ seconds in a Side Plank set',
    target: 30,
  },
  {
    id: 'plank-60',
    category: 'Strength',
    title: '60-Second Core Control',
    description: 'Held a Side Plank or Hollow-Body Hold for 60 seconds.',
    requirementText: '60+ seconds isometric core hold',
    target: 60,
  },
  {
    id: 'pike-pushup-set',
    category: 'Strength',
    title: 'Controlled Pike Push-up Set',
    description: 'Completed a clean set of 6+ Pike Push-ups.',
    requirementText: '6+ reps in a Pike Push-ups set',
    target: 6,
  },

  // Fitness
  {
    id: 'walk-30-min',
    category: 'Fitness',
    title: 'First 30-Minute Walk',
    description: 'Completed a 30-minute brisk walking or cardio session.',
    requirementText: 'Log a 30+ minute cardio session',
    target: 30,
  },
  {
    id: 'month-cardio',
    category: 'Fitness',
    title: 'Consistent Cardio Month',
    description: 'Completed 8 cardio sessions across your training journey.',
    requirementText: 'Complete 8 cardio sessions',
    target: 8,
  },

  // Program
  {
    id: 'foundation-complete',
    category: 'Program',
    title: 'Foundation Complete',
    description: 'Completed 10+ Foundation strength sessions and built a reliable base.',
    requirementText: 'Complete 10 strength workouts',
    target: 10,
  },
  {
    id: 'strength-phase-unlocked',
    category: 'Program',
    title: 'Strength Phase Unlocked',
    description: 'Entered Phase 2: Muscle & Strength.',
    requirementText: 'Reach Phase 2 in your program',
    target: 2,
  },
  {
    id: 'athletic-phase-unlocked',
    category: 'Program',
    title: 'Athletic Development Unlocked',
    description: 'Entered Phase 3: Athletic Development.',
    requirementText: 'Reach Phase 3 in your program',
    target: 3,
  },
];
