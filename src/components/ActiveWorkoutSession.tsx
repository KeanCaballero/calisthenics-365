import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Info,
  Minus,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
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
import { motionTokens, springs } from '../lib/motionTokens';
import { syncAchievementsToDb } from '../services/achievements';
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
  UserProfile,
  WorkoutSession,
  WorkoutTemplate,
} from '../types';
import { playRestCompleteChime, triggerHaptic } from '../utils/audio';
import { formatDuration, getLocalDateString } from '../utils/dates';
import {
  EXERCISE_TEMPO_PROFILES,
  getCoachPresetMeta,
  getCoachVoicePreset,
  getHoldStopwatchVoiceCue,
  getRestCountdownVoiceCue,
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
  PulseConfirmButton,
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
  const [sessionIntensity, setSessionIntensity] = useState<IntensityLevel>(
    profile.intensityLevel ?? 'moderate'
  );

  const useDraft = initialDraft && initialDraft.templateId === template.id ? initialDraft : null;

  const [sessionId] = useState(
    () => useDraft?.sessionId ?? `sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  );
  const [startedAt] = useState(() => useDraft?.startedAt ?? new Date().toISOString());
  const [elapsedSeconds, setElapsedSeconds] = useState(() => useDraft?.elapsedSeconds ?? 0);
  const [isPaused, setIsPaused] = useState(false);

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
    for (const item of template.exercises) {
      map[item.exerciseId] = Array.from({ length: item.setsMin }, (_, idx) => ({
        setNumber: idx + 1,
        plannedTarget: item.targetMax,
        completedValue: item.targetMin,
        rir: 2,
        completed: false,
        difficulty: 'moderate',
        notes: '',
      }));
    }
    return map;
  });

  // Circular Rest Countdown Timer + Global Voice Coach Toggle
  const [restTotalSeconds, setRestTotalSeconds] = useState<number>(60);
  const [restSecondsLeft, setRestSecondsLeft] = useState<number>(0);
  const [restRunning, setRestRunning] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(() => getVoiceCoachEnabled());
  const [voicePresetId, setVoicePresetId] = useState<CoachVoicePresetId>(() =>
    getCoachVoicePreset()
  );
  const lastSpokenRestRef = React.useRef<number | null>(null);
  const lastSpokenHoldRef = React.useRef<number>(0);
  const restCompletedHandledRef = React.useRef<boolean>(true);

  // Built-in Isometric Hold Stopwatch
  const [holdRunning, setHoldRunning] = useState(false);
  const [holdSeconds, setHoldSeconds] = useState(0);

  // Modals & completion state
  const [detailExercise, setDetailExercise] = useState<Exercise | null>(null);
  const [showSkipModal, setShowSkipModal] = useState(false);
  const [skipReason, setSkipReason] = useState('Joint tightness / discomfort');
  const [showSubModal, setShowSubModal] = useState(false);
  const [showStopConfirm, setShowStopConfirm] = useState(false);
  const [showVoiceModal, setShowVoiceModal] = useState(false);

  const [phase, setPhase] = useState<'active' | 'summary'>('active');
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

  // Auto-save crash-safe workout draft while active
  useEffect(() => {
    if (phase !== 'active') return;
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
  ]);

  useEffect(() => {
    if (isPaused || phase !== 'active') return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isPaused, phase]);

  // Stop any spoken coaching cleanly when leaving the workout screen
  useEffect(() => {
    return () => stopVoiceCoach();
  }, []);

  // Announce exercise transition when Voice Coach is active
  useEffect(() => {
    if (phase !== 'active' || !voiceEnabled) return;
    const item = exercises[currentIndex];
    const ex = item ? exerciseMap[item.exerciseId] : undefined;
    if (!item || !ex) return;

    const unitWord = item.trackingType.includes('seconds')
      ? 'seconds'
      : item.trackingType === 'minutes'
        ? 'minutes'
        : 'reps';
    const sideSuffix = item.trackingType.includes('per_side') ? ' per side' : '';
    const rangeText =
      item.targetMin === item.targetMax
        ? `${item.targetMin} ${unitWord}${sideSuffix}`
        : `${item.targetMin} to ${item.targetMax} ${unitWord}${sideSuffix}`;

    const intro =
      currentIndex === 0
        ? `Starting ${template.name}. First up: ${ex.name}. ${item.setsMin} sets of ${rangeText}.`
        : `Next exercise: ${ex.name}. ${item.setsMin} sets of ${rangeText}.`;

    speakCoach(intro, { interrupt: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, phase]);

  // Rest countdown ticker (pure 1s interval — zero side effects inside setState updater!)
  useEffect(() => {
    if (!restRunning) return;
    const id = window.setInterval(() => {
      setRestSecondsLeft((prev) => {
        if (prev <= 1) {
          setRestRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [restRunning]);

  // Rest countdown spoken milestones & completion chime (StrictMode-safe with ref guard)
  useEffect(() => {
    if (!restRunning && restSecondsLeft > 0) return;

    if (restSecondsLeft === 0 && restTotalSeconds > 0 && !restCompletedHandledRef.current) {
      restCompletedHandledRef.current = true;
      lastSpokenRestRef.current = 0;
      const cue = getRestCountdownVoiceCue(0, restTotalSeconds);
      if (voiceEnabled) {
        playRestCompleteChime();
        if (cue) speakCoach(cue, { interrupt: true, rate: 1.08 });
      }
      triggerHaptic([120, 60, 120]);
      showToast({ message: 'Rest complete — ready for your next set!', tone: 'lime' });
      return;
    }

    if (restRunning && restSecondsLeft > 0 && lastSpokenRestRef.current !== restSecondsLeft) {
      const cue = getRestCountdownVoiceCue(restSecondsLeft, restTotalSeconds);
      if (cue) {
        lastSpokenRestRef.current = restSecondsLeft;
        if (voiceEnabled) {
          speakCoach(cue, { interrupt: true, rate: 1.1 });
        }
      }
    }
  }, [restRunning, restSecondsLeft, restTotalSeconds, voiceEnabled, showToast]);

  // Isometric hold stopwatch ticker (pure state update, zero side effects in updater)
  useEffect(() => {
    if (!holdRunning) return;
    const id = window.setInterval(() => {
      setHoldSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [holdRunning]);

  // Isometric hold stopwatch spoken 10s & target-reached callouts (StrictMode-safe)
  useEffect(() => {
    if (!holdRunning || holdSeconds <= 0 || lastSpokenHoldRef.current === holdSeconds) return;
    const targetSec = exercises[currentIndex]?.targetMin ?? 20;
    const cue = getHoldStopwatchVoiceCue(holdSeconds, targetSec);
    if (cue) {
      lastSpokenHoldRef.current = holdSeconds;
      if (voiceEnabled) {
        speakCoach(cue, { interrupt: true });
      }
    }
  }, [holdRunning, holdSeconds, currentIndex, exercises, voiceEnabled]);

  useEffect(() => {
    setHoldRunning(false);
    setHoldSeconds(0);
    lastSpokenHoldRef.current = 0;
  }, [currentIndex]);

  const currentItem = exercises[currentIndex];
  const currentExercise = currentItem ? exerciseMap[currentItem.exerciseId] : undefined;
  const currentSets = currentItem ? setsByEx[currentItem.exerciseId] ?? [] : [];
  const isCurrentSkipped = currentItem
    ? skipped.some((s) => s.exerciseId === currentItem.exerciseId)
    : false;
  const isTimedHold =
    currentItem?.trackingType === 'seconds' ||
    currentItem?.trackingType === 'seconds_per_side';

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
  }, [currentExercise, profile.availableEquipment]);

  const completedExercisesCount = useMemo(() => {
    return exercises.filter((item) => {
      const isSkip = skipped.some((s) => s.exerciseId === item.exerciseId);
      const sets = setsByEx[item.exerciseId] ?? [];
      return isSkip || (sets.length > 0 && sets.every((s) => s.completed));
    }).length;
  }, [exercises, skipped, setsByEx]);

  const updateSet = (exerciseId: string, setNumber: number, patch: Partial<DraftSet>) => {
    setSetsByEx((prev) => ({
      ...prev,
      [exerciseId]: (prev[exerciseId] ?? []).map((s) =>
        s.setNumber === setNumber ? { ...s, ...patch } : s
      ),
    }));
  };

  const startRest = (seconds: number) => {
    restCompletedHandledRef.current = false;
    lastSpokenRestRef.current = null;
    setRestTotalSeconds(Math.max(1, seconds));
    setRestSecondsLeft(seconds);
    setRestRunning(true);
  };

  const toggleVoiceCoach = () => {
    setVoiceEnabled((prev) => {
      const next = !prev;
      setVoiceCoachEnabled(next);
      if (next) {
        speakCoach('Voice coach enabled.', { interrupt: true, force: true });
      }
      showToast({
        message: next ? 'Voice Coach ON (tempo & countdowns)' : 'Voice Coach muted',
        tone: next ? 'lime' : 'neutral',
      });
      return next;
    });
  };

  const toggleSetCompleted = (exerciseId: string, setNumber: number, restSec: number) => {
    const setsList = setsByEx[exerciseId] ?? [];
    const existing = setsList.find((s) => s.setNumber === setNumber);
    const nextCompleted = !existing?.completed;
    updateSet(exerciseId, setNumber, { completed: nextCompleted });
    if (nextCompleted) {
      triggerHaptic(35);
      const allNowDone = setsList.every((s) =>
        s.setNumber === setNumber ? true : s.completed
      );
      if (restSec > 0) startRest(restSec);
      if (voiceEnabled) {
        if (allNowDone) {
          speakCoach(
            `Set ${setNumber} complete. Great job! ${
              restSec > 0 ? `Rest ${restSec} seconds before the next exercise.` : ''
            }`,
            { interrupt: true }
          );
        } else {
          speakCoach(
            `Set ${setNumber} complete. ${restSec > 0 ? `Rest ${restSec} seconds.` : ''}`,
            { interrupt: true }
          );
        }
      }
    }
  };

  const addSet = (item: TemplateExercise) => {
    setSetsByEx((prev) => {
      const list = prev[item.exerciseId] ?? [];
      const nextNum = list.length + 1;
      return {
        ...prev,
        [item.exerciseId]: [
          ...list,
          {
            setNumber: nextNum,
            plannedTarget: item.targetMax,
            completedValue: item.targetMin,
            rir: 2,
            completed: false,
            difficulty: 'moderate',
            notes: '',
          },
        ],
      };
    });
  };

  const handleApplyHoldToNextSet = () => {
    if (!currentItem || holdSeconds <= 0) return;
    const nextUnfinished =
      currentSets.find((s) => !s.completed) ?? currentSets[currentSets.length - 1];
    if (!nextUnfinished) return;
    updateSet(currentItem.exerciseId, nextUnfinished.setNumber, {
      completedValue: holdSeconds,
    });
    setHoldRunning(false);
    showToast({
      message: `Applied ${holdSeconds}s hold to Set #${nextUnfinished.setNumber}`,
      tone: 'lime',
    });
  };

  const handleConfirmSkip = () => {
    if (!currentItem) return;
    setSkipped((prev) => [
      ...prev.filter((s) => s.exerciseId !== currentItem.exerciseId),
      { exerciseId: currentItem.exerciseId, reason: skipReason.trim() || 'Skipped by user' },
    ]);
    setShowSkipModal(false);
    if (currentIndex < exercises.length - 1) {
      setCurrentIndex((i) => i + 1);
    }
  };

  const handleSubstitute = (replacement: Exercise) => {
    if (!currentItem) return;
    const oldId = currentItem.exerciseId;
    const updatedItem: TemplateExercise = {
      ...currentItem,
      exerciseId: replacement.id,
      targetMin: replacement.defaultTargetMin,
      targetMax: replacement.defaultTargetMax,
      trackingType: replacement.trackingType,
    };
    setExercises((prev) => prev.map((it, i) => (i === currentIndex ? updatedItem : it)));
    setSubstitutions((prev) => [
      ...prev,
      { originalId: oldId, replacementId: replacement.id },
    ]);
    setSetsByEx((prev) => ({
      ...prev,
      [replacement.id]: Array.from({ length: updatedItem.setsMin }, (_, idx) => ({
        setNumber: idx + 1,
        plannedTarget: updatedItem.targetMax,
        completedValue: updatedItem.targetMin,
        rir: 2,
        completed: false,
        difficulty: 'moderate',
        notes: '',
      })),
    }));
    setShowSubModal(false);
    showToast({ message: `Swapped to ${replacement.name}`, tone: 'lime' });
  };

  const handleDiscard = () => {
    clearWorkoutDraft();
    showToast({ message: 'Workout draft discarded', tone: 'neutral' });
    onCancel();
  };

  const handleSwitchSessionIntensity = async (nextLevel: IntensityLevel) => {
    if (nextLevel === sessionIntensity) return;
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
            nextMap[item.exerciseId] = Array.from({ length: item.setsMin }, (_, idx) => ({
              setNumber: idx + 1,
              plannedTarget: item.targetMax,
              completedValue: item.targetMin,
              rir: nextLevel === 'easy' ? 3 : nextLevel === 'max' ? 1 : 2,
              completed: false,
              difficulty: nextLevel,
              notes: '',
            }));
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

  const unitLabel =
    currentItem?.trackingType === 'seconds' || currentItem?.trackingType === 'seconds_per_side'
      ? 'sec'
      : currentItem?.trackingType === 'minutes'
        ? 'min'
        : 'reps';

  const restRingRadius = 22;
  const restRingCircumference = 2 * Math.PI * restRingRadius;
  const restProgress =
    restSecondsLeft > 0 && restTotalSeconds > 0 ? restSecondsLeft / restTotalSeconds : 0;
  const restDashOffset = restRingCircumference * (1 - restProgress);

  return (
    <div className="space-y-5">
      {/* Top Focus Mode Bar */}
      <Card className="flex flex-wrap items-center justify-between gap-3 py-4 border-[#262930]">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#9FE823] shadow-[0_0_8px_#9FE823]" aria-hidden="true" />
            <p className="text-[11px] text-[#9FE823] font-mono font-semibold uppercase tracking-[0.14em]">
              Training Focus Mode · Auto-Saved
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
            onClick={() => setIsPaused((p) => !p)}
            aria-label={isPaused ? 'Resume workout timer' : 'Pause workout timer'}
            className="pressable min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-white"
          >
            <BlurIconSwap stateKey={isPaused ? 'play' : 'pause'}>
              {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </BlurIconSwap>
          </button>
          <button
            type="button"
            onClick={() => setShowStopConfirm(true)}
            aria-label="Stop workout"
            className="pressable min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-rose-500/12 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25"
          >
            <Square className="w-4 h-4" />
          </button>
        </div>
      </Card>

      {/* Live In-Session Auto-Intensity Pill Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-2xl bg-[#121418] border border-[#262930] px-4 py-2.5">
        <span className="text-[11px] font-mono uppercase tracking-wider text-[#A5A5AA]">
          Auto-Scale Workout:
        </span>
        <div className="grid grid-cols-4 gap-1 p-0.5 rounded-full bg-[#060709] border border-[#262930] w-full sm:w-72">
          {INTENSITY_PRESETS.map((preset) => {
            const active = sessionIntensity === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSwitchSessionIntensity(preset.id)}
                className={`pressable relative min-h-[34px] rounded-full text-[11px] font-bold ${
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
            <span className="hidden sm:inline text-[#71717A]">· Swipe card to switch</span>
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
                onClick={() => setCurrentIndex(idx)}
                className={`pressable shrink-0 min-h-[40px] px-4 py-1.5 rounded-full text-xs font-medium border ${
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

      {/* Circular SVG Rest Countdown Ring Bar */}
      <div className="surface-inset rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
            <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
              <circle
                cx="28"
                cy="28"
                r={restRingRadius}
                fill="none"
                stroke="#1E2229"
                strokeWidth="4.5"
              />
              <motion.circle
                cx="28"
                cy="28"
                r={restRingRadius}
                fill="none"
                stroke="#9FE823"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={restRingCircumference}
                animate={{ strokeDashoffset: restDashOffset }}
                transition={{ duration: 0.3, ease: 'linear' }}
                style={{ rotate: -90, transformOrigin: 'center' }}
              />
            </svg>
            <Timer
              className={`w-4 h-4 absolute ${
                restRunning ? 'text-[#9FE823]' : 'text-[#71717A]'
              }`}
            />
          </div>
          <div>
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#A5A5AA] font-semibold">
              Rest Countdown
            </p>
            <p className="text-2xl font-extrabold font-display tabular-nums text-white leading-tight">
              {restSecondsLeft > 0 ? formatDuration(restSecondsLeft) : 'Ready'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const target = currentItem?.restSeconds || 60;
              startRest(target);
              if (voiceEnabled) {
                speakCoach(`Rest ${target} seconds.`, { interrupt: true });
              }
            }}
            className="pressable min-h-[40px] px-4 py-2 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-xs font-semibold text-white"
          >
            Start {currentItem?.restSeconds || 60}s
          </button>
          <button
            type="button"
            onClick={() => {
              setRestSecondsLeft((s) => s + 15);
              setRestTotalSeconds((t) => Math.max(t, restSecondsLeft + 15));
            }}
            className="pressable min-h-[40px] px-3.5 py-2 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-xs font-mono text-white"
          >
            +15s
          </button>
          <button
            type="button"
            onClick={toggleVoiceCoach}
            aria-label={voiceEnabled ? 'Mute voice and rest chime' : 'Unmute voice and rest chime'}
            className="pressable min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-[#A5A5AA]"
          >
            <BlurIconSwap stateKey={voiceEnabled ? 'sound' : 'muted'}>
              {voiceEnabled ? (
                <Volume2 className="w-4 h-4 text-[#9FE823]" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </BlurIconSwap>
          </button>
          <button
            type="button"
            onClick={() => {
              restCompletedHandledRef.current = true;
              setRestRunning(false);
              setRestSecondsLeft(0);
            }}
            aria-label="Reset rest timer"
            className="pressable min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-[#A5A5AA]"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Swipeable Current Exercise Card with Animated Biomechanical Demo */}
      <AnimatePresence mode="wait">
        {currentItem && currentExercise && (
          <motion.div
            key={currentItem.exerciseId}
            drag={reduced ? false : 'x'}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.14}
            onDragEnd={(_, info) => {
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
                          const tempo = EXERCISE_TEMPO_PROFILES[currentExercise.illustrationKey];
                          speakCoach(
                            `${currentExercise.name}. ${tempo?.spokenIntro ?? ''} ${currentExercise.breathingGuidance}`,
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
                        onClick={() => setShowSubModal(true)}
                        className="pressable min-h-[40px] inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-white"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Swap
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowSkipModal(true)}
                        className="pressable min-h-[40px] inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-[#A5A5AA]"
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
                      Target: {currentItem.setsMin}–{currentItem.setsMax} sets ×{' '}
                      {currentItem.targetMin}
                      {currentItem.targetMax !== currentItem.targetMin
                        ? `–${currentItem.targetMax}`
                        : ''}{' '}
                      {unitLabel}
                      {currentItem.trackingType.includes('per_side') ? ' per side' : ''}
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

              {/* Built-in Isometric Hold Stopwatch for timed exercises */}
              {isTimedHold && !isCurrentSkipped && (
                <div className="rounded-xl bg-[#11150F] border border-[#9FE823]/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[#9FE823]">
                      Isometric Hold Stopwatch
                    </p>
                    <p className="text-3xl font-extrabold font-display tabular-nums text-white">
                      <NumberPop value={`${holdSeconds}s`} />
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setHoldRunning((r) => {
                          const next = !r;
                          if (voiceEnabled) {
                            if (next) {
                              speakCoach('Hold started. Breathe steady.', { interrupt: true });
                            } else {
                              speakCoach(`Hold complete. ${holdSeconds} seconds.`, { interrupt: true });
                            }
                          }
                          return next;
                        })
                      }
                      className="pressable btn-electric-lime min-h-[44px] px-4 rounded-full text-xs inline-flex items-center gap-1.5"
                    >
                      {holdRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                      {holdRunning ? 'Stop Hold' : 'Start Hold'}
                    </button>
                    <button
                      type="button"
                      disabled={holdSeconds === 0}
                      onClick={handleApplyHoldToNextSet}
                      className="pressable min-h-[44px] px-4 rounded-full bg-[#16191E] border border-[#262930] disabled:opacity-40 text-xs font-semibold text-[#D4FF94]"
                    >
                      Apply to Set
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHoldRunning(false);
                        setHoldSeconds(0);
                      }}
                      aria-label="Reset hold stopwatch"
                      className="pressable min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-[#16191E] border border-[#262930] text-[#A5A5AA]"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {isCurrentSkipped ? (
                <div className="surface-inset rounded-xl p-4 flex items-center justify-between">
                  <p className="text-sm text-[#9CA3AF]">This exercise is marked as skipped.</p>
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
                /* Tactile Set Cards: Number Pop-in, Gliding RIR Pill, Origin-Aware Effort Menu, Pulse-to-Confirm Check */
                <div className="space-y-3">
                  {currentSets.map((set) => (
                    <div
                      key={set.setNumber}
                      className={`rounded-2xl border p-3.5 transition-colors duration-200 ${
                        set.completed
                          ? 'bg-[#213600]/45 border-[#9FE823]/40'
                          : 'bg-[#060709] border-[#262930]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2.5">
                            <span className="w-9 h-9 shrink-0 rounded-xl bg-[#16191E] border border-[#262930] font-mono text-xs font-bold text-[#D1D5DB] flex items-center justify-center">
                              #{set.setNumber}
                            </span>

                            {/* 44px +/- Value Stepper with Number Pop-In */}
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                aria-label={`Decrease set ${set.setNumber} ${unitLabel}`}
                                onClick={() =>
                                  updateSet(currentItem.exerciseId, set.setNumber, {
                                    completedValue: Math.max(0, set.completedValue - 1),
                                  })
                                }
                                className="pressable w-11 h-11 rounded-xl bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] flex items-center justify-center text-white"
                              >
                                <Minus className="w-4 h-4" />
                              </button>
                              <div className="w-16 text-center rounded-xl bg-[#121418] border border-[#262930] py-1.5">
                                <NumberPop
                                  value={set.completedValue}
                                  className="font-mono text-base font-bold text-white justify-center"
                                />
                                <span className="text-[9px] text-[#A5A5AA] uppercase block leading-none mt-0.5">
                                  {unitLabel}
                                </span>
                              </div>
                              <button
                                type="button"
                                aria-label={`Increase set ${set.setNumber} ${unitLabel}`}
                                onClick={() =>
                                  updateSet(currentItem.exerciseId, set.setNumber, {
                                    completedValue: Math.min(300, set.completedValue + 1),
                                  })
                                }
                                className="pressable w-11 h-11 rounded-xl bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] flex items-center justify-center text-white"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {/* Mobile Pulse-to-Confirm Checkmark on Row 1 */}
                          <PulseConfirmButton
                            active={set.completed}
                            ariaLabel={`Mark set ${set.setNumber} completed`}
                            onClick={() =>
                              toggleSetCompleted(
                                currentItem.exerciseId,
                                set.setNumber,
                                currentItem.restSeconds
                              )
                            }
                            className={`sm:hidden shrink-0 w-12 h-12 rounded-xl flex items-center justify-center border ${
                              set.completed
                                ? 'bg-[#9FE823] border-[#9FE823] text-[#090A0C] shadow-[0_6px_18px_-6px_rgba(159,232,35,0.75)]'
                                : 'bg-[#16191E] border-[#262930] text-[#A5A5AA] hover:text-white'
                            }`}
                          >
                            <Check className="w-5 h-5 stroke-[2.5]" />
                          </PulseConfirmButton>
                        </div>

                        {/* Gliding RIR Pills + Origin-Aware Effort Menu + Desktop Pulse Check */}
                        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
                          <div className="flex items-center gap-1 rounded-xl bg-[#121418] border border-[#262930] px-2 py-1">
                            <span className="text-[10px] font-mono font-semibold text-[#A5A5AA] mr-0.5">
                              RIR
                            </span>
                            {[0, 1, 2, 3].map((r) => {
                              const activeRir = set.rir === r;
                              return (
                                <button
                                  key={r}
                                  type="button"
                                  onClick={() =>
                                    updateSet(currentItem.exerciseId, set.setNumber, { rir: r })
                                  }
                                  className={`pressable relative w-7 h-8 rounded-lg text-xs font-mono font-semibold ${
                                    activeRir
                                      ? 'text-[#090A0C]'
                                      : 'text-[#A5A5AA] hover:text-white'
                                  }`}
                                >
                                  {activeRir && (
                                    <motion.span
                                      layoutId={`rir-pill-${currentItem.exerciseId}-${set.setNumber}`}
                                      transition={springs.snappy}
                                      className="absolute inset-0 rounded-lg bg-[#9FE823]"
                                    />
                                  )}
                                  <span className="relative z-10">{r === 3 ? '3+' : r}</span>
                                </button>
                              );
                            })}
                          </div>

                          <OriginMenuSelect
                            ariaLabel={`Set ${set.setNumber} effort`}
                            value={set.difficulty}
                            options={EFFORT_OPTIONS}
                            onChange={(val) =>
                              updateSet(currentItem.exerciseId, set.setNumber, {
                                difficulty: val as DraftSet['difficulty'],
                              })
                            }
                          />

                          <PulseConfirmButton
                            active={set.completed}
                            ariaLabel={`Mark set ${set.setNumber} completed desktop`}
                            onClick={() =>
                              toggleSetCompleted(
                                currentItem.exerciseId,
                                set.setNumber,
                                currentItem.restSeconds
                              )
                            }
                            className={`hidden sm:flex shrink-0 w-12 h-12 rounded-xl items-center justify-center border ${
                              set.completed
                                ? 'bg-[#9FE823] border-[#9FE823] text-[#090A0C] shadow-[0_6px_18px_-6px_rgba(159,232,35,0.75)]'
                                : 'bg-[#16191E] border-[#262930] text-[#A5A5AA] hover:text-white'
                            }`}
                          >
                            <Check className="w-5 h-5 stroke-[2.5]" />
                          </PulseConfirmButton>
                        </div>
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => addSet(currentItem)}
                    className="pressable min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#9FE823] hover:text-[#D4FF94] px-3 py-2 rounded-full hover:bg-[#213600]/60"
                  >
                    <Plus className="w-4 h-4" /> Add Another Set
                  </button>
                </div>
              )}

              {/* Exercise Navigation with Button-to-Progress Finish */}
              <div className="flex items-center justify-between pt-3 border-t border-[#262930]">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  className="pressable min-h-[48px] inline-flex items-center gap-1.5 rounded-full bg-[#16191E] border border-[#262930] disabled:opacity-40 px-5 py-2.5 text-sm font-medium text-white"
                >
                  <ArrowLeft className="w-4 h-4" /> Previous
                </button>

                {currentIndex < exercises.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIndex((i) => i + 1)}
                    className="pressable btn-electric-lime min-h-[48px] inline-flex items-center gap-1.5 rounded-full px-6 py-2.5 text-sm"
                  >
                    Next Exercise <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleCompleteWorkout}
                    className="pressable btn-electric-lime min-h-[48px] inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm"
                  >
                    <BlurIconSwap stateKey={saving ? 'saving' : 'ready'}>
                      <CheckCircle2 className="w-4 h-4" />
                    </BlurIconSwap>
                    {saving ? 'Saving Session...' : 'Finish & Save Workout · +50 XP'}
                  </button>
                )}
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Session Notes & Difficulty Footer */}
      <Card className="grid sm:grid-cols-2 gap-4">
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
          <label htmlFor="session-notes" className="block text-xs font-medium text-[#9CA3AF] mb-1.5">
            Workout Notes (technique cues, energy, form checks)
          </label>
          <input
            id="session-notes"
            type="text"
            value={sessionNotes}
            onChange={(e) => setSessionNotes(e.target.value)}
            placeholder="e.g. Push-ups felt crisp with 2 reps in reserve..."
            className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3.5 py-2 text-sm text-[#F3F4F6]"
          />
        </div>
      </Card>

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
        subtitle="Save your completed sets now, or hold to discard this draft safely."
      >
        <div className="flex flex-wrap justify-end gap-2 pt-2">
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
          <button
            type="button"
            onClick={() => {
              setShowStopConfirm(false);
              handleCompleteWorkout();
            }}
            className="pressable min-h-[44px] px-5 py-2 rounded-xl bg-[#A3E635] text-[#0E1013] font-semibold text-sm"
          >
            Save &amp; Finish
          </button>
        </div>
      </Modal>
    </div>
  );
};
