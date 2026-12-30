import type { IllustrationKey, TrackingType } from '../types';
import {
  getExerciseTempoProfile,
  getGuidedRepVoiceCue,
  getHoldStopwatchVoiceCue,
  getRestCountdownVoiceCue,
  getTempoPhaseIndex,
} from '../utils/voiceCoach';

export type GuidedPhase =
  | 'pre_start'
  | 'get_ready'
  | 'active_rep'
  | 'active_hold'
  | 'switch_side'
  | 'resting'
  | 'workout_complete';

export type GuidedSide = 'none' | 'left' | 'right';

export interface GuidedExercisePlanItem {
  exerciseId: string;
  name: string;
  illustrationKey: IllustrationKey;
  trackingType: TrackingType;
  restSeconds: number;
  setTargets: number[];
  completedSetCount: number;
  skipped: boolean;
}

export type GuidedCueEvent =
  | { type: 'speak'; text: string; interrupt: boolean; skipIfBusy?: boolean; rate?: number }
  | { type: 'chime' }
  | { type: 'haptic'; pattern: number | number[] }
  | {
      type: 'set_completed';
      exerciseId: string;
      setIndex: number;
      completedValue: number;
      failedEarly: boolean;
    }
  | { type: 'exercise_preview'; exerciseIndex: number }
  | { type: 'workout_complete' };

export interface GuidedEngineState {
  phase: GuidedPhase;
  isPaused: boolean;
  targetsLocked: boolean;
  exerciseIndex: number;
  setIndex: number;
  side: GuidedSide;
  currentRep: number;
  completedRepsThisSide: number;
  leftSideCompleted: number;
  repProgress: number;
  lastPhaseIdx: number;
  countdownSecondsLeft: number;
  holdElapsedSeconds: number;
  holdTargetSeconds: number;
  restTotalSeconds: number;
  restSecondsLeft: number;
  lastAnnouncedSecond: number | null;
  lastCompletedSetRef: { exerciseId: string; setNumber: number } | null;
}

const EPS = 1e-6;
const GET_READY_SECONDS = 5;
const SWITCH_SIDE_SECONDS = 5;
const MAX_TICK_DT_MS = 100;

function isHoldTracking(trackingType: TrackingType): boolean {
  return (
    trackingType === 'seconds' ||
    trackingType === 'seconds_per_side' ||
    trackingType === 'minutes'
  );
}

function isPerSideTracking(trackingType: TrackingType): boolean {
  return trackingType === 'reps_per_side' || trackingType === 'seconds_per_side';
}

function initialSideFor(trackingType: TrackingType): GuidedSide {
  return isPerSideTracking(trackingType) ? 'left' : 'none';
}

function getSetTarget(
  plan: GuidedExercisePlanItem[],
  exerciseIndex: number,
  setIndex: number
): number {
  const item = plan[exerciseIndex];
  if (!item) return 1;
  const raw = item.setTargets[setIndex] ?? item.setTargets[0] ?? 1;
  return Number.isFinite(raw) && raw > 0 ? raw : 1;
}

function getHoldTargetSeconds(trackingType: TrackingType, target: number): number {
  const safeTarget = Number.isFinite(target) && target > 0 ? target : 1;
  return trackingType === 'minutes' ? safeTarget * 60 : safeTarget;
}

function findFirstActionableSlot(
  plan: GuidedExercisePlanItem[],
  startExerciseIndex = 0
): { exerciseIndex: number; setIndex: number } | null {
  for (let i = Math.max(0, startExerciseIndex); i < plan.length; i++) {
    const item = plan[i];
    if (!item || item.skipped || item.setTargets.length === 0) continue;
    const nextSet = Math.max(0, item.completedSetCount);
    if (nextSet < item.setTargets.length) {
      return { exerciseIndex: i, setIndex: nextSet };
    }
  }
  return null;
}

function findNextSlot(
  plan: GuidedExercisePlanItem[],
  currentExerciseIndex: number,
  currentSetIndex: number
): { exerciseIndex: number; setIndex: number; isNewExercise: boolean } | null {
  const current = plan[currentExerciseIndex];
  if (current && !current.skipped && currentSetIndex + 1 < current.setTargets.length) {
    return {
      exerciseIndex: currentExerciseIndex,
      setIndex: currentSetIndex + 1,
      isNewExercise: false,
    };
  }

  const nextExercise = findFirstActionableSlot(plan, currentExerciseIndex + 1);
  if (nextExercise) {
    return {
      exerciseIndex: nextExercise.exerciseIndex,
      setIndex: nextExercise.setIndex,
      isNewExercise: true,
    };
  }

  return null;
}

function enterActivePhaseForCurrentSlot(
  state: GuidedEngineState,
  plan: GuidedExercisePlanItem[],
  preserveLeftSide: boolean
): GuidedEngineState {
  const ex = plan[state.exerciseIndex];
  if (!ex) {
    return {
      ...state,
      phase: 'workout_complete',
      isPaused: false,
      countdownSecondsLeft: 0,
      restSecondsLeft: 0,
      restTotalSeconds: 0,
    };
  }

  const target = getSetTarget(plan, state.exerciseIndex, state.setIndex);
  const side = preserveLeftSide ? state.side : initialSideFor(ex.trackingType);
  const leftSideCompleted = preserveLeftSide ? state.leftSideCompleted : 0;

  if (isHoldTracking(ex.trackingType)) {
    return {
      ...state,
      phase: 'active_hold',
      side,
      currentRep: 1,
      completedRepsThisSide: 0,
      leftSideCompleted,
      repProgress: 0.35,
      lastPhaseIdx: -1,
      countdownSecondsLeft: 0,
      holdElapsedSeconds: 0,
      holdTargetSeconds: getHoldTargetSeconds(ex.trackingType, target),
      restTotalSeconds: 0,
      restSecondsLeft: 0,
      lastAnnouncedSecond: 0,
    };
  }

  return {
    ...state,
    phase: 'active_rep',
    side,
    currentRep: 1,
    completedRepsThisSide: 0,
    leftSideCompleted,
    repProgress: 0,
    lastPhaseIdx: -1,
    countdownSecondsLeft: 0,
    holdElapsedSeconds: 0,
    holdTargetSeconds: 0,
    restTotalSeconds: 0,
    restSecondsLeft: 0,
    lastAnnouncedSecond: null,
  };
}

function completeSetAndTransition(
  state: GuidedEngineState,
  plan: GuidedExercisePlanItem[],
  completedValue: number,
  failedEarly: boolean,
  events: GuidedCueEvent[],
  donePrefix?: string
): { state: GuidedEngineState; events: GuidedCueEvent[] } {
  const ex = plan[state.exerciseIndex];
  if (!ex) {
    return {
      state: { ...state, phase: 'workout_complete', isPaused: false },
      events: [...events, { type: 'workout_complete' }],
    };
  }

  events.push({
    type: 'set_completed',
    exerciseId: ex.exerciseId,
    setIndex: state.setIndex,
    completedValue,
    failedEarly,
  });
  events.push({ type: 'haptic', pattern: [90, 50, 90] });

  const lastCompletedSetRef = {
    exerciseId: ex.exerciseId,
    setNumber: state.setIndex + 1,
  };

  const next = findNextSlot(plan, state.exerciseIndex, state.setIndex);
  if (!next) {
    const completeText = donePrefix
      ? `${donePrefix} Workout complete! Incredible effort.`
      : 'Workout complete! Incredible effort.';
    events.push({ type: 'speak', text: completeText, interrupt: true });
    events.push({ type: 'chime' });
    events.push({ type: 'workout_complete' });
    return {
      state: {
        ...state,
        phase: 'workout_complete',
        isPaused: false,
        repProgress: 0,
        lastPhaseIdx: -1,
        countdownSecondsLeft: 0,
        restTotalSeconds: 0,
        restSecondsLeft: 0,
        lastAnnouncedSecond: null,
        lastCompletedSetRef,
      },
      events,
    };
  }

  if (ex.restSeconds <= 0) {
    const nextEx = plan[next.exerciseIndex];
    const nextTarget = getSetTarget(plan, next.exerciseIndex, next.setIndex);
    if (next.isNewExercise) {
      events.push({ type: 'exercise_preview', exerciseIndex: next.exerciseIndex });
    }
    const readyText = next.isNewExercise
      ? `Next up: ${nextEx.name}. 5 seconds.`
      : 'Next set! 5 seconds.';
    events.push({
      type: 'speak',
      text: donePrefix ? `${donePrefix} ${readyText}` : readyText,
      interrupt: true,
    });

    return {
      state: {
        ...state,
        phase: 'get_ready',
        isPaused: false,
        exerciseIndex: next.exerciseIndex,
        setIndex: next.setIndex,
        side: initialSideFor(nextEx.trackingType),
        currentRep: 1,
        completedRepsThisSide: 0,
        leftSideCompleted: 0,
        repProgress: 0,
        lastPhaseIdx: -1,
        countdownSecondsLeft: GET_READY_SECONDS,
        holdElapsedSeconds: 0,
        holdTargetSeconds: isHoldTracking(nextEx.trackingType)
          ? getHoldTargetSeconds(nextEx.trackingType, nextTarget)
          : 0,
        restTotalSeconds: 0,
        restSecondsLeft: 0,
        lastAnnouncedSecond: null,
        lastCompletedSetRef,
      },
      events,
    };
  }

  if (next.isNewExercise && ex.restSeconds < 10) {
    events.push({ type: 'exercise_preview', exerciseIndex: next.exerciseIndex });
  }

  const restIntro = failedEarly
    ? `Set logged. Rest ${ex.restSeconds} seconds.`
    : donePrefix
      ? `${donePrefix} Rest ${ex.restSeconds} seconds.`
      : `Set complete! Rest ${ex.restSeconds} seconds.`;
  events.push({ type: 'speak', text: restIntro, interrupt: true });

  return {
    state: {
      ...state,
      phase: 'resting',
      isPaused: false,
      repProgress: 0,
      lastPhaseIdx: -1,
      countdownSecondsLeft: 0,
      restTotalSeconds: ex.restSeconds,
      restSecondsLeft: ex.restSeconds,
      lastAnnouncedSecond: null,
      lastCompletedSetRef,
    },
    events,
  };
}

export function createInitialGuidedState(
  plan: GuidedExercisePlanItem[]
): GuidedEngineState {
  const first = findFirstActionableSlot(plan, 0);
  if (!first) {
    return {
      phase: 'workout_complete',
      isPaused: false,
      targetsLocked: false,
      exerciseIndex: 0,
      setIndex: 0,
      side: 'none',
      currentRep: 1,
      completedRepsThisSide: 0,
      leftSideCompleted: 0,
      repProgress: 0,
      lastPhaseIdx: -1,
      countdownSecondsLeft: 0,
      holdElapsedSeconds: 0,
      holdTargetSeconds: 0,
      restTotalSeconds: 0,
      restSecondsLeft: 0,
      lastAnnouncedSecond: null,
      lastCompletedSetRef: null,
    };
  }

  const ex = plan[first.exerciseIndex];
  const target = getSetTarget(plan, first.exerciseIndex, first.setIndex);

  return {
    phase: 'pre_start',
    isPaused: false,
    targetsLocked: false,
    exerciseIndex: first.exerciseIndex,
    setIndex: first.setIndex,
    side: initialSideFor(ex.trackingType),
    currentRep: 1,
    completedRepsThisSide: 0,
    leftSideCompleted: 0,
    repProgress: 0,
    lastPhaseIdx: -1,
    countdownSecondsLeft: GET_READY_SECONDS,
    holdElapsedSeconds: 0,
    holdTargetSeconds: isHoldTracking(ex.trackingType)
      ? getHoldTargetSeconds(ex.trackingType, target)
      : 0,
    restTotalSeconds: 0,
    restSecondsLeft: 0,
    lastAnnouncedSecond: null,
    lastCompletedSetRef: null,
  };
}

export function hydrateGuidedState(
  saved: Partial<GuidedEngineState> | undefined,
  plan: GuidedExercisePlanItem[]
): GuidedEngineState {
  const base = createInitialGuidedState(plan);
  if (!saved || !saved.targetsLocked) {
    return base;
  }

  if (saved.phase === 'workout_complete' || base.phase === 'workout_complete') {
    return {
      ...base,
      phase: 'workout_complete',
      targetsLocked: true,
      isPaused: false,
      lastCompletedSetRef: saved.lastCompletedSetRef ?? null,
    };
  }

  const exIdx =
    typeof saved.exerciseIndex === 'number' &&
    saved.exerciseIndex >= 0 &&
    saved.exerciseIndex < plan.length &&
    !plan[saved.exerciseIndex].skipped
      ? saved.exerciseIndex
      : base.exerciseIndex;

  const ex = plan[exIdx];
  const setIdx =
    typeof saved.setIndex === 'number' &&
    saved.setIndex >= 0 &&
    saved.setIndex < ex.setTargets.length
      ? saved.setIndex
      : Math.min(ex.completedSetCount, Math.max(0, ex.setTargets.length - 1));

  if (
    saved.phase === 'resting' &&
    typeof saved.restSecondsLeft === 'number' &&
    saved.restSecondsLeft > 0
  ) {
    const restTotal = Math.max(
      typeof saved.restTotalSeconds === 'number' ? saved.restTotalSeconds : 0,
      saved.restSecondsLeft
    );
    return {
      ...base,
      phase: 'resting',
      isPaused: true,
      targetsLocked: true,
      exerciseIndex: exIdx,
      setIndex: setIdx,
      side: initialSideFor(ex.trackingType),
      restTotalSeconds: restTotal,
      restSecondsLeft: saved.restSecondsLeft,
      lastAnnouncedSecond: null,
      lastCompletedSetRef: saved.lastCompletedSetRef ?? null,
    };
  }

  const target = getSetTarget(plan, exIdx, setIdx);
  return {
    ...base,
    phase: 'get_ready',
    isPaused: true,
    targetsLocked: true,
    exerciseIndex: exIdx,
    setIndex: setIdx,
    side: initialSideFor(ex.trackingType),
    currentRep: 1,
    completedRepsThisSide: 0,
    leftSideCompleted: 0,
    repProgress: 0,
    lastPhaseIdx: -1,
    countdownSecondsLeft: GET_READY_SECONDS,
    holdElapsedSeconds: 0,
    holdTargetSeconds: isHoldTracking(ex.trackingType)
      ? getHoldTargetSeconds(ex.trackingType, target)
      : 0,
    restTotalSeconds: 0,
    restSecondsLeft: 0,
    lastAnnouncedSecond: null,
    lastCompletedSetRef: saved.lastCompletedSetRef ?? null,
  };
}

export function startGuidedWorkout(
  state: GuidedEngineState,
  plan: GuidedExercisePlanItem[]
): { state: GuidedEngineState; events: GuidedCueEvent[] } {
  if (state.phase !== 'pre_start') {
    return { state, events: [] };
  }

  const first = findFirstActionableSlot(plan, state.exerciseIndex) ??
    findFirstActionableSlot(plan, 0);

  if (!first) {
    return {
      state: {
        ...state,
        phase: 'workout_complete',
        targetsLocked: true,
        isPaused: false,
      },
      events: [{ type: 'workout_complete' }],
    };
  }

  const ex = plan[first.exerciseIndex];
  const target = getSetTarget(plan, first.exerciseIndex, first.setIndex);

  return {
    state: {
      ...state,
      phase: 'get_ready',
      isPaused: false,
      targetsLocked: true,
      exerciseIndex: first.exerciseIndex,
      setIndex: first.setIndex,
      side: initialSideFor(ex.trackingType),
      currentRep: 1,
      completedRepsThisSide: 0,
      leftSideCompleted: 0,
      repProgress: 0,
      lastPhaseIdx: -1,
      countdownSecondsLeft: GET_READY_SECONDS,
      holdElapsedSeconds: 0,
      holdTargetSeconds: isHoldTracking(ex.trackingType)
        ? getHoldTargetSeconds(ex.trackingType, target)
        : 0,
      restTotalSeconds: 0,
      restSecondsLeft: 0,
      lastAnnouncedSecond: null,
    },
    events: [
      { type: 'speak', text: `Get ready for ${ex.name}. 5 seconds.`, interrupt: true },
      { type: 'haptic', pattern: 50 },
    ],
  };
}

export function tickGuidedState(
  state: GuidedEngineState,
  dtMs: number,
  plan: GuidedExercisePlanItem[]
): { state: GuidedEngineState; events: GuidedCueEvent[] } {
  if (
    state.isPaused ||
    state.phase === 'pre_start' ||
    state.phase === 'workout_complete'
  ) {
    return { state, events: [] };
  }

  const clampedDtMs = Math.min(
    MAX_TICK_DT_MS,
    Math.max(0, Number.isFinite(dtMs) ? dtMs : 0)
  );
  if (clampedDtMs === 0) {
    return { state, events: [] };
  }

  const dtSec = clampedDtMs / 1000;
  const events: GuidedCueEvent[] = [];

  if (state.phase === 'get_ready' || state.phase === 'switch_side') {
    const nextCountdown = Math.max(0, state.countdownSecondsLeft - dtSec);
    if (nextCountdown <= EPS) {
      events.push({ type: 'speak', text: 'Go!', interrupt: true });
      events.push({ type: 'haptic', pattern: 60 });
      const nextState = enterActivePhaseForCurrentSlot(
        state,
        plan,
        state.phase === 'switch_side'
      );
      return { state: nextState, events };
    }

    const sec = Math.ceil(nextCountdown - EPS);
    let lastAnnouncedSecond = state.lastAnnouncedSecond;
    if ((sec === 3 || sec === 2 || sec === 1) && lastAnnouncedSecond !== sec) {
      events.push({ type: 'speak', text: String(sec), interrupt: true });
      lastAnnouncedSecond = sec;
    }

    return {
      state: {
        ...state,
        countdownSecondsLeft: nextCountdown,
        lastAnnouncedSecond,
      },
      events,
    };
  }

  if (state.phase === 'active_rep') {
    const ex = plan[state.exerciseIndex];
    if (!ex) {
      return {
        state: { ...state, phase: 'workout_complete', isPaused: false },
        events: [{ type: 'workout_complete' }],
      };
    }

    const target = getSetTarget(plan, state.exerciseIndex, state.setIndex);
    const profile = getExerciseTempoProfile(ex.exerciseId, ex.illustrationKey);
    const nextProgress = state.repProgress + dtSec / profile.cycleSec;

    if (nextProgress >= 1 - EPS) {
      const lastPhaseIdx = profile.phases.length - 1;
      if (state.lastPhaseIdx !== lastPhaseIdx) {
        const cue = getGuidedRepVoiceCue(lastPhaseIdx, state.currentRep, target, profile);
        if (cue) {
          events.push({
            type: 'speak',
            text: cue.text,
            interrupt: cue.priority === 'rep',
            skipIfBusy: cue.priority === 'phase',
          });
        }
      }

      const nextCompleted = state.completedRepsThisSide + 1;
      if (nextCompleted >= target) {
        if (ex.trackingType === 'reps_per_side' && state.side === 'left') {
          events.push({
            type: 'speak',
            text: 'Switch sides! 5 seconds.',
            interrupt: true,
          });
          events.push({ type: 'haptic', pattern: [60, 40, 60] });
          return {
            state: {
              ...state,
              phase: 'switch_side',
              side: 'right',
              leftSideCompleted: nextCompleted,
              completedRepsThisSide: 0,
              currentRep: 1,
              repProgress: 0,
              lastPhaseIdx: -1,
              countdownSecondsLeft: SWITCH_SIDE_SECONDS,
              lastAnnouncedSecond: null,
            },
            events,
          };
        }

        return completeSetAndTransition(state, plan, target, false, events);
      }

      return {
        state: {
          ...state,
          completedRepsThisSide: nextCompleted,
          currentRep: state.currentRep + 1,
          repProgress: Math.max(0, nextProgress - 1),
          lastPhaseIdx: -1,
        },
        events,
      };
    }

    const phaseIdx = getTempoPhaseIndex(nextProgress, profile);
    if (phaseIdx !== state.lastPhaseIdx) {
      const cue = getGuidedRepVoiceCue(phaseIdx, state.currentRep, target, profile);
      if (cue) {
        events.push({
          type: 'speak',
          text: cue.text,
          interrupt: cue.priority === 'rep',
          skipIfBusy: cue.priority === 'phase',
        });
      }
    }

    return {
      state: {
        ...state,
        repProgress: nextProgress,
        lastPhaseIdx: phaseIdx,
      },
      events,
    };
  }

  if (state.phase === 'active_hold') {
    const ex = plan[state.exerciseIndex];
    if (!ex) {
      return {
        state: { ...state, phase: 'workout_complete', isPaused: false },
        events: [{ type: 'workout_complete' }],
      };
    }

    const target = getSetTarget(plan, state.exerciseIndex, state.setIndex);
    const holdTargetSeconds =
      state.holdTargetSeconds > 0
        ? state.holdTargetSeconds
        : getHoldTargetSeconds(ex.trackingType, target);

    const nextElapsed = state.holdElapsedSeconds + dtSec;
    const nextRepProgress =
      0.35 + 0.3 * (0.5 + 0.5 * Math.sin(nextElapsed * 1.4));

    if (nextElapsed >= holdTargetSeconds - EPS) {
      if (ex.trackingType === 'seconds_per_side' && state.side === 'left') {
        events.push({
          type: 'speak',
          text: 'Switch sides! 5 seconds.',
          interrupt: true,
        });
        events.push({ type: 'haptic', pattern: [60, 40, 60] });
        return {
          state: {
            ...state,
            phase: 'switch_side',
            side: 'right',
            leftSideCompleted: holdTargetSeconds,
            holdElapsedSeconds: 0,
            holdTargetSeconds,
            repProgress: 0,
            lastPhaseIdx: -1,
            countdownSecondsLeft: SWITCH_SIDE_SECONDS,
            lastAnnouncedSecond: null,
          },
          events,
        };
      }

      return completeSetAndTransition(state, plan, target, false, events, 'Done!');
    }

    const wholeElapsed = Math.floor(nextElapsed + EPS);
    let lastAnnouncedSecond = state.lastAnnouncedSecond;
    if (wholeElapsed > 0 && wholeElapsed !== lastAnnouncedSecond) {
      const secsRemaining = holdTargetSeconds - wholeElapsed;
      if (secsRemaining === 3 || secsRemaining === 2 || secsRemaining === 1) {
        events.push({ type: 'speak', text: String(secsRemaining), interrupt: true });
      } else if (ex.trackingType === 'minutes') {
        if (wholeElapsed % 60 === 0) {
          const mins = wholeElapsed / 60;
          events.push({
            type: 'speak',
            text: `${mins} ${mins === 1 ? 'minute' : 'minutes'}`,
            interrupt: false,
            skipIfBusy: true,
          });
        }
      } else {
        const cue = getHoldStopwatchVoiceCue(wholeElapsed, holdTargetSeconds);
        if (cue) {
          events.push({
            type: 'speak',
            text: cue,
            interrupt: false,
            skipIfBusy: true,
          });
        }
      }
      lastAnnouncedSecond = wholeElapsed;
    }

    return {
      state: {
        ...state,
        holdElapsedSeconds: nextElapsed,
        holdTargetSeconds,
        repProgress: nextRepProgress,
        lastAnnouncedSecond,
      },
      events,
    };
  }

  if (state.phase === 'resting') {
    const nextRest = Math.max(0, state.restSecondsLeft - dtSec);
    const next = findNextSlot(plan, state.exerciseIndex, state.setIndex);

    if (nextRest <= EPS) {
      events.push({ type: 'chime' });
      events.push({ type: 'haptic', pattern: [90, 50, 90] });
      const zeroCue = getRestCountdownVoiceCue(0, state.restTotalSeconds);
      if (zeroCue) {
        events.push({ type: 'speak', text: zeroCue, interrupt: true });
      }

      if (!next) {
        events.push({ type: 'workout_complete' });
        return {
          state: {
            ...state,
            phase: 'workout_complete',
            isPaused: false,
            restSecondsLeft: 0,
            restTotalSeconds: 0,
            lastAnnouncedSecond: 0,
          },
          events,
        };
      }

      const advancedState: GuidedEngineState = {
        ...state,
        exerciseIndex: next.exerciseIndex,
        setIndex: next.setIndex,
      };
      return {
        state: enterActivePhaseForCurrentSlot(advancedState, plan, false),
        events,
      };
    }

    const sec = Math.ceil(nextRest - EPS);
    let lastAnnouncedSecond = state.lastAnnouncedSecond;
    if (sec !== lastAnnouncedSecond) {
      if (next && next.isNewExercise && sec === 10) {
        events.push({ type: 'exercise_preview', exerciseIndex: next.exerciseIndex });
      }
      const cue = getRestCountdownVoiceCue(sec, state.restTotalSeconds);
      if (cue) {
        events.push({
          type: 'speak',
          text: cue,
          interrupt: sec <= 5,
          skipIfBusy: sec > 5,
        });
      }
      lastAnnouncedSecond = sec;
    }

    return {
      state: {
        ...state,
        restSecondsLeft: nextRest,
        lastAnnouncedSecond,
      },
      events,
    };
  }

  return { state, events: [] };
}

export function hitFailure(
  state: GuidedEngineState,
  plan: GuidedExercisePlanItem[]
): { state: GuidedEngineState; events: GuidedCueEvent[] } {
  if (
    state.phase !== 'active_rep' &&
    state.phase !== 'active_hold' &&
    state.phase !== 'switch_side'
  ) {
    return { state, events: [] };
  }

  const ex = plan[state.exerciseIndex];
  if (!ex) {
    return { state, events: [] };
  }

  let completedValue = 0;
  switch (ex.trackingType) {
    case 'reps':
      completedValue = state.completedRepsThisSide;
      break;
    case 'reps_per_side':
      if (state.side === 'left' && state.phase !== 'switch_side') {
        completedValue = state.completedRepsThisSide;
      } else {
        completedValue = Math.min(state.leftSideCompleted, state.completedRepsThisSide);
      }
      break;
    case 'seconds':
      completedValue = Math.floor(state.holdElapsedSeconds + EPS);
      break;
    case 'seconds_per_side':
      if (state.side === 'left' && state.phase !== 'switch_side') {
        completedValue = Math.floor(state.holdElapsedSeconds + EPS);
      } else {
        completedValue = Math.min(
          state.leftSideCompleted,
          Math.floor(state.holdElapsedSeconds + EPS)
        );
      }
      break;
    case 'minutes':
      completedValue = Math.floor((state.holdElapsedSeconds + EPS) / 60);
      break;
  }

  return completeSetAndTransition(
    { ...state, isPaused: false },
    plan,
    Math.max(0, completedValue),
    true,
    []
  );
}

export function toggleGuidedPause(
  state: GuidedEngineState,
  forcePause?: boolean
): { state: GuidedEngineState; events: GuidedCueEvent[] } {
  if (state.phase === 'pre_start' || state.phase === 'workout_complete') {
    return { state, events: [] };
  }

  const nextPaused = forcePause !== undefined ? forcePause : !state.isPaused;
  if (nextPaused === state.isPaused) {
    return { state, events: [] };
  }

  return {
    state: { ...state, isPaused: nextPaused },
    events: nextPaused ? [] : [{ type: 'speak', text: 'Resuming.', interrupt: true }],
  };
}

export function addExtraRest(
  state: GuidedEngineState,
  extraSeconds: number
): GuidedEngineState {
  if (
    state.phase !== 'resting' ||
    !Number.isFinite(extraSeconds) ||
    extraSeconds <= 0
  ) {
    return state;
  }

  return {
    ...state,
    restSecondsLeft: state.restSecondsLeft + extraSeconds,
    restTotalSeconds: state.restTotalSeconds + extraSeconds,
  };
}

export function applyPauseSkipExercise(
  state: GuidedEngineState,
  planAfterSkip: GuidedExercisePlanItem[]
): { state: GuidedEngineState; events: GuidedCueEvent[] } {
  const nextSlot =
    findFirstActionableSlot(planAfterSkip, state.exerciseIndex) ??
    findFirstActionableSlot(planAfterSkip, 0);

  if (!nextSlot) {
    return {
      state: {
        ...state,
        phase: 'workout_complete',
        isPaused: false,
        repProgress: 0,
        countdownSecondsLeft: 0,
        restSecondsLeft: 0,
        restTotalSeconds: 0,
        lastAnnouncedSecond: null,
      },
      events: [{ type: 'workout_complete' }],
    };
  }

  const nextEx = planAfterSkip[nextSlot.exerciseIndex];
  const nextTarget = getSetTarget(
    planAfterSkip,
    nextSlot.exerciseIndex,
    nextSlot.setIndex
  );

  return {
    state: {
      ...state,
      phase: 'get_ready',
      exerciseIndex: nextSlot.exerciseIndex,
      setIndex: nextSlot.setIndex,
      side: initialSideFor(nextEx.trackingType),
      currentRep: 1,
      completedRepsThisSide: 0,
      leftSideCompleted: 0,
      repProgress: 0,
      lastPhaseIdx: -1,
      countdownSecondsLeft: GET_READY_SECONDS,
      holdElapsedSeconds: 0,
      holdTargetSeconds: isHoldTracking(nextEx.trackingType)
        ? getHoldTargetSeconds(nextEx.trackingType, nextTarget)
        : 0,
      restTotalSeconds: 0,
      restSecondsLeft: 0,
      lastAnnouncedSecond: null,
    },
    events: [{ type: 'exercise_preview', exerciseIndex: nextSlot.exerciseIndex }],
  };
}

export function applyPauseSwapExercise(
  state: GuidedEngineState,
  planAfterSwap: GuidedExercisePlanItem[]
): { state: GuidedEngineState; events: GuidedCueEvent[] } {
  const swappedEx = planAfterSwap[state.exerciseIndex];
  if (!swappedEx || swappedEx.skipped || swappedEx.setTargets.length === 0) {
    return applyPauseSkipExercise(state, planAfterSwap);
  }

  const nextSetIndex =
    swappedEx.completedSetCount < swappedEx.setTargets.length
      ? Math.max(0, swappedEx.completedSetCount)
      : 0;
  const nextTarget = getSetTarget(planAfterSwap, state.exerciseIndex, nextSetIndex);

  return {
    state: {
      ...state,
      phase: 'get_ready',
      setIndex: nextSetIndex,
      side: initialSideFor(swappedEx.trackingType),
      currentRep: 1,
      completedRepsThisSide: 0,
      leftSideCompleted: 0,
      repProgress: 0,
      lastPhaseIdx: -1,
      countdownSecondsLeft: GET_READY_SECONDS,
      holdElapsedSeconds: 0,
      holdTargetSeconds: isHoldTracking(swappedEx.trackingType)
        ? getHoldTargetSeconds(swappedEx.trackingType, nextTarget)
        : 0,
      restTotalSeconds: 0,
      restSecondsLeft: 0,
      lastAnnouncedSecond: null,
    },
    events: [{ type: 'exercise_preview', exerciseIndex: state.exerciseIndex }],
  };
}
