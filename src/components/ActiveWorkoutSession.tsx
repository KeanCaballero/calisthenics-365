import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Info,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  SkipForward,
  Square,
  Timer,
  Trophy,
} from 'lucide-react';
import { EXERCISE_MAP, EXERCISES } from '../data/exercises';
import { db } from '../db/database';
import { syncAchievementsToDb } from '../services/achievements';
import { evaluateExerciseProgression } from '../services/progression';
import type {
  AchievementRecord,
  Exercise,
  RecoveryLog,
  SetLog,
  SkippedExercise,
  SubstitutedExercise,
  TemplateExercise,
  UserProfile,
  WorkoutSession,
  WorkoutTemplate,
} from '../types';
import { formatDuration, getLocalDateString } from '../utils/dates';
import { ExerciseDetailModal } from './ExerciseDetailModal';
import { ExerciseIllustration } from './ExerciseIllustration';
import { Badge, Card, Modal } from './UiPrimitives';

interface DraftSet {
  setNumber: number;
  plannedTarget: number;
  completedValue: number;
  rir: number | null;
  completed: boolean;
  difficulty: 'easy' | 'moderate' | 'hard' | 'max';
  notes: string;
}

interface Props {
  template: WorkoutTemplate;
  profile: UserProfile;
  allSessions: WorkoutSession[];
  allSetLogs: SetLog[];
  recoveryLogs: RecoveryLog[];
  onFinish: () => void;
  onCancel: () => void;
}

export const ActiveWorkoutSession: React.FC<Props> = ({
  template,
  profile,
  allSessions,
  allSetLogs,
  recoveryLogs,
  onFinish,
  onCancel,
}) => {
  const [sessionId] = useState(() => `sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  const [startedAt] = useState(() => new Date().toISOString());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Active exercise list (supports substitutions)
  const [exercises, setExercises] = useState<TemplateExercise[]>(() =>
    template.exercises.map((e) => ({ ...e }))
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [skipped, setSkipped] = useState<SkippedExercise[]>([]);
  const [substitutions, setSubstitutions] = useState<SubstitutedExercise[]>([]);

  // Per-exercise set logs
  const [setsByEx, setSetsByEx] = useState<Record<string, DraftSet[]>>(() => {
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

  // Rest timer state
  const [restSecondsLeft, setRestSecondsLeft] = useState<number>(0);
  const [restRunning, setRestRunning] = useState(false);

  // Modals & completion state
  const [detailExercise, setDetailExercise] = useState<Exercise | null>(null);
  const [showSkipModal, setShowSkipModal] = useState(false);
  const [skipReason, setSkipReason] = useState('Joint tightness / discomfort');
  const [showSubModal, setShowSubModal] = useState(false);
  const [showStopConfirm, setShowStopConfirm] = useState(false);

  const [phase, setPhase] = useState<'active' | 'summary'>('active');
  const [perceivedDifficulty, setPerceivedDifficulty] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [sessionNotes, setSessionNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedSummary, setSavedSummary] = useState<{
    completedSets: number;
    totalReps: number;
    newAchievements: AchievementRecord[];
  } | null>(null);

  // Workout elapsed clock
  useEffect(() => {
    if (isPaused || phase !== 'active') return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isPaused, phase]);

  // Rest countdown timer
  useEffect(() => {
    if (!restRunning || restSecondsLeft <= 0) {
      if (restSecondsLeft <= 0 && restRunning) setRestRunning(false);
      return;
    }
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
  }, [restRunning, restSecondsLeft]);

  const currentItem = exercises[currentIndex];
  const currentExercise = currentItem ? EXERCISE_MAP[currentItem.exerciseId] : undefined;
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
    return EXERCISES.filter((ex) => {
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

  const updateSet = (
    exerciseId: string,
    setNumber: number,
    patch: Partial<DraftSet>
  ) => {
    setSetsByEx((prev) => ({
      ...prev,
      [exerciseId]: (prev[exerciseId] ?? []).map((s) =>
        s.setNumber === setNumber ? { ...s, ...patch } : s
      ),
    }));
  };

  const toggleSetCompleted = (exerciseId: string, setNumber: number, restSec: number) => {
    const existing = (setsByEx[exerciseId] ?? []).find((s) => s.setNumber === setNumber);
    const nextCompleted = !existing?.completed;
    updateSet(exerciseId, setNumber, { completed: nextCompleted });
    if (nextCompleted && restSec > 0) {
      setRestSecondsLeft(restSec);
      setRestRunning(true);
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

      setSavedSummary({ completedSets, totalReps, newAchievements });
      setPhase('summary');
    } finally {
      setSaving(false);
    }
  };

  if (phase === 'summary' && savedSummary) {
    return (
      <Card className="max-w-2xl mx-auto space-y-5 panel-enter">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#A3E635]/15 border border-[#A3E635]/30 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6 text-[#A3E635]" />
          </div>
          <div>
            <Badge tone="lime">Workout Saved Locally</Badge>
            <h2 className="text-2xl font-bold text-[#F3F4F6] mt-1">{template.name}</h2>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-[#14161A] border border-[#242830] p-3.5">
            <p className="text-xs text-[#9CA3AF]">Duration</p>
            <p className="text-xl font-bold font-display tabular-nums mt-0.5">
              {formatDuration(Math.max(60, elapsedSeconds))}
            </p>
          </div>
          <div className="rounded-xl bg-[#14161A] border border-[#242830] p-3.5">
            <p className="text-xs text-[#9CA3AF]">Completed Sets</p>
            <p className="text-xl font-bold font-display tabular-nums text-[#A3E635] mt-0.5">
              {savedSummary.completedSets}
            </p>
          </div>
          <div className="rounded-xl bg-[#14161A] border border-[#242830] p-3.5">
            <p className="text-xs text-[#9CA3AF]">Total Volume</p>
            <p className="text-xl font-bold font-display tabular-nums mt-0.5">
              {savedSummary.totalReps}
            </p>
          </div>
        </div>

        {savedSummary.newAchievements.length > 0 && (
          <div className="rounded-xl bg-[#A3E635]/10 border border-[#A3E635]/25 p-4">
            <p className="text-xs font-semibold text-[#BEF264] flex items-center gap-1.5">
              <Trophy className="w-4 h-4" />
              New Milestone{savedSummary.newAchievements.length > 1 ? 's' : ''} Unlocked!
            </p>
            <p className="text-xs text-[#D1D5DB] mt-1">
              Check the Progress or Program tab to view your newly earned achievements.
            </p>
          </div>
        )}

        {skipped.length > 0 && (
          <div className="rounded-xl bg-[#14161A] border border-[#242830] p-3.5">
            <p className="text-xs font-semibold text-[#9CA3AF] mb-1.5">Skipped Exercises</p>
            {skipped.map((s) => (
              <p key={s.exerciseId} className="text-xs text-[#D1D5DB]">
                • {EXERCISE_MAP[s.exerciseId]?.name ?? s.exerciseId}: {s.reason}
              </p>
            ))}
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onFinish}
            className="pressable rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#111214] font-semibold text-sm px-6 py-3"
          >
            Done & Return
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

  return (
    <div className="space-y-5 panel-enter">
      {/* Top Session Bar */}
      <Card className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div>
          <p className="text-xs text-[#A3E635] font-semibold uppercase tracking-wider">
            Active Session
          </p>
          <h2 className="text-lg font-bold text-[#F3F4F6]">{template.name}</h2>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 rounded-xl bg-[#14161A] border border-[#242830] px-3 py-2 text-sm font-mono tabular-nums">
            <Clock className="w-4 h-4 text-[#A3E635]" />
            <span>{formatDuration(elapsedSeconds)}</span>
          </div>
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            aria-label={isPaused ? 'Resume workout timer' : 'Pause workout timer'}
            className="pressable p-2.5 rounded-xl bg-[#232730] hover:bg-[#2C313D] text-[#E5E7EB]"
          >
            {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setShowStopConfirm(true)}
            aria-label="Stop workout"
            className="pressable p-2.5 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 text-rose-300 border border-rose-500/25"
          >
            <Square className="w-4 h-4" />
          </button>
        </div>
      </Card>

      {/* Progress Indicator + Exercise Pills */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
          <span>
            Exercise {currentIndex + 1} of {exercises.length}
          </span>
          <span>
            {completedExercisesCount} / {exercises.length} completed
          </span>
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {exercises.map((item, idx) => {
            const ex = EXERCISE_MAP[item.exerciseId];
            const sets = setsByEx[item.exerciseId] ?? [];
            const allDone = sets.length > 0 && sets.every((s) => s.completed);
            const isSkip = skipped.some((s) => s.exerciseId === item.exerciseId);
            const active = idx === currentIndex;
            return (
              <button
                key={`${item.exerciseId}-${idx}`}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                className={`pressable shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium border ${
                  active
                    ? 'bg-[#A3E635]/15 border-[#A3E635]/50 text-[#BEF264]'
                    : allDone
                      ? 'bg-[#1D2418] border-[#A3E635]/25 text-[#A3E635]'
                      : isSkip
                        ? 'bg-[#232730] border-[#323744] text-[#9CA3AF] line-through'
                        : 'bg-[#181A1E] border-[#272B33] text-[#9CA3AF]'
                }`}
              >
                {idx + 1}. {ex?.name ?? item.exerciseId}
              </button>
            );
          })}
        </div>
      </div>

      {/* Rest Timer Banner */}
      <div className="rounded-2xl bg-[#14161A] border border-[#272B33] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Timer className={`w-5 h-5 ${restRunning ? 'text-[#A3E635]' : 'text-[#9CA3AF]'}`} />
          <div>
            <p className="text-xs text-[#9CA3AF]">Rest Timer</p>
            <p className="text-lg font-bold font-mono tabular-nums text-[#F3F4F6]">
              {restSecondsLeft > 0 ? formatDuration(restSecondsLeft) : 'Ready'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const target = currentItem?.restSeconds || 60;
              setRestSecondsLeft(target);
              setRestRunning(true);
            }}
            className="pressable px-3 py-1.5 rounded-lg bg-[#232730] hover:bg-[#2C313D] text-xs font-medium text-[#E5E7EB]"
          >
            Start {currentItem?.restSeconds || 60}s
          </button>
          <button
            type="button"
            onClick={() => setRestSecondsLeft((s) => s + 15)}
            className="pressable px-2.5 py-1.5 rounded-lg bg-[#232730] hover:bg-[#2C313D] text-xs font-mono text-[#E5E7EB]"
          >
            +15s
          </button>
          <button
            type="button"
            onClick={() => {
              setRestRunning(false);
              setRestSecondsLeft(0);
            }}
            aria-label="Reset rest timer"
            className="pressable p-1.5 rounded-lg bg-[#232730] hover:bg-[#2C313D] text-[#9CA3AF]"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Current Exercise Card */}
      {currentItem && currentExercise && (
        <Card className="space-y-5">
          <div className="grid md:grid-cols-12 gap-5 items-start">
            <div className="md:col-span-5">
              <ExerciseIllustration
                kind={currentExercise.illustrationKey}
                className="w-full h-44"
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
                    onClick={() => setDetailExercise(currentExercise)}
                    className="pressable inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg bg-[#232730] hover:bg-[#2C313D] text-[#E5E7EB]"
                  >
                    <Info className="w-3.5 h-3.5" /> Form Guide
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSubModal(true)}
                    className="pressable inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg bg-[#232730] hover:bg-[#2C313D] text-[#E5E7EB]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Swap
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSkipModal(true)}
                    className="pressable inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg bg-[#232730] hover:bg-[#2C313D] text-[#9CA3AF]"
                  >
                    <SkipForward className="w-3.5 h-3.5" /> Skip
                  </button>
                </div>
              </div>

              <div>
                <h3 className="text-xl font-bold text-[#F3F4F6]">{currentExercise.name}</h3>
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
                <p className="text-xs text-[#D1D5DB] rounded-xl bg-[#14161A] border border-[#242830] px-3 py-2.5">
                  {currentItem.notes}
                </p>
              )}

              {progressionHint && progressionHint.sessionsEvaluated > 0 && (
                <div className="rounded-xl bg-[#A3E635]/8 border border-[#A3E635]/20 px-3 py-2 text-xs text-[#BEF264]">
                  <span className="font-semibold">{progressionHint.decision}:</span>{' '}
                  {progressionHint.recommendedAction}
                </div>
              )}
            </div>
          </div>

          {isCurrentSkipped ? (
            <div className="rounded-xl bg-[#14161A] border border-[#2A2E37] p-4 flex items-center justify-between">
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
                className="pressable text-xs font-semibold text-[#A3E635]"
              >
                Undo Skip
              </button>
            </div>
          ) : (
            /* Set Logger Table */
            <div className="space-y-2.5">
              <div className="grid grid-cols-12 gap-2 px-2 text-[11px] font-medium text-[#9CA3AF]">
                <span className="col-span-2">Set</span>
                <span className="col-span-3">Actual ({unitLabel})</span>
                <span className="col-span-2">RIR</span>
                <span className="col-span-3">Effort</span>
                <span className="col-span-2 text-right">Done</span>
              </div>

              {currentSets.map((set) => (
                <div
                  key={set.setNumber}
                  className={`grid grid-cols-12 gap-2 items-center rounded-xl border p-2.5 transition-colors ${
                    set.completed
                      ? 'bg-[#A3E635]/8 border-[#A3E635]/30'
                      : 'bg-[#14161A] border-[#242830]'
                  }`}
                >
                  <div className="col-span-2 text-sm font-mono font-semibold text-[#D1D5DB]">
                    #{set.setNumber}
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      min={0}
                      max={300}
                      aria-label={`Set ${set.setNumber} ${unitLabel}`}
                      value={set.completedValue}
                      onChange={(e) =>
                        updateSet(currentItem.exerciseId, set.setNumber, {
                          completedValue: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="w-full rounded-lg bg-[#1C1F26] border border-[#2E333E] px-2.5 py-2 text-sm font-mono tabular-nums text-[#F3F4F6] focus:outline-none focus:border-[#A3E635]"
                    />
                  </div>
                  <div className="col-span-2">
                    <input
                      type="number"
                      min={0}
                      max={10}
                      aria-label={`Set ${set.setNumber} reps in reserve`}
                      value={set.rir ?? ''}
                      placeholder="2"
                      onChange={(e) =>
                        updateSet(currentItem.exerciseId, set.setNumber, {
                          rir: e.target.value === '' ? null : Math.max(0, Number(e.target.value)),
                        })
                      }
                      className="w-full rounded-lg bg-[#1C1F26] border border-[#2E333E] px-2 py-2 text-sm font-mono tabular-nums text-[#F3F4F6] focus:outline-none focus:border-[#A3E635]"
                    />
                  </div>
                  <div className="col-span-3">
                    <select
                      aria-label={`Set ${set.setNumber} effort`}
                      value={set.difficulty}
                      onChange={(e) =>
                        updateSet(currentItem.exerciseId, set.setNumber, {
                          difficulty: e.target.value as DraftSet['difficulty'],
                        })
                      }
                      className="w-full rounded-lg bg-[#1C1F26] border border-[#2E333E] px-2 py-2 text-xs text-[#F3F4F6] focus:outline-none focus:border-[#A3E635]"
                    >
                      <option value="easy">Easy</option>
                      <option value="moderate">Moderate</option>
                      <option value="hard">Hard</option>
                      <option value="max">Max</option>
                    </select>
                  </div>
                  <div className="col-span-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        toggleSetCompleted(
                          currentItem.exerciseId,
                          set.setNumber,
                          currentItem.restSeconds
                        )
                      }
                      aria-label={`Mark set ${set.setNumber} completed`}
                      className={`pressable w-10 h-10 rounded-xl flex items-center justify-center border ${
                        set.completed
                          ? 'bg-[#A3E635] border-[#A3E635] text-[#111214]'
                          : 'bg-[#232730] border-[#323744] text-[#9CA3AF] hover:text-[#F3F4F6]'
                      }`}
                    >
                      <Check className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => addSet(currentItem)}
                className="pressable inline-flex items-center gap-1.5 text-xs font-medium text-[#A3E635] hover:text-[#BEF264] px-2 py-1"
              >
                <Plus className="w-4 h-4" /> Add Set
              </button>
            </div>
          )}

          {/* Exercise Navigation */}
          <div className="flex items-center justify-between pt-3 border-t border-[#242830]">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              className="pressable inline-flex items-center gap-1.5 rounded-xl bg-[#232730] disabled:opacity-40 px-4 py-2.5 text-sm font-medium text-[#E5E7EB]"
            >
              <ArrowLeft className="w-4 h-4" /> Previous
            </button>

            {currentIndex < exercises.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIndex((i) => i + 1)}
                className="pressable inline-flex items-center gap-1.5 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] px-5 py-2.5 text-sm font-semibold text-[#111214]"
              >
                Next Exercise <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={handleCompleteWorkout}
                className="pressable inline-flex items-center gap-2 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] px-5 py-2.5 text-sm font-semibold text-[#111214]"
              >
                <CheckCircle2 className="w-4 h-4" />
                {saving ? 'Saving...' : 'Finish & Save Workout'}
              </button>
            )}
          </div>
        </Card>
      )}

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
                className={`pressable flex-1 py-2 rounded-lg text-sm font-semibold border ${
                  perceivedDifficulty === lvl
                    ? 'bg-[#A3E635] border-[#A3E635] text-[#111214]'
                    : 'bg-[#14161A] border-[#272B33] text-[#9CA3AF]'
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
            className="w-full rounded-xl bg-[#14161A] border border-[#272B33] px-3 py-2 text-sm text-[#F3F4F6] focus:outline-none focus:border-[#A3E635]"
          />
        </div>
      </Card>

      {/* Modals */}
      <ExerciseDetailModal
        exercise={detailExercise}
        onClose={() => setDetailExercise(null)}
        onSelectVariation={(id) => setDetailExercise(EXERCISE_MAP[id] ?? null)}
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
                className={`pressable text-xs px-3 py-1.5 rounded-lg border ${
                  skipReason === preset
                    ? 'bg-[#A3E635]/15 border-[#A3E635]/40 text-[#BEF264]'
                    : 'bg-[#14161A] border-[#272B33] text-[#9CA3AF]'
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
            className="w-full rounded-xl bg-[#14161A] border border-[#272B33] px-3 py-2.5 text-sm text-[#F3F4F6]"
            placeholder="Reason for skipping..."
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowSkipModal(false)}
              className="pressable px-4 py-2 rounded-xl bg-[#232730] text-sm text-[#D1D5DB]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmSkip}
              className="pressable px-4 py-2 rounded-xl bg-amber-400 text-[#111214] font-semibold text-sm"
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
                className="pressable w-full text-left rounded-xl bg-[#14161A] hover:bg-[#1E222A] border border-[#272B33] p-3.5 flex items-center justify-between"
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
        subtitle="You can save your completed sets now or discard this session."
      >
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setShowStopConfirm(false)}
            className="pressable px-4 py-2 rounded-xl bg-[#232730] text-sm text-[#D1D5DB]"
          >
            Continue Training
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="pressable px-4 py-2 rounded-xl bg-rose-500/15 text-rose-300 border border-rose-500/25 text-sm font-medium"
          >
            Discard
          </button>
          <button
            type="button"
            onClick={() => {
              setShowStopConfirm(false);
              handleCompleteWorkout();
            }}
            className="pressable px-4 py-2 rounded-xl bg-[#A3E635] text-[#111214] font-semibold text-sm"
          >
            Save Progress & Finish
          </button>
        </div>
      </Modal>
    </div>
  );
};
