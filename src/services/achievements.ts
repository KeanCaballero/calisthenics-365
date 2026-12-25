import { ACHIEVEMENT_DEFINITIONS } from '../data/achievements';
import { db } from '../db/database';
import type {
  AchievementDefinition,
  AchievementRecord,
  SetLog,
  UserProfile,
  WorkoutSession,
} from '../types';
import { getWeekDates } from '../utils/dates';

export interface EvaluatedAchievement {
  definition: AchievementDefinition;
  current: number;
  unlocked: boolean;
  unlockedAt: string | null;
}

export function evaluateAchievements(
  profile: UserProfile,
  sessions: WorkoutSession[],
  setLogs: SetLog[],
  existingRecords: AchievementRecord[]
): EvaluatedAchievement[] {
  const recordMap = new Map(existingRecords.map((r) => [r.id, r.unlockedAt]));
  const completedSessions = sessions.filter((s) => s.status === 'completed');
  const completedIds = new Set(completedSessions.map((s) => s.id));
  const completedStrength = completedSessions.filter((s) => s.type === 'strength');
  const completedCardio = completedSessions.filter((s) => s.type === 'cardio');

  // Max strength sessions in any single Mon-Sun week
  const weekCounts = new Map<string, number>();
  for (const s of completedStrength) {
    const monday = getWeekDates(s.date)[0];
    weekCounts.set(monday, (weekCounts.get(monday) ?? 0) + 1);
  }
  const bestWeekStrength = Math.max(0, ...weekCounts.values());

  const validSets = setLogs.filter((l) => l.completed && completedIds.has(l.sessionId));

  const maxExerciseVal = (exIds: string[]) => {
    let best = 0;
    for (const l of validSets) {
      if (exIds.includes(l.exerciseId) && l.completedValue > best) {
        best = l.completedValue;
      }
    }
    return best;
  };

  const maxPushups = maxExerciseVal(['standard-pushups']);
  const maxSidePlank = maxExerciseVal(['side-planks']);
  const maxCoreHold = maxExerciseVal(['side-planks', 'hollow-body-hold']);
  const maxPike = maxExerciseVal(['pike-pushups', 'elevated-pike-pushups']);

  const maxCardioMinutes = completedCardio.reduce((best, s) => {
    const mins = s.cardioMinutes ?? Math.round(s.durationSeconds / 60);
    return Math.max(best, mins);
  }, 0);

  const phaseOrder = Number(profile.currentPhaseId.replace('phase-', '')) || 1;

  const progressLookup: Record<string, number> = {
    'first-workout': completedSessions.length,
    'first-full-week': bestWeekStrength,
    'seven-workouts': completedSessions.length,
    'first-full-month': completedStrength.length,
    'pushups-10': maxPushups,
    'pushups-20': maxPushups,
    'side-plank-30': maxSidePlank,
    'plank-60': maxCoreHold,
    'pike-pushup-set': maxPike,
    'walk-30-min': maxCardioMinutes,
    'month-cardio': completedCardio.length,
    'foundation-complete': completedStrength.length,
    'strength-phase-unlocked': phaseOrder,
    'athletic-phase-unlocked': phaseOrder,
  };

  return ACHIEVEMENT_DEFINITIONS.map((def) => {
    const current = Math.min(def.target, progressLookup[def.id] ?? 0);
    const metNow = (progressLookup[def.id] ?? 0) >= def.target;
    const prevUnlockedAt = recordMap.get(def.id) ?? null;
    const unlocked = prevUnlockedAt !== null || metNow;
    return {
      definition: def,
      current,
      unlocked,
      unlockedAt: prevUnlockedAt ?? (metNow ? new Date().toISOString() : null),
    };
  });
}

export async function syncAchievementsToDb(
  profile: UserProfile,
  sessions: WorkoutSession[],
  setLogs: SetLog[]
): Promise<AchievementRecord[]> {
  const existing = await db.achievements.toArray();
  const existingIds = new Set(existing.map((e) => e.id));
  const evaluated = evaluateAchievements(profile, sessions, setLogs, existing);
  const newlyUnlocked: AchievementRecord[] = [];

  for (const item of evaluated) {
    if (item.unlocked && !existingIds.has(item.definition.id)) {
      const rec: AchievementRecord = {
        id: item.definition.id,
        unlockedAt: item.unlockedAt ?? new Date().toISOString(),
      };
      newlyUnlocked.push(rec);
    }
  }

  if (newlyUnlocked.length > 0) {
    await db.achievements.bulkPut(newlyUnlocked);
  }
  return newlyUnlocked;
}
