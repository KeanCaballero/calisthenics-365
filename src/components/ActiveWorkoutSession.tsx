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
  getHoldStopwatchVoiceCue,
  getRestCountdownVoiceCue,
  getVoiceCoachEnabled,
  setVoiceCoachEnabled,
  speakCoach,
  stopVoiceCoach,
} from '../utils/voiceCoach';
import { ExerciseDetailModal } from './ExerciseDetailModal';
import { ExerciseIllustration } from './ExerciseIllustration';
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

  // Built-in Isometric Hold Stopwatch
  const [holdRunning, setHoldRunning] = useState(false);
  const [holdSeconds, setHoldSeconds] = useState(0);

  // Modals & completion state
  const [detailExercise, setDetailExercise] = useState<Exercise | null>(null);
  const [showSkipModal, setShowSkipModal] = useState(false);
  const [skipReason, setSkipReason] = useState('Joint tightness / discomfort');
  const [showSubModal, setShowSubModal] = useState(false);
  const [showStopConfirm, setShowStopConfirm] = useState(false);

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

  // Rest countdown timer with spoken milestones (30s, 10s, 5, 3-2-1-Time!) + double chime + haptics
  useEffect(() => {
    if (!restRunning || restSecondsLeft <= 0) {
      if (restSecondsLeft <= 0 && restRunning) setRestRunning(false);
      return;
    }
    const id = window.setInterval(() => {
      setRestSecondsLeft((prev) => {
        const next = prev - 1;
        const cue = getRestCountdownVoiceCue(next, restTotalSeconds);
        if (next <= 0) {
          setRestRunning(false);
          if (voiceEnabled) {
            playRestCompleteChime();
            if (cue) speakCoach(cue, { interrupt: true, rate: 1.08 });
          }
          triggerHaptic([120, 60, 120]);
          showToast({ message: 'Rest complete — ready for your next set!', tone: 'lime' });
          return 0;
        }
        if (voiceEnabled && cue) {
          speakCoach(cue, { interrupt: true, rate: 1.1 });
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [restRunning, restSecondsLeft, restTotalSeconds, voiceEnabled, showToast]);

  // Isometric hold stopwatch with spoken 10s & target-reached callouts
  useEffect(() => {
    if (!holdRunning) return;
    const targetSec = exercises[currentIndex]?.targetMin ?? 20;
    const id = window.setInterval(() => {
      setHoldSeconds((prev) => {
        const next = prev + 1;
        if (voiceEnabled) {
          const cue = getHoldStopwatchVoiceCue(next, targetSec);
          if (cue) speakCoach(cue, { interrupt: true });
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [holdRunning, currentIndex, exercises, voiceEnabled]);

  useEffect(() => {
    setHoldRunning(false);
    setHoldSeconds(0);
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
    return (
      <Card className="max-w-2xl mx-auto space-y-6 border-[#A3E635]/35">
        <div className="flex items-center gap-4">
          <AnimatedCheckmark size={56} />
          <div>
            <Badge tone="lime">Session Saved Locally</Badge>
            <h2 className="text-3xl font-bold uppercase tracking-wide text-[#F3F4F6] mt-1">
              {template.name}
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="surface-inset rounded-xl p-4">
            <p className="text-xs text-[#9CA3AF]">Duration</p>
            <p className="text-2xl font-bold font-display tabular-nums mt-0.5 text-[#F3F4F6]">
              {formatDuration(Math.max(60, elapsedSeconds))}
            </p>
          </div>
          <div className="surface-inset rounded-xl p-4">
            <p className="text-xs text-[#9CA3AF]">Completed Sets</p>
            <p className="text-3xl font-bold font-display text-[#A3E635] mt-0.5">
              <AnimatedCounter to={savedSummary.completedSets} />
            </p>
          </div>
          <div className="surface-inset rounded-xl p-4">
            <p className="text-xs text-[#9CA3AF]">Total Volume</p>
            <p className="text-3xl font-bold font-display text-[#F3F4F6] mt-0.5">
              <AnimatedCounter to={savedSummary.totalReps} />
            </p>
          </div>
        </div>

        {savedSummary.newAchievements.length > 0 && (
          <div className="rounded-xl bg-[#A3E635]/10 border border-[#A3E635]/25 p-4">
            <p className="text-xs font-semibold text-[#BEF264] flex items-center gap-1.5">
              <Trophy className="w-4 h-4" />
              {savedSummary.newAchievements.length} New Milestone
              {savedSummary.newAchievements.length > 1 ? 's' : ''} Unlocked!
            </p>
            <p className="text-xs text-[#D1D5DB] mt-1">
              Visit Program to inspect your earned milestones and live progression recommendations.
            </p>
          </div>
        )}

        {skipped.length > 0 && (
          <div className="surface-inset rounded-xl p-3.5">
            <p className="text-xs font-semibold text-[#9CA3AF] mb-1.5">Skipped Exercises</p>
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
            className="pressable min-h-[48px] rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#0E1013] font-semibold text-sm px-6 py-3"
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
      <Card className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#A3E635]" aria-hidden="true" />
            <p className="text-xs text-[#A3E635] font-semibold uppercase tracking-widest">
              Training Focus Mode · Auto-Saved
            </p>
          </div>
          <h2 className="text-2xl font-bold uppercase tracking-wide text-[#F3F4F6] mt-0.5">
            {template.name}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleVoiceCoach}
            aria-label={voiceEnabled ? 'Mute Voice Coach' : 'Enable Voice Coach'}
            className={`pressable min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
              voiceEnabled
                ? 'bg-[#A3E635]/14 border-[#A3E635]/40 text-[#BEF264]'
                : 'bg-[#1F242D] border-[#2C323F] text-[#9CA3AF]'
            }`}
          >
            <BlurIconSwap stateKey={voiceEnabled ? 'voice-on' : 'voice-off'}>
              {voiceEnabled ? (
                <Volume2 className="w-4 h-4 text-[#A3E635]" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </BlurIconSwap>
            <span className="hidden sm:inline">{voiceEnabled ? 'Voice ON' : 'Muted'}</span>
          </button>
          <div className="surface-inset flex items-center gap-1.5 rounded-xl px-3.5 min-h-[44px] text-sm font-mono tabular-nums">
            <Clock className="w-4 h-4 text-[#A3E635]" />
            <span>{formatDuration(elapsedSeconds)}</span>
          </div>
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            aria-label={isPaused ? 'Resume workout timer' : 'Pause workout timer'}
            className="pressable min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-[#1F242D] hover:bg-[#29303C] text-[#E5E7EB]"
          >
            <BlurIconSwap stateKey={isPaused ? 'play' : 'pause'}>
              {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </BlurIconSwap>
          </button>
          <button
            type="button"
            onClick={() => setShowStopConfirm(true)}
            aria-label="Stop workout"
            className="pressable min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-rose-500/12 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25"
          >
            <Square className="w-4 h-4" />
          </button>
        </div>
      </Card>

      {/* Live In-Session Auto-Intensity Pill Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#12151B] border border-[#222731] px-3.5 py-2.5">
        <span className="text-[11px] font-mono uppercase tracking-wider text-[#9CA3AF]">
          Auto-Scale Workout:
        </span>
        <div className="grid grid-cols-4 gap-1 p-0.5 rounded-xl bg-[#0D0F13] border border-[#222731] flex-1 sm:flex-initial sm:w-72">
          {INTENSITY_PRESETS.map((preset) => {
            const active = sessionIntensity === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSwitchSessionIntensity(preset.id)}
                className={`pressable relative min-h-[34px] rounded-lg text-[11px] font-bold ${
                  active ? 'text-[#0E1013]' : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="session-intensity-pill"
                    transition={springs.snappy}
                    className={`absolute inset-0 rounded-lg ${
                      preset.id === 'easy'
                        ? 'bg-sky-400'
                        : preset.id === 'moderate'
                          ? 'bg-[#A3E635]'
                          : preset.id === 'hard'
                            ? 'bg-amber-400'
                            : 'bg-rose-400'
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
        <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
          <span>
            Exercise {currentIndex + 1} of {exercises.length}{' '}
            <span className="hidden sm:inline text-[#6B7280]">· Swipe card to switch</span>
          </span>
          <span className="font-mono tabular-nums">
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
                className={`pressable shrink-0 min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium border ${
                  active
                    ? 'bg-[#A3E635]/15 border-[#A3E635]/50 text-[#BEF264]'
                    : allDone
                      ? 'bg-[#192116] border-[#A3E635]/25 text-[#A3E635]'
                      : isSkip
                        ? 'bg-[#1F242D] border-[#2E3440] text-[#9CA3AF] line-through'
                        : 'bg-[#15181D] border-[#262B35] text-[#9CA3AF]'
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
                stroke="#232832"
                strokeWidth="4.5"
              />
              <motion.circle
                cx="28"
                cy="28"
                r={restRingRadius}
                fill="none"
                stroke="#A3E635"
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
                restRunning ? 'text-[#A3E635]' : 'text-[#6B7280]'
              }`}
            />
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#9CA3AF] font-semibold">
              Rest Countdown
            </p>
            <p className="text-2xl font-bold font-display tabular-nums text-[#F3F4F6] leading-tight">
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
            className="pressable min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1F242D] hover:bg-[#29303C] text-xs font-semibold text-[#F3F4F6]"
          >
            Start {currentItem?.restSeconds || 60}s
          </button>
          <button
            type="button"
            onClick={() => {
              setRestSecondsLeft((s) => s + 15);
              setRestTotalSeconds((t) => Math.max(t, restSecondsLeft + 15));
            }}
            className="pressable min-h-[40px] px-3 py-2 rounded-xl bg-[#1F242D] hover:bg-[#29303C] text-xs font-mono text-[#E5E7EB]"
          >
            +15s
          </button>
          <button
            type="button"
            onClick={toggleVoiceCoach}
            aria-label={voiceEnabled ? 'Mute voice and rest chime' : 'Unmute voice and rest chime'}
            className="pressable min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#1F242D] hover:bg-[#29303C] text-[#9CA3AF]"
          >
            <BlurIconSwap stateKey={voiceEnabled ? 'sound' : 'muted'}>
              {voiceEnabled ? (
                <Volume2 className="w-4 h-4 text-[#A3E635]" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </BlurIconSwap>
          </button>
          <button
            type="button"
            onClick={() => {
              setRestRunning(false);
              setRestSecondsLeft(0);
            }}
            aria-label="Reset rest timer"
            className="pressable min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#1F242D] hover:bg-[#29303C] text-[#9CA3AF]"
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
                    className="w-full h-52"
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
                        className="pressable min-h-[40px] inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-xl bg-[#A3E635]/12 border border-[#A3E635]/30 text-[#BEF264] hover:bg-[#A3E635]/20"
                      >
                        <Volume2 className="w-3.5 h-3.5" /> Cue
                      </button>
                      <button
                        type="button"
                        onClick={() => setDetailExercise(currentExercise)}
                        className="pressable min-h-[40px] inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-xl bg-[#1F242D] hover:bg-[#29303C] text-[#E5E7EB]"
                      >
                        <Info className="w-3.5 h-3.5" /> Form
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowSubModal(true)}
                        className="pressable min-h-[40px] inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-xl bg-[#1F242D] hover:bg-[#29303C] text-[#E5E7EB]"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Swap
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowSkipModal(true)}
                        className="pressable min-h-[40px] inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-xl bg-[#1F242D] hover:bg-[#29303C] text-[#9CA3AF]"
                      >
                        <SkipForward className="w-3.5 h-3.5" /> Skip
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-2xl font-bold uppercase tracking-wide text-[#F3F4F6]">
                      {currentExercise.name}
                    </h3>
                    <p className="text-xs text-[#9CA3AF] mt-1">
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
                    <div className="rounded-xl bg-[#A3E635]/8 border border-[#A3E635]/20 px-3.5 py-2 text-xs text-[#BEF264]">
                      <span className="font-semibold">{progressionHint.decision}:</span>{' '}
                      {progressionHint.recommendedAction}
                    </div>
                  )}
                </div>
              </div>

              {/* Built-in Isometric Hold Stopwatch for timed exercises */}
              {isTimedHold && !isCurrentSkipped && (
                <div className="rounded-xl bg-[#10141A] border border-sky-500/25 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider font-semibold text-sky-300">
                      Isometric Hold Stopwatch
                    </p>
                    <p className="text-3xl font-bold font-display tabular-nums text-[#F3F4F6]">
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
                      className="pressable min-h-[44px] px-4 rounded-xl bg-sky-400 text-[#0E1013] font-semibold text-xs inline-flex items-center gap-1.5"
                    >
                      {holdRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
                      {holdRunning ? 'Stop Hold' : 'Start Hold'}
                    </button>
                    <button
                      type="button"
                      disabled={holdSeconds === 0}
                      onClick={handleApplyHoldToNextSet}
                      className="pressable min-h-[44px] px-3.5 rounded-xl bg-[#1F242D] disabled:opacity-40 text-xs font-semibold text-[#BEF264]"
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
                      className="pressable min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-[#1F242D] text-[#9CA3AF]"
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
                          ? 'bg-[#A3E635]/8 border-[#A3E635]/35'
                          : 'bg-[#101216] border-[#222731]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2.5">
                            <span className="w-9 h-9 shrink-0 rounded-xl bg-[#1A1E25] border border-[#2B3240] font-mono text-xs font-bold text-[#D1D5DB] flex items-center justify-center">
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
                                className="pressable w-11 h-11 rounded-xl bg-[#1B1F26] hover:bg-[#252B36] border border-[#2D3442] flex items-center justify-center text-[#E5E7EB]"
                              >
                                <Minus className="w-4 h-4" />
                              </button>
                              <div className="w-16 text-center rounded-xl bg-[#15181D] border border-[#2B3240] py-1.5">
                                <NumberPop
                                  value={set.completedValue}
                                  className="font-mono text-base font-bold text-[#F3F4F6] justify-center"
                                />
                                <span className="text-[9px] text-[#9CA3AF] uppercase block leading-none mt-0.5">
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
                                className="pressable w-11 h-11 rounded-xl bg-[#1B1F26] hover:bg-[#252B36] border border-[#2D3442] flex items-center justify-center text-[#E5E7EB]"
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
                                ? 'bg-[#A3E635] border-[#A3E635] text-[#0E1013] shadow-[0_6px_18px_-6px_rgba(163,230,53,0.7)]'
                                : 'bg-[#1F242D] border-[#2F3645] text-[#9CA3AF] hover:text-[#F3F4F6]'
                            }`}
                          >
                            <Check className="w-5 h-5 stroke-[2.5]" />
                          </PulseConfirmButton>
                        </div>

                        {/* Gliding RIR Pills + Origin-Aware Effort Menu + Desktop Pulse Check */}
                        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
                          <div className="flex items-center gap-1 rounded-xl bg-[#15181D] border border-[#262B35] px-2 py-1">
                            <span className="text-[10px] font-semibold text-[#9CA3AF] mr-0.5">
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
                                      ? 'text-[#0E1013]'
                                      : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                                  }`}
                                >
                                  {activeRir && (
                                    <motion.span
                                      layoutId={`rir-pill-${currentItem.exerciseId}-${set.setNumber}`}
                                      transition={springs.snappy}
                                      className="absolute inset-0 rounded-lg bg-[#A3E635]"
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
                                ? 'bg-[#A3E635] border-[#A3E635] text-[#0E1013] shadow-[0_6px_18px_-6px_rgba(163,230,53,0.7)]'
                                : 'bg-[#1F242D] border-[#2F3645] text-[#9CA3AF] hover:text-[#F3F4F6]'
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
                    className="pressable min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#A3E635] hover:text-[#BEF264] px-3 py-2 rounded-xl hover:bg-[#A3E635]/8"
                  >
                    <Plus className="w-4 h-4" /> Add Another Set
                  </button>
                </div>
              )}

              {/* Exercise Navigation with Button-to-Progress Finish */}
              <div className="flex items-center justify-between pt-3 border-t border-[#222731]">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  className="pressable min-h-[48px] inline-flex items-center gap-1.5 rounded-xl bg-[#1F242D] disabled:opacity-40 px-4 py-2.5 text-sm font-medium text-[#E5E7EB]"
                >
                  <ArrowLeft className="w-4 h-4" /> Previous
                </button>

                {currentIndex < exercises.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIndex((i) => i + 1)}
                    className="pressable min-h-[48px] inline-flex items-center gap-1.5 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] px-6 py-2.5 text-sm font-semibold text-[#0E1013]"
                  >
                    Next Exercise <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleCompleteWorkout}
                    className="pressable min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] px-6 py-2.5 text-sm font-semibold text-[#0E1013]"
                  >
                    <BlurIconSwap stateKey={saving ? 'saving' : 'ready'}>
                      <CheckCircle2 className="w-4 h-4" />
                    </BlurIconSwap>
                    {saving ? 'Saving Session...' : 'Finish & Save Workout'}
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
                    ? 'bg-[#A3E635] border-[#A3E635] text-[#0E1013]'
                    : 'bg-[#101216] border-[#262B35] text-[#9CA3AF]'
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
