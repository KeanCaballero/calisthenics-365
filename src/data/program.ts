import type {
  ChallengeDurationMonths,
  EquipmentItem,
  IntensityLevel,
  ProgramPhase,
  TemplateExercise,
  WorkoutTemplate,
} from '../types';

export interface ChallengeTrack {
  months: ChallengeDurationMonths;
  days: number;
  weeks: number;
  title: string;
  tagline: string;
  targetStrengthSessions: number;
  focusSummary: string;
  includedPhases: string;
}

export const CHALLENGE_TRACKS: ChallengeTrack[] = [
  {
    months: 3,
    days: 90,
    weeks: 13,
    title: '3-Month Foundation Sprint',
    tagline: '90 Days · Build the Habit & Base Strength',
    targetStrengthSessions: 36,
    focusSummary: 'Lock in 3×/week consistency, master push-ups, squats, core stability, and brisk cardio.',
    includedPhases: 'Phases 1 → 2',
  },
  {
    months: 6,
    days: 180,
    weeks: 26,
    title: '6-Month Athletic Build',
    tagline: '180 Days · Muscle, Tempo & Unilateral Power',
    targetStrengthSessions: 72,
    focusSummary: 'Progress to slow-tempo strength, split squats, hollow-body core, and aerobic running stamina.',
    includedPhases: 'Phases 1 → 3',
  },
  {
    months: 12,
    days: 365,
    weeks: 52,
    title: '12-Month Full 365 Mastery',
    tagline: '365 Days · Complete Calisthenics Transformation',
    targetStrengthSessions: 144,
    focusSummary: 'Full 4-phase progression toward advanced push-ups, single-leg strength, L-sit, and wall handstand.',
    includedPhases: 'All 4 Phases',
  },
];

export interface IntensityPresetMeta {
  id: IntensityLevel;
  label: string;
  shortDesc: string;
  volumeNote: string;
  tone: 'sky' | 'lime' | 'amber' | 'rose';
}

export const INTENSITY_PRESETS: IntensityPresetMeta[] = [
  {
    id: 'easy',
    label: 'Easy',
    shortDesc: 'Joint-friendly regressions, 2 sets, longer rest',
    volumeNote: '~70% volume · +20s rest',
    tone: 'sky',
  },
  {
    id: 'moderate',
    label: 'Moderate',
    shortDesc: 'Balanced baseline progression with clean ~2 RIR',
    volumeNote: '100% standard prescription',
    tone: 'lime',
  },
  {
    id: 'hard',
    label: 'Hard',
    shortDesc: 'Slow-tempo & unilateral upgrades, 3 working sets',
    volumeNote: '~125% volume · tighter rest',
    tone: 'amber',
  },
  {
    id: 'max',
    label: 'Max',
    shortDesc: 'Peak skill variations (Diamond, Bulgarian, Handstand, L-Sit)',
    volumeNote: '3–4 sets · peak athletic load',
    tone: 'rose',
  },
];

export function getChallengeTrack(months: ChallengeDurationMonths = 12): ChallengeTrack {
  return CHALLENGE_TRACKS.find((t) => t.months === months) ?? CHALLENGE_TRACKS[2];
}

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

function scaleExerciseForIntensity(
  ex: TemplateExercise,
  intensity: IntensityLevel
): TemplateExercise {
  if (intensity === 'moderate') return ex;

  if (intensity === 'easy') {
    const easySwaps: Record<string, Partial<TemplateExercise>> = {
      'standard-pushups': {
        exerciseId: 'incline-pushups',
        setsMin: 2,
        setsMax: 2,
        targetMin: 6,
        targetMax: 10,
        restSeconds: 105,
        notes: 'Auto-scaled for Easy mode: elevated incline push-ups for smooth joint control.',
      },
      'pike-pushups': {
        exerciseId: 'incline-pushups',
        setsMin: 2,
        setsMax: 2,
        targetMin: 6,
        targetMax: 8,
        restSeconds: 105,
        notes: 'Auto-scaled for Easy mode: controlled incline pressing to build shoulder base.',
      },
      'reverse-lunges': {
        exerciseId: 'bodyweight-squats',
        setsMin: 2,
        setsMax: 2,
        targetMin: 8,
        targetMax: 12,
        trackingType: 'reps',
        restSeconds: 90,
        notes: 'Auto-scaled for Easy mode: bilateral bodyweight squats for balance and control.',
      },
      'single-leg-hip-hinges': {
        exerciseId: 'glute-bridges',
        setsMin: 2,
        setsMax: 2,
        targetMin: 10,
        targetMax: 12,
        trackingType: 'reps',
        restSeconds: 75,
        notes: 'Auto-scaled for Easy mode: glute bridges to build posterior-chain confidence.',
      },
      'side-planks': {
        setsMin: 2,
        setsMax: 2,
        targetMin: 15,
        targetMax: 15,
        restSeconds: 75,
        notes: 'Auto-scaled for Easy mode: 15s per side (knees bent optional).',
      },
      'brisk-walking': {
        targetMin: 15,
        targetMax: 20,
        notes: 'Auto-scaled for Easy mode: relaxed 15–20 minute recovery walk.',
      },
    };
    const swap = easySwaps[ex.exerciseId];
    if (swap) return { ...ex, ...swap };
    return {
      ...ex,
      setsMin: Math.max(1, ex.setsMin),
      setsMax: Math.max(2, ex.setsMin),
      targetMin: Math.max(1, Math.round(ex.targetMin * 0.75)),
      targetMax: Math.max(2, Math.round(ex.targetMax * 0.8)),
      restSeconds: ex.restSeconds > 0 ? ex.restSeconds + 15 : 0,
      notes: `Auto-scaled for Easy mode · ${ex.notes ?? ''}`.trim(),
    };
  }

  if (intensity === 'hard') {
    const hardSwaps: Record<string, Partial<TemplateExercise>> = {
      'standard-pushups': {
        exerciseId: 'slow-tempo-pushups',
        setsMin: 3,
        setsMax: 3,
        targetMin: 6,
        targetMax: 10,
        restSeconds: 75,
        notes: 'Auto-scaled for Hard mode: strict 3-1-1 slow-tempo push-ups.',
      },
      'bodyweight-squats': {
        exerciseId: 'slow-tempo-squats',
        setsMin: 3,
        setsMax: 3,
        targetMin: 12,
        targetMax: 15,
        restSeconds: 65,
        notes: 'Auto-scaled for Hard mode: 3s descent + 2s active bottom pause.',
      },
      'glute-bridges': {
        exerciseId: 'single-leg-glute-bridges',
        setsMin: 3,
        setsMax: 3,
        targetMin: 10,
        targetMax: 12,
        trackingType: 'reps_per_side',
        restSeconds: 60,
        notes: 'Auto-scaled for Hard mode: unilateral single-leg glute bridges.',
      },
      'dead-bugs': {
        exerciseId: 'hollow-body-hold',
        setsMin: 3,
        setsMax: 3,
        targetMin: 25,
        targetMax: 35,
        trackingType: 'seconds',
        restSeconds: 60,
        notes: 'Auto-scaled for Hard mode: active hollow-body hold with flat lower back.',
      },
      'pike-pushups': {
        exerciseId: 'elevated-pike-pushups',
        setsMin: 3,
        setsMax: 3,
        targetMin: 5,
        targetMax: 8,
        restSeconds: 80,
        notes: 'Auto-scaled for Hard mode: feet-elevated pike push-ups.',
      },
      'reverse-lunges': {
        exerciseId: 'split-squats',
        setsMin: 3,
        setsMax: 3,
        targetMin: 10,
        targetMax: 12,
        trackingType: 'reps_per_side',
        restSeconds: 65,
        notes: 'Auto-scaled for Hard mode: high-tension continuous split squats.',
      },
      'side-planks': {
        setsMin: 3,
        setsMax: 3,
        targetMin: 30,
        targetMax: 40,
        restSeconds: 50,
        notes: 'Auto-scaled for Hard mode: 30–40s per side with crisp hip height.',
      },
      'brisk-walking': {
        exerciseId: 'easy-jogging',
        targetMin: 20,
        targetMax: 30,
        notes: 'Auto-scaled for Hard mode: steady Zone 2 aerobic jogging.',
      },
    };
    const swap = hardSwaps[ex.exerciseId];
    if (swap) return { ...ex, ...swap };
    return {
      ...ex,
      setsMin: Math.max(ex.setsMax, 3),
      setsMax: Math.max(ex.setsMax, 3),
      targetMin: Math.round(ex.targetMin * 1.2),
      targetMax: Math.round(ex.targetMax * 1.25),
      restSeconds: ex.restSeconds > 0 ? Math.max(45, ex.restSeconds - 10) : 0,
      notes: `Auto-scaled for Hard mode · ${ex.notes ?? ''}`.trim(),
    };
  }

  // intensity === 'max'
  const maxSwaps: Record<string, Partial<TemplateExercise>> = {
    'standard-pushups': {
      exerciseId: 'diamond-pushups',
      setsMin: 3,
      setsMax: 4,
      targetMin: 8,
      targetMax: 12,
      restSeconds: 70,
      notes: 'Auto-scaled for Max mode: high-tension diamond push-ups (swap to Archer when ready).',
    },
    'bodyweight-squats': {
      exerciseId: 'bulgarian-split-squats',
      setsMin: 3,
      setsMax: 4,
      targetMin: 8,
      targetMax: 12,
      trackingType: 'reps_per_side',
      restSeconds: 70,
      notes: 'Auto-scaled for Max mode: rear-foot-elevated Bulgarian split squats.',
    },
    'glute-bridges': {
      exerciseId: 'single-leg-glute-bridges',
      setsMin: 3,
      setsMax: 4,
      targetMin: 12,
      targetMax: 15,
      trackingType: 'reps_per_side',
      restSeconds: 55,
      notes: 'Auto-scaled for Max mode: peak unilateral glute bridge volume.',
    },
    'dead-bugs': {
      exerciseId: 'l-sit-prep',
      setsMin: 3,
      setsMax: 4,
      targetMin: 15,
      targetMax: 20,
      trackingType: 'seconds',
      restSeconds: 60,
      notes: 'Auto-scaled for Max mode: tuck L-sit compression holds.',
    },
    'pike-pushups': {
      exerciseId: 'wall-handstand-hold',
      setsMin: 3,
      setsMax: 4,
      targetMin: 20,
      targetMax: 30,
      trackingType: 'seconds',
      restSeconds: 85,
      notes: 'Auto-scaled for Max mode: chest-to-wall handstand line holds.',
    },
    'reverse-lunges': {
      exerciseId: 'pistol-squat-progression',
      setsMin: 3,
      setsMax: 4,
      targetMin: 5,
      targetMax: 8,
      trackingType: 'reps_per_side',
      restSeconds: 75,
      notes: 'Auto-scaled for Max mode: assisted full-depth pistol squats.',
    },
    'side-planks': {
      exerciseId: 'hollow-body-hold',
      setsMin: 3,
      setsMax: 4,
      targetMin: 35,
      targetMax: 45,
      trackingType: 'seconds',
      restSeconds: 50,
      notes: 'Auto-scaled for Max mode: extended 35–45s hollow-body holds.',
    },
    'brisk-walking': {
      exerciseId: 'easy-jogging',
      targetMin: 25,
      targetMax: 35,
      notes: 'Auto-scaled for Max mode: 25–35 minute aerobic endurance run.',
    },
  };
  const swap = maxSwaps[ex.exerciseId];
  if (swap) return { ...ex, ...swap };
  return {
    ...ex,
    setsMin: Math.max(3, ex.setsMax),
    setsMax: Math.max(4, ex.setsMax + 1),
    targetMin: Math.round(ex.targetMin * 1.35),
    targetMax: Math.round(ex.targetMax * 1.45),
    restSeconds: ex.restSeconds > 0 ? Math.max(45, ex.restSeconds - 15) : 0,
    notes: `Auto-scaled for Max mode · ${ex.notes ?? ''}`.trim(),
  };
}

/**
 * Returns workout templates adapted to BOTH the user's available equipment
 * AND their selected Intensity Mode (Easy / Moderate / Hard / Max).
 */
export function getAdaptedTemplates(
  availableEquipment: EquipmentItem[],
  intensity: IntensityLevel = 'moderate'
): WorkoutTemplate[] {
  const hasPullUpBar = availableEquipment.includes('pull_up_bar');
  const hasRings = availableEquipment.includes('gymnastic_rings');

  const durationDelta =
    intensity === 'easy' ? -5 : intensity === 'hard' ? 8 : intensity === 'max' ? 14 : 0;

  return BASE_WORKOUT_TEMPLATES.map((tpl) => {
    let exercises = tpl.exercises.map((ex) => ({ ...ex }));
    let subtitle = tpl.subtitle;

    if (tpl.id === 'workout-a' && (hasPullUpBar || hasRings)) {
      subtitle = hasPullUpBar
        ? 'Push, Squat, Pull-ups & Core'
        : 'Push, Squat, Inverted Rows & Core';
      exercises = exercises.map((ex) => {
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
      });
    }

    if (tpl.id === 'workout-b' && hasPullUpBar) {
      exercises = exercises.map((ex) => {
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
      });
    }

    const scaledExercises =
      tpl.type === 'rest' || tpl.type === 'recovery'
        ? exercises
        : exercises.map((ex) => scaleExerciseForIntensity(ex, intensity));

    return {
      ...tpl,
      subtitle,
      estimatedDurationMin:
        tpl.estimatedDurationMin > 0
          ? Math.max(15, tpl.estimatedDurationMin + durationDelta)
          : 0,
      exercises: scaledExercises,
    };
  });
}

export function getTemplateById(
  id: string,
  availableEquipment: EquipmentItem[] = [],
  intensity: IntensityLevel = 'moderate'
): WorkoutTemplate | undefined {
  return getAdaptedTemplates(availableEquipment, intensity).find((t) => t.id === id);
}
