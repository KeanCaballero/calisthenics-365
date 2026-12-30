import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Info,
  Lock,
  Minus,
  Pause,
  Play,
  Plus,
  RefreshCw,
  SkipForward,
  Square,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { EXERCISE_MAP, EXERCISES } from '../data/exercises';
import { INTENSITY_PRESETS, getAdaptedTemplates } from '../data/program';
import { db } from '../db/database';
import { useAuth } from '../context/AuthContext';
import { useGuidedWorkoutEngine } from '../hooks/useGuidedWorkoutEngine';
import { motionTokens, springs } from '../lib/motionTokens';
import { syncAchievementsToDb } from '../services/achievements';
import type {
  GuidedEngineState,
  GuidedExercisePlanItem,
} from '../services/guidedWorkoutEngine';
import { evaluateExerciseProgression } from '../services/progression';
import type {
  AchievementRecord,
  Exercise,
  IntensityLevel,
  RecoveryLog,
  SetLog,
  SkippedExercise,
  SubstitutedExercise,
  TemplateExercise,
  TrackingType,
  UserProfile,
  WorkoutSession,
  WorkoutTemplate,
} from '../types';
import { triggerHaptic } from '../utils/audio';
import { formatDuration, getLocalDateString } from '../utils/dates';
import {
  getCoachPresetMeta,
  getCoachVoicePreset,
  getExerciseTempoProfile,
  getTempoPhaseIndex,
  getVoiceCoachEnabled,
  setVoiceCoachEnabled,
  speakCoach,
  stopVoiceCoach,
  type CoachVoicePresetId,
} from '../utils/voiceCoach';
import { ExerciseDetailModal } from './ExerciseDetailModal';
import { ExerciseIllustration } from './ExerciseIllustration';
import { VoiceCoachPicker } from './VoiceCoachPicker';
import {
  BlurIconSwap,
  HoldToConfirmButton,
  NumberPop,
  OriginMenuSelect,
} from './MicroInteractions';
import { useToast } from './ToastProvider';
import {
  AnimatedCheckmark,
  AnimatedCounter,
  Badge,
  Card,
  Modal,
} from './UiPrimitives';

export const ACTIVE_DRAFT_STORAGE_KEY = 'cali365_active_draft_v1';

interface DraftSet {
  setNumber: number;
  plannedTarget: number;
  completedValue: number;
  rir: number | null;
  completed: boolean;
  difficulty: 'easy' | 'moderate' | 'hard' | 'max';
  notes: string;
}

export interface SavedWorkoutDraft {
  sessionId: string;
  templateId: string;
  startedAt: string;
  elapsedSeconds: number;
  currentIndex: number;
  exercises: TemplateExercise[];
  setsByEx: Record<string, DraftSet[]>;
  skipped: SkippedExercise[];
  substitutions: SubstitutedExercise[];
  perceivedDifficulty: 1 | 2 | 3 | 4 | 5;
  sessionNotes: string;
  savedAt: string;
  guidedState?: Partial<GuidedEngineState>;
  sessionIntensity?: IntensityLevel;
}

export function loadWorkoutDraft(): SavedWorkoutDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedWorkoutDraft;
    if (!parsed?.templateId || !Array.isArray(parsed.exercises)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearWorkoutDraft(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(ACTIVE_DRAFT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

const EFFORT_OPTIONS = [
  { value: 'easy', label: 'Easy' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'hard', label: 'Hard' },
  { value: 'max', label: 'Max' },
];

function getUnitLabel(trackingType: TrackingType | undefined): string {
  if (trackingType === 'seconds' || trackingType === 'seconds_per_side') return 'sec';
  if (trackingType === 'minutes') return 'min';
  return 'reps';
}

function getClampedBounds(item: TemplateExercise): { minTarget: number; maxTarget: number } {
  const minTarget = Math.max(1, item.targetMin);
  const maxTarget = Math.max(minTarget, item.targetMax);
  return { minTarget, maxTarget };
}

function createInitialSetsForItem(
  item: TemplateExercise,
  intensity: IntensityLevel = 'moderate'
): DraftSet[] {
  const { minTarget } = getClampedBounds(item);
  const defaultRir = intensity === 'easy' ? 3 : intensity === 'max' ? 1 : 2;
  return Array.from({ length: Math.max(1, item.setsMin) }, (_, idx) => ({
    setNumber: idx + 1,
    plannedTarget: minTarget,
    completedValue: minTarget,
    rir: defaultRir,
    completed: false,
    difficulty: intensity,
    notes: '',
  }));
}

function buildGuidedPlan(
  exercisesList: TemplateExercise[],
  exMap: Record<string, Exercise>,
  setsMap: Record<string, DraftSet[]>,
  skippedList: SkippedExercise[]
): GuidedExercisePlanItem[] {
  const skippedIds = new Set(skippedList.map((s) => s.exerciseId));
  return exercisesList.map((item) => {
    const ex = exMap[item.exerciseId];
    const sets = setsMap[item.exerciseId] ?? [];
    const { minTarget, maxTarget } = getClampedBounds(item);
    const setTargets = sets.map((s) => {
      const raw = Number.isFinite(s.plannedTarget) && s.plannedTarget > 0
        ? s.plannedTarget
        : s.completedValue;
      return Math.max(minTarget, Math.min(maxTarget, raw || minTarget));
    });
    const completedSetCount = sets.filter((s) => s.completed).length;

    return {
      exerciseId: item.exerciseId,
      name: ex?.name ?? item.exerciseId,
      illustrationKey: ex?.illustrationKey ?? 'pushup',
      trackingType: item.trackingType,
      restSeconds: item.restSeconds,
      setTargets,
      completedSetCount,
      skipped: skippedIds.has(item.exerciseId),
    };
  });
}

interface Props {
  template: WorkoutTemplate;
  initialDraft?: SavedWorkoutDraft | null;
  profile: UserProfile;
  allSessions: WorkoutSession[];
  allSetLogs: SetLog[];
  recoveryLogs: RecoveryLog[];
  customExercises?: Exercise[];
  onFinish: () => void;
  onCancel: () => void;
}

export const ActiveWorkoutSession: React.FC<Props> = ({
  template,
  initialDraft,
  profile,
  allSessions,
  allSetLogs,
  recoveryLogs,
  customExercises = [],
  onFinish,
  onCancel,
}) => {
  const allExercises = useMemo(
    () => [...EXERCISES, ...customExercises],
    [customExercises]
  );
  const exerciseMap = useMemo(
    () => ({
      ...EXERCISE_MAP,
      ...Object.fromEntries(customExercises.map((e) => [e.id, e])),
    }),
    [customExercises]
  );
  const reduced = useReducedMotion();
  const { showToast } = useToast();
  const { user, syncNow } = useAuth();

  const useDraft =
    initialDraft && initialDraft.templateId === template.id ? initialDraft : null;

  const [sessionIntensity, setSessionIntensity] = useState<IntensityLevel>(
    () => useDraft?.sessionIntensity ?? profile.intensityLevel ?? 'moderate'
  );

  const [sessionId] = useState(
    () =>
      useDraft?.sessionId ??
      `sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  );
  const [startedAt] = useState(() => useDraft?.startedAt ?? new Date().toISOString());
  const [elapsedSeconds, setElapsedSeconds] = useState(
    () => useDraft?.elapsedSeconds ?? 0
  );

  const [exercises, setExercises] = useState<TemplateExercise[]>(
    () => useDraft?.exercises ?? template.exercises.map((e) => ({ ...e }))
  );
  const [currentIndex, setCurrentIndex] = useState(() => useDraft?.currentIndex ?? 0);
  const [skipped, setSkipped] = useState<SkippedExercise[]>(() => useDraft?.skipped ?? []);
  const [substitutions, setSubstitutions] = useState<SubstitutedExercise[]>(
    () => useDraft?.substitutions ?? []
  );

  const [setsByEx, setSetsByEx] = useState<Record<string, DraftSet[]>>(() => {
    if (useDraft?.setsByEx) return useDraft.setsByEx;
    const map: Record<string, DraftSet[]> = {};
    const initIntensity = profile.intensityLevel ?? 'moderate';
    for (const item of template.exercises) {
      map[item.exerciseId] = createInitialSetsForItem(item, initIntensity);
    }
    return map;
  });

  // Global Voice Coach Toggle & Preset
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(() => getVoiceCoachEnabled());
  const [voicePresetId, setVoicePresetId] = useState<CoachVoicePresetId>(() =>
    getCoachVoicePreset()
  );

  // Modals & completion state
  const [detailExercise, setDetailExercise] = useState<Exercise | null>(null);
  const [showSkipModal, setShowSkipModal] = useState(false);
  const [skipReason, setSkipReason] = useState('Joint tightness / discomfort');
  const [showSubModal, setShowSubModal] = useState(false);
  const [showStopConfirm, setShowStopConfirm] = useState(false);
  const [showVoiceModal, setShowVoiceModal] = useState(false);

  const [phase, setPhase] = useState<'active' | 'review' | 'summary'>(() =>
    useDraft?.guidedState?.phase === 'workout_complete' ? 'review' : 'active'
  );
  const [perceivedDifficulty, setPerceivedDifficulty] = useState<1 | 2 | 3 | 4 | 5>(
    () => useDraft?.perceivedDifficulty ?? 3
  );
  const [sessionNotes, setSessionNotes] = useState(() => useDraft?.sessionNotes ?? '');
  const [saving, setSaving] = useState(false);
  const [savedSummary, setSavedSummary] = useState<{
    completedSets: number;
    totalReps: number;
    newAchievements: AchievementRecord[];
  } | null>(null);

  // Build guided plan from current session state
  const plan = useMemo<GuidedExercisePlanItem[]>(
    () => buildGuidedPlan(exercises, exerciseMap, setsByEx, skipped),
    [exercises, exerciseMap, setsByEx, skipped]
  );

  const handleEngineSetCompleted = useCallback(
    ({
      exerciseId,
      setIndex,
      completedValue,
      failedEarly,
    }: {
      exerciseId: string;
      setIndex: number;
      completedValue: number;
      failedEarly: boolean;
    }) => {
      const setNumber = setIndex + 1;
      setSetsByEx((prev) => ({
        ...prev,
        [exerciseId]: (prev[exerciseId] ?? []).map((s) =>
          s.setNumber === setNumber
            ? {
                ...s,
                completed: true,
                completedValue,
                ...(failedEarly ? { rir: 0, difficulty: 'max' as const } : {}),
              }
            : s
        ),
      }));
    },
    []
  );

  const handleEngineExercisePreview = useCallback((exerciseIndex: number) => {
    setCurrentIndex((prev) => (prev === exerciseIndex ? prev : exerciseIndex));
  }, []);

  const handleEngineWorkoutComplete = useCallback(() => {
    setPhase((prev) => (prev === 'summary' ? prev : 'review'));
  }, []);

  const handleEngineAutoPaused = useCallback(() => {
    showToast({
      message: 'Paused automatically while tab was hidden',
      tone: 'neutral',
    });
  }, [showToast]);

  const {
    engine,
    start,
    togglePause,
    triggerHitFailure,
    extendRest,
    onExerciseSkipped,
    onExerciseSwapped,
  } = useGuidedWorkoutEngine({
    plan,
    initialGuidedState: useDraft?.guidedState,
    voiceEnabled,
    onSetCompleted: handleEngineSetCompleted,
    onExercisePreview: handleEngineExercisePreview,
    onWorkoutComplete: handleEngineWorkoutComplete,
    onAutoPaused: handleEngineAutoPaused,
  });

  // Sync currentIndex with engine.exerciseIndex whenever locked and not resting
  useEffect(() => {
    if (engine.targetsLocked && engine.phase !== 'resting') {
      setCurrentIndex((prev) =>
        prev === engine.exerciseIndex ? prev : engine.exerciseIndex
      );
    }
  }, [engine.targetsLocked, engine.phase, engine.exerciseIndex]);

  // If engine reaches workout_complete while active, move to Pre-Save Review
  useEffect(() => {
    if (phase === 'active' && engine.phase === 'workout_complete') {
      setPhase('review');
    }
  }, [phase, engine.phase]);

  const latestEngineRef = React.useRef(engine);
  latestEngineRef.current = engine;

  const restSecBucket = Math.ceil(engine.restSecondsLeft);
  const holdSecBucket = Math.floor(engine.holdElapsedSeconds);

  // Auto-save crash-safe workout draft on discrete transitions & 1s buckets (never 60Hz)
  useEffect(() => {
    if (phase === 'summary') return;
    const draft: SavedWorkoutDraft = {
      sessionId,
      templateId: template.id,
      startedAt,
      elapsedSeconds,
      currentIndex,
      exercises,
      setsByEx,
      skipped,
      substitutions,
      perceivedDifficulty,
      sessionNotes,
      savedAt: new Date().toISOString(),
      guidedState: latestEngineRef.current,
      sessionIntensity,
    };
    try {
      window.localStorage.setItem(ACTIVE_DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // ignore quota issues
    }
  }, [
    phase,
    sessionId,
    template.id,
    startedAt,
    elapsedSeconds,
    currentIndex,
    exercises,
    setsByEx,
    skipped,
    substitutions,
    perceivedDifficulty,
    sessionNotes,
    sessionIntensity,
    engine.phase,
    engine.isPaused,
    engine.targetsLocked,
    engine.exerciseIndex,
    engine.setIndex,
    engine.side,
    engine.currentRep,
    restSecBucket,
    holdSecBucket,
    engine.lastCompletedSetRef,
  ]);

  // Elapsed session timer ticks ONLY when active, locked, and unpaused
  useEffect(() => {
    if (phase !== 'active' || !engine.targetsLocked || engine.isPaused) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, engine.targetsLocked, engine.isPaused]);

  // Stop any spoken coaching cleanly when leaving the workout screen
  useEffect(() => {
    return () => stopVoiceCoach();
  }, []);

  const currentItem = exercises[currentIndex];
  const currentExercise = currentItem ? exerciseMap[currentItem.exerciseId] : undefined;
  const currentSets = currentItem ? setsByEx[currentItem.exerciseId] ?? [] : [];
  const isCurrentSkipped = currentItem
    ? skipped.some((s) => s.exerciseId === currentItem.exerciseId)
    : false;

  const progressionHint = useMemo(() => {
    if (!currentItem) return null;
    return evaluateExerciseProgression(
      currentItem.exerciseId,
      allSessions,
      allSetLogs,
      recoveryLogs,
      profile
    );
  }, [currentItem, allSessions, allSetLogs, recoveryLogs, profile]);

  const compatibleAlternatives = useMemo(() => {
    if (!currentExercise) return [];
    const directIds = new Set([
      ...currentExercise.easierVariations,
      ...currentExercise.harderVariations,
    ]);
    return allExercises.filter((ex) => {
      if (ex.id === currentExercise.id) return false;
      const hasEquipment = ex.equipmentRequired.every((eq) =>
        profile.availableEquipment.includes(eq)
      );
      if (!hasEquipment) return false;
      return directIds.has(ex.id) || ex.category === currentExercise.category;
    });
  }, [currentExercise, allExercises, profile.availableEquipment]);

  const completedExercisesCount = useMemo(() => {
    return exercises.filter((item) => {
      const isSkip = skipped.some((s) => s.exerciseId === item.exerciseId);
      const sets = setsByEx[item.exerciseId] ?? [];
      return isSkip || (sets.length > 0 && sets.every((s) => s.completed));
    }).length;
  }, [exercises, skipped, setsByEx]);

  const { completedSetsCount, totalCompletedVolume } = useMemo(() => {
    let setsCount = 0;
    let volume = 0;
    for (const item of exercises) {
      if (skipped.some((s) => s.exerciseId === item.exerciseId)) continue;
      const sets = setsByEx[item.exerciseId] ?? [];
      for (const s of sets) {
        if (s.completed) {
          setsCount++;
          volume += s.completedValue;
        }
      }
    }
    return { completedSetsCount: setsCount, totalCompletedVolume: volume };
  }, [exercises, skipped, setsByEx]);

  const activePlanItem = plan[engine.exerciseIndex];
  const activeSetTarget =
    activePlanItem?.setTargets[engine.setIndex] ??
    activePlanItem?.setTargets[0] ??
    1;
  const activeUnitLabel = getUnitLabel(activePlanItem?.trackingType);

  const liveFailValue = useMemo(() => {
    if (!activePlanItem) return 0;
    switch (activePlanItem.trackingType) {
      case 'reps':
        return engine.completedRepsThisSide;
      case 'reps_per_side':
        if (engine.side === 'left' && engine.phase !== 'switch_side') {
          return engine.completedRepsThisSide;
        }
        return Math.min(engine.leftSideCompleted, engine.completedRepsThisSide);
      case 'seconds':
        return Math.floor(engine.holdElapsedSeconds + 1e-6);
      case 'seconds_per_side':
        if (engine.side === 'left' && engine.phase !== 'switch_side') {
          return Math.floor(engine.holdElapsedSeconds + 1e-6);
        }
        return Math.min(
          engine.leftSideCompleted,
          Math.floor(engine.holdElapsedSeconds + 1e-6)
        );
      case 'minutes':
        return Math.floor((engine.holdElapsedSeconds + 1e-6) / 60);
    }
  }, [activePlanItem, engine]);

  const liveFailLabel = useMemo(() => {
    if (!activePlanItem) return '0';
    if (
      activePlanItem.trackingType === 'seconds' ||
      activePlanItem.trackingType === 'seconds_per_side'
    ) {
      return `${liveFailValue}s`;
    }
    if (activePlanItem.trackingType === 'minutes') {
      return `${liveFailValue} min`;
    }
    return `${liveFailValue} ${liveFailValue === 1 ? 'rep' : 'reps'}`;
  }, [activePlanItem, liveFailValue]);

  const upNextSummary = useMemo(() => {
    if (!activePlanItem) return null;
    if (
      !activePlanItem.skipped &&
      engine.setIndex + 1 < activePlanItem.setTargets.length
    ) {
      const nextTarget = activePlanItem.setTargets[engine.setIndex + 1];
      return {
        label: `Set #${engine.setIndex + 2} of ${activePlanItem.setTargets.length}`,
        detail: `${activePlanItem.name} · ${nextTarget} ${getUnitLabel(activePlanItem.trackingType)}${
          activePlanItem.trackingType.includes('per_side') ? ' / side' : ''
        }`,
      };
    }
    for (let i = engine.exerciseIndex + 1; i < plan.length; i++) {
      const nextEx = plan[i];
      if (!nextEx || nextEx.skipped || nextEx.setTargets.length === 0) continue;
      const nextSetIdx = Math.max(0, nextEx.completedSetCount);
      if (nextSetIdx < nextEx.setTargets.length) {
        return {
          label: `Next Exercise · Set #${nextSetIdx + 1}`,
          detail: `${nextEx.name} · ${nextEx.setTargets[nextSetIdx]} ${getUnitLabel(nextEx.trackingType)}${
            nextEx.trackingType.includes('per_side') ? ' / side' : ''
          }`,
        };
      }
    }
    return null;
  }, [plan, activePlanItem, engine.exerciseIndex, engine.setIndex]);

  const lastCompletedSet = useMemo(() => {
    const ref = engine.lastCompletedSetRef;
    if (!ref) return null;
    const setObj = (setsByEx[ref.exerciseId] ?? []).find(
      (s) => s.setNumber === ref.setNumber
    );
    if (!setObj) return null;
    return {
      ref,
      set: setObj,
      exerciseName: exerciseMap[ref.exerciseId]?.name ?? ref.exerciseId,
    };
  }, [engine.lastCompletedSetRef, setsByEx, exerciseMap]);

  const tempoProfile = useMemo(() => {
    if (!currentExercise) return getExerciseTempoProfile('standard-pushups', 'pushup');
    return getExerciseTempoProfile(currentExercise.id, currentExercise.illustrationKey);
  }, [currentExercise]);

  const controlledPhaseLabel = useMemo(() => {
    if (!engine.targetsLocked) return undefined;
    switch (engine.phase) {
      case 'get_ready':
        return 'Get in position';
      case 'switch_side':
        return 'Switch sides';
      case 'active_rep': {
        const idx = getTempoPhaseIndex(engine.repProgress, tempoProfile);
        return tempoProfile.phases[idx] ?? tempoProfile.phases[0];
      }
      case 'active_hold':
        return tempoProfile.phases[1] ?? tempoProfile.phases[0] ?? 'Hold steady';
      case 'resting':
        return 'Active recovery';
      default:
        return tempoProfile.phases[0];
    }
  }, [engine.targetsLocked, engine.phase, engine.repProgress, tempoProfile]);

  const guidedBadge = useMemo(() => {
    if (!engine.targetsLocked) return undefined;
    const sidePrefix =
      engine.side === 'left'
        ? 'LEFT · '
        : engine.side === 'right'
          ? 'RIGHT · '
          : '';
    switch (engine.phase) {
      case 'get_ready':
        return `GET READY · ${Math.max(1, Math.ceil(engine.countdownSecondsLeft))}`;
      case 'switch_side':
        return `SWITCH SIDES · ${Math.max(1, Math.ceil(engine.countdownSecondsLeft))}`;
      case 'active_rep':
        return `${sidePrefix}REP ${engine.currentRep} / ${activeSetTarget}`;
      case 'active_hold':
        if (activePlanItem?.trackingType === 'minutes') {
          return `${sidePrefix}${formatDuration(Math.floor(engine.holdElapsedSeconds))} / ${formatDuration(engine.holdTargetSeconds)}`;
        }
        return `${sidePrefix}${Math.floor(engine.holdElapsedSeconds)}s / ${engine.holdTargetSeconds}s`;
      case 'resting':
        return `REST ${Math.max(1, Math.ceil(engine.restSecondsLeft))}s`;
      default:
        return undefined;
    }
  }, [engine, activeSetTarget, activePlanItem]);

  const updateSet = (exerciseId: string, setNumber: number, patch: Partial<DraftSet>) => {
    setSetsByEx((prev) => ({
      ...prev,
      [exerciseId]: (prev[exerciseId] ?? []).map((s) =>
        s.setNumber === setNumber ? { ...s, ...patch } : s
      ),
    }));
  };

  const toggleVoiceCoach = () => {
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    setVoiceCoachEnabled(next);
    if (next) {
      speakCoach('Voice coach enabled.', { interrupt: true, force: true });
    }
    showToast({
      message: next ? 'Voice Coach ON (tempo & countdowns)' : 'Voice Coach muted',
      tone: next ? 'lime' : 'neutral',
    });
  };

  const addSet = (item: TemplateExercise) => {
    if (engine.targetsLocked) return;
    setSetsByEx((prev) => {
      const list = prev[item.exerciseId] ?? [];
      if (list.length >= item.setsMax) return prev;
      const { minTarget } = getClampedBounds(item);
      const lastTarget = list[list.length - 1]?.plannedTarget ?? minTarget;
      const clampedTarget = Math.max(
        minTarget,
        Math.min(Math.max(minTarget, item.targetMax), lastTarget)
      );
      return {
        ...prev,
        [item.exerciseId]: [
          ...list,
          {
            setNumber: list.length + 1,
            plannedTarget: clampedTarget,
            completedValue: clampedTarget,
            rir: sessionIntensity === 'easy' ? 3 : sessionIntensity === 'max' ? 1 : 2,
            completed: false,
            difficulty: sessionIntensity,
            notes: '',
          },
        ],
      };
    });
  };

  const removeSet = (item: TemplateExercise) => {
    if (engine.targetsLocked) return;
    setSetsByEx((prev) => {
      const list = prev[item.exerciseId] ?? [];
      if (list.length <= item.setsMin) return prev;
      return {
        ...prev,
        [item.exerciseId]: list.slice(0, -1),
      };
    });
  };

  const adjustPreStartTarget = (
    item: TemplateExercise,
    setNumber: number,
    delta: number
  ) => {
    if (engine.targetsLocked) return;
    const { minTarget, maxTarget } = getClampedBounds(item);
    setSetsByEx((prev) => ({
      ...prev,
      [item.exerciseId]: (prev[item.exerciseId] ?? []).map((s) => {
        if (s.setNumber !== setNumber) return s;
        const currentVal = s.plannedTarget || s.completedValue || minTarget;
        const nextVal = Math.max(minTarget, Math.min(maxTarget, currentVal + delta));
        return {
          ...s,
          plannedTarget: nextVal,
          completedValue: nextVal,
        };
      }),
    }));
  };

  const handleConfirmSkip = () => {
    if (!currentItem) return;
    const nextSkipped: SkippedExercise[] = [
      ...skipped.filter((s) => s.exerciseId !== currentItem.exerciseId),
      {
        exerciseId: currentItem.exerciseId,
        reason: skipReason.trim() || 'Skipped by user',
      },
    ];
    setSkipped(nextSkipped);
    setShowSkipModal(false);

    if (engine.targetsLocked) {
      const nextPlan = buildGuidedPlan(exercises, exerciseMap, setsByEx, nextSkipped);
      onExerciseSkipped(nextPlan);
    } else if (currentIndex < exercises.length - 1) {
      setCurrentIndex((i) => i + 1);
    }
  };

  const handleSubstitute = (replacement: Exercise) => {
    if (!currentItem) return;
    if (
      engine.targetsLocked &&
      engine.phase === 'resting' &&
      currentIndex !== engine.exerciseIndex
    ) {
      return;
    }
    const oldId = currentItem.exerciseId;
    const updatedItem: TemplateExercise = {
      ...currentItem,
      exerciseId: replacement.id,
      targetMin: replacement.defaultTargetMin,
      targetMax: replacement.defaultTargetMax,
      trackingType: replacement.trackingType,
    };
    const nextExercises = exercises.map((it, i) =>
      i === currentIndex ? updatedItem : it
    );
    const nextSetsByEx: Record<string, DraftSet[]> = {
      ...setsByEx,
      [replacement.id]: createInitialSetsForItem(updatedItem, sessionIntensity),
    };

    setExercises(nextExercises);
    setSubstitutions((prev) => [
      ...prev,
      { originalId: oldId, replacementId: replacement.id },
    ]);
    setSetsByEx(nextSetsByEx);
    setShowSubModal(false);
    showToast({ message: `Swapped to ${replacement.name}`, tone: 'lime' });

    if (engine.targetsLocked) {
      const nextPlan = buildGuidedPlan(nextExercises, exerciseMap, nextSetsByEx, skipped);
      onExerciseSwapped(nextPlan);
    }
  };

  const handleDiscard = () => {
    stopVoiceCoach();
    clearWorkoutDraft();
    showToast({ message: 'Workout draft discarded', tone: 'neutral' });
    onCancel();
  };

  const handleSwitchSessionIntensity = async (nextLevel: IntensityLevel) => {
    if (engine.targetsLocked || nextLevel === sessionIntensity) return;
    setSessionIntensity(nextLevel);
    await db.profile.update('default', {
      intensityLevel: nextLevel,
      updatedAt: new Date().toISOString(),
    });
    const adapted = getAdaptedTemplates(profile.availableEquipment, nextLevel).find(
      (t) => t.id === template.id
    );
    if (adapted) {
      setExercises(adapted.exercises.map((e) => ({ ...e })));
      setSetsByEx((prev) => {
        const nextMap: Record<string, DraftSet[]> = { ...prev };
        for (const item of adapted.exercises) {
          const existing = prev[item.exerciseId];
          const hasAnyDone = existing?.some((s) => s.completed);
          if (!existing || !hasAnyDone) {
            nextMap[item.exerciseId] = createInitialSetsForItem(item, nextLevel);
          }
        }
        return nextMap;
      });
    }
    const label = INTENSITY_PRESETS.find((p) => p.id === nextLevel)?.label ?? nextLevel;
    showToast({
      message: `Switched to ${label} mode — exercises & targets auto-scaled!`,
      tone: 'lime',
    });
    if (voiceEnabled) {
      speakCoach(`${label} intensity activated. Exercises automatically adjusted.`, {
        interrupt: true,
      });
    }
  };

  const handleCompleteWorkout = async () => {
    if (completedSetsCount === 0) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const todayStr = getLocalDateString();
      const setLogRecords: SetLog[] = [];
      let completedSets = 0;
      let totalReps = 0;
      let cardioMinutes: number | undefined;

      for (const item of exercises) {
        if (skipped.some((s) => s.exerciseId === item.exerciseId)) continue;
        const sets = setsByEx[item.exerciseId] ?? [];
        for (const s of sets) {
          if (s.completed) {
            completedSets++;
            totalReps += s.completedValue;
            if (item.trackingType === 'minutes') {
              cardioMinutes = (cardioMinutes ?? 0) + s.completedValue;
            }
          }
          setLogRecords.push({
            id: `set-${sessionId}-${item.exerciseId}-${s.setNumber}`,
            sessionId,
            exerciseId: item.exerciseId,
            setNumber: s.setNumber,
            plannedTarget: s.plannedTarget,
            completedValue: s.completedValue,
            rir: s.rir,
            completed: s.completed,
            difficulty: s.difficulty,
            notes: s.notes,
            createdAt: now,
          });
        }
      }

      const sessionRecord: WorkoutSession = {
        id: sessionId,
        templateId: template.id,
        templateName: template.name,
        type: template.type === 'rest' ? 'recovery' : template.type,
        date: todayStr,
        startedAt,
        completedAt: now,
        durationSeconds: Math.max(60, elapsedSeconds),
        status: 'completed',
        perceivedDifficulty,
        notes: sessionNotes.trim(),
        skippedExercises: skipped,
        substitutedExercises: substitutions,
        cardioMinutes,
      };

      await db.transaction('rw', [db.workoutSessions, db.setLogs], async () => {
        await db.workoutSessions.put(sessionRecord);
        if (setLogRecords.length > 0) {
          await db.setLogs.bulkPut(setLogRecords);
        }
      });

      const [updatedSessions, updatedSets] = await Promise.all([
        db.workoutSessions.toArray(),
        db.setLogs.toArray(),
      ]);
      const newAchievements = await syncAchievementsToDb(
        profile,
        updatedSessions,
        updatedSets
      );

      clearWorkoutDraft();
      if (user) {
        void syncNow();
      }
      triggerHaptic([80, 40, 120]);
      if (voiceEnabled) {
        const milestoneNote =
          newAchievements.length > 0 ? ' You unlocked a new milestone!' : '';
        speakCoach(
          `Workout complete! Great work, ${profile.name}. ${completedSets} sets saved.${milestoneNote}`,
          { interrupt: true }
        );
      }
      setSavedSummary({ completedSets, totalReps, newAchievements });
      setPhase('summary');
    } finally {
      setSaving(false);
    }
  };

  // Pre-Save Review Phase
  if (phase === 'review') {
    return (
      <Card className="max-w-2xl mx-auto space-y-6 border-[#9FE823]/40 bg-gradient-to-b from-[#131810] to-[#121418]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <AnimatedCheckmark size={52} />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="lime">Guided Session Finished</Badge>
                <Badge tone="neutral">Pre-Save Review</Badge>
              </div>
              <h2 className="text-2xl sm:text-3xl font-display font-extrabold tracking-tight text-white mt-1.5">
                {template.name}
              </h2>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="surface-inset rounded-xl p-4">
            <p className="text-xs text-[#A5A5AA]">Duration</p>
            <p className="text-2xl font-bold font-display tabular-nums mt-0.5 text-white">
              {formatDuration(Math.max(60, elapsedSeconds))}
            </p>
          </div>
          <div className="surface-inset rounded-xl p-4">
            <p className="text-xs text-[#A5A5AA]">Completed Sets</p>
            <p className="text-3xl font-bold font-display text-[#9FE823] mt-0.5">
              {completedSetsCount}
            </p>
          </div>
          <div className="surface-inset rounded-xl p-4">
            <p className="text-xs text-[#A5A5AA]">Total Volume</p>
            <p className="text-3xl font-bold font-display text-white mt-0.5">
              {totalCompletedVolume}
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#9CA3AF] mb-1.5">
              Overall Session Difficulty (1 = Very Light, 5 = Maximal)
            </label>
            <div className="flex gap-2">
              {([1, 2, 3, 4, 5] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setPerceivedDifficulty(lvl)}
                  className={`pressable flex-1 min-h-[44px] rounded-xl text-sm font-semibold border ${
                    perceivedDifficulty === lvl
                      ? 'bg-[#9FE823] border-[#9FE823] text-[#090A0C]'
                      : 'bg-[#060709] border-[#262930] text-[#A5A5AA]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="review-session-notes"
              className="block text-xs font-medium text-[#9CA3AF] mb-1.5"
            >
              Workout Notes (technique cues, energy, form checks)
            </label>
            <input
              id="review-session-notes"
              type="text"
              value={sessionNotes}
              onChange={(e) => setSessionNotes(e.target.value)}
              placeholder="e.g. Push-ups felt crisp with 2 reps in reserve..."
              className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3.5 py-2 text-sm text-[#F3F4F6]"
            />
          </div>
        </div>

        {completedSetsCount === 0 && (
          <p className="text-xs text-amber-200 rounded-xl bg-amber-500/12 border border-amber-400/30 px-3.5 py-2.5">
            Complete at least 1 set to save a workout.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#262930]">
          {completedSetsCount === 0 ? (
            <button
              type="button"
              onClick={handleDiscard}
              className="pressable min-h-[48px] px-5 py-3 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-sm font-semibold text-rose-200"
            >
              Discard &amp; Return
            </button>
          ) : (
            <HoldToConfirmButton
              label="Hold to Discard"
              holdingLabel="Discarding..."
              onConfirm={handleDiscard}
              tone="rose"
            />
          )}
          <button
            type="button"
            disabled={saving || completedSetsCount === 0}
            onClick={handleCompleteWorkout}
            className="pressable btn-electric-lime min-h-[48px] inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <BlurIconSwap stateKey={saving ? 'saving' : 'ready'}>
              <CheckCircle2 className="w-4 h-4" />
            </BlurIconSwap>
            {saving ? 'Saving Session...' : 'Save & Claim +50 XP'}
          </button>
        </div>
      </Card>
    );
  }

  // Final Celebration Summary Phase
  if (phase === 'summary' && savedSummary) {
    const earnedXp = 50 + savedSummary.newAchievements.length * 100;
    return (
      <Card className="max-w-2xl mx-auto space-y-6 border-[#9FE823]/40 bg-gradient-to-b from-[#131810] to-[#121418]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <AnimatedCheckmark size={56} />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="lime">Workout Complete</Badge>
                <Badge tone="lime">+{earnedXp} XP Earned</Badge>
              </div>
              <h2 className="text-2xl sm:text-3xl font-display font-extrabold tracking-tight text-white mt-1.5">
                {template.name}
              </h2>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="surface-inset rounded-xl p-4">
            <p className="text-xs text-[#A5A5AA]">Duration</p>
            <p className="text-2xl font-bold font-display tabular-nums mt-0.5 text-white">
              {formatDuration(Math.max(60, elapsedSeconds))}
            </p>
          </div>
          <div className="surface-inset rounded-xl p-4">
            <p className="text-xs text-[#A5A5AA]">Completed Sets</p>
            <p className="text-3xl font-bold font-display text-[#9FE823] mt-0.5">
              <AnimatedCounter to={savedSummary.completedSets} />
            </p>
          </div>
          <div className="surface-inset rounded-xl p-4">
            <p className="text-xs text-[#A5A5AA]">Total Volume</p>
            <p className="text-3xl font-bold font-display text-white mt-0.5">
              <AnimatedCounter to={savedSummary.totalReps} />
            </p>
          </div>
        </div>

        {savedSummary.newAchievements.length > 0 && (
          <div className="rounded-xl bg-[#213600]/65 border border-[#9FE823]/35 p-4">
            <p className="text-xs font-semibold text-[#D4FF94] flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-[#9FE823]" />
              {savedSummary.newAchievements.length} New Milestone
              {savedSummary.newAchievements.length > 1 ? 's' : ''} Unlocked (+
              {savedSummary.newAchievements.length * 100} XP)!
            </p>
            <p className="text-xs text-[#D1D5DB] mt-1">
              Visit Program to inspect your earned milestones and live progression recommendations.
            </p>
          </div>
        )}

        {skipped.length > 0 && (
          <div className="surface-inset rounded-xl p-3.5">
            <p className="text-xs font-semibold text-[#A5A5AA] mb-1.5">Skipped Exercises</p>
            {skipped.map((s) => (
              <p key={s.exerciseId} className="text-xs text-[#D1D5DB]">
                • {exerciseMap[s.exerciseId]?.name ?? s.exerciseId}: {s.reason}
              </p>
            ))}
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onFinish}
            className="pressable btn-electric-lime min-h-[48px] rounded-full text-sm px-6 py-3"
          >
            Done &amp; Return
          </button>
        </div>
      </Card>
    );
  }

  const unitLabel = getUnitLabel(currentItem?.trackingType);
  const canModifyExercise = !engine.targetsLocked || engine.isPaused;
  const isRestPreviewMismatch =
    engine.targetsLocked &&
    engine.phase === 'resting' &&
    currentIndex !== engine.exerciseIndex;
  const canSwapExercise = canModifyExercise && !isRestPreviewMismatch;

  const restRingRadius = 38;
  const restRingCircumference = 2 * Math.PI * restRingRadius;
  const restProgress =
    engine.restSecondsLeft > 0 && engine.restTotalSeconds > 0
      ? Math.min(1, engine.restSecondsLeft / engine.restTotalSeconds)
      : 0;
  const restDashOffset = restRingCircumference * (1 - restProgress);

  return (
    <div className="space-y-5">
      {/* Top Focus Mode Bar */}
      <Card className="flex flex-wrap items-center justify-between gap-3 py-4 border-[#262930]">
        <div>
          <div className="flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-full bg-[#9FE823] shadow-[0_0_8px_#9FE823]"
              aria-hidden="true"
            />
            <p className="text-[11px] text-[#9FE823] font-mono font-semibold uppercase tracking-[0.14em]">
              {engine.targetsLocked
                ? engine.isPaused
                  ? 'Strict Guided Mode · Paused'
                  : 'Strict Guided Mode · Live'
                : 'Pre-Start Setup · Configure Targets'}
            </p>
          </div>
          <h2 className="text-2xl font-display font-extrabold tracking-tight text-white mt-0.5">
            {template.name}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleVoiceCoach}
            aria-label={voiceEnabled ? 'Mute Voice Coach' : 'Enable Voice Coach'}
            className={`pressable min-h-[44px] px-3.5 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 ${
              voiceEnabled
                ? 'bg-[#213600]/80 border-[#9FE823]/40 text-[#D4FF94]'
                : 'bg-[#16191E] border-[#262930] text-[#A5A5AA]'
            }`}
          >
            <BlurIconSwap stateKey={voiceEnabled ? 'voice-on' : 'voice-off'}>
              {voiceEnabled ? (
                <Volume2 className="w-4 h-4 text-[#9FE823]" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </BlurIconSwap>
            <span className="hidden sm:inline">{voiceEnabled ? 'Voice ON' : 'Muted'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowVoiceModal(true)}
            aria-label="Choose Coach Voice"
            className="pressable min-h-[44px] px-3.5 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-xs font-medium text-[#D1D5DB] hover:text-white inline-flex items-center gap-1.5"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#9FE823]" />
            <span>{getCoachPresetMeta(voicePresetId).name}</span>
          </button>
          <div className="surface-inset flex items-center gap-1.5 rounded-full px-3.5 min-h-[44px] text-sm font-mono tabular-nums">
            <Clock className="w-4 h-4 text-[#9FE823]" />
            <span>{formatDuration(elapsedSeconds)}</span>
          </div>
          <button
            type="button"
            disabled={!engine.targetsLocked}
            onClick={() => togglePause()}
            aria-label={engine.isPaused ? 'Resume guided workout' : 'Pause guided workout'}
            className="pressable min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-white disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <BlurIconSwap stateKey={engine.isPaused ? 'play' : 'pause'}>
              {engine.isPaused ? (
                <Play className="w-4 h-4" />
              ) : (
                <Pause className="w-4 h-4" />
              )}
            </BlurIconSwap>
          </button>
          <button
            type="button"
            onClick={() => {
              if (engine.targetsLocked && !engine.isPaused) {
                togglePause(true);
              }
              setShowStopConfirm(true);
            }}
            aria-label="Stop workout"
            className="pressable min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-rose-500/12 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25"
          >
            <Square className="w-4 h-4" />
          </button>
        </div>
      </Card>

      {/* Paused Banner when locked & paused */}
      {engine.targetsLocked && engine.isPaused && (
        <div className="rounded-2xl bg-amber-500/12 border border-amber-400/35 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Pause className="w-5 h-5 text-amber-300 shrink-0" />
            <div>
              <p className="text-sm font-bold text-amber-200">Workout Paused</p>
              <p className="text-xs text-amber-200/75">
                Timer and rep pacer are frozen. You can resume, swap, or skip this exercise.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => togglePause(false)}
              className="pressable btn-electric-lime min-h-[42px] px-5 rounded-full text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 fill-current" /> Resume
            </button>
            <button
              type="button"
              onClick={() => setShowStopConfirm(true)}
              className="pressable min-h-[42px] px-4 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-semibold text-rose-200"
            >
              End Workout
            </button>
          </div>
        </div>
      )}

      {/* Pre-Start Strict Mode CTA Banner */}
      {engine.phase === 'pre_start' && (
        <div className="rounded-2xl bg-gradient-to-r from-[#182606] via-[#131910] to-[#121418] border border-[#9FE823]/40 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-white">
              Ready for Hands-Free Guided Coaching?
            </p>
            <p className="text-xs text-[#A5A5AA] mt-0.5">
              Adjust intensity, sets, and targets below. Once started, targets lock and the coach paces every rep and rest automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={start}
            className="pressable btn-electric-lime min-h-[48px] px-6 rounded-full text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 shadow-[0_8px_24px_-8px_rgba(159,232,35,0.65)]"
          >
            <Play className="w-4 h-4 fill-current" />
            Start Guided Workout (Strict Mode)
          </button>
        </div>
      )}

      {/* Live In-Session Auto-Intensity Pill Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-2xl bg-[#121418] border border-[#262930] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[#A5A5AA]">
            Auto-Scale Workout:
          </span>
          {engine.targetsLocked && (
            <Badge tone="neutral">
              <span className="inline-flex items-center gap-1">
                <Lock className="w-3 h-3 text-[#9FE823]" />
                Locked in Strict Mode
              </span>
            </Badge>
          )}
        </div>
        <div
          className={`grid grid-cols-4 gap-1 p-0.5 rounded-full bg-[#060709] border border-[#262930] w-full sm:w-72 ${
            engine.targetsLocked ? 'opacity-60' : ''
          }`}
        >
          {INTENSITY_PRESETS.map((preset) => {
            const active = sessionIntensity === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={engine.targetsLocked}
                onClick={() => handleSwitchSessionIntensity(preset.id)}
                className={`pressable relative min-h-[34px] rounded-full text-[11px] font-bold disabled:cursor-not-allowed ${
                  active
                    ? preset.id === 'max'
                      ? 'text-white'
                      : 'text-[#090A0C]'
                    : 'text-[#A5A5AA] hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="session-intensity-pill"
                    transition={springs.snappy}
                    className={`absolute inset-0 rounded-full ${
                      preset.id === 'easy'
                        ? 'bg-[#C4F970]'
                        : preset.id === 'moderate'
                          ? 'bg-[#9FE823]'
                          : preset.id === 'hard'
                            ? 'bg-[#F59E0B]'
                            : 'bg-[#EF4444]'
                    }`}
                  />
                )}
                <span className="relative z-10">{preset.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Exercise Stepper Pills */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-[#A5A5AA]">
          <span>
            Exercise {currentIndex + 1} of {exercises.length}{' '}
            {!engine.targetsLocked && (
              <span className="hidden sm:inline text-[#71717A]">
                · Swipe card to preview
              </span>
            )}
          </span>
          <span className="font-mono tabular-nums text-white">
            {completedExercisesCount} / {exercises.length} completed
          </span>
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {exercises.map((item, idx) => {
            const ex = exerciseMap[item.exerciseId];
            const sets = setsByEx[item.exerciseId] ?? [];
            const allDone = sets.length > 0 && sets.every((s) => s.completed);
            const isSkip = skipped.some((s) => s.exerciseId === item.exerciseId);
            const active = idx === currentIndex;
            return (
              <button
                key={`${item.exerciseId}-${idx}`}
                type="button"
                disabled={engine.targetsLocked}
                onClick={() => {
                  if (!engine.targetsLocked) setCurrentIndex(idx);
                }}
                className={`pressable shrink-0 min-h-[40px] px-4 py-1.5 rounded-full text-xs font-medium border disabled:cursor-default ${
                  active
                    ? 'bg-[#213600]/80 border-[#9FE823]/55 text-[#D4FF94]'
                    : allDone
                      ? 'bg-[#121710] border-[#9FE823]/30 text-[#9FE823]'
                      : isSkip
                        ? 'bg-[#16191E] border-[#262930] text-[#71717A] line-through'
                        : 'bg-[#121418] border-[#262930] text-[#A5A5AA] hover:text-white'
                }`}
              >
                {idx + 1}. {ex?.name ?? item.exerciseId}
              </button>
            );
          })}
        </div>
      </div>

      {/* Current Exercise Card with Synchronized Biomechanical Athlete */}
      <AnimatePresence mode="wait">
        {currentItem && currentExercise && (
          <motion.div
            key={currentItem.exerciseId}
            drag={reduced || engine.targetsLocked ? false : 'x'}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.14}
            onDragEnd={(_, info) => {
              if (engine.targetsLocked) return;
              if (info.offset.x < -75 || info.velocity.x < -450) {
                if (currentIndex < exercises.length - 1) setCurrentIndex((i) => i + 1);
              } else if (info.offset.x > 75 || info.velocity.x > 450) {
                if (currentIndex > 0) setCurrentIndex((i) => i - 1);
              }
            }}
            initial={reduced ? { opacity: 0 } : { opacity: 0, x: motionTokens.distance.sm }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, x: -motionTokens.distance.sm }}
            transition={{
              duration: motionTokens.duration.fast,
              ease: motionTokens.easing.smooth,
            }}
          >
            <Card className="space-y-5">
              <div className="grid md:grid-cols-12 gap-5 items-start">
                <div className="md:col-span-5">
                  <ExerciseIllustration
                    kind={currentExercise.illustrationKey}
                    exerciseName={currentExercise.name}
                    interactive
                    voiceAllowed={voiceEnabled}
                    onEnableVoice={() => {
                      setVoiceEnabled(true);
                      setVoiceCoachEnabled(true);
                    }}
                    controlledProgress={
                      engine.targetsLocked ? engine.repProgress : undefined
                    }
                    controlledPhaseLabel={controlledPhaseLabel}
                    controlledTempoLabel={
                      engine.targetsLocked ? tempoProfile.label : undefined
                    }
                    controlledPhaseWeights={
                      engine.targetsLocked ? tempoProfile.phaseWeights : undefined
                    }
                    guidedBadge={guidedBadge}
                    className="w-full h-60"
                  />
                </div>

                <div className="md:col-span-7 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="lime">{currentExercise.category}</Badge>
                      <Badge tone="neutral">{currentExercise.difficulty}</Badge>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          speakCoach(
                            `${currentExercise.name}. ${tempoProfile.spokenIntro} ${currentExercise.breathingGuidance}`,
                            { interrupt: true, force: true }
                          );
                        }}
                        className="pressable min-h-[40px] inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-full bg-[#213600]/80 border border-[#9FE823]/35 text-[#D4FF94] hover:bg-[#213600]"
                      >
                        <Volume2 className="w-3.5 h-3.5 text-[#9FE823]" /> Cue
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailExercise(currentExercise)}
                        className="pressable min-h-[40px] inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-white"
                      >
                        <Info className="w-3.5 h-3.5" /> Form
                      </button>
                      <button
                        type="button"
                        disabled={!canSwapExercise}
                        title={
                          isRestPreviewMismatch
                            ? 'Swap available after rest or before starting'
                            : !canModifyExercise
                              ? 'Pause workout to swap exercise'
                              : 'Swap exercise'
                        }
                        onClick={() => setShowSubModal(true)}
                        className="pressable min-h-[40px] inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-white disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Swap
                      </button>
                      <button
                        type="button"
                        disabled={!canModifyExercise}
                        title={
                          !canModifyExercise
                            ? 'Pause workout to skip exercise'
                            : 'Skip exercise'
                        }
                        onClick={() => setShowSkipModal(true)}
                        className="pressable min-h-[40px] inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-[#A5A5AA] disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <SkipForward className="w-3.5 h-3.5" /> Skip
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-2xl sm:text-3xl font-display font-extrabold tracking-tight text-white">
                      {currentExercise.name}
                    </h3>
                    <p className="text-xs font-mono text-[#A5A5AA] mt-1">
                      Allowed Range: {currentItem.setsMin}–{currentItem.setsMax} sets ×{' '}
                      {Math.max(1, currentItem.targetMin)}
                      {currentItem.targetMax !== currentItem.targetMin
                        ? `–${currentItem.targetMax}`
                        : ''}{' '}
                      {unitLabel}
                      {currentItem.trackingType.includes('per_side') ? ' per side' : ''} ·{' '}
                      {currentItem.restSeconds}s rest
                    </p>
                  </div>

                  {currentItem.notes && (
                    <p className="surface-inset text-xs text-[#D1D5DB] rounded-xl px-3.5 py-2.5">
                      {currentItem.notes}
                    </p>
                  )}

                  {progressionHint && progressionHint.sessionsEvaluated > 0 && (
                    <div className="rounded-xl bg-[#213600]/65 border border-[#9FE823]/30 px-3.5 py-2 text-xs text-[#D4FF94]">
                      <span className="font-mono font-bold uppercase tracking-wider text-[#9FE823]">
                        {progressionHint.decision}:
                      </span>{' '}
                      {progressionHint.recommendedAction}
                    </div>
                  )}
                </div>
              </div>

              {/* Phase-Specific Live Guided HUD (Strict Locked Mode) */}
              {engine.targetsLocked && (
                <div className="space-y-4">
                  {/* GET READY / SWITCH SIDE HUD */}
                  {(engine.phase === 'get_ready' || engine.phase === 'switch_side') && (
                    <div className="rounded-2xl bg-[#11170E] border border-[#9FE823]/40 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-16 rounded-2xl bg-[#9FE823] text-[#090A0C] flex items-center justify-center font-display font-black text-3xl tabular-nums shrink-0 shadow-[0_0_24px_-4px_rgba(159,232,35,0.75)]">
                          {Math.max(1, Math.ceil(engine.countdownSecondsLeft))}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-xs font-mono uppercase tracking-wider text-[#9FE823] font-bold">
                              {engine.phase === 'switch_side'
                                ? 'Switch Sides'
                                : 'Get In Position'}
                            </p>
                            {engine.side !== 'none' && (
                              <Badge tone="lime">
                                {engine.side === 'left' ? 'Left Side' : 'Right Side'}
                              </Badge>
                            )}
                          </div>
                          <p className="text-lg font-display font-bold text-white mt-0.5">
                            Set #{engine.setIndex + 1} of{' '}
                            {activePlanItem?.setTargets.length ?? currentSets.length} · Target{' '}
                            {activeSetTarget} {activeUnitLabel}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => togglePause()}
                          className="pressable min-h-[44px] px-4 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-xs font-semibold text-white inline-flex items-center gap-1.5"
                        >
                          {engine.isPaused ? (
                            <Play className="w-4 h-4" />
                          ) : (
                            <Pause className="w-4 h-4" />
                          )}
                          {engine.isPaused ? 'Resume' : 'Pause'}
                        </button>
                        {engine.phase === 'switch_side' && (
                          <button
                            type="button"
                            onClick={triggerHitFailure}
                            className="pressable min-h-[44px] px-4 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-xs font-semibold text-amber-200 inline-flex items-center gap-1.5"
                          >
                            <AlertTriangle className="w-4 h-4" />
                            Hit Failure (Log {liveFailLabel})
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* ACTIVE REP HUD */}
                  {engine.phase === 'active_rep' && (
                    <div className="rounded-2xl bg-[#10160D] border border-[#9FE823]/45 p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-mono uppercase tracking-wider text-[#9FE823] font-bold">
                              Set #{engine.setIndex + 1} · Live Tempo Pacer
                            </span>
                            {engine.side !== 'none' && (
                              <Badge tone="lime">
                                {engine.side === 'left' ? 'Left Side' : 'Right Side'}
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-baseline gap-3 mt-1">
                            <p className="text-3xl sm:text-4xl font-display font-black tracking-tight text-white tabular-nums">
                              REP {engine.currentRep}{' '}
                              <span className="text-[#71717A] text-2xl">
                                / {activeSetTarget}
                              </span>
                            </p>
                            {controlledPhaseLabel && (
                              <span className="text-xs font-semibold text-[#D4FF94] px-2.5 py-1 rounded-full bg-[#213600]/80 border border-[#9FE823]/30">
                                {controlledPhaseLabel}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => togglePause()}
                            className="pressable min-h-[44px] px-4 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-xs font-semibold text-white inline-flex items-center gap-1.5"
                          >
                            {engine.isPaused ? (
                              <Play className="w-4 h-4" />
                            ) : (
                              <Pause className="w-4 h-4" />
                            )}
                            {engine.isPaused ? 'Resume' : 'Pause'}
                          </button>
                          <button
                            type="button"
                            onClick={triggerHitFailure}
                            className="pressable min-h-[44px] px-4 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-xs font-semibold text-amber-200 inline-flex items-center gap-1.5"
                          >
                            <AlertTriangle className="w-4 h-4" />
                            Hit Failure (Log {liveFailLabel})
                          </button>
                        </div>
                      </div>

                      <div className="w-full h-2.5 rounded-full bg-[#16191E] overflow-hidden border border-[#262930]">
                        <div
                          className="h-full bg-[#9FE823] rounded-full transition-[width] duration-75"
                          style={{
                            width: `${Math.min(100, Math.max(0, engine.repProgress * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {/* ACTIVE HOLD HUD */}
                  {engine.phase === 'active_hold' && (
                    <div className="rounded-2xl bg-[#10160D] border border-[#9FE823]/45 p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-mono uppercase tracking-wider text-[#9FE823] font-bold">
                              Set #{engine.setIndex + 1} · Live Hold Timer
                            </span>
                            {engine.side !== 'none' && (
                              <Badge tone="lime">
                                {engine.side === 'left' ? 'Left Side' : 'Right Side'}
                              </Badge>
                            )}
                          </div>
                          <p className="text-3xl sm:text-4xl font-display font-black tracking-tight text-white tabular-nums mt-1">
                            {activePlanItem?.trackingType === 'minutes' ? (
                              <>
                                {formatDuration(Math.floor(engine.holdElapsedSeconds))}{' '}
                                <span className="text-[#71717A] text-2xl">
                                  / {formatDuration(engine.holdTargetSeconds)}
                                </span>
                              </>
                            ) : (
                              <>
                                {Math.floor(engine.holdElapsedSeconds)}s{' '}
                                <span className="text-[#71717A] text-2xl">
                                  / {engine.holdTargetSeconds}s
                                </span>
                              </>
                            )}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => togglePause()}
                            className="pressable min-h-[44px] px-4 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-xs font-semibold text-white inline-flex items-center gap-1.5"
                          >
                            {engine.isPaused ? (
                              <Play className="w-4 h-4" />
                            ) : (
                              <Pause className="w-4 h-4" />
                            )}
                            {engine.isPaused ? 'Resume' : 'Pause'}
                          </button>
                          <button
                            type="button"
                            onClick={triggerHitFailure}
                            className="pressable min-h-[44px] px-4 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-xs font-semibold text-amber-200 inline-flex items-center gap-1.5"
                          >
                            <AlertTriangle className="w-4 h-4" />
                            Hit Failure (Log {liveFailLabel})
                          </button>
                        </div>
                      </div>

                      <div className="w-full h-2.5 rounded-full bg-[#16191E] overflow-hidden border border-[#262930]">
                        <div
                          className="h-full bg-[#9FE823] rounded-full transition-[width] duration-75"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.max(
                                0,
                                (engine.holdElapsedSeconds /
                                  Math.max(1, engine.holdTargetSeconds)) *
                                  100
                              )
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {/* RESTING HUD (Mandatory Rest + +15s ONLY + Non-blocking RIR/Effort Picker) */}
                  {engine.phase === 'resting' && (
                    <div className="rounded-2xl bg-[#0D1014] border border-[#9FE823]/35 p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <div className="relative w-24 h-24 flex items-center justify-center shrink-0">
                            <svg
                              width="96"
                              height="96"
                              viewBox="0 0 96 96"
                              aria-hidden="true"
                            >
                              <circle
                                cx="48"
                                cy="48"
                                r={restRingRadius}
                                fill="none"
                                stroke="#1E2229"
                                strokeWidth="6"
                              />
                              <circle
                                cx="48"
                                cy="48"
                                r={restRingRadius}
                                fill="none"
                                stroke="#9FE823"
                                strokeWidth="6"
                                strokeLinecap="round"
                                strokeDasharray={restRingCircumference}
                                strokeDashoffset={restDashOffset}
                                transform="rotate(-90 48 48)"
                              />
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                              <Timer className="w-3.5 h-3.5 text-[#9FE823] mb-0.5" />
                              <span className="text-xl font-display font-extrabold tabular-nums text-white leading-none">
                                {Math.max(1, Math.ceil(engine.restSecondsLeft))}s
                              </span>
                            </div>
                          </div>

                          <div>
                            <p className="text-[11px] font-mono uppercase tracking-wider text-[#9FE823] font-bold">
                              Mandatory Rest Period
                            </p>
                            {upNextSummary && (
                              <div className="mt-1">
                                <p className="text-xs font-mono text-[#A5A5AA]">
                                  Up Next · {upNextSummary.label}
                                </p>
                                <p className="text-base font-display font-bold text-white">
                                  {upNextSummary.detail}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => extendRest(15)}
                            className="pressable min-h-[44px] px-4 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-xs font-mono font-bold text-white"
                          >
                            +15s
                          </button>
                          <button
                            type="button"
                            onClick={() => togglePause()}
                            className="pressable min-h-[44px] px-4 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-xs font-semibold text-white inline-flex items-center gap-1.5"
                          >
                            {engine.isPaused ? (
                              <Play className="w-4 h-4" />
                            ) : (
                              <Pause className="w-4 h-4" />
                            )}
                            {engine.isPaused ? 'Resume' : 'Pause'}
                          </button>
                        </div>
                      </div>

                      {/* Non-blocking Rest-Phase RIR & Effort Rating Card */}
                      {lastCompletedSet && (
                        <div className="rounded-xl bg-[#12161C] border border-[#262930] p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                          <div>
                            <p className="text-xs font-semibold text-white">
                              How did Set #{lastCompletedSet.ref.setNumber} feel?
                            </p>
                            <p className="text-[11px] text-[#A5A5AA]">
                              {lastCompletedSet.exerciseName} · Logged{' '}
                              {lastCompletedSet.set.completedValue} (optional — rest keeps running)
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <div className="flex items-center gap-1 rounded-xl bg-[#090B0E] border border-[#262930] px-2 py-1">
                              <span className="text-[10px] font-mono font-semibold text-[#A5A5AA] mr-0.5">
                                RIR
                              </span>
                              {[0, 1, 2, 3].map((r) => {
                                const activeRir = lastCompletedSet.set.rir === r;
                                return (
                                  <button
                                    key={r}
                                    type="button"
                                    onClick={() =>
                                      updateSet(
                                        lastCompletedSet.ref.exerciseId,
                                        lastCompletedSet.ref.setNumber,
                                        { rir: r }
                                      )
                                    }
                                    className={`pressable relative w-8 h-8 rounded-lg text-xs font-mono font-semibold ${
                                      activeRir
                                        ? 'text-[#090A0C]'
                                        : 'text-[#A5A5AA] hover:text-white'
                                    }`}
                                  >
                                    {activeRir && (
                                      <motion.span
                                        layoutId="rest-rir-pill"
                                        transition={springs.snappy}
                                        className="absolute inset-0 rounded-lg bg-[#9FE823]"
                                      />
                                    )}
                                    <span className="relative z-10">
                                      {r === 3 ? '3+' : r}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>

                            <OriginMenuSelect
                              ariaLabel={`Set ${lastCompletedSet.ref.setNumber} effort`}
                              value={lastCompletedSet.set.difficulty}
                              options={EFFORT_OPTIONS}
                              onChange={(val) =>
                                updateSet(
                                  lastCompletedSet.ref.exerciseId,
                                  lastCompletedSet.ref.setNumber,
                                  { difficulty: val as DraftSet['difficulty'] }
                                )
                              }
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Read-Only Set Progress Strip */}
                  <div className="space-y-2">
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#A5A5AA]">
                      Set Progress (Strict Mode)
                    </p>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {currentSets.map((set, idx) => {
                        const isLiveSet =
                          currentIndex === engine.exerciseIndex &&
                          idx === engine.setIndex &&
                          engine.phase !== 'resting' &&
                          engine.phase !== 'workout_complete';
                        return (
                          <div
                            key={set.setNumber}
                            className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between text-xs font-mono ${
                              set.completed
                                ? 'bg-[#213600]/45 border-[#9FE823]/40 text-[#D4FF94]'
                                : isLiveSet
                                  ? 'bg-[#151D10] border-[#9FE823] text-white'
                                  : 'bg-[#090B0E] border-[#262930] text-[#71717A]'
                            }`}
                          >
                            <span className="inline-flex items-center gap-1.5 font-semibold">
                              {set.completed ? (
                                <Check className="w-3.5 h-3.5 text-[#9FE823]" />
                              ) : isLiveSet ? (
                                <Play className="w-3 h-3 text-[#9FE823] fill-current" />
                              ) : (
                                <Lock className="w-3 h-3" />
                              )}
                              #{set.setNumber}:{' '}
                              {set.completed
                                ? `${set.completedValue} ${unitLabel}`
                                : isLiveSet
                                  ? 'live'
                                  : `${set.plannedTarget} ${unitLabel}`}
                            </span>
                            {set.completed && set.rir !== null && (
                              <span className="text-[10px] text-[#A5A5AA]">
                                RIR {set.rir === 3 ? '3+' : set.rir}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Pre-Start Setup Controls (Unlocked, Clamped Bounds) */}
              {!engine.targetsLocked && (
                <>
                  {isCurrentSkipped ? (
                    <div className="surface-inset rounded-xl p-4 flex items-center justify-between">
                      <p className="text-sm text-[#9CA3AF]">
                        This exercise is marked as skipped.
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setSkipped((prev) =>
                            prev.filter((s) => s.exerciseId !== currentItem.exerciseId)
                          )
                        }
                        className="pressable min-h-[40px] px-3 text-xs font-semibold text-[#A3E635]"
                      >
                        Undo Skip
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {(() => {
                        const { minTarget, maxTarget } = getClampedBounds(currentItem);
                        return currentSets.map((set) => {
                          const targetVal = Math.max(
                            minTarget,
                            Math.min(maxTarget, set.plannedTarget || set.completedValue)
                          );
                          return (
                            <div
                              key={set.setNumber}
                              className="rounded-2xl border p-3.5 bg-[#060709] border-[#262930]"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5">
                                  <span className="w-9 h-9 shrink-0 rounded-xl bg-[#16191E] border border-[#262930] font-mono text-xs font-bold text-[#D1D5DB] flex items-center justify-center">
                                    #{set.setNumber}
                                  </span>

                                  {/* Clamped +/- Target Stepper */}
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={targetVal <= minTarget}
                                      aria-label={`Decrease set ${set.setNumber} target ${unitLabel}`}
                                      onClick={() =>
                                        adjustPreStartTarget(
                                          currentItem,
                                          set.setNumber,
                                          -1
                                        )
                                      }
                                      className="pressable w-11 h-11 rounded-xl bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center text-white"
                                    >
                                      <Minus className="w-4 h-4" />
                                    </button>
                                    <div className="w-16 text-center rounded-xl bg-[#121418] border border-[#262930] py-1.5">
                                      <NumberPop
                                        value={targetVal}
                                        className="font-mono text-base font-bold text-white justify-center"
                                      />
                                      <span className="text-[9px] text-[#A5A5AA] uppercase block leading-none mt-0.5">
                                        {unitLabel}
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      disabled={targetVal >= maxTarget}
                                      aria-label={`Increase set ${set.setNumber} target ${unitLabel}`}
                                      onClick={() =>
                                        adjustPreStartTarget(
                                          currentItem,
                                          set.setNumber,
                                          1
                                        )
                                      }
                                      className="pressable w-11 h-11 rounded-xl bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center text-white"
                                    >
                                      <Plus className="w-4 h-4" />
                                    </button>
                                  </div>
                                </div>

                                <span className="text-[11px] font-mono text-[#71717A]">
                                  Range: {minTarget}–{maxTarget} {unitLabel}
                                </span>
                              </div>
                            </div>
                          );
                        });
                      })()}

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={currentSets.length >= currentItem.setsMax}
                          onClick={() => addSet(currentItem)}
                          className="pressable min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#9FE823] hover:text-[#D4FF94] px-3 py-2 rounded-full hover:bg-[#213600]/60 disabled:opacity-35 disabled:cursor-not-allowed"
                        >
                          <Plus className="w-4 h-4" /> Add Set
                        </button>
                        <button
                          type="button"
                          disabled={currentSets.length <= currentItem.setsMin}
                          onClick={() => removeSet(currentItem)}
                          className="pressable min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#A5A5AA] hover:text-white px-3 py-2 rounded-full hover:bg-[#16191E] disabled:opacity-35 disabled:cursor-not-allowed"
                        >
                          <Minus className="w-4 h-4" /> Remove Set
                        </button>
                        <span className="text-[11px] font-mono text-[#71717A] ml-auto">
                          Sets: {currentSets.length} (allowed {currentItem.setsMin}–
                          {currentItem.setsMax})
                        </span>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Exercise Navigation Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#262930]">
                <button
                  type="button"
                  disabled={engine.targetsLocked || currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  className="pressable min-h-[48px] inline-flex items-center gap-1.5 rounded-full bg-[#16191E] border border-[#262930] disabled:opacity-40 disabled:cursor-not-allowed px-5 py-2.5 text-sm font-medium text-white"
                >
                  <ArrowLeft className="w-4 h-4" /> Previous
                </button>

                {!engine.targetsLocked ? (
                  currentIndex < exercises.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setCurrentIndex((i) => i + 1)}
                      className="pressable min-h-[48px] inline-flex items-center gap-1.5 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] px-6 py-2.5 text-sm font-semibold text-white"
                    >
                      Next Exercise <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={start}
                      className="pressable btn-electric-lime min-h-[48px] inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      Start Guided Workout (Strict Mode)
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    disabled
                    className="min-h-[48px] inline-flex items-center gap-1.5 rounded-full bg-[#16191E] border border-[#262930] opacity-40 cursor-not-allowed px-5 py-2.5 text-sm font-medium text-white"
                  >
                    Next Exercise <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals */}
      <ExerciseDetailModal
        exercise={detailExercise}
        onClose={() => setDetailExercise(null)}
        onSelectVariation={(id) => setDetailExercise(exerciseMap[id] ?? null)}
      />

      <Modal
        open={showSkipModal}
        onClose={() => setShowSkipModal(false)}
        title="Skip Exercise"
        subtitle="Record why you skipped so your progression history stays accurate."
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              'Joint tightness / discomfort',
              'High fatigue today',
              'Time constraint',
              'Already trained muscle group',
            ].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setSkipReason(preset)}
                className={`pressable min-h-[38px] text-xs px-3 py-1.5 rounded-xl border ${
                  skipReason === preset
                    ? 'bg-[#A3E635]/15 border-[#A3E635]/40 text-[#BEF264]'
                    : 'bg-[#101216] border-[#262B35] text-[#9CA3AF]'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={skipReason}
            onChange={(e) => setSkipReason(e.target.value)}
            className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3.5 py-2.5 text-sm text-[#F3F4F6]"
            placeholder="Reason for skipping..."
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowSkipModal(false)}
              className="pressable min-h-[44px] px-4 py-2 rounded-xl bg-[#1F242D] text-sm text-[#D1D5DB]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmSkip}
              className="pressable min-h-[44px] px-4 py-2 rounded-xl bg-amber-400 text-[#0E1013] font-semibold text-sm"
            >
              Confirm Skip
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={showSubModal}
        onClose={() => setShowSubModal(false)}
        title="Substitute Exercise"
        subtitle="Equipment-compatible alternatives for this session."
      >
        <div className="space-y-2">
          {compatibleAlternatives.length > 0 ? (
            compatibleAlternatives.map((alt) => (
              <button
                key={alt.id}
                type="button"
                onClick={() => handleSubstitute(alt)}
                className="pressable w-full text-left surface-inset hover:border-[#373E4D] rounded-xl p-3.5 flex items-center justify-between"
              >
                <div>
                  <p className="text-sm font-semibold text-[#F3F4F6]">{alt.name}</p>
                  <p className="text-xs text-[#9CA3AF] mt-0.5">
                    {alt.category} · {alt.difficulty} · {alt.primaryMuscles.join(', ')}
                  </p>
                </div>
                <Badge tone="lime">Select</Badge>
              </button>
            ))
          ) : (
            <p className="text-sm text-[#9CA3AF]">No compatible alternatives found.</p>
          )}
        </div>
      </Modal>

      <Modal
        open={showVoiceModal}
        onClose={() => setShowVoiceModal(false)}
        title="Voice Coach Studio"
        subtitle="Pick a Coach Persona, any installed browser/system voice, and your preferred tempo speed."
        maxWidthClass="max-w-2xl"
      >
        <VoiceCoachPicker
          compact
          onVoiceChange={(nextPreset) => {
            setVoicePresetId(nextPreset);
            if (!voiceEnabled) {
              setVoiceEnabled(true);
              setVoiceCoachEnabled(true);
            }
          }}
        />
      </Modal>

      <Modal
        open={showStopConfirm}
        onClose={() => setShowStopConfirm(false)}
        title="End Workout Early?"
        subtitle={
          completedSetsCount >= 1
            ? 'Save your completed sets as a partial workout, or hold to discard this draft.'
            : 'Complete at least 1 set to save a workout.'
        }
      >
        <div className="space-y-3 pt-2">
          {completedSetsCount === 0 && (
            <p className="text-xs text-[#A5A5AA] rounded-xl bg-[#101216] border border-[#262B35] px-3.5 py-2.5">
              Complete at least 1 set to save a workout.
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowStopConfirm(false)}
              className="pressable min-h-[44px] px-4 py-2 rounded-xl bg-[#1F242D] text-sm text-[#D1D5DB]"
            >
              Continue
            </button>
            <HoldToConfirmButton
              label="Hold to Discard"
              holdingLabel="Discarding..."
              onConfirm={handleDiscard}
              tone="rose"
            />
            {completedSetsCount >= 1 && (
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setShowStopConfirm(false);
                  void handleCompleteWorkout();
                }}
                className="pressable min-h-[44px] px-5 py-2 rounded-xl bg-[#A3E635] text-[#0E1013] font-semibold text-sm disabled:opacity-50"
              >
                Save Partial Workout
              </button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
};
