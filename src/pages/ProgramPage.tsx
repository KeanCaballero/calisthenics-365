import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Lock,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { PROGRAM_PHASES } from '../data/program';
import { db } from '../db/database';
import {
  useAchievementRecords,
  useProfile,
  useRecoveryLogs,
  useSetLogs,
  useWorkoutSessions,
} from '../hooks/useAppData';
import { evaluateAchievements, syncAchievementsToDb } from '../services/achievements';
import { evaluateKeyProgressions } from '../services/progression';
import type { PhaseId } from '../types';
import { formatShortDate } from '../utils/dates';
import { useToast } from '../components/ToastProvider';
import { Badge, Card, PageSkeleton, SectionHeader } from '../components/UiPrimitives';

export const ProgramPage: React.FC = () => {
  const { showToast } = useToast();
  const profile = useProfile();
  const sessions = useWorkoutSessions();
  const setLogs = useSetLogs();
  const recoveryLogs = useRecoveryLogs();
  const achievementRecords = useAchievementRecords();

  if (!profile) return <PageSkeleton />;

  const progressions = evaluateKeyProgressions(
    sessions,
    setLogs,
    recoveryLogs,
    profile
  );
  const achievements = evaluateAchievements(
    profile,
    sessions,
    setLogs,
    achievementRecords
  );

  const currentPhaseOrder = Number(profile.currentPhaseId.replace('phase-', '')) || 1;
  const completedStrengthCount = sessions.filter(
    (s) => s.status === 'completed' && s.type === 'strength'
  ).length;

  const handleSetPhase = async (phaseId: PhaseId, phaseName: string) => {
    await db.profile.update('default', {
      currentPhaseId: phaseId,
      updatedAt: new Date().toISOString(),
    });
    const updatedProfile = await db.profile.get('default');
    if (updatedProfile) {
      await syncAchievementsToDb(updatedProfile, sessions, setLogs);
    }
    showToast({ message: `Active phase updated to ${phaseName}`, tone: 'lime' });
  };

  return (
    <div className="space-y-8">
      <SectionHeader
        title="365-Day Training Program"
        subtitle="Four progressive bodyweight phases. Phases are skill and strength frameworks—not automatic deadlines. Advance only when your technique and performance are ready."
      />

      {/* Visual 4-Phase Journey Stepper */}
      <Card className="p-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {PROGRAM_PHASES.map((phase) => {
            const isActive = phase.id === profile.currentPhaseId;
            const isPast = phase.order < currentPhaseOrder;
            return (
              <button
                key={phase.id}
                type="button"
                onClick={() => handleSetPhase(phase.id, phase.shortName)}
                className={`pressable text-left rounded-xl p-3 border ${
                  isActive
                    ? 'bg-[#A3E635]/12 border-[#A3E635]/50'
                    : isPast
                      ? 'bg-[#10161B] border-sky-500/30'
                      : 'bg-[#101216] border-[#222731] hover:border-[#373E4D]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#9CA3AF]">
                    Phase 0{phase.order} · {phase.durationLabel}
                  </span>
                  {isActive && <span className="w-2 h-2 rounded-full bg-[#A3E635]" />}
                </div>
                <p className="font-display text-lg font-bold uppercase tracking-wide text-[#F3F4F6] mt-1">
                  {phase.shortName}
                </p>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Rule-Based Progression Engine */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-2xl font-bold uppercase tracking-wide text-[#F3F4F6] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#A3E635]" />
            Live Progressive Overload Engine
          </h2>
          <span className="text-xs text-[#9CA3AF]">
            Based strictly on your completed workout history &amp; recovery logs
          </span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {progressions.map((item) => {
            const tone =
              item.decision === 'Progress'
                ? 'lime'
                : item.decision === 'Recover'
                  ? 'rose'
                  : item.decision === 'Regress'
                    ? 'amber'
                    : 'neutral';
            return (
              <Card key={item.exerciseId} className="hover-lift space-y-2.5 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#F3F4F6]">{item.exerciseName}</h3>
                    <p className="text-[11px] text-[#9CA3AF] font-mono mt-0.5">
                      {item.currentTarget}
                    </p>
                  </div>
                  <Badge tone={tone}>{item.decision}</Badge>
                </div>
                <p className="text-xs text-[#D1D5DB] leading-relaxed">{item.reason}</p>
                <p className="text-xs text-[#BEF264] font-medium pt-2 border-t border-[#222731]">
                  {item.recommendedAction}
                </p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Four Phases Roadmap */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold uppercase tracking-wide text-[#F3F4F6] flex items-center gap-2">
            <Compass className="w-5 h-5 text-[#A3E635]" />
            Program Phases
          </h2>
          <Badge tone="neutral">{completedStrengthCount} strength sessions logged</Badge>
        </div>

        <div className="space-y-4">
          {PROGRAM_PHASES.map((phase) => {
            const isActive = phase.id === profile.currentPhaseId;
            const isPast = phase.order < currentPhaseOrder;
            return (
              <Card
                key={phase.id}
                className={`space-y-4 ${
                  isActive ? 'border-[#A3E635]/45 bg-[#161B17]' : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <Badge tone={isActive ? 'lime' : isPast ? 'sky' : 'neutral'}>
                        {isActive
                          ? 'Active Phase'
                          : isPast
                            ? 'Completed'
                            : phase.durationLabel}
                      </Badge>
                      <span className="text-xs text-[#9CA3AF]">{phase.durationLabel}</span>
                    </div>
                    <h3 className="text-2xl font-bold uppercase tracking-wide text-[#F3F4F6]">
                      {phase.name}
                    </h3>
                    <p className="text-sm text-[#D1D5DB] mt-1">{phase.goal}</p>
                  </div>

                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => handleSetPhase(phase.id, phase.shortName)}
                      className="pressable min-h-[42px] px-4 py-2 rounded-xl bg-[#1F242D] hover:bg-[#29303C] text-xs font-semibold text-[#F3F4F6]"
                    >
                      {isPast ? 'Return to Phase' : 'Set as Active Phase'}
                    </button>
                  )}
                </div>

                {phase.equipmentNotice && (
                  <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-3.5 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                    <p className="text-xs text-amber-200/90 leading-relaxed">
                      {phase.equipmentNotice}
                    </p>
                  </div>
                )}

                <div className="grid md:grid-cols-2 gap-4">
                  <div className="surface-inset rounded-xl p-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#9CA3AF] mb-2">
                      Objectives &amp; Unlock Criteria
                    </h4>
                    <ul className="space-y-1.5 text-xs text-[#D1D5DB]">
                      {phase.objectives.map((obj, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#A3E635] shrink-0 mt-0.5" />
                          <span>{obj}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 pt-3 border-t border-[#222731]">
                      <p className="text-[11px] font-semibold text-[#9CA3AF] mb-1">
                        Readiness Benchmarks:
                      </p>
                      {phase.unlockRequirements.map((req, idx) => (
                        <p key={idx} className="text-xs text-[#9CA3AF]">
                          • {req}
                        </p>
                      ))}
                    </div>
                  </div>

                  <div className="surface-inset rounded-xl p-4">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-[#9CA3AF] mb-2 flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-[#A3E635]" />
                      Progression Pathways
                    </h4>
                    <div className="space-y-2.5">
                      {phase.progressionTracks.map((track) => (
                        <div key={track.movement}>
                          <p className="text-xs font-semibold text-[#E5E7EB]">
                            {track.movement}
                          </p>
                          <div className="flex flex-wrap items-center gap-1 mt-1 text-[11px] text-[#9CA3AF]">
                            {track.path.map((step, i) => (
                              <React.Fragment key={step}>
                                <span className="px-2 py-0.5 rounded bg-[#1B1F26] text-[#D1D5DB]">
                                  {step}
                                </span>
                                {i < track.path.length - 1 && (
                                  <ArrowRight className="w-3 h-3 text-[#6B7280]" />
                                )}
                              </React.Fragment>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Achievements & Milestones */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold uppercase tracking-wide text-[#F3F4F6] flex items-center gap-2">
            <Award className="w-5 h-5 text-[#A3E635]" />
            Achievements &amp; Milestones
          </h2>
          <Badge tone="lime">
            {achievements.filter((a) => a.unlocked).length} / {achievements.length} Unlocked
          </Badge>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {achievements.map((item) => {
            const pct = Math.min(
              100,
              Math.round((item.current / Math.max(1, item.definition.target)) * 100)
            );
            return (
              <Card
                key={item.definition.id}
                className={`p-4 space-y-2.5 ${
                  item.unlocked ? 'border-[#A3E635]/35 bg-[#161B17]' : 'opacity-90'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {item.unlocked ? (
                      <Award className="w-4 h-4 text-[#A3E635] shrink-0" />
                    ) : (
                      <Lock className="w-4 h-4 text-[#6B7280] shrink-0" />
                    )}
                    <h3 className="text-sm font-bold text-[#F3F4F6]">
                      {item.definition.title}
                    </h3>
                  </div>
                  <Badge tone={item.unlocked ? 'lime' : 'neutral'}>
                    {item.definition.category}
                  </Badge>
                </div>

                <p className="text-xs text-[#9CA3AF]">{item.definition.description}</p>

                <div>
                  <div className="flex justify-between text-[11px] text-[#9CA3AF] mb-1">
                    <span>{item.definition.requirementText}</span>
                    <span className="font-mono tabular-nums text-[#E5E7EB]">
                      {item.current}/{item.definition.target}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#222731] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        item.unlocked ? 'bg-[#A3E635]' : 'bg-[#4B5563]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {item.unlocked && item.unlockedAt && (
                    <p className="text-[10px] text-[#BEF264] mt-1.5">
                      Unlocked {formatShortDate(item.unlockedAt.slice(0, 10))}
                    </p>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
};
