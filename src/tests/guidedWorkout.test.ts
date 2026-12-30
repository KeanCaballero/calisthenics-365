import { describe, expect, it } from 'vitest';
import {
  EXERCISE_TEMPO_BY_ID,
  EXERCISE_TEMPO_PROFILES,
  getExerciseTempoProfile,
  getGuidedRepVoiceCue,
  getTempoPhaseIndex,
  type TempoVoiceProfile,
} from '../utils/voiceCoach';
import {
  addExtraRest,
  applyPauseSkipExercise,
  applyPauseSwapExercise,
  createInitialGuidedState,
  hitFailure,
  hydrateGuidedState,
  startGuidedWorkout,
  tickGuidedState,
  toggleGuidedPause,
  type GuidedCueEvent,
  type GuidedEngineState,
  type GuidedExercisePlanItem,
} from '../services/guidedWorkoutEngine';

describe('Task 1: Per-Exercise Tempo Profiles & Weighted Phase Mapping', () => {
  it('returns calibrated slower tempo for slow-tempo-pushups than standard-pushups', () => {
    const slow = getExerciseTempoProfile('slow-tempo-pushups', 'pushup');
    const standard = getExerciseTempoProfile('standard-pushups', 'pushup');

    expect(standard.cycleSec).toBe(4.0);
    expect(slow.cycleSec).toBeGreaterThanOrEqual(5.0);
    expect(slow.cycleSec).toBeGreaterThan(standard.cycleSec);
    expect(slow.label).toContain('3s DOWN');
    expect(slow.phaseWeights).toEqual([0.6, 0.2, 0.2]);
  });

  it('returns calibrated slower tempo for slow-tempo-squats than bodyweight-squats', () => {
    const slow = getExerciseTempoProfile('slow-tempo-squats', 'squat');
    const standard = getExerciseTempoProfile('bodyweight-squats', 'squat');

    expect(standard.cycleSec).toBe(4.0);
    expect(slow.cycleSec).toBeGreaterThanOrEqual(5.0);
    expect(slow.cycleSec).toBeGreaterThan(standard.cycleSec);
    expect(slow.phaseWeights).toEqual([0.58, 0.2, 0.22]);
  });

  it('contains calibrated profiles for all expected key exercise IDs', () => {
    const expectedIds = [
      'standard-pushups',
      'incline-pushups',
      'slow-tempo-pushups',
      'diamond-pushups',
      'archer-pushups',
      'bodyweight-squats',
      'slow-tempo-squats',
      'split-squats',
      'bulgarian-split-squats',
      'pistol-squat-progression',
      'pull-ups',
      'chin-ups',
      'inverted-rows',
      'pike-pushups',
      'elevated-pike-pushups',
      'dead-bugs',
    ];

    for (const id of expectedIds) {
      const profile = EXERCISE_TEMPO_BY_ID[id];
      expect(profile).toBeDefined();
      expect(profile!.phases.length).toBeGreaterThanOrEqual(2);
      expect(profile!.spokenPhases).toHaveLength(profile!.phases.length);
      expect(profile!.cycleSec).toBeGreaterThan(0);
      if (profile!.phaseWeights) {
        expect(profile!.phaseWeights).toHaveLength(profile!.phases.length);
      }
    }
  });

  it('falls back cleanly to EXERCISE_TEMPO_PROFILES[illustrationKey] for unknown or custom IDs', () => {
    expect(getExerciseTempoProfile('custom-my-pushup', 'pushup')).toEqual(
      EXERCISE_TEMPO_PROFILES.pushup
    );
    expect(getExerciseTempoProfile('unknown-exercise', 'glute_bridge')).toEqual(
      EXERCISE_TEMPO_PROFILES.glute_bridge
    );
    expect(getExerciseTempoProfile('', 'hollow_hold')).toEqual(
      EXERCISE_TEMPO_PROFILES.hollow_hold
    );
  });

  it('maps progress to phase index using phaseWeights and handles boundaries safely', () => {
    const weightedProfile: TempoVoiceProfile = {
      label: '3s DOWN · 1s PAUSE · 1s PRESS',
      phases: ['Lower', 'Pause', 'Press'],
      spokenPhases: ['Lower slow', 'Hold', 'Press up'],
      spokenIntro: 'Three seconds down, one second pause, one second press.',
      cycleSec: 5.0,
      phaseWeights: [0.6, 0.2, 0.2],
    };

    expect(getTempoPhaseIndex(0, weightedProfile)).toBe(0);
    expect(getTempoPhaseIndex(0.55, weightedProfile)).toBe(0);
    expect(getTempoPhaseIndex(0.65, weightedProfile)).toBe(1);
    expect(getTempoPhaseIndex(0.85, weightedProfile)).toBe(2);
    expect(getTempoPhaseIndex(1, weightedProfile)).toBe(2);
    expect(getTempoPhaseIndex(-0.2, weightedProfile)).toBe(0);
    expect(getTempoPhaseIndex(1.5, weightedProfile)).toBe(2);
  });

  it('falls back to equal phase slices when phaseWeights is omitted', () => {
    const equalProfile: TempoVoiceProfile = {
      label: 'EQUAL',
      phases: ['Phase 1', 'Phase 2', 'Phase 3'],
      spokenPhases: ['One', 'Two', 'Three'],
      spokenIntro: 'Equal tempo.',
      cycleSec: 3.0,
    };

    expect(getTempoPhaseIndex(0, equalProfile)).toBe(0);
    expect(getTempoPhaseIndex(0.2, equalProfile)).toBe(0);
    expect(getTempoPhaseIndex(0.5, equalProfile)).toBe(1);
    expect(getTempoPhaseIndex(0.8, equalProfile)).toBe(2);
    expect(getTempoPhaseIndex(1, equalProfile)).toBe(2);
  });

  it('returns phase cues on early phases and rep cues (with Last rep on final rep) on the final phase', () => {
    const profile = getExerciseTempoProfile('slow-tempo-pushups', 'pushup');
    const lastPhaseIdx = profile.phases.length - 1;

    const phase0 = getGuidedRepVoiceCue(0, 3, 8, profile);
    expect(phase0).toEqual({
      priority: 'phase',
      text: profile.spokenPhases[0],
    });

    const phase1 = getGuidedRepVoiceCue(1, 3, 8, profile);
    expect(phase1).toEqual({
      priority: 'phase',
      text: profile.spokenPhases[1],
    });

    const midRepFinalPhase = getGuidedRepVoiceCue(lastPhaseIdx, 3, 8, profile);
    expect(midRepFinalPhase).not.toBeNull();
    expect(midRepFinalPhase!.priority).toBe('rep');
    expect(midRepFinalPhase!.text).toContain('3');
    expect(midRepFinalPhase!.text).not.toContain('Last rep');

    const lastRepFinalPhase = getGuidedRepVoiceCue(lastPhaseIdx, 8, 8, profile);
    expect(lastRepFinalPhase).not.toBeNull();
    expect(lastRepFinalPhase!.priority).toBe('rep');
    expect(lastRepFinalPhase!.text).toContain('8');
    expect(lastRepFinalPhase!.text).toContain('Last rep');

    expect(getGuidedRepVoiceCue(-1, 1, 8, profile)).toBeNull();
    expect(getGuidedRepVoiceCue(lastPhaseIdx + 1, 1, 8, profile)).toBeNull();
    expect(getGuidedRepVoiceCue(0, 0, 8, profile)).toBeNull();
  });
});

function advanceTime(
  initialState: GuidedEngineState,
  totalMs: number,
  plan: GuidedExercisePlanItem[],
  stepMs = 100
): { state: GuidedEngineState; events: GuidedCueEvent[] } {
  let state = initialState;
  const events: GuidedCueEvent[] = [];
  let remaining = totalMs;
  while (remaining > 0) {
    const dt = Math.min(stepMs, remaining);
    const res = tickGuidedState(state, dt, plan);
    state = res.state;
    events.push(...res.events);
    remaining -= dt;
  }
  return { state, events };
}

function makePlanItem(
  overrides: Partial<GuidedExercisePlanItem> = {}
): GuidedExercisePlanItem {
  return {
    exerciseId: 'standard-pushups',
    name: 'Standard Push-Ups',
    illustrationKey: 'pushup',
    trackingType: 'reps',
    restSeconds: 30,
    setTargets: [3, 3],
    completedSetCount: 0,
    skipped: false,
    ...overrides,
  };
}

describe('Task 2: Pure Guided Workout State Machine', () => {
  it('starts in pre_start, locks targets on start, counts down 5s get_ready (3-2-1-Go!), and enters active_rep', () => {
    const plan = [makePlanItem()];
    const init = createInitialGuidedState(plan);

    expect(init.phase).toBe('pre_start');
    expect(init.targetsLocked).toBe(false);
    expect(init.isPaused).toBe(false);

    // Ticking in pre_start is a no-op
    const noOp = tickGuidedState(init, 100, plan);
    expect(noOp.state).toEqual(init);
    expect(noOp.events).toHaveLength(0);

    const started = startGuidedWorkout(init, plan);
    expect(started.state.phase).toBe('get_ready');
    expect(started.state.targetsLocked).toBe(true);
    expect(started.state.countdownSecondsLeft).toBe(5);

    const { state: activeState, events } = advanceTime(started.state, 5000, plan, 100);
    expect(activeState.phase).toBe('active_rep');
    expect(activeState.currentRep).toBe(1);
    expect(activeState.completedRepsThisSide).toBe(0);

    const spoken = events
      .filter((e): e is Extract<GuidedCueEvent, { type: 'speak' }> => e.type === 'speak')
      .map((e) => e.text);
    expect(spoken).toEqual(['3', '2', '1', 'Go!']);
  });

  it('advances active_rep tempo phases with proper cue priorities and completes set into resting', () => {
    const plan = [makePlanItem({ setTargets: [2, 2], restSeconds: 30 })];
    const started = startGuidedWorkout(createInitialGuidedState(plan), plan);
    const ready = advanceTime(started.state, 5000, plan, 100).state;
    expect(ready.phase).toBe('active_rep');

    // standard-pushups cycleSec = 4.0s, 2 reps = 8.0s
    const { state: afterSet, events } = advanceTime(ready, 8000, plan, 100);
    expect(afterSet.phase).toBe('resting');
    expect(afterSet.restSecondsLeft).toBe(30);
    expect(afterSet.restTotalSeconds).toBe(30);
    expect(afterSet.lastCompletedSetRef).toEqual({
      exerciseId: 'standard-pushups',
      setNumber: 1,
    });

    const speakEvents = events.filter(
      (e): e is Extract<GuidedCueEvent, { type: 'speak' }> => e.type === 'speak'
    );
    // Phase cues are non-interrupting with skipIfBusy: true
    expect(
      speakEvents.some((e) => e.text === 'Lowering chest' && !e.interrupt && e.skipIfBusy)
    ).toBe(true);
    // Rep cues interrupt and do not skipIfBusy
    expect(
      speakEvents.some((e) => e.text === 'Rep 1' && e.interrupt && !e.skipIfBusy)
    ).toBe(true);
    expect(
      speakEvents.some((e) => e.text === 'Last rep! 2' && e.interrupt && !e.skipIfBusy)
    ).toBe(true);

    const setDone = events.find((e) => e.type === 'set_completed');
    expect(setDone).toEqual({
      type: 'set_completed',
      exerciseId: 'standard-pushups',
      setIndex: 0,
      completedValue: 2,
      failedEarly: false,
    });
  });

  it('clamps dtMs to 100ms max (anti-cheat: huge frame jump cannot credit multiple reps)', () => {
    const plan = [makePlanItem({ setTargets: [5] })];
    const started = startGuidedWorkout(createInitialGuidedState(plan), plan);
    const active = advanceTime(started.state, 5000, plan, 100).state;

    // Simulate a 60-second background jump in a single tick
    const jumped = tickGuidedState(active, 60_000, plan);
    expect(jumped.state.phase).toBe('active_rep');
    expect(jumped.state.completedRepsThisSide).toBe(0);
    expect(jumped.state.currentRep).toBe(1);
    // 100ms / 4000ms = 0.025
    expect(jumped.state.repProgress).toBeCloseTo(0.025, 5);
  });

  it('handles hitFailure on Rep 1 (logs 0) and mid-set (logs completedRepsThisSide) and enters resting', () => {
    const plan = [makePlanItem({ setTargets: [5, 5], restSeconds: 45 })];
    const started = startGuidedWorkout(createInitialGuidedState(plan), plan);
    const active = advanceTime(started.state, 5000, plan, 100).state;

    // Fail during Rep 1 (after 1.5s)
    const midRep1 = advanceTime(active, 1500, plan, 100).state;
    const fail1 = hitFailure(midRep1, plan);
    expect(fail1.state.phase).toBe('resting');
    expect(fail1.state.restSecondsLeft).toBe(45);
    expect(fail1.events).toContainEqual({
      type: 'set_completed',
      exerciseId: 'standard-pushups',
      setIndex: 0,
      completedValue: 0,
      failedEarly: true,
    });

    // Fail mid-set after 2 completed reps (8.5s into 4s/rep)
    const midRep3 = advanceTime(active, 8500, plan, 100).state;
    expect(midRep3.completedRepsThisSide).toBe(2);
    expect(midRep3.currentRep).toBe(3);
    const failMid = hitFailure(midRep3, plan);
    expect(failMid.state.phase).toBe('resting');
    expect(failMid.events).toContainEqual({
      type: 'set_completed',
      exerciseId: 'standard-pushups',
      setIndex: 0,
      completedValue: 2,
      failedEarly: true,
    });
  });

  it('handles reps_per_side: left -> switch_side (5s) -> right -> complete, and right-side hitFailure logs Math.min', () => {
    const plan = [
      makePlanItem({
        exerciseId: 'split-squats',
        name: 'Split Squats',
        illustrationKey: 'lunge',
        trackingType: 'reps_per_side',
        restSeconds: 30,
        setTargets: [2, 2],
      }),
    ];
    // split-squats cycleSec = 4.4s -> 2 reps = 8.8s
    const started = startGuidedWorkout(createInitialGuidedState(plan), plan);
    const activeLeft = advanceTime(started.state, 5000, plan, 100).state;
    expect(activeLeft.side).toBe('left');

    const { state: switchState, events: switchEvents } = advanceTime(
      activeLeft,
      8800,
      plan,
      100
    );
    expect(switchState.phase).toBe('switch_side');
    expect(switchState.side).toBe('right');
    expect(switchState.leftSideCompleted).toBe(2);
    expect(switchState.countdownSecondsLeft).toBe(5);
    expect(switchEvents).toContainEqual(
      expect.objectContaining({ type: 'speak', text: 'Switch sides! 5 seconds.' })
    );

    // Wait out 5s switch_side -> active_rep on right
    const activeRight = advanceTime(switchState, 5000, plan, 100).state;
    expect(activeRight.phase).toBe('active_rep');
    expect(activeRight.side).toBe('right');
    expect(activeRight.leftSideCompleted).toBe(2);

    // Branch A: fail on right side after 1 rep -> Math.min(2, 1) = 1
    const afterOneRightRep = advanceTime(activeRight, 4500, plan, 100).state;
    expect(afterOneRightRep.completedRepsThisSide).toBe(1);
    const failRight = hitFailure(afterOneRightRep, plan);
    expect(failRight.events).toContainEqual({
      type: 'set_completed',
      exerciseId: 'split-squats',
      setIndex: 0,
      completedValue: 1,
      failedEarly: true,
    });

    // Branch B: complete right side -> logs full target (2)
    const { state: afterBoth, events: doneEvents } = advanceTime(
      activeRight,
      8800,
      plan,
      100
    );
    expect(afterBoth.phase).toBe('resting');
    expect(doneEvents).toContainEqual({
      type: 'set_completed',
      exerciseId: 'split-squats',
      setIndex: 0,
      completedValue: 2,
      failedEarly: false,
    });
  });

  it('handles seconds and seconds_per_side holds with 10s callouts, 3-2-1-Done!, oscillation, switch_side, and hitFailure', () => {
    const plan = [
      makePlanItem({
        exerciseId: 'side-plank',
        name: 'Side Plank',
        illustrationKey: 'side_plank',
        trackingType: 'seconds_per_side',
        restSeconds: 20,
        setTargets: [15],
      }),
    ];
    const started = startGuidedWorkout(createInitialGuidedState(plan), plan);
    const holdLeft = advanceTime(started.state, 5000, plan, 100).state;
    expect(holdLeft.phase).toBe('active_hold');
    expect(holdLeft.side).toBe('left');
    expect(holdLeft.holdTargetSeconds).toBe(15);

    // Mid-hold check (10.5s) -> repProgress oscillates in [0.35, 0.65]
    const midHold = advanceTime(holdLeft, 10_500, plan, 100);
    expect(midHold.state.repProgress).toBeGreaterThanOrEqual(0.35);
    expect(midHold.state.repProgress).toBeLessThanOrEqual(0.65);
    expect(
      midHold.events.some((e) => e.type === 'speak' && e.text === '10 seconds')
    ).toBe(true);

    // Early fail on left side at 10.5s -> logs 10
    const failLeft = hitFailure(midHold.state, plan);
    expect(failLeft.events).toContainEqual({
      type: 'set_completed',
      exerciseId: 'side-plank',
      setIndex: 0,
      completedValue: 10,
      failedEarly: true,
    });

    // Complete left side (remaining 4.5s) -> 3, 2, 1, switch_side
    const endLeft = advanceTime(midHold.state, 4500, plan, 100);
    expect(endLeft.state.phase).toBe('switch_side');
    expect(endLeft.state.side).toBe('right');
    expect(endLeft.state.leftSideCompleted).toBe(15);
    const leftCountdown = endLeft.events
      .filter((e): e is Extract<GuidedCueEvent, { type: 'speak' }> => e.type === 'speak')
      .map((e) => e.text);
    expect(leftCountdown).toEqual(expect.arrayContaining(['3', '2', '1']));

    // Finish switch_side (5s) -> active_hold right -> complete right (15s) -> workout_complete
    const holdRight = advanceTime(endLeft.state, 5000, plan, 100).state;
    expect(holdRight.phase).toBe('active_hold');
    expect(holdRight.side).toBe('right');

    const endRight = advanceTime(holdRight, 15_000, plan, 100);
    expect(endRight.state.phase).toBe('workout_complete');
    expect(
      endRight.events.some((e) => e.type === 'speak' && e.text.includes('Done!'))
    ).toBe(true);
    expect(endRight.events).toContainEqual({
      type: 'set_completed',
      exerciseId: 'side-plank',
      setIndex: 0,
      completedValue: 15,
      failedEarly: false,
    });
  });

  it('handles minutes tracking with 60s callouts and floored early hitFailure', () => {
    const plan = [
      makePlanItem({
        exerciseId: 'brisk-walk',
        name: 'Brisk Walk',
        illustrationKey: 'cardio',
        trackingType: 'minutes',
        restSeconds: 0,
        setTargets: [2],
      }),
    ];
    const started = startGuidedWorkout(createInitialGuidedState(plan), plan);
    const active = advanceTime(started.state, 5000, plan, 100).state;
    expect(active.phase).toBe('active_hold');
    expect(active.holdTargetSeconds).toBe(120);

    // Advance 90s -> emits 1 minute callout
    const at90s = advanceTime(active, 90_000, plan, 100);
    expect(
      at90s.events.some((e) => e.type === 'speak' && e.text === '1 minute')
    ).toBe(true);

    // Early hitFailure at 90s -> Math.floor(90 / 60) = 1 minute
    const failAt90s = hitFailure(at90s.state, plan);
    expect(failAt90s.events).toContainEqual({
      type: 'set_completed',
      exerciseId: 'brisk-walk',
      setIndex: 0,
      completedValue: 1,
      failedEarly: true,
    });
    expect(failAt90s.state.phase).toBe('workout_complete');
  });

  it('enforces unskippable rest, extends with addExtraRest, previews next exercise at 10s, auto-loops directly, and finishes with workout_complete', () => {
    const plan = [
      makePlanItem({
        exerciseId: 'standard-pushups',
        name: 'Standard Push-Ups',
        restSeconds: 20,
        setTargets: [1],
      }),
      makePlanItem({
        exerciseId: 'bodyweight-squats',
        name: 'Bodyweight Squats',
        illustrationKey: 'squat',
        restSeconds: 20,
        setTargets: [1],
      }),
    ];

    const started = startGuidedWorkout(createInitialGuidedState(plan), plan);
    const activeEx0 = advanceTime(started.state, 5000, plan, 100).state;

    // addExtraRest is ignored outside resting
    expect(addExtraRest(activeEx0, 15)).toEqual(activeEx0);

    // Complete ex0 set 0 (4.0s) -> resting 20s
    const resting = advanceTime(activeEx0, 4000, plan, 100).state;
    expect(resting.phase).toBe('resting');
    expect(resting.restSecondsLeft).toBe(20);

    // Negative / zero extra rest never shortens rest
    expect(addExtraRest(resting, -10).restSecondsLeft).toBe(20);
    expect(addExtraRest(resting, 0).restSecondsLeft).toBe(20);

    // Positive extra rest extends both restSecondsLeft and restTotalSeconds
    const extended = addExtraRest(resting, 10);
    expect(extended.restSecondsLeft).toBe(30);
    expect(extended.restTotalSeconds).toBe(30);

    // Tick through full 30s rest -> should preview ex1 at 10s, chime+haptic at 0, and enter active_rep directly!
    const afterRest = advanceTime(extended, 30_000, plan, 100);
    expect(afterRest.state.phase).toBe('active_rep');
    expect(afterRest.state.exerciseIndex).toBe(1);
    expect(afterRest.state.setIndex).toBe(0);

    const previewEvents = afterRest.events.filter((e) => e.type === 'exercise_preview');
    expect(previewEvents).toEqual([{ type: 'exercise_preview', exerciseIndex: 1 }]);
    expect(afterRest.events).toContainEqual({ type: 'chime' });
    expect(afterRest.events.some((e) => e.type === 'haptic')).toBe(true);

    // Complete ex1 set 0 (4.0s) -> workout_complete
    const finished = advanceTime(afterRest.state, 4000, plan, 100);
    expect(finished.state.phase).toBe('workout_complete');
    expect(finished.events).toContainEqual({ type: 'workout_complete' });
  });

  it('skips resting and enters 5s get_ready when restSeconds <= 0', () => {
    const plan = [makePlanItem({ restSeconds: 0, setTargets: [1, 1] })];
    const started = startGuidedWorkout(createInitialGuidedState(plan), plan);
    const active = advanceTime(started.state, 5000, plan, 100).state;

    const afterSet1 = advanceTime(active, 4000, plan, 100).state;
    expect(afterSet1.phase).toBe('get_ready');
    expect(afterSet1.countdownSecondsLeft).toBe(5);
    expect(afterSet1.setIndex).toBe(1);
  });

  it('hydrates locked mid-rest safely paused and resets mid-set refresh cleanly to 5s get_ready paused', () => {
    const plan = [makePlanItem({ restSeconds: 45, setTargets: [5, 5] })];

    // Unlocked saved state returns fresh initial state
    const unlocked = hydrateGuidedState({ targetsLocked: false, phase: 'resting' }, plan);
    expect(unlocked.phase).toBe('pre_start');
    expect(unlocked.targetsLocked).toBe(false);

    // Locked mid-rest preserves rest timer and pauses safely
    const midRest = hydrateGuidedState(
      {
        targetsLocked: true,
        phase: 'resting',
        isPaused: false,
        exerciseIndex: 0,
        setIndex: 0,
        restSecondsLeft: 27.4,
        restTotalSeconds: 45,
        lastCompletedSetRef: { exerciseId: 'standard-pushups', setNumber: 1 },
      },
      plan
    );
    expect(midRest.phase).toBe('resting');
    expect(midRest.targetsLocked).toBe(true);
    expect(midRest.isPaused).toBe(true);
    expect(midRest.restSecondsLeft).toBe(27.4);
    expect(midRest.restTotalSeconds).toBe(45);
    expect(midRest.lastCompletedSetRef).toEqual({
      exerciseId: 'standard-pushups',
      setNumber: 1,
    });

    // Locked mid-set resets unfinished set cleanly to 5s get_ready paused
    const midSet = hydrateGuidedState(
      {
        targetsLocked: true,
        phase: 'active_rep',
        isPaused: false,
        exerciseIndex: 0,
        setIndex: 1,
        currentRep: 4,
        completedRepsThisSide: 3,
      },
      plan
    );
    expect(midSet.phase).toBe('get_ready');
    expect(midSet.countdownSecondsLeft).toBe(5);
    expect(midSet.targetsLocked).toBe(true);
    expect(midSet.isPaused).toBe(true);
    expect(midSet.setIndex).toBe(1);
    expect(midSet.currentRep).toBe(1);
    expect(midSet.completedRepsThisSide).toBe(0);
  });

  it('supports toggleGuidedPause, applyPauseSkipExercise, and applyPauseSwapExercise', () => {
    const plan = [
      makePlanItem({ exerciseId: 'standard-pushups', name: 'Standard Push-Ups' }),
      makePlanItem({
        exerciseId: 'bodyweight-squats',
        name: 'Bodyweight Squats',
        illustrationKey: 'squat',
      }),
    ];

    const started = startGuidedWorkout(createInitialGuidedState(plan), plan);
    const active = advanceTime(started.state, 5000, plan, 100).state;

    // Pause freezes ticks
    const paused = toggleGuidedPause(active, true).state;
    expect(paused.isPaused).toBe(true);
    expect(tickGuidedState(paused, 100, plan).state).toEqual(paused);

    // Swap current exercise while paused
    const planAfterSwap = [
      makePlanItem({
        exerciseId: 'incline-pushups',
        name: 'Incline Push-Ups',
        setTargets: [10, 10],
      }),
      plan[1],
    ];
    const swapped = applyPauseSwapExercise(paused, planAfterSwap);
    expect(swapped.state.phase).toBe('get_ready');
    expect(swapped.state.exerciseIndex).toBe(0);
    expect(swapped.state.setIndex).toBe(0);
    expect(swapped.state.countdownSecondsLeft).toBe(5);
    expect(swapped.state.isPaused).toBe(true);
    expect(swapped.events).toContainEqual({ type: 'exercise_preview', exerciseIndex: 0 });

    // Skip current exercise while paused -> advances to exercise 1
    const planAfterSkip = [
      { ...planAfterSwap[0], skipped: true },
      plan[1],
    ];
    const skipped = applyPauseSkipExercise(swapped.state, planAfterSkip);
    expect(skipped.state.phase).toBe('get_ready');
    expect(skipped.state.exerciseIndex).toBe(1);
    expect(skipped.state.setIndex).toBe(0);
    expect(skipped.state.countdownSecondsLeft).toBe(5);
    expect(skipped.events).toContainEqual({ type: 'exercise_preview', exerciseIndex: 1 });

    // Skipping the last remaining exercise finishes the workout
    const allSkippedPlan = planAfterSkip.map((item) => ({ ...item, skipped: true }));
    const skippedAll = applyPauseSkipExercise(skipped.state, allSkippedPlan);
    expect(skippedAll.state.phase).toBe('workout_complete');
    expect(skippedAll.events).toContainEqual({ type: 'workout_complete' });
  });
});
