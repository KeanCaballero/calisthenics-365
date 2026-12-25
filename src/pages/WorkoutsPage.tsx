import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, Clock, Dumbbell, Play, RotateCcw, Trash2 } from 'lucide-react';
import { EXERCISE_MAP } from '../data/exercises';
import { getAdaptedTemplates } from '../data/program';
import {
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
import { ChallengeIntensityBar } from '../components/ChallengeIntensityBar';
import { ExerciseLibraryTab } from '../components/ExerciseLibraryTab';
import { Badge, Card, PageSkeleton, SectionHeader } from '../components/UiPrimitives';

export const WorkoutsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const profile = useProfile();
  const sessions = useWorkoutSessions();
  const setLogs = useSetLogs();
  const recoveryLogs = useRecoveryLogs();

  const [tab, setTab] = useState<'templates' | 'library'>('templates');
  const [activeTemplate, setActiveTemplate] = useState<WorkoutTemplate | null>(null);
  const [resumingDraft, setResumingDraft] = useState<SavedWorkoutDraft | null>(null);
  const [savedDraft, setSavedDraft] = useState<SavedWorkoutDraft | null>(() =>
    loadWorkoutDraft()
  );

  const templates = profile
    ? getAdaptedTemplates(
        profile.availableEquipment,
        profile.intensityLevel ?? 'moderate'
      ).filter((t) => t.type !== 'rest')
    : [];

  useEffect(() => {
    const startId = searchParams.get('start');
    if (startId && templates.length > 0 && !activeTemplate) {
      const match = templates.find((t) => t.id === startId);
      if (match) {
        setActiveTemplate(match);
        setResumingDraft(null);
        setSearchParams({}, { replace: true });
      }
    }
  }, [searchParams, templates, activeTemplate, setSearchParams]);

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
    ? templates.find((t) => t.id === savedDraft.templateId)
    : null;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Workouts & Exercise Library"
        subtitle="Launch Training Focus Mode with 48px set steppers, circular rest ring, and crash-safe auto-save, or study technique guides."
        action={
          <div className="inline-flex rounded-xl bg-[#15181D] border border-[#262B35] p-1">
            <button
              type="button"
              onClick={() => setTab('templates')}
              className={`pressable min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold ${
                tab === 'templates'
                  ? 'bg-[#A3E635] text-[#0E1013]'
                  : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              <Dumbbell className="w-3.5 h-3.5" /> Sessions
            </button>
            <button
              type="button"
              onClick={() => setTab('library')}
              className={`pressable min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold ${
                tab === 'library'
                  ? 'bg-[#A3E635] text-[#0E1013]'
                  : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" /> Exercise Library
            </button>
          </div>
        }
      />

      {/* Quick Self-Challenge & Auto-Intensity Switcher */}
      <ChallengeIntensityBar profile={profile} compact />

      {/* Crash-Safe Draft Recovery Banner */}
      {savedDraft && draftTemplate && (
        <div className="rounded-2xl bg-[#161D17] border border-[#A3E635]/40 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#A3E635]">
              Unfinished Session Found
            </p>
            <p className="text-sm font-semibold text-[#F3F4F6] mt-0.5">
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
              className="pressable min-h-[42px] inline-flex items-center gap-1.5 px-4 rounded-xl bg-[#A3E635] text-[#0E1013] font-semibold text-xs"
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
              className="pressable min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl bg-[#1F242D] text-[#9CA3AF] hover:text-rose-400"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {tab === 'templates' ? (
        <div className="grid md:grid-cols-2 gap-5">
          {templates.map((tpl) => (
            <Card key={tpl.id} className="hover-lift flex flex-col justify-between gap-4">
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
                    const ex = EXERCISE_MAP[item.exerciseId];
                    return (
                      <li
                        key={item.exerciseId}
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
                className="pressable w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#0E1013] font-semibold text-sm py-3"
              >
                <Play className="w-4 h-4 fill-current translate-x-[0.5px]" />
                Start {tpl.name.split('—')[0].trim()}
              </button>
            </Card>
          ))}
        </div>
      ) : (
        <ExerciseLibraryTab availableEquipment={profile.availableEquipment} />
      )}
    </div>
  );
};
