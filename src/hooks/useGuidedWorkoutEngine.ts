import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addExtraRest,
  applyPauseSkipExercise,
  applyPauseSwapExercise,
  hitFailure,
  hydrateGuidedState,
  startGuidedWorkout,
  tickGuidedState,
  toggleGuidedPause,
  type GuidedCueEvent,
  type GuidedEngineState,
  type GuidedExercisePlanItem,
} from '../services/guidedWorkoutEngine';
import { playRestCompleteChime, triggerHaptic } from '../utils/audio';
import { speakCoach, stopVoiceCoach } from '../utils/voiceCoach';

export interface UseGuidedWorkoutEngineOptions {
  plan: GuidedExercisePlanItem[];
  initialGuidedState?: Partial<GuidedEngineState>;
  voiceEnabled: boolean;
  onSetCompleted: (payload: {
    exerciseId: string;
    setIndex: number;
    completedValue: number;
    failedEarly: boolean;
  }) => void;
  onExercisePreview: (exerciseIndex: number) => void;
  onWorkoutComplete: () => void;
  onAutoPaused?: () => void;
}

export interface UseGuidedWorkoutEngineResult {
  engine: GuidedEngineState;
  start: () => void;
  togglePause: (forcePause?: boolean) => void;
  triggerHitFailure: () => void;
  extendRest: (seconds: number) => void;
  onExerciseSkipped: (planAfterSkip: GuidedExercisePlanItem[]) => void;
  onExerciseSwapped: (planAfterSwap: GuidedExercisePlanItem[]) => void;
}

export function useGuidedWorkoutEngine(
  options: UseGuidedWorkoutEngineOptions
): UseGuidedWorkoutEngineResult {
  const {
    plan,
    initialGuidedState,
    voiceEnabled,
    onSetCompleted,
    onExercisePreview,
    onWorkoutComplete,
    onAutoPaused,
  } = options;

  const [engine, setEngine] = useState<GuidedEngineState>(() =>
    hydrateGuidedState(initialGuidedState, plan)
  );

  // Refs keep the master clock and callbacks StrictMode-safe with zero side effects inside setState updaters.
  const stateRef = useRef<GuidedEngineState>(engine);
  stateRef.current = engine;

  const planRef = useRef<GuidedExercisePlanItem[]>(plan);
  planRef.current = plan;

  const voiceEnabledRef = useRef<boolean>(voiceEnabled);
  voiceEnabledRef.current = voiceEnabled;

  const callbacksRef = useRef({
    onSetCompleted,
    onExercisePreview,
    onWorkoutComplete,
    onAutoPaused,
  });
  callbacksRef.current = {
    onSetCompleted,
    onExercisePreview,
    onWorkoutComplete,
    onAutoPaused,
  };

  const emitEvents = useCallback((events: GuidedCueEvent[]) => {
    for (const event of events) {
      switch (event.type) {
        case 'speak':
          if (voiceEnabledRef.current) {
            speakCoach(event.text, {
              interrupt: event.interrupt,
              skipIfBusy: event.skipIfBusy,
              rate: event.rate,
            });
          }
          break;
        case 'chime':
          playRestCompleteChime();
          break;
        case 'haptic':
          triggerHaptic(event.pattern);
          break;
        case 'set_completed':
          callbacksRef.current.onSetCompleted({
            exerciseId: event.exerciseId,
            setIndex: event.setIndex,
            completedValue: event.completedValue,
            failedEarly: event.failedEarly,
          });
          break;
        case 'exercise_preview':
          callbacksRef.current.onExercisePreview(event.exerciseIndex);
          break;
        case 'workout_complete':
          callbacksRef.current.onWorkoutComplete();
          break;
      }
    }
  }, []);

  const commitTransition = useCallback(
    (result: { state: GuidedEngineState; events: GuidedCueEvent[] }) => {
      if (result.state !== stateRef.current) {
        stateRef.current = result.state;
        setEngine(result.state);
      }
      if (result.events.length > 0) {
        emitEvents(result.events);
      }
    },
    [emitEvents]
  );

  const isRunning =
    engine.phase !== 'pre_start' &&
    engine.phase !== 'workout_complete' &&
    !engine.isPaused;

  // Drift-free master clock driven by requestAnimationFrame + performance.now() deltas
  useEffect(() => {
    if (!isRunning || typeof window === 'undefined') return;

    let rafId = 0;
    let lastTimestamp: number | null = null;
    let cancelled = false;

    const frame = (now: number) => {
      if (cancelled) return;
      const dtMs = lastTimestamp === null ? 0 : now - lastTimestamp;
      lastTimestamp = now;

      if (dtMs > 0) {
        const result = tickGuidedState(stateRef.current, dtMs, planRef.current);
        commitTransition(result);
      }

      if (
        !cancelled &&
        !stateRef.current.isPaused &&
        stateRef.current.phase !== 'pre_start' &&
        stateRef.current.phase !== 'workout_complete'
      ) {
        rafId = window.requestAnimationFrame(frame);
      }
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [isRunning, commitTransition]);

  // Auto-pause and silence voice coach if the tab/app is backgrounded
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'hidden') return;
      const cur = stateRef.current;
      if (
        cur.phase === 'pre_start' ||
        cur.phase === 'workout_complete' ||
        cur.isPaused
      ) {
        return;
      }
      stopVoiceCoach();
      const result = toggleGuidedPause(cur, true);
      commitTransition(result);
      callbacksRef.current.onAutoPaused?.();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [commitTransition]);

  // Screen Wake Lock while actively running (gracefully degrades if unsupported)
  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    if (!isRunning || !navigator.wakeLock?.request) return;

    let active = true;
    let sentinel: WakeLockSentinel | null = null;

    navigator.wakeLock
      .request('screen')
      .then((lock) => {
        if (!active) {
          void lock.release().catch(() => {});
          return;
        }
        sentinel = lock;
      })
      .catch(() => {
        // Ignore permission/battery-saver errors gracefully
      });

    return () => {
      active = false;
      if (sentinel && !sentinel.released) {
        void sentinel.release().catch(() => {});
      }
    };
  }, [isRunning]);

  // Silence voice coach on unmount
  useEffect(() => {
    return () => {
      stopVoiceCoach();
    };
  }, []);

  const start = useCallback(() => {
    const result = startGuidedWorkout(stateRef.current, planRef.current);
    commitTransition(result);
  }, [commitTransition]);

  const togglePause = useCallback(
    (forcePause?: boolean) => {
      const result = toggleGuidedPause(stateRef.current, forcePause);
      if (result.state.isPaused) {
        stopVoiceCoach();
      }
      commitTransition(result);
    },
    [commitTransition]
  );

  const triggerHitFailure = useCallback(() => {
    const result = hitFailure(stateRef.current, planRef.current);
    commitTransition(result);
  }, [commitTransition]);

  const extendRest = useCallback((seconds: number) => {
    const nextState = addExtraRest(stateRef.current, seconds);
    if (nextState !== stateRef.current) {
      stateRef.current = nextState;
      setEngine(nextState);
    }
  }, []);

  const onExerciseSkipped = useCallback(
    (planAfterSkip: GuidedExercisePlanItem[]) => {
      planRef.current = planAfterSkip;
      const result = applyPauseSkipExercise(stateRef.current, planAfterSkip);
      commitTransition(result);
    },
    [commitTransition]
  );

  const onExerciseSwapped = useCallback(
    (planAfterSwap: GuidedExercisePlanItem[]) => {
      planRef.current = planAfterSwap;
      const result = applyPauseSwapExercise(stateRef.current, planAfterSwap);
      commitTransition(result);
    },
    [commitTransition]
  );

  return {
    engine,
    start,
    togglePause,
    triggerHitFailure,
    extendRest,
    onExerciseSkipped,
    onExerciseSwapped,
  };
}
