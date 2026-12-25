import { EXERCISE_MAP } from '../data/exercises';
import { getAdaptedTemplates } from '../data/program';
import type {
  ProgressionEvaluation,
  RecoveryLog,
  SetLog,
  UserProfile,
  WorkoutSession,
} from '../types';

/**
 * Evaluates progressive overload recommendation for a single exercise
 * strictly from completed workout history and recent recovery status.
 *
 * Decisions:
 * - Recover: Recent recovery log reports 'very_tired' or sharp pain.
 * - Progress: Last 2+ sessions hit top-of-range reps across all prescribed sets with RIR >= 2 (or 'easy'/'moderate').
 * - Regress: Last 2 sessions fell below minimum target reps or reported 'max' difficulty with < min reps.
 * - Maintain: Keep current prescription and refine control/volume.
 */
export function evaluateExerciseProgression(
  exerciseId: string,
  sessions: WorkoutSession[],
  setLogs: SetLog[],
  recoveryLogs: RecoveryLog[],
  profile: UserProfile
): ProgressionEvaluation {
  const exercise = EXERCISE_MAP[exerciseId];
  const templates = getAdaptedTemplates(profile.availableEquipment);

  // Find prescribed target from templates or exercise defaults
  let setsMax = exercise?.defaultSetsMax ?? 3;
  let targetMin = exercise?.defaultTargetMin ?? 6;
  let targetMax = exercise?.defaultTargetMax ?? 10;

  for (const tpl of templates) {
    const match = tpl.exercises.find((e) => e.exerciseId === exerciseId);
    if (match) {
      setsMax = match.setsMax;
      targetMin = match.targetMin;
      targetMax = match.targetMax;
      break;
    }
  }

  const unitLabel =
    exercise?.trackingType === 'seconds' || exercise?.trackingType === 'seconds_per_side'
      ? 's'
      : ' reps';
  const currentTarget = `${setsMax} sets × ${targetMin}–${targetMax}${unitLabel}`;

  // Check latest recovery log for high fatigue or sharp pain
  const latestRecovery = [...recoveryLogs].sort((a, b) => b.date.localeCompare(a.date))[0];
  if (
    latestRecovery &&
    (latestRecovery.sharpPainReported || latestRecovery.status === 'very_tired')
  ) {
    return {
      exerciseId,
      exerciseName: exercise?.name ?? exerciseId,
      decision: 'Recover',
      reason: latestRecovery.sharpPainReported
        ? 'Sharp pain was reported in your latest recovery check-in. Pause loading and prioritize recovery.'
        : 'Your latest recovery check-in indicates high fatigue (Very tired). Reduce volume or take a recovery day.',
      currentTarget,
      recommendedAction: 'Reduce to 1–2 light technique sets or swap for mobility & rest.',
      sessionsEvaluated: 0,
    };
  }

  // Gather completed sessions that include this exercise, newest first
  const completedSessions = sessions
    .filter((s) => s.status === 'completed')
    .sort((a, b) => b.date.localeCompare(a.date));

  const exerciseSessions: { session: WorkoutSession; sets: SetLog[] }[] = [];
  for (const s of completedSessions) {
    const logs = setLogs.filter(
      (l) => l.sessionId === s.id && l.exerciseId === exerciseId && l.completed
    );
    if (logs.length > 0) {
      exerciseSessions.push({ session: s, sets: logs });
    }
  }

  if (exerciseSessions.length === 0) {
    return {
      exerciseId,
      exerciseName: exercise?.name ?? exerciseId,
      decision: 'Maintain',
      reason: 'No completed sessions logged for this exercise yet. Establish your baseline first.',
      currentTarget,
      recommendedAction: `Start with 2 clean sets aiming for ${targetMin}–${targetMax}${unitLabel}.`,
      sessionsEvaluated: 0,
    };
  }

  const recentTwo = exerciseSessions.slice(0, 2);

  // Check if user consistently hits max target across sets with >= 2 RIR (or non-max difficulty)
  const qualifiesForProgress =
    recentTwo.length >= 2 &&
    recentTwo.every(({ sets }) => {
      const hitSetVolume = sets.length >= setsMax;
      const hitTopRange = sets.every((l) => l.completedValue >= targetMax);
      const goodReserve = sets.every((l) =>
        l.rir !== null ? l.rir >= 2 : l.difficulty === 'easy' || l.difficulty === 'moderate'
      );
      return hitSetVolume && hitTopRange && goodReserve;
    });

  // Find next compatible harder variation
  const nextVarId = exercise?.harderVariations.find((varId) => {
    if (varId === exerciseId) return false;
    const candidate = EXERCISE_MAP[varId];
    if (!candidate) return false;
    return candidate.equipmentRequired.every((eq) =>
      profile.availableEquipment.includes(eq)
    );
  });
  const nextVar = nextVarId ? EXERCISE_MAP[nextVarId] : undefined;

  if (qualifiesForProgress) {
    return {
      exerciseId,
      exerciseName: exercise?.name ?? exerciseId,
      decision: 'Progress',
      reason: `You completed ${setsMax} sets at ${targetMax}+${unitLabel} with ~2+ reps in reserve across your last ${recentTwo.length} sessions.`,
      currentTarget,
      recommendedAction: nextVar
        ? `Ready to progress to ${nextVar.name} or increase target reps by +2.`
        : `Ready to increase target range by +2${unitLabel} or slow down the lowering tempo (3s eccentric).`,
      nextVariationName: nextVar?.name,
      sessionsEvaluated: exerciseSessions.length,
    };
  }

  // Check if user struggled below minimum target
  const needsRegression = recentTwo.every(({ sets }) => {
    const avgVal = sets.reduce((sum, l) => sum + l.completedValue, 0) / sets.length;
    const strained = sets.some((l) => l.difficulty === 'max' || (l.rir !== null && l.rir === 0));
    return avgVal < targetMin && (strained || recentTwo.length >= 2);
  });

  if (needsRegression) {
    const easierId = exercise?.easierVariations.find((id) => id !== exerciseId);
    const easier = easierId ? EXERCISE_MAP[easierId] : undefined;
    return {
      exerciseId,
      exerciseName: exercise?.name ?? exerciseId,
      decision: 'Regress',
      reason: `Recent completed sets averaged below the ${targetMin}${unitLabel} minimum target.`,
      currentTarget,
      recommendedAction: easier
        ? `Step down to ${easier.name} or reduce to 2 sets to rebuild crisp technique.`
        : 'Reduce working sets to 2 and focus on full range of motion with clean form.',
      nextVariationName: easier?.name,
      sessionsEvaluated: exerciseSessions.length,
    };
  }

  // Otherwise maintain and build consistency
  const latestAvg =
    Math.round(
      (recentTwo[0].sets.reduce((sum, l) => sum + l.completedValue, 0) /
        recentTwo[0].sets.length) *
        10
    ) / 10;

  return {
    exerciseId,
    exerciseName: exercise?.name ?? exerciseId,
    decision: 'Maintain',
    reason: `Latest session averaged ${latestAvg}${unitLabel} across ${recentTwo[0].sets.length} set(s). Keep building steady control.`,
    currentTarget,
    recommendedAction:
      recentTwo[0].sets.length < setsMax
        ? `Build up to ${setsMax} full sets at ${targetMin}–${targetMax}${unitLabel} with ~2 RIR before advancing.`
        : `Aim for ${setsMax} clean sets of ${targetMax}${unitLabel} with ~2 RIR across 2 consecutive sessions.`,
    sessionsEvaluated: exerciseSessions.length,
  };
}

export function evaluateKeyProgressions(
  sessions: WorkoutSession[],
  setLogs: SetLog[],
  recoveryLogs: RecoveryLog[],
  profile: UserProfile
): ProgressionEvaluation[] {
  const keyIds = [
    'standard-pushups',
    'bodyweight-squats',
    'pike-pushups',
    'reverse-lunges',
    'side-planks',
    'dead-bugs',
  ];
  if (profile.availableEquipment.includes('pull_up_bar')) {
    keyIds.push('pull-ups');
  }
  return keyIds.map((id) =>
    evaluateExerciseProgression(id, sessions, setLogs, recoveryLogs, profile)
  );
}
