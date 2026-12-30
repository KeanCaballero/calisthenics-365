import { describe, expect, it } from 'vitest';
import {
  EXERCISE_TEMPO_BY_ID,
  EXERCISE_TEMPO_PROFILES,
  getExerciseTempoProfile,
  getGuidedRepVoiceCue,
  getTempoPhaseIndex,
  type TempoVoiceProfile,
} from '../utils/voiceCoach';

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
