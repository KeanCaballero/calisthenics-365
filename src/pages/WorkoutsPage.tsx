import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { animate, createScope, stagger } from 'animejs';
import { BookOpen, Clock, Dumbbell, Play, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { EXERCISE_MAP } from '../data/exercises';
import { getAdaptedTemplates } from '../data/program';
import {
  useBodyMeasurements,
  useCustomExercises,
  useCustomWorkouts,
  useNutritionLogs,
  useProfile,
  useRecoveryLogs,
  useSetLogs,
  useWorkoutSessions,
} from '../hooks/useAppData';
import type { WorkoutTemplate } from '../types';
import {
  ActiveWorkoutSession,
  clearWorkoutDraft,
  loadWorkoutDraft,
  type SavedWorkoutDraft,
} from '../components/ActiveWorkoutSession';
import { AiCoachBridgePanel } from '../components/AiCoachBridgePanel';
import { PromptToPlanPanel } from '../components/PromptToPlanPanel';
import { ChallengeIntensityBar } from '../components/ChallengeIntensityBar';
import { ExerciseLibraryTab } from '../components/ExerciseLibraryTab';
import { Tilt3DCard } from '../components/landing/Kinetic3DPrimitives';
import { BorderBeam } from '../components/landing/MagicPrimitives';
import { Badge, Card, PageSkeleton, SectionHeader } from '../components/UiPrimitives';

export const WorkoutsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const profile = useProfile();
  const sessions = useWorkoutSessions();
  const setLogs = useSetLogs();
  const bodyMeasurements = useBodyMeasurements();
  const nutritionLogs = useNutritionLogs();
  const recoveryLogs = useRecoveryLogs();
  const customExercises = useCustomExercises();
  const customWorkouts = useCustomWorkouts();

  const [tab, setTab] = useState<'templates' | 'library' | 'ai'>(() =>
    searchParams.get('tab') === 'ai'
      ? 'ai'
      : searchParams.get('tab') === 'library'
        ? 'library'
        : 'templates'
  );
  const [aiMode, setAiMode] = useState<'coach' | 'plan'>(() =>
    searchParams.get('mode') === 'plan' ? 'plan' : 'coach'
  );
  const [activeTemplate, setActiveTemplate] = useState<WorkoutTemplate | null>(null);
  const [resumingDraft, setResumingDraft] = useState<SavedWorkoutDraft | null>(null);
  const [savedDraft, setSavedDraft] = useState<SavedWorkoutDraft | null>(() =>
    loadWorkoutDraft()
  );
  const templatesGridRef = useRef<HTMLDivElement>(null);

  const builtInTemplates = useMemo(
    () =>
      profile
        ? getAdaptedTemplates(
            profile.availableEquipment,
            profile.intensityLevel ?? 'moderate'
          ).filter((t) => t.type !== 'rest')
        : [],
    [profile]
  );

  useEffect(() => {
    const el = templatesGridRef.current;
    if (!el || tab !== 'templates' || activeTemplate) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const scope = createScope({ root: el }).add(() => {
      const cards = el.querySelectorAll('.workout-card-stagger');
      if (cards.length === 0) return;
      animate(cards, {
        y: [18, 0],
        opacity: [0, 1],
        duration: 460,
        delay: stagger(55),
        ease: 'outExpo',
      });
    });

    return () => scope.revert();
  }, [tab, activeTemplate, builtInTemplates.length, customWorkouts.length]);

  const allTemplates = useMemo(
    () => [...builtInTemplates, ...customWorkouts],
    [builtInTemplates, customWorkouts]
  );

  const exerciseMap = useMemo(
    () => ({
      ...EXERCISE_MAP,
      ...Object.fromEntries(customExercises.map((e) => [e.id, e])),
    }),
    [customExercises]
  );

  useEffect(() => {
    const requestedTab = searchParams.get('tab');
    if (requestedTab === 'ai' || requestedTab === 'library' || requestedTab === 'templates') {
      setTab(requestedTab);
    }
    const requestedMode = searchParams.get('mode');
    if (requestedMode === 'plan' || requestedMode === 'coach') {
      setAiMode(requestedMode);
    }
    const startId = searchParams.get('start');
    if (startId && allTemplates.length > 0 && !activeTemplate) {
      const match = allTemplates.find((t) => t.id === startId);
      if (match) {
        setActiveTemplate(match);
        setResumingDraft(null);
        setSearchParams({}, { replace: true });
      }
    }
  }, [searchParams, allTemplates, activeTemplate, setSearchParams]);

  if (!profile) return <PageSkeleton />;

  if (activeTemplate) {
    return (
      <ActiveWorkoutSession
        template={activeTemplate}
        initialDraft={resumingDraft}
        profile={profile}
        allSessions={sessions}
        allSetLogs={setLogs}
        recoveryLogs={recoveryLogs}
        customExercises={customExercises}
        onFinish={() => {
          setActiveTemplate(null);
          setResumingDraft(null);
          setSavedDraft(null);
        }}
        onCancel={() => {
          setActiveTemplate(null);
          setResumingDraft(null);
          setSavedDraft(null);
        }}
      />
    );
  }

  const draftTemplate = savedDraft
    ? allTemplates.find((t) => t.id === savedDraft.templateId)
    : null;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Workouts & Exercise Library"
        subtitle="Launch Training Focus Mode with 48px set steppers, circular rest ring, and voice coaching, or import custom workouts from ChatGPT."
        action={
          <div className="inline-flex flex-wrap rounded-full bg-[#121418] border border-[#262930] p-1 gap-0.5">
            <button
              type="button"
              onClick={() => setTab('templates')}
              className={`pressable min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold ${
                tab === 'templates'
                  ? 'bg-[#9FE823] text-[#090A0C]'
                  : 'text-[#A5A5AA] hover:text-white'
              }`}
            >
              <Dumbbell className="w-3.5 h-3.5" /> Sessions
            </button>
            <button
              type="button"
              onClick={() => setTab('library')}
              className={`pressable min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold ${
                tab === 'library'
                  ? 'bg-[#9FE823] text-[#090A0C]'
                  : 'text-[#A5A5AA] hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" /> Library
            </button>
            <button
              type="button"
              onClick={() => setTab('ai')}
              className={`pressable min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold ${
                tab === 'ai'
                  ? 'bg-[#9FE823] text-[#090A0C]'
                  : 'text-[#A5A5AA] hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> AI Coach Bridge
            </button>
          </div>
        }
      />

      {/* Quick Self-Challenge & Auto-Intensity Switcher */}
      {tab !== 'ai' && <ChallengeIntensityBar profile={profile} compact />}

      {/* Crash-Safe Draft Recovery Banner */}
      {savedDraft && draftTemplate && (
        <div className="relative overflow-hidden rounded-2xl bg-[#121710] border border-[#9FE823]/40 p-4 flex flex-wrap items-center justify-between gap-3">
          <BorderBeam durationSec={6} />
          <div>
            <p className="text-xs font-mono font-semibold uppercase tracking-wider text-[#9FE823]">
              Unfinished Session Found
            </p>
            <p className="text-sm font-semibold text-white mt-0.5">
              Resume {draftTemplate.name} from Exercise {savedDraft.currentIndex + 1}?
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setResumingDraft(savedDraft);
                setActiveTemplate(draftTemplate);
              }}
              className="pressable btn-electric-lime min-h-[42px] inline-flex items-center gap-1.5 px-4 rounded-full text-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Resume Session
            </button>
            <button
              type="button"
              onClick={() => {
                clearWorkoutDraft();
                setSavedDraft(null);
              }}
              aria-label="Discard unfinished draft"
              className="pressable min-w-[42px] min-h-[42px] flex items-center justify-center rounded-full bg-[#16191E] border border-[#262930] text-[#A5A5AA] hover:text-rose-400"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {tab === 'templates' ? (
        <div ref={templatesGridRef} className="space-y-6">
          <div className="grid md:grid-cols-2 gap-5">
            {builtInTemplates.map((tpl, tplIdx) => (
              <Tilt3DCard key={tpl.id} maxTilt={5} className="workout-card-stagger rounded-2xl h-full">
                <Card className="relative overflow-hidden hover-lift h-full flex flex-col justify-between gap-4">
                  {tplIdx === 0 && <BorderBeam durationSec={8} />}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <Badge tone={tpl.type === 'strength' ? 'lime' : 'sky'}>{tpl.type}</Badge>
                    <span className="text-xs text-[#9CA3AF] inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> ~{tpl.estimatedDurationMin} min
                    </span>
                  </div>
                  <h2 className="text-2xl font-bold uppercase tracking-wide text-[#F3F4F6]">
                    {tpl.name}
                  </h2>
                  <p className="text-xs text-[#9CA3AF] mt-0.5">{tpl.subtitle}</p>
                  <p className="text-sm text-[#D1D5DB] mt-3 leading-relaxed">
                    {tpl.description}
                  </p>

                  <ul className="mt-4 space-y-2 border-t border-[#222731] pt-3">
                    {tpl.exercises.map((item, idx) => {
                      const ex = exerciseMap[item.exerciseId];
                      return (
                        <li
                          key={`${item.exerciseId}-${idx}`}
                          className="flex items-center justify-between text-xs gap-2"
                        >
                          <span className="text-[#E5E7EB] font-medium">
                            {idx + 1}. {ex?.name ?? item.exerciseId}
                          </span>
                          <span className="text-[#9CA3AF] font-mono tabular-nums shrink-0">
                            {item.setsMin}–{item.setsMax} × {item.targetMin}
                            {item.targetMax !== item.targetMin ? `–${item.targetMax}` : ''}
                            {item.trackingType.includes('seconds')
                              ? 's'
                              : item.trackingType === 'minutes'
                                ? 'm'
                                : ''}
                            {item.trackingType.includes('per_side') ? '/side' : ''}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setResumingDraft(null);
                    setActiveTemplate(tpl);
                  }}
                  className="pressable btn-electric-lime w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full text-sm py-3"
                >
                  <Play className="w-4 h-4 fill-current translate-x-[0.5px]" />
                  Start {tpl.name.split('—')[0].trim()} · +50 XP
                </button>
              </Card>
              </Tilt3DCard>
            ))}
          </div>

          {/* Saved AI Coach & Custom Workouts */}
          {customWorkouts.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-bold uppercase tracking-wide text-[#F3F4F6] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#A3E635]" />
                  AI Coach &amp; Custom Workouts ({customWorkouts.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('ai')}
                  className="text-xs font-semibold text-[#A3E635] hover:underline"
                >
                  Import another from ChatGPT →
                </button>
              </div>
              <div className="grid md:grid-cols-2 gap-5">
                {customWorkouts.map((tpl) => (
                  <Card key={tpl.id} className="hover-lift flex flex-col justify-between gap-4 border-sky-500/25">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <Badge tone="sky">AI Coach Custom</Badge>
                        <span className="text-xs text-[#9CA3AF] inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> ~{tpl.estimatedDurationMin} min
                        </span>
                      </div>
                      <h3 className="text-xl font-bold uppercase tracking-wide text-[#F3F4F6]">
                        {tpl.name}
                      </h3>
                      <p className="text-xs text-[#9CA3AF] mt-0.5">{tpl.subtitle}</p>
                      <ul className="mt-4 space-y-2 border-t border-[#222731] pt-3">
                        {tpl.exercises.map((item, idx) => {
                          const ex = exerciseMap[item.exerciseId];
                          return (
                            <li
                              key={`${item.exerciseId}-${idx}`}
                              className="flex items-center justify-between text-xs gap-2"
                            >
                              <span className="text-[#E5E7EB] font-medium">
                                {idx + 1}. {ex?.name ?? item.exerciseId}
                              </span>
                              <span className="text-[#9CA3AF] font-mono tabular-nums shrink-0">
                                {item.setsMin === item.setsMax
                                  ? item.setsMax
                                  : `${item.setsMin}–${item.setsMax}`}{' '}
                                × {item.targetMin}
                                {item.targetMax !== item.targetMin ? `–${item.targetMax}` : ''}
                                {item.trackingType.includes('seconds')
                                  ? 's'
                                  : item.trackingType === 'minutes'
                                    ? 'm'
                                    : ''}
                                {item.trackingType.includes('per_side') ? '/side' : ''}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setResumingDraft(null);
                        setActiveTemplate(tpl);
                      }}
                      className="pressable btn-electric-lime w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full text-sm py-3"
                    >
                      <Play className="w-4 h-4 fill-current translate-x-[0.5px]" />
                      Start Custom Workout · +50 XP
                    </button>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : tab === 'library' ? (
        <ExerciseLibraryTab
          availableEquipment={profile.availableEquipment}
          customExercises={customExercises}
        />
      ) : (
        <div className="space-y-5">
          {/* Coaching Mode Switcher: ChatGPT Coach vs. Prompt-to-Plan */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-full bg-[#121418] border border-[#262930] p-1">
              <button
                type="button"
                onClick={() => {
                  setAiMode('coach');
                  setSearchParams({ tab: 'ai', mode: 'coach' }, { replace: true });
                }}
                className={`pressable min-h-[38px] px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  aiMode === 'coach'
                    ? 'bg-[#9FE823] text-[#090A0C]'
                    : 'text-[#A5A5AA] hover:text-white'
                }`}
              >
                ChatGPT Coach
              </button>
              <button
                type="button"
                onClick={() => {
                  setAiMode('plan');
                  setSearchParams({ tab: 'ai', mode: 'plan' }, { replace: true });
                }}
                className={`pressable min-h-[38px] px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  aiMode === 'plan'
                    ? 'bg-[#9FE823] text-[#090A0C]'
                    : 'text-[#A5A5AA] hover:text-white'
                }`}
              >
                Prompt-to-Plan
              </button>
            </div>
            <span className="text-xs text-[#9CA3AF]">
              {aiMode === 'coach'
                ? 'Single-workout export & import bridge'
                : 'Full-challenge & program setup engine'}
            </span>
          </div>

          {aiMode === 'coach' ? (
            <AiCoachBridgePanel
              profile={profile}
              sessions={sessions}
              setLogs={setLogs}
              bodyMeasurements={bodyMeasurements}
              nutritionLogs={nutritionLogs}
              recoveryLogs={recoveryLogs}
              customExercises={customExercises}
              customWorkouts={customWorkouts}
              onStartWorkout={(tpl) => {
                setResumingDraft(null);
                setActiveTemplate(tpl);
              }}
            />
          ) : (
            <PromptToPlanPanel
              profile={profile}
              customExercises={customExercises}
              customWorkouts={customWorkouts}
            />
          )}
        </div>
      )}
    </div>
  );
};
