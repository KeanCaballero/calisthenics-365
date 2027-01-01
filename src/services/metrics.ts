import { getAdaptedTemplates, getChallengeTrack } from '../data/program';
import type {
  CalisthenicsPlanSchemaV1,
  EquipmentItem,
  IntensityLevel,
  PlanSetupRecord,
  RecoveryLog,
  ScheduleOverride,
  SetLog,
  UserProfile,
  WorkoutSession,
  WorkoutTemplate,
} from '../types';
import { addDays, diffDays, getLocalDateString, getWeekDates, parseLocalDate } from '../utils/dates';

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
  challengeMonths: 3 | 6 | 12 = 12,
  activePlan?: PlanSetupRecord | null
): { day: number; week: number; totalDays: number; totalWeeks: number; percentElapsed: number } {
  const startDate = activePlan?.plan.challenge.startDate || programStartDate;
  const totalDays =
    activePlan?.plan.challenge.durationDays && activePlan.plan.challenge.durationDays > 0
      ? activePlan.plan.challenge.durationDays
      : getChallengeTrack(challengeMonths).days;
  const totalWeeks = Math.max(1, Math.ceil(totalDays / 7));

  const elapsed = Math.max(0, diffDays(startDate, todayStr));
  const day = Math.min(totalDays, elapsed + 1);
  const week = Math.min(totalWeeks, Math.floor(elapsed / 7) + 1);
  return {
    day,
    week,
    totalDays,
    totalWeeks,
    percentElapsed: Math.min(100, Math.round((day / totalDays) * 100)),
  };
}

function resolvePlanTemplateByKey(
  templateKey: string,
  byId: Record<string, WorkoutTemplate>,
  allTemplates: WorkoutTemplate[],
  planId?: string
): WorkoutTemplate | undefined {
  if (byId[templateKey]) return byId[templateKey];
  // Check plan-scoped custom workouts matching the key slug
  const keyLower = templateKey.toLowerCase();
  const planMatch = allTemplates.find(
    (t) =>
      (!planId || t.planId === planId) &&
      (t.id.includes(`-${keyLower}-`) ||
        t.name.toLowerCase().startsWith(keyLower.replace(/-/g, ' ')))
  );
  if (planMatch) return planMatch;
  if (keyLower.includes('cardio') || keyLower.includes('walk')) return byId['cardio-walk'];
  if (keyLower.includes('recovery') || keyLower.includes('mobility')) return byId['active-recovery'];
  if (keyLower.includes('rest')) return byId['rest'];
  return undefined;
}

/**
 * Determines the scheduled workout template for a given date.
 * - Honors explicit ScheduleOverrides first.
 * - Honors active Prompt-to-Plan special dates & weekly rotation when within the challenge window.
 * - Adapts automatically to both available equipment AND intensity level.
 * - Alternates A/B/A on odd weeks and B/A/B on even weeks.
 * - Never stacks missed workouts onto the following day.
 */
export function getScheduledTemplateForDate(
  dateStr: string,
  profile: UserProfile,
  overrides: ScheduleOverride[] = [],
  customWorkouts: WorkoutTemplate[] = [],
  activePlan?: PlanSetupRecord | null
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

  if (activePlan && activePlan.status === 'active') {
    const plan = activePlan.plan;
    const special = plan.schedule.specialDates?.find((s) => s.date === dateStr);
    if (special) {
      const resolved = resolvePlanTemplateByKey(
        special.templateKey,
        byId,
        templates,
        activePlan.id
      );
      if (resolved) return resolved;
    }

    const inWindow =
      (!plan.challenge.startDate || dateStr >= plan.challenge.startDate) &&
      (!plan.challenge.endDate || dateStr <= plan.challenge.endDate);

    if (inWindow) {
      const d = parseLocalDate(dateStr);
      const dow = d.getDay();
      const strengthDays =
        plan.schedule.strengthDays.length > 0
          ? [...plan.schedule.strengthDays].sort((a, b) => a - b)
          : [1, 3, 5];

      const strengthIdx = strengthDays.indexOf(dow);
      if (strengthIdx !== -1) {
        const rotationKeys =
          plan.schedule.rotationOrder.length > 0
            ? plan.schedule.rotationOrder
            : ['workout-a', 'workout-b'];
        const anchorDate =
          plan.schedule.normalSequenceStartDate ||
          plan.challenge.startDate ||
          profile.programStartDate;
        const elapsedDays = Math.max(0, diffDays(anchorDate, dateStr));
        const weekIndex = Math.floor(elapsedDays / 7);
        const sessionIndex = weekIndex * strengthDays.length + strengthIdx;
        const targetKey = rotationKeys[sessionIndex % rotationKeys.length];
        const resolved = resolvePlanTemplateByKey(targetKey, byId, templates, activePlan.id);
        if (resolved) return resolved;
      }

      if (plan.schedule.cardioDays.includes(dow)) return byId['cardio-walk'];
      if (plan.schedule.recoveryDays.includes(dow)) return byId['active-recovery'];
      if (plan.schedule.restDays.includes(dow)) return byId['rest'];
    }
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

export interface PlanScheduleSummary {
  totalDays: number;
  plannedStrengthDays: number;
  plannedCardioDays: number;
  plannedRecoveryDays: number;
  plannedRestDays: number;
  nextActivity: { date: string; templateName: string; label?: string } | null;
}

export function getPlanScheduleSummary(
  plan: CalisthenicsPlanSchemaV1,
  customWorkouts: WorkoutTemplate[] = [],
  availableEquipment: EquipmentItem[] = [],
  intensity: IntensityLevel = 'moderate',
  todayStr: string = getLocalDateString()
): PlanScheduleSummary {
  if (!plan.challenge.startDate || !plan.challenge.endDate) {
    return {
      totalDays: plan.challenge.durationDays || 0,
      plannedStrengthDays: 0,
      plannedCardioDays: 0,
      plannedRecoveryDays: 0,
      plannedRestDays: 0,
      nextActivity: null,
    };
  }

  const totalDays = Math.max(0, diffDays(plan.challenge.startDate, plan.challenge.endDate) + 1);
  const templates = [...getAdaptedTemplates(availableEquipment, intensity), ...customWorkouts];
  const byId = Object.fromEntries(templates.map((t) => [t.id, t]));
  const strengthDays =
    plan.schedule.strengthDays.length > 0
      ? [...plan.schedule.strengthDays].sort((a, b) => a - b)
      : [1, 3, 5];
  const rotationKeys =
    plan.schedule.rotationOrder.length > 0 ? plan.schedule.rotationOrder : ['workout-a', 'workout-b'];
  const anchorDate = plan.schedule.normalSequenceStartDate || plan.challenge.startDate;

  let plannedStrengthDays = 0;
  let plannedCardioDays = 0;
  let plannedRecoveryDays = 0;
  let plannedRestDays = 0;
  let nextActivity: { date: string; templateName: string; label?: string } | null = null;

  for (let i = 0; i < totalDays; i++) {
    const dateStr = addDays(plan.challenge.startDate, i);
    const special = plan.schedule.specialDates?.find((s) => s.date === dateStr);
    let tpl: WorkoutTemplate | undefined;

    if (special) {
      tpl = resolvePlanTemplateByKey(special.templateKey, byId, templates);
    } else {
      const dow = parseLocalDate(dateStr).getDay();
      const sIdx = strengthDays.indexOf(dow);
      if (sIdx !== -1) {
        const elapsed = Math.max(0, diffDays(anchorDate, dateStr));
        const weekIndex = Math.floor(elapsed / 7);
        const targetKey = rotationKeys[(weekIndex * strengthDays.length + sIdx) % rotationKeys.length];
        tpl = resolvePlanTemplateByKey(targetKey, byId, templates);
      } else if (plan.schedule.cardioDays.includes(dow)) {
        tpl = byId['cardio-walk'];
      } else if (plan.schedule.recoveryDays.includes(dow)) {
        tpl = byId['active-recovery'];
      } else if (plan.schedule.restDays.includes(dow)) {
        tpl = byId['rest'];
      }
    }

    const type = tpl?.type ?? 'rest';
    if (type === 'strength') plannedStrengthDays++;
    else if (type === 'cardio') plannedCardioDays++;
    else if (type === 'recovery') plannedRecoveryDays++;
    else plannedRestDays++;

    if (!nextActivity && dateStr >= todayStr && type !== 'rest') {
      nextActivity = {
        date: dateStr,
        templateName: tpl?.name ?? 'Scheduled Workout',
        label: special?.label,
      };
    }
  }

  return {
    totalDays,
    plannedStrengthDays,
    plannedCardioDays,
    plannedRecoveryDays,
    plannedRestDays,
    nextActivity,
  };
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
  referenceDate: string = getLocalDateString(),
  customWorkouts: WorkoutTemplate[] = [],
  activePlan?: PlanSetupRecord | null
): WeeklySummary {
  const weekDates = getWeekDates(referenceDate);
  const weekSet = new Set(weekDates);

  let plannedStrength = 0;
  let plannedCardio = 0;

  for (const d of weekDates) {
    const tpl = getScheduledTemplateForDate(d, profile, overrides, customWorkouts, activePlan);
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
