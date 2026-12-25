import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, Clock, Dumbbell, Play } from 'lucide-react';
import { EXERCISE_MAP } from '../data/exercises';
import { getAdaptedTemplates } from '../data/program';
import {
  useProfile,
  useRecoveryLogs,
  useSetLogs,
  useWorkoutSessions,
} from '../hooks/useAppData';
import type { WorkoutTemplate } from '../types';
import { ActiveWorkoutSession } from '../components/ActiveWorkoutSession';
import { ExerciseLibraryTab } from '../components/ExerciseLibraryTab';
import { Badge, Card, SectionHeader } from '../components/UiPrimitives';

export const WorkoutsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const profile = useProfile();
  const sessions = useWorkoutSessions();
  const setLogs = useSetLogs();
  const recoveryLogs = useRecoveryLogs();

  const [tab, setTab] = useState<'templates' | 'library'>('templates');
  const [activeTemplate, setActiveTemplate] = useState<WorkoutTemplate | null>(null);

  const templates = profile
    ? getAdaptedTemplates(profile.availableEquipment).filter((t) => t.type !== 'rest')
    : [];

  useEffect(() => {
    const startId = searchParams.get('start');
    if (startId && templates.length > 0 && !activeTemplate) {
      const match = templates.find((t) => t.id === startId);
      if (match) {
        setActiveTemplate(match);
        setSearchParams({}, { replace: true });
      }
    }
  }, [searchParams, templates, activeTemplate, setSearchParams]);

  if (!profile) return null;

  if (activeTemplate) {
    return (
      <ActiveWorkoutSession
        template={activeTemplate}
        profile={profile}
        allSessions={sessions}
        allSetLogs={setLogs}
        recoveryLogs={recoveryLogs}
        onFinish={() => setActiveTemplate(null)}
        onCancel={() => setActiveTemplate(null)}
      />
    );
  }

  return (
    <div className="space-y-6 panel-enter">
      <SectionHeader
        title="Workouts & Exercise Library"
        subtitle="Start a guided session with set logging and rest timer, or study technique and equipment-free alternatives."
        action={
          <div className="inline-flex rounded-xl bg-[#181A1E] border border-[#272B33] p-1">
            <button
              type="button"
              onClick={() => setTab('templates')}
              className={`pressable inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold ${
                tab === 'templates'
                  ? 'bg-[#A3E635] text-[#111214]'
                  : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              <Dumbbell className="w-3.5 h-3.5" /> Sessions
            </button>
            <button
              type="button"
              onClick={() => setTab('library')}
              className={`pressable inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold ${
                tab === 'library'
                  ? 'bg-[#A3E635] text-[#111214]'
                  : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" /> Exercise Library
            </button>
          </div>
        }
      />

      {tab === 'templates' ? (
        <div className="grid md:grid-cols-2 gap-5">
          {templates.map((tpl) => (
            <Card key={tpl.id} className="hover-lift flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <Badge tone={tpl.type === 'strength' ? 'lime' : 'sky'}>
                    {tpl.type}
                  </Badge>
                  <span className="text-xs text-[#9CA3AF] inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> ~{tpl.estimatedDurationMin} min
                  </span>
                </div>
                <h2 className="text-xl font-bold text-[#F3F4F6]">{tpl.name}</h2>
                <p className="text-xs text-[#9CA3AF] mt-0.5">{tpl.subtitle}</p>
                <p className="text-sm text-[#D1D5DB] mt-3 leading-relaxed">
                  {tpl.description}
                </p>

                <ul className="mt-4 space-y-2 border-t border-[#242830] pt-3">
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
                onClick={() => setActiveTemplate(tpl)}
                className="pressable w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#111214] font-semibold text-sm py-3"
              >
                <Play className="w-4 h-4 fill-current" />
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
