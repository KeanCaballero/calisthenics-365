import type {
  AchievementRecord,
  BodyMeasurement,
  NutritionLog,
  RecoveryLog,
  SetLog,
  UserProfile,
  WorkoutSession,
} from '../types';
import { addDays, getLocalDateString } from '../utils/dates';
import { evaluateAchievements } from '../services/achievements';
import {
  CalisthenicsDB,
  createDefaultProfile,
  db,
  resetLocalDatabaseForNewUser,
} from './database';

export const DEMO_DATA_KEY = 'cali365_demo_data_active';
export const DEMO_DISMISSED_KEY = 'cali365_demo_reset_by_user';

export function isDemoDataActive(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(DEMO_DATA_KEY) === '1';
  } catch {
    return false;
  }
}

export function isDemoDismissedByUser(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(DEMO_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

function setDemoFlags(active: boolean, dismissed: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEMO_DATA_KEY, active ? '1' : '0');
    window.localStorage.setItem(DEMO_DISMISSED_KEY, dismissed ? '1' : '0');
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Generates a realistic 28-day "Week 5 · Strength Momentum" showcase dataset
 * relative to `todayStr` so Preview Offline Mode opens with real progression
 * charts, PRs, filled Protein/Weekly rings, Calendar completion dots, Recovery
 * logs, live Progression Engine recommendations, and earned Athlete XP.
 *
 * Strictly safe: unless `force` is true, refuses to touch a database that
 * already has any user-logged sessions, measurements, nutrition, or recovery.
 */
export async function seedOfflineDemoData(
  database: CalisthenicsDB = db,
  options: { force?: boolean; todayStr?: string } = {}
): Promise<{ seeded: boolean; sessionsCount: number; unlockedCount: number }> {
  const { force = false, todayStr = getLocalDateString() } = options;

  if (!force) {
    const [sessCount, bmCount, nutCount, recCount] = await Promise.all([
      database.workoutSessions.count(),
      database.bodyMeasurements.count(),
      database.nutritionLogs.count(),
      database.recoveryLogs.count(),
    ]);
    if (sessCount > 0 || bmCount > 0 || nutCount > 0 || recCount > 0) {
      return { seeded: false, sessionsCount: sessCount, unlockedCount: 0 };
    }
  }

  const existingProfile = await database.profile.get('default');
  const startDate = addDays(todayStr, -28);
  const nowIso = new Date().toISOString();

  const demoProfile: UserProfile = {
    ...(existingProfile ?? createDefaultProfile(startDate)),
    id: 'default',
    name: existingProfile?.name || 'Kean',
    weightKg: 55.6,
    programStartDate: startDate,
    currentPhaseId: 'phase-2',
    challengeDurationMonths: existingProfile?.challengeDurationMonths ?? 12,
    intensityLevel: existingProfile?.intensityLevel ?? 'moderate',
    onboardingCompleted: true,
    updatedAt: nowIso,
  };

  // 12 Strength sessions (6x Workout A + 6x Workout B) spaced evenly across last 28 days
  const strengthSchedule: { offsetDays: number; kind: 'A' | 'B'; progIdx: number }[] = [
    { offsetDays: -27, kind: 'A', progIdx: 0 },
    { offsetDays: -25, kind: 'B', progIdx: 0 },
    { offsetDays: -23, kind: 'A', progIdx: 1 },
    { offsetDays: -20, kind: 'B', progIdx: 1 },
    { offsetDays: -18, kind: 'A', progIdx: 2 },
    { offsetDays: -16, kind: 'B', progIdx: 2 },
    { offsetDays: -13, kind: 'A', progIdx: 3 },
    { offsetDays: -11, kind: 'B', progIdx: 3 },
    { offsetDays: -9, kind: 'A', progIdx: 4 },
    { offsetDays: -6, kind: 'B', progIdx: 4 },
    { offsetDays: -4, kind: 'A', progIdx: 5 },
    { offsetDays: -2, kind: 'B', progIdx: 5 },
  ];

  // 4 Brisk Walking cardio sessions across the last 28 days (including this week)
  const cardioOffsets = [-22, -15, -8, -1];

  const sessions: WorkoutSession[] = [];
  const setLogs: SetLog[] = [];

  // Progressive rep/hold curves for Workout A (6 sessions)
  const pushupCurve = [6, 8, 10, 11, 13, 14];
  const squatCurve = [12, 14, 16, 18, 20, 22];
  const snowAngelCurve = [10, 10, 12, 12, 14, 15];
  const bridgeCurve = [12, 14, 15, 16, 18, 20];
  const deadBugCurve = [8, 9, 10, 11, 12, 14];

  // Progressive rep/hold curves for Workout B (6 sessions)
  const pikeCurve = [5, 6, 7, 8, 9, 10];
  const lungeCurve = [8, 9, 10, 11, 12, 12];
  const curlCurve = [10, 10, 12, 12, 14, 15];
  const hingeCurve = [8, 9, 10, 10, 12, 12];
  const sidePlankCurve = [25, 30, 34, 38, 42, 48];
  const ytwCurve = [6, 6, 8, 8, 9, 10];

  for (const item of strengthSchedule) {
    const date = addDays(todayStr, item.offsetDays);
    const sid = `demo-sess-${item.kind.toLowerCase()}-${item.progIdx + 1}`;
    const isA = item.kind === 'A';
    const createdAt = `${date}T08:40:00.000Z`;

    sessions.push({
      id: sid,
      templateId: isA ? 'workout-a' : 'workout-b',
      templateName: isA
        ? 'Workout A — Full Body Foundation'
        : 'Workout B — Athletic Foundation',
      type: 'strength',
      date,
      startedAt: `${date}T08:05:00.000Z`,
      completedAt: createdAt,
      durationSeconds: isA ? 2120 + item.progIdx * 45 : 2040 + item.progIdx * 40,
      status: 'completed',
      perceivedDifficulty: item.progIdx >= 4 ? 3 : 4,
      notes: isA
        ? item.progIdx === 5
          ? 'Clean 2s tempo push-ups with crisp chest touch and 2 RIR.'
          : 'Steady bodyweight cadence and controlled pauses.'
        : item.progIdx === 5
          ? 'Pike push-ups feeling much stronger; side plank line rock solid.'
          : 'Balanced unilateral reps, smooth nasal breathing.',
      skippedExercises: [],
      substitutedExercises: [],
    });

    const p = item.progIdx;
    const setsCount = p >= 3 ? 3 : 2;
    const movements: { exId: string; target: number; topVal: number }[] = isA
      ? [
          { exId: 'standard-pushups', target: 6, topVal: pushupCurve[p] },
          { exId: 'bodyweight-squats', target: 15, topVal: squatCurve[p] },
          { exId: 'prone-reverse-snow-angels', target: 12, topVal: snowAngelCurve[p] },
          { exId: 'glute-bridges', target: 15, topVal: bridgeCurve[p] },
          { exId: 'dead-bugs', target: 8, topVal: deadBugCurve[p] },
        ]
      : [
          { exId: 'pike-pushups', target: 6, topVal: pikeCurve[p] },
          { exId: 'reverse-lunges', target: 8, topVal: lungeCurve[p] },
          { exId: 'self-resisted-bicep-curls', target: 10, topVal: curlCurve[p] },
          { exId: 'single-leg-hip-hinges', target: 8, topVal: hingeCurve[p] },
          { exId: 'side-planks', target: 30, topVal: sidePlankCurve[p] },
          { exId: 'prone-ytw-raises', target: 6, topVal: ytwCurve[p] },
        ];

    for (const mv of movements) {
      for (let setNum = 1; setNum <= setsCount; setNum++) {
        // Set 1 hits top value; subsequent sets dip 0-1 reps realistically
        const val = Math.max(
          mv.target > 15 ? 20 : 4,
          setNum === 1 ? mv.topVal : mv.topVal - (setNum === 3 ? 1 : 0)
        );
        setLogs.push({
          id: `demo-set-${sid}-${mv.exId}-${setNum}`,
          sessionId: sid,
          exerciseId: mv.exId,
          setNumber: setNum,
          plannedTarget: mv.target,
          completedValue: val,
          rir: setNum === setsCount ? 2 : 2,
          completed: true,
          difficulty: 'moderate',
          notes: '',
          createdAt,
        });
      }
    }
  }

  // Cardio sessions (30-35 min brisk walks)
  cardioOffsets.forEach((offset, idx) => {
    const date = addDays(todayStr, offset);
    const sid = `demo-sess-cardio-${idx + 1}`;
    const mins = 30 + (idx % 2) * 5;
    sessions.push({
      id: sid,
      templateId: 'cardio-walk',
      templateName: 'Cardio — Brisk Walking',
      type: 'cardio',
      date,
      startedAt: `${date}T06:30:00.000Z`,
      completedAt: `${date}T07:02:00.000Z`,
      durationSeconds: mins * 60,
      status: 'completed',
      perceivedDifficulty: 2,
      notes: 'Brisk morning aerobic walk · conversational cadence.',
      skippedExercises: [],
      substitutedExercises: [],
      cardioMinutes: mins,
    });
    setLogs.push({
      id: `demo-set-${sid}-walk-1`,
      sessionId: sid,
      exerciseId: 'brisk-walking',
      setNumber: 1,
      plannedTarget: 30,
      completedValue: mins,
      rir: 3,
      completed: true,
      difficulty: 'easy',
      notes: '',
      createdAt: `${date}T07:02:00.000Z`,
    });
  });

  // 6 Bodyweight & optional circumference weigh-ins across 28 days
  const measurementPoints = [
    { offset: -27, weight: 54.6, waist: 73.2, chest: 88.5, arm: 28.4, note: 'Week 1 baseline morning weigh-in' },
    { offset: -21, weight: 54.8, waist: 73.1, chest: 88.8, arm: 28.5, note: 'Consistent protein intake' },
    { offset: -16, weight: 55.0, waist: 73.0, chest: 89.0, arm: 28.7, note: 'Fasted morning check' },
    { offset: -11, weight: 55.2, waist: 72.9, chest: 89.3, arm: 28.8, note: 'Lean mass building nicely' },
    { offset: -6, weight: 55.4, waist: 72.8, chest: 89.5, arm: 29.0, note: 'Post-Week 4 check-in' },
    { offset: -1, weight: 55.6, waist: 72.8, chest: 89.8, arm: 29.1, note: 'Week 5 strength momentum' },
  ];

  const bodyMeasurements: BodyMeasurement[] = measurementPoints.map((pt, idx) => {
    const date = addDays(todayStr, pt.offset);
    return {
      id: `demo-bm-${idx + 1}`,
      date,
      weightKg: pt.weight,
      waistCm: pt.waist,
      chestCm: pt.chest,
      armCm: pt.arm,
      thighCm: null,
      photoDataUrl: null,
      notes: pt.note,
      createdAt: `${date}T07:15:00.000Z`,
    };
  });

  // Today's + last 3 days of affordable Filipino nutrition logs (today = 102g protein -> 100% ring)
  const nutritionLogs: NutritionLog[] = [
    // Today
    {
      id: 'demo-nut-t1',
      date: todayStr,
      meal: 'Breakfast',
      foodName: 'Boiled Eggs',
      servingQuantity: '3 large eggs',
      proteinG: 18,
      calories: 215,
      carbsG: 1.5,
      fatG: 15,
      createdAt: `${todayStr}T07:30:00.000Z`,
    },
    {
      id: 'demo-nut-t2',
      date: todayStr,
      meal: 'Breakfast',
      foodName: 'Steamed White Rice',
      servingQuantity: '1 cup',
      proteinG: 4.5,
      calories: 205,
      carbsG: 45,
      fatG: 0.4,
      createdAt: `${todayStr}T07:35:00.000Z`,
    },
    {
      id: 'demo-nut-t3',
      date: todayStr,
      meal: 'Lunch',
      foodName: 'Grilled Chicken Breast (Inasal style)',
      servingQuantity: '150 g cooked',
      proteinG: 45,
      calories: 250,
      carbsG: 0,
      fatG: 5.5,
      createdAt: `${todayStr}T12:20:00.000Z`,
    },
    {
      id: 'demo-nut-t4',
      date: todayStr,
      meal: 'Snack',
      foodName: 'Pan-Seared Tokwa (Firm Tofu)',
      servingQuantity: '150 g',
      proteinG: 18,
      calories: 190,
      carbsG: 4,
      fatG: 11,
      createdAt: `${todayStr}T16:10:00.000Z`,
    },
    {
      id: 'demo-nut-t5',
      date: todayStr,
      meal: 'Dinner',
      foodName: 'Canned Tuna in Water + Rice',
      servingQuantity: '1 can + 1 cup rice',
      proteinG: 26,
      calories: 325,
      carbsG: 45,
      fatG: 2,
      createdAt: `${todayStr}T19:00:00.000Z`,
    },
  ];

  // Previous 3 days of balanced nutrition logs
  [-1, -2, -3].forEach((offset, idx) => {
    const date = addDays(todayStr, offset);
    nutritionLogs.push(
      {
        id: `demo-nut-prev-${idx}-1`,
        date,
        meal: 'Breakfast',
        foodName: 'Boiled Eggs + Oatmeal',
        servingQuantity: '2 eggs + 1 bowl',
        proteinG: 19,
        calories: 330,
        carbsG: 36,
        fatG: 12,
        createdAt: `${date}T07:45:00.000Z`,
      },
      {
        id: `demo-nut-prev-${idx}-2`,
        date,
        meal: 'Lunch',
        foodName: 'Chicken Tinola with Sayote & Rice',
        servingQuantity: '1 serving',
        proteinG: 38,
        calories: 520,
        carbsG: 54,
        fatG: 14,
        createdAt: `${date}T12:30:00.000Z`,
      },
      {
        id: `demo-nut-prev-${idx}-3`,
        date,
        meal: 'Dinner',
        foodName: 'Ginisang Monggo with Tokwa & Bangus',
        servingQuantity: '1 bowl',
        proteinG: 39,
        calories: 480,
        carbsG: 46,
        fatG: 14,
        createdAt: `${date}T19:15:00.000Z`,
      }
    );
  });

  // 7 recent daily recovery check-ins (including today)
  const recoveryLogs: RecoveryLog[] = [-6, -5, -4, -3, -2, -1, 0].map((offset, idx) => {
    const date = addDays(todayStr, offset);
    const sleep = [7.5, 8.0, 7.5, 8.5, 7.5, 8.0, 8.0][idx];
    const water = [2.25, 2.5, 2.5, 2.75, 2.5, 2.75, 2.5][idx];
    const energy = ([4, 5, 4, 5, 4, 5, 5] as const)[idx];
    const soreness = ([2, 2, 2, 1, 2, 1, 1] as const)[idx];
    return {
      id: `demo-rec-${date}`,
      date,
      sleepHours: sleep,
      energyLevel: energy,
      sorenessLevel: soreness,
      status: soreness >= 2 && idx % 3 === 0 ? 'normal_fatigue' : 'feeling_good',
      waterLiters: water,
      mood: idx === 6 ? 'Focused & Primed' : 'Consistent',
      mobilityCompleted: idx % 2 === 0,
      markedRecoveryDay: false,
      sharpPainReported: false,
      notes: idx === 6 ? 'Rested 8h, joints feel mobile and ready for training.' : '',
      createdAt: `${date}T07:20:00.000Z`,
    };
  });

  // Derive real earned achievements strictly from the seeded sessions & sets
  const evaluated = evaluateAchievements(demoProfile, sessions, setLogs, []);
  const unlockedRecords: AchievementRecord[] = evaluated
    .filter((item) => item.unlocked)
    .map((item) => ({
      id: item.definition.id,
      unlockedAt: `${addDays(todayStr, -2)}T09:00:00.000Z`,
    }));

  await database.transaction(
    'rw',
    [
      database.profile,
      database.workoutSessions,
      database.setLogs,
      database.bodyMeasurements,
      database.nutritionLogs,
      database.recoveryLogs,
      database.achievements,
    ],
    async () => {
      if (force) {
        await Promise.all([
          database.workoutSessions.clear(),
          database.setLogs.clear(),
          database.bodyMeasurements.clear(),
          database.nutritionLogs.clear(),
          database.recoveryLogs.clear(),
          database.achievements.clear(),
        ]);
      }
      await database.profile.put(demoProfile);
      await database.workoutSessions.bulkPut(sessions);
      await database.setLogs.bulkPut(setLogs);
      await database.bodyMeasurements.bulkPut(bodyMeasurements);
      await database.nutritionLogs.bulkPut(nutritionLogs);
      await database.recoveryLogs.bulkPut(recoveryLogs);
      if (unlockedRecords.length > 0) {
        await database.achievements.bulkPut(unlockedRecords);
      }
    }
  );

  setDemoFlags(true, false);

  return {
    seeded: true,
    sessionsCount: sessions.length,
    unlockedCount: unlockedRecords.length,
  };
}

/**
 * Resets the local offline preview workspace cleanly back to a fresh Day 1 (0 XP) start.
 */
export async function clearOfflineDemoData(): Promise<UserProfile> {
  const fresh = await resetLocalDatabaseForNewUser({
    name: 'Kean',
    onboardingCompleted: true,
    currentPhaseId: 'phase-1',
    challengeDurationMonths: 12,
    intensityLevel: 'moderate',
  });
  setDemoFlags(false, true);
  return fresh;
}
