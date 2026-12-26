import { getAdaptedTemplates, getChallengeTrack } from '../data/program';
import type {
  RecoveryLog,
  ScheduleOverride,
  SetLog,
  UserProfile,
  WorkoutSession,
  WorkoutTemplate,
} from '../types';
import { diffDays, getLocalDateString, getWeekDates, parseLocalDate } from '../utils/dates';

export interface BmiResult {
  value: number;
  label: string;
}

export function calculateBmi(heightCm: number, weightKg: number): BmiResult {
  if (heightCm <= 0 || weightKg <= 0) {
    return { value: 0, label: 'Invalid input' };
  }
  const heightM = heightCm / 100;
  const raw = weightKg / (heightM * heightM);
  const value = Math.round(raw * 10) / 10;

  let label = 'Normal range';
  if (value < 18.5) label = 'Below standard range';
  else if (value < 25) label = 'Standard reference range';
  else if (value < 30) label = 'Above standard range';
  else label = 'Elevated range';

  return { value, label };
}

export function calculateProteinTarget(
  weightKg: number,
  override?: { min: number; max: number } | null
): { min: number; max: number } {
  if (override && override.min > 0 && override.max >= override.min) {
    return override;
  }
  // 1.6 - 2.0 g/kg rounded to nearest 5g (for 55 kg -> 90 - 110 g/day)
  const min = Math.max(40, Math.round((weightKg * 1.6) / 5) * 5);
  const max = Math.max(min + 10, Math.round((weightKg * 2.0) / 5) * 5);
  return { min, max };
}

export function formatWeight(weightKg: number, unitSystem: 'metric' | 'imperial'): string {
  if (unitSystem === 'imperial') {
    const lbs = Math.round(weightKg * 2.20462 * 10) / 10;
    return `${lbs} lb`;
  }
  return `${Math.round(weightKg * 10) / 10} kg`;
}

export function formatHeight(heightCm: number, unitSystem: 'metric' | 'imperial'): string {
  if (unitSystem === 'imperial') {
    const totalInches = Math.round(heightCm / 2.54);
    const feet = Math.floor(totalInches / 12);
    const inches = totalInches % 12;
    return `${feet}'${inches}"`;
  }
  return `${heightCm} cm`;
}

export function getProgramDayAndWeek(
  programStartDate: string,
  todayStr: string = getLocalDateString(),
  challengeMonths: 3 | 6 | 12 = 12
): { day: number; week: number; totalDays: number; totalWeeks: number; percentElapsed: number } {
  const track = getChallengeTrack(challengeMonths);
  const elapsed = Math.max(0, diffDays(programStartDate, todayStr));
  const day = Math.min(track.days, elapsed + 1);
  const week = Math.min(track.weeks, Math.floor(elapsed / 7) + 1);
  return {
    day,
    week,
    totalDays: track.days,
    totalWeeks: track.weeks,
    percentElapsed: Math.min(100, Math.round((day / track.days) * 100)),
  };
}

/**
 * Determines the scheduled workout template for a given date.
 * - Honors explicit ScheduleOverrides first.
 * - Adapts automatically to both available equipment AND intensity level.
 * - Alternates A/B/A on odd weeks and B/A/B on even weeks.
 * - Never stacks missed workouts onto the following day.
 */
export function getScheduledTemplateForDate(
  dateStr: string,
  profile: UserProfile,
  overrides: ScheduleOverride[] = [],
  customWorkouts: WorkoutTemplate[] = []
): WorkoutTemplate {
  const templates = [
    ...getAdaptedTemplates(
      profile.availableEquipment,
      profile.intensityLevel ?? 'moderate'
    ),
    ...customWorkouts,
  ];
  const byId = Object.fromEntries(templates.map((t) => [t.id, t]));

  const override = overrides.find((o) => o.date === dateStr);
  if (override && byId[override.templateId]) {
    return byId[override.templateId];
  }

  const d = parseLocalDate(dateStr);
  const dow = d.getDay(); // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat

  const strengthDays =
    profile.availableWorkoutDays.length > 0
      ? [...profile.availableWorkoutDays].sort((a, b) => a - b)
      : [1, 3, 5];

  const elapsedDays = Math.max(0, diffDays(profile.programStartDate, dateStr));
  const weekIndex = Math.floor(elapsedDays / 7); // 0-indexed: even=week 1 (A/B/A), odd=week 2 (B/A/B)

  const strengthIdx = strengthDays.indexOf(dow);
  if (strengthIdx !== -1) {
    const isWorkoutA = (weekIndex + strengthIdx) % 2 === 0;
    return isWorkoutA ? byId['workout-a'] : byId['workout-b'];
  }

  // Default weekly rhythm for non-strength days:
  // Tuesday (2) & Saturday (6) -> Cardio, Thursday (4) -> Active Recovery, Sunday (0) -> Rest
  if (dow === 2 || dow === 6) {
    return byId['cardio-walk'];
  }
  if (dow === 4) {
    return byId['active-recovery'];
  }
  if (dow === 0) {
    return byId['rest'];
  }
  // Any other non-strength weekday defaults to Active Recovery
  return byId['active-recovery'];
}

export interface WeeklySummary {
  weekDates: string[];
  plannedStrength: number;
  completedStrength: number;
  plannedCardio: number;
  completedCardio: number;
  recoveryDays: number;
  totalPlannedActive: number;
  totalCompletedActive: number;
  completionPercent: number;
}

export function getWeeklySummary(
  sessions: WorkoutSession[],
  recoveryLogs: RecoveryLog[],
  profile: UserProfile,
  overrides: ScheduleOverride[] = [],
  referenceDate: string = getLocalDateString()
): WeeklySummary {
  const weekDates = getWeekDates(referenceDate);
  const weekSet = new Set(weekDates);

  let plannedStrength = 0;
  let plannedCardio = 0;

  for (const d of weekDates) {
    const tpl = getScheduledTemplateForDate(d, profile, overrides);
    if (tpl.type === 'strength') plannedStrength++;
    else if (tpl.type === 'cardio') plannedCardio++;
  }

  const weekCompleted = sessions.filter(
    (s) => s.status === 'completed' && weekSet.has(s.date)
  );
  const completedStrength = weekCompleted.filter((s) => s.type === 'strength').length;
  const completedCardio = weekCompleted.filter((s) => s.type === 'cardio').length;

  const recoveryLogDates = new Set(
    recoveryLogs
      .filter((r) => weekSet.has(r.date) && (r.markedRecoveryDay || r.mobilityCompleted))
      .map((r) => r.date)
  );
  for (const s of weekCompleted) {
    if (s.type === 'recovery') recoveryLogDates.add(s.date);
  }

  const totalPlannedActive = Math.max(1, plannedStrength + plannedCardio);
  const totalCompletedActive = completedStrength + completedCardio;
  const completionPercent = Math.min(
    100,
    Math.round((totalCompletedActive / totalPlannedActive) * 100)
  );

  return {
    weekDates,
    plannedStrength,
    completedStrength,
    plannedCardio,
    completedCardio,
    recoveryDays: recoveryLogDates.size,
    totalPlannedActive,
    totalCompletedActive,
    completionPercent,
  };
}

export function getExercisePersonalRecord(
  exerciseId: string,
  setLogs: SetLog[],
  completedSessionIds: Set<string>
): number | null {
  let maxVal: number | null = null;
  for (const log of setLogs) {
    if (
      log.exerciseId === exerciseId &&
      log.completed &&
      completedSessionIds.has(log.sessionId)
    ) {
      if (maxVal === null || log.completedValue > maxVal) {
        maxVal = log.completedValue;
      }
    }
  }
  return maxVal;
}

export function calculateTrainingConsistency(
  sessions: WorkoutSession[],
  programStartDate: string,
  todayStr: string = getLocalDateString()
): { activeWeeks: number; totalWorkouts: number; currentStreakDays: number } {
  const completed = sessions.filter((s) => s.status === 'completed');
  if (completed.length === 0) {
    return { activeWeeks: 0, totalWorkouts: 0, currentStreakDays: 0 };
  }

  const uniqueDates = Array.from(new Set(completed.map((s) => s.date))).sort();
  // Active weeks with >= 1 completed session
  const weekKeys = new Set(
    uniqueDates.map((d) => {
      const elapsed = Math.max(0, diffDays(programStartDate, d));
      return Math.floor(elapsed / 7);
    })
  );

  // Consecutive training weeks or days count (count unique training days in last 7 days)
  const sevenDaysAgo = parseLocalDate(todayStr);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const sevenDayCutoff = getLocalDateString(sevenDaysAgo);
  const recentActiveDays = uniqueDates.filter((d) => d >= sevenDayCutoff && d <= todayStr).length;

  return {
    activeWeeks: weekKeys.size,
    totalWorkouts: completed.length,
    currentStreakDays: recentActiveDays,
  };
}

export interface ReadinessResult {
  score: number;
  label: 'Optimal' | 'Ready' | 'Moderate' | 'Recover';
  factors: {
    sleep: number;
    energy: number;
    soreness: number;
    hydration: number;
  };
}

/**
 * Transparent 0-100 readiness score calculated from sleep (35),
 * energy (25), low soreness (20), and hydration (20).
 * Capped at 25 if sharp pain is reported.
 */
export function calculateReadinessScore(input: {
  sleepHours: number;
  energyLevel: number;
  sorenessLevel: number;
  waterLiters: number;
  sharpPainReported: boolean;
}): ReadinessResult {
  // Sleep: 7-9h = 35 pts, scales down below 7h
  const sleepPts =
    input.sleepHours >= 7 && input.sleepHours <= 9.5
      ? 35
      : input.sleepHours > 9.5
        ? 30
        : Math.max(0, Math.round((input.sleepHours / 7) * 35));

  const energyPts = Math.round((Math.max(1, Math.min(5, input.energyLevel)) / 5) * 25);
  // Soreness: 1 (none) = 20 pts, 5 (very sore) = 4 pts
  const sorenessPts = Math.round(((6 - Math.max(1, Math.min(5, input.sorenessLevel))) / 5) * 20);
  // Hydration: >=2.5L = 20 pts
  const hydrationPts = Math.min(20, Math.round((Math.max(0, input.waterLiters) / 2.5) * 20));

  let total = Math.max(0, Math.min(100, sleepPts + energyPts + sorenessPts + hydrationPts));
  if (input.sharpPainReported) {
    total = Math.min(total, 25);
  }

  let label: ReadinessResult['label'] = 'Ready';
  if (input.sharpPainReported || total < 45) label = 'Recover';
  else if (total < 68) label = 'Moderate';
  else if (total >= 85) label = 'Optimal';

  return {
    score: total,
    label,
    factors: {
      sleep: sleepPts,
      energy: energyPts,
      soreness: sorenessPts,
      hydration: hydrationPts,
    },
  };
}

export interface AthleteXpSummary {
  totalXp: number;
  level: number;
  rankTitle: string;
  currentLevelXp: number;
  nextLevelXp: number;
  levelPercent: number;
  workoutXp: number;
  recoveryXp: number;
  milestoneXp: number;
}

const RANK_TITLES = [
  'Day One Starter',
  'Foundation Builder',
  'Bodyweight Apprentice',
  'Strength Architect',
  'Calisthenics Athlete',
  'Gravity Specialist',
  '365 Vanguard',
  'Bodyweight Master',
] as const;

/**
 * Deterministic Athlete XP derived strictly from real logged IndexedDB records:
 * - +50 XP per completed workout session
 * - +15 XP per daily recovery check-in
 * - +100 XP per unlocked achievement milestone
 * Fresh profiles honestly start at 0 XP (Level 1).
 */
export function calculateAthleteXp(input: {
  completedWorkoutsCount: number;
  recoveryLogsCount: number;
  unlockedAchievementsCount: number;
}): AthleteXpSummary {
  const workoutXp = Math.max(0, input.completedWorkoutsCount) * 50;
  const recoveryXp = Math.max(0, input.recoveryLogsCount) * 15;
  const milestoneXp = Math.max(0, input.unlockedAchievementsCount) * 100;
  const totalXp = workoutXp + recoveryXp + milestoneXp;

  const xpPerLevel = 250;
  const level = Math.floor(totalXp / xpPerLevel) + 1;
  const currentLevelXp = totalXp % xpPerLevel;
  const nextLevelXp = xpPerLevel;
  const levelPercent = Math.min(100, Math.round((currentLevelXp / nextLevelXp) * 100));
  const rankTitle =
    RANK_TITLES[Math.min(RANK_TITLES.length - 1, Math.floor((level - 1) / 2))];

  return {
    totalXp,
    level,
    rankTitle,
    currentLevelXp,
    nextLevelXp,
    levelPercent,
    workoutXp,
    recoveryXp,
    milestoneXp,
  };
}
