import type { EquipmentItem, ProgramPhase, WorkoutTemplate } from '../types';

export const PROGRAM_PHASES: ProgramPhase[] = [
  {
    id: 'phase-1',
    order: 1,
    name: 'Phase 1: Foundation',
    shortName: 'Foundation',
    durationLabel: 'Weeks 1–4',
    goal: 'Build training consistency, establish clean bodyweight technique, develop core stability, and build cardiovascular habits.',
    objectives: [
      'Complete 3 structured strength sessions per week (alternating Workout A & B).',
      'Build 2 weekly brisk walking / cardio habits (20–30 minutes).',
      'Establish controlled push-up, squat, hinge, and plank mechanics.',
      'Start with 2 sets per exercise and gradually build toward prescribed volume.',
    ],
    progressionTracks: [
      { movement: 'Horizontal Push', path: ['Standard Push-ups (2×3–6)', 'Standard Push-ups (3×6)'] },
      { movement: 'Lower Body', path: ['Bodyweight Squats (2×10–15)', 'Bodyweight Squats (3×15)'] },
      { movement: 'Vertical Push', path: ['Pike Push-ups (2×4–6)', 'Controlled Pike Push-ups (3×6)'] },
      { movement: 'Core Stability', path: ['Dead Bugs (2×8/side)', 'Side Planks (2×20–30s/side)'] },
    ],
    unlockRequirements: [
      'Complete at least 10 Foundation strength workouts.',
      'Demonstrate consistent top-range reps with clean form (≈2 RIR).',
      'Maintain weekly cardio and recovery check-ins.',
    ],
  },
  {
    id: 'phase-2',
    order: 2,
    name: 'Phase 2: Muscle & Strength',
    shortName: 'Muscle & Strength',
    durationLabel: 'Weeks 5–12',
    goal: 'Increase training volume, improve pushing and lower-body strength, deepen core stability, and step up exercise difficulty.',
    objectives: [
      'Progress from 2 sets to 3 working sets across primary movements.',
      'Introduce tempo control (3-second eccentrics) and unilateral leg work.',
      'Build hollow-body core tension and single-leg posterior chain strength.',
    ],
    progressionTracks: [
      {
        movement: 'Push-ups',
        path: ['Standard Push-ups', 'Slow-Tempo Push-ups', 'Diamond Push-ups'],
      },
      {
        movement: 'Squats',
        path: ['Bodyweight Squats', 'Slow-Tempo Squats', 'Split Squats', 'Bulgarian Split Squats'],
      },
      {
        movement: 'Shoulders',
        path: ['Pike Push-ups', 'Elevated Pike Push-ups', 'Increased-Range Pike Push-ups'],
      },
      {
        movement: 'Core',
        path: ['Dead Bugs', 'Longer Side Planks (30–45s)', 'Hollow-Body Hold', 'L-Sit Preparation'],
      },
      {
        movement: 'Posterior Chain',
        path: ['Glute Bridges', 'Single-Leg Glute Bridges', 'Single-Leg Hip Hinges'],
      },
    ],
    unlockRequirements: [
      'Complete Phase 1 Foundation benchmarks with solid technique.',
      'Hit 3×6 clean Standard Push-ups and 3×15 Bodyweight Squats.',
      'Hold 25–30s Side Planks per side with straight alignment.',
    ],
    equipmentNotice:
      'Equipment Limitation Notice: Low-load floor exercises (Prone Reverse Snow Angels, Y-T-W Raises, Self-Resisted Curls) build postural control and endurance, but they do NOT provide the same progressive pulling stimulus as rows or pull-ups. Adding a pull-up bar or gymnastic rings in Settings will unlock full pulling progressions.',
  },
  {
    id: 'phase-3',
    order: 3,
    name: 'Phase 3: Athletic Development',
    shortName: 'Athletic Dev',
    durationLabel: 'Months 4–6',
    goal: 'Develop coordination, stamina, unilateral strength, movement control, and controlled explosive power once form is solid.',
    objectives: [
      'Master unilateral lower-body progressions (Bulgarian Split Squats & Assisted Pistol Squats).',
      'Advance pushing mechanics toward Diamond and Archer Push-up variations.',
      'Build running endurance alongside hollow-body and L-sit preparation.',
      'Introduce controlled explosive work only after demonstrating solid landing and joint control.',
    ],
    progressionTracks: [
      { movement: 'Unilateral Legs', path: ['Split Squats', 'Bulgarian Split Squats', 'Assisted Pistol Squats'] },
      { movement: 'Upper Push', path: ['Diamond Push-ups', 'Archer Push-ups', 'Elevated Pike Push-ups'] },
      { movement: 'Core & Control', path: ['Hollow-Body Hold (35s+)', 'Tuck L-Sit Progression'] },
      { movement: 'Conditioning', path: ['Brisk Walking (30m)', 'Easy Aerobic Jogging (20–25m)'] },
    ],
    unlockRequirements: [
      'Complete at least 24 total strength sessions.',
      'Demonstrate clean Slow-Tempo Push-ups and Split Squats.',
      'Consistent 30s+ Hollow-Body Hold with flat lower back.',
    ],
  },
  {
    id: 'phase-4',
    order: 4,
    name: 'Phase 4: Calisthenics Performance',
    shortName: 'Performance',
    durationLabel: 'Months 7–12',
    goal: 'Develop advanced bodyweight control, high relative strength, endurance, and equipment-appropriate calisthenics skills.',
    objectives: [
      'Develop Wall-Supported Handstand balance and overhead strength.',
      'Build clean Tuck L-Sit holds and advanced push-up variations.',
      'Strengthen full-range single-leg squats and aerobic conditioning.',
    ],
    progressionTracks: [
      { movement: 'Handbalance', path: ['Elevated Pike Push-ups', 'Wall-Supported Handstand Hold (30s+)'] },
      { movement: 'Compression & Core', path: ['Hollow-Body Hold', 'Tuck L-Sit Progression (20s+)'] },
      { movement: 'Advanced Push', path: ['Diamond Push-ups', 'Archer Push-ups'] },
      { movement: 'Single-Leg Strength', path: ['Bulgarian Split Squats', 'Assisted Pistol Squats'] },
    ],
    unlockRequirements: [
      'Complete at least 48 strength sessions with documented progression.',
      'Solid overhead mobility and 3×8 Elevated Pike Push-ups.',
    ],
    equipmentNotice:
      'Bar-Dependent Skills Notice: Muscle-ups, front levers, and weighted pull-ups require a pull-up bar or rings and are NOT mandatory in your equipment-free track. They are clearly labeled as equipment-dependent and become optional if you add a bar in Settings.',
  },
];

export const BASE_WORKOUT_TEMPLATES: WorkoutTemplate[] = [
  {
    id: 'workout-a',
    name: 'Workout A — Full Body',
    subtitle: 'Push, Squat, Upper-Back Control & Core',
    type: 'strength',
    phaseId: 'phase-1',
    estimatedDurationMin: 30,
    description:
      'Balanced full-body bodyweight session focusing on crisp push-up mechanics, squats, posterior chain, and anti-extension core stability. Start with 2 sets and build toward 3.',
    exercises: [
      {
        exerciseId: 'standard-pushups',
        setsMin: 2,
        setsMax: 3,
        targetMin: 3,
        targetMax: 6,
        trackingType: 'reps',
        restSeconds: 90,
        notes: 'Keep ~2 reps in reserve; prioritize full depth and clean lockout.',
      },
      {
        exerciseId: 'bodyweight-squats',
        setsMin: 2,
        setsMax: 3,
        targetMin: 10,
        targetMax: 15,
        trackingType: 'reps',
        restSeconds: 75,
        notes: 'Control the descent; keep heels flat and knees tracking over toes.',
      },
      {
        exerciseId: 'prone-reverse-snow-angels',
        setsMin: 2,
        setsMax: 3,
        targetMin: 10,
        targetMax: 12,
        trackingType: 'reps',
        restSeconds: 60,
        notes: 'Slow, deliberate shoulder-blade squeeze without shrugging.',
      },
      {
        exerciseId: 'glute-bridges',
        setsMin: 2,
        setsMax: 3,
        targetMin: 12,
        targetMax: 15,
        trackingType: 'reps',
        restSeconds: 60,
        notes: 'Pause 1 second at the top with glutes squeezed.',
      },
      {
        exerciseId: 'dead-bugs',
        setsMin: 2,
        setsMax: 2,
        targetMin: 8,
        targetMax: 8,
        trackingType: 'reps_per_side',
        restSeconds: 60,
        notes: '8 reps per side. Keep lower back glued to the floor.',
      },
    ],
  },
  {
    id: 'workout-b',
    name: 'Workout B — Athletic Foundation',
    subtitle: 'Shoulders, Unilateral Legs, Arms & Lateral Core',
    type: 'strength',
    phaseId: 'phase-1',
    estimatedDurationMin: 35,
    description:
      'Athletic unilateral and shoulder-focused session developing balance, hip-hinge control, lateral core endurance, and scapular health.',
    exercises: [
      {
        exerciseId: 'pike-pushups',
        setsMin: 2,
        setsMax: 2,
        targetMin: 4,
        targetMax: 6,
        trackingType: 'reps',
        restSeconds: 90,
        notes: 'Lower crown of head forward of hands; stay controlled.',
      },
      {
        exerciseId: 'reverse-lunges',
        setsMin: 2,
        setsMax: 2,
        targetMin: 8,
        targetMax: 8,
        trackingType: 'reps_per_side',
        restSeconds: 75,
        notes: '8 reps per leg. Smooth control on both sides.',
      },
      {
        exerciseId: 'self-resisted-bicep-curls',
        setsMin: 2,
        setsMax: 2,
        targetMin: 10,
        targetMax: 10,
        trackingType: 'reps_per_side',
        restSeconds: 60,
        notes: '10 reps per arm with steady resistance from the opposite hand.',
      },
      {
        exerciseId: 'single-leg-hip-hinges',
        setsMin: 2,
        setsMax: 2,
        targetMin: 8,
        targetMax: 8,
        trackingType: 'reps_per_side',
        restSeconds: 60,
        notes: '8 reps per leg. Keep hips level and spine neutral.',
      },
      {
        exerciseId: 'side-planks',
        setsMin: 2,
        setsMax: 2,
        targetMin: 20,
        targetMax: 20,
        trackingType: 'seconds_per_side',
        restSeconds: 60,
        notes: '20 seconds per side. Straight line from ankles to shoulders.',
      },
      {
        exerciseId: 'prone-ytw-raises',
        setsMin: 2,
        setsMax: 2,
        targetMin: 6,
        targetMax: 6,
        trackingType: 'reps',
        restSeconds: 60,
        notes: '6 reps per position (Y, T, and W).',
      },
    ],
  },
  {
    id: 'cardio-walk',
    name: 'Cardio — Brisk Walking',
    subtitle: 'Aerobic Base & Stamina',
    type: 'cardio',
    phaseId: 'phase-1',
    estimatedDurationMin: 25,
    description:
      '20–30 minutes of brisk walking at a purposeful conversational pace. Optional easy jogging on Saturdays once base stamina feels comfortable.',
    exercises: [
      {
        exerciseId: 'brisk-walking',
        setsMin: 1,
        setsMax: 1,
        targetMin: 20,
        targetMax: 30,
        trackingType: 'minutes',
        restSeconds: 0,
        notes: 'Keep a steady, brisk cadence for 20–30 minutes.',
      },
    ],
  },
  {
    id: 'active-recovery',
    name: 'Active Recovery & Mobility',
    subtitle: 'Light Movement, Mobility & Check-In',
    type: 'recovery',
    phaseId: 'phase-1',
    estimatedDurationMin: 15,
    description:
      'Light walking, gentle full-body mobility work, and a daily recovery check-in to support joint health and readiness.',
    exercises: [
      {
        exerciseId: 'full-body-mobility-flow',
        setsMin: 1,
        setsMax: 1,
        targetMin: 10,
        targetMax: 15,
        trackingType: 'minutes',
        restSeconds: 0,
        notes: 'Move gently without pushing into sharp discomfort.',
      },
    ],
  },
  {
    id: 'rest',
    name: 'Rest Day',
    subtitle: 'Full Recovery',
    type: 'rest',
    phaseId: 'phase-1',
    estimatedDurationMin: 0,
    description:
      'Full rest day. Prioritize 7–9 hours of sleep, hydration, and hitting your daily protein target.',
    exercises: [],
  },
];

/**
 * Returns workout templates adapted to the user's current equipment.
 * If the user adds a pull-up bar, Workout A automatically introduces Pull-ups
 * in place of Prone Reverse Snow Angels (preserving history for both).
 */
export function getAdaptedTemplates(availableEquipment: EquipmentItem[]): WorkoutTemplate[] {
  const hasPullUpBar = availableEquipment.includes('pull_up_bar');
  const hasRings = availableEquipment.includes('gymnastic_rings');

  return BASE_WORKOUT_TEMPLATES.map((tpl) => {
    if (tpl.id === 'workout-a' && (hasPullUpBar || hasRings)) {
      return {
        ...tpl,
        subtitle: hasPullUpBar
          ? 'Push, Squat, Pull-ups & Core'
          : 'Push, Squat, Inverted Rows & Core',
        exercises: tpl.exercises.map((ex) => {
          if (ex.exerciseId === 'prone-reverse-snow-angels') {
            return hasPullUpBar
              ? {
                  exerciseId: 'pull-ups',
                  setsMin: 2,
                  setsMax: 3,
                  targetMin: 3,
                  targetMax: 6,
                  trackingType: 'reps',
                  restSeconds: 120,
                  notes: 'Unlocked via pull-up bar in Settings. Full dead-hang to chin-over-bar.',
                }
              : {
                  exerciseId: 'inverted-rows',
                  setsMin: 2,
                  setsMax: 3,
                  targetMin: 8,
                  targetMax: 12,
                  trackingType: 'reps',
                  restSeconds: 90,
                  notes: 'Unlocked via gymnastic rings in Settings.',
                };
          }
          return ex;
        }),
      };
    }

    if (tpl.id === 'workout-b' && hasPullUpBar) {
      return {
        ...tpl,
        exercises: tpl.exercises.map((ex) => {
          if (ex.exerciseId === 'self-resisted-bicep-curls') {
            return {
              exerciseId: 'chin-ups',
              setsMin: 2,
              setsMax: 3,
              targetMin: 4,
              targetMax: 8,
              trackingType: 'reps',
              restSeconds: 120,
              notes: 'Unlocked via pull-up bar in Settings. Controlled underhand grip.',
            };
          }
          return ex;
        }),
      };
    }

    return tpl;
  });
}

export function getTemplateById(
  id: string,
  availableEquipment: EquipmentItem[] = []
): WorkoutTemplate | undefined {
  return getAdaptedTemplates(availableEquipment).find((t) => t.id === id);
}
