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
  useActivePlanSetup,
  useProfile,
  useRecoveryLogs,
  useSetLogs,
  useWorkoutSessions,
} from '../hooks/useAppData';
import { evaluateAchievements, syncAchievementsToDb } from '../services/achievements';
import { calculateAthleteXp } from '../services/metrics';
import { evaluateKeyProgressions } from '../services/progression';
import type { PhaseId } from '../types';
import { formatShortDate } from '../utils/dates';
import { PhaseEmblem } from '../components/PhaseEmblem';
import { useToast } from '../components/ToastProvider';
import { Badge, Card, PageSkeleton, SectionHeader } from '../components/UiPrimitives';

export const ProgramPage: React.FC = () => {
  const { showToast } = useToast();
  const profile = useProfile();
  const sessions = useWorkoutSessions();
  const setLogs = useSetLogs();
  const recoveryLogs = useRecoveryLogs();
  const achievementRecords = useAchievementRecords();
  const activePlan = useActivePlanSetup(profile?.activePlanId);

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
  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const athleteXp = calculateAthleteXp({
    completedWorkoutsCount: sessions.filter((s) => s.status === 'completed').length,
    recoveryLogsCount: recoveryLogs.length,
    unlockedAchievementsCount: unlockedCount,
  });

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
        title={activePlan ? activePlan.name : '365-Day Training Program'}
        subtitle={
          activePlan
            ? `${activePlan.plan.challenge.startDate} → ${activePlan.plan.challenge.endDate} · ${activePlan.plan.challenge.durationDays} days (${activePlan.plan.challenge.timezone}). Phases guide your progression without forcing automatic exercise jumps.`
            : 'Four progressive bodyweight phases. Phases are skill and strength frameworks—not automatic deadlines. Advance only when your technique and performance are ready.'
        }
      />

      {activePlan && activePlan.plan.phases.length > 0 && (
        <Card className="border-[#9FE823]/35 bg-[#11150F] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <Badge tone="lime">Active Prompt-to-Plan Challenge</Badge>
              <h2 className="text-xl font-display font-bold text-white mt-1.5">
                {activePlan.name} — Custom Phase Roadmap
              </h2>
            </div>
            <span className="text-xs font-mono text-[#A5A5AA]">
              {activePlan.plan.phases.length} phases · {activePlan.plan.challenge.durationDays} days
            </span>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {activePlan.plan.phases.map((p) => (
              <div
                key={p.id}
                className="rounded-xl bg-[#0A0C0F] border border-[#222731] p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge tone={p.isAssessment ? 'sky' : 'lime'}>
                    {p.isAssessment ? 'Assessment' : `Phase 0${p.order}`}
                  </Badge>
                  {p.dayStart > 0 && p.dayEnd > 0 && (
                    <span className="text-[10px] font-mono text-[#9CA3AF]">
                      Days {p.dayStart}–{p.dayEnd}
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-white">{p.shortName}</p>
                {p.startDate && p.endDate && (
                  <p className="text-[11px] font-mono text-[#D4FF94]">
                    {formatShortDate(p.startDate)} – {formatShortDate(p.endDate)}
                  </p>
                )}
                {p.goal && <p className="text-xs text-[#9CA3AF] leading-snug">{p.goal}</p>}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Visual 4-Phase Sculpted Stone Stepper (1:1 parity with Landing Monuments) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {PROGRAM_PHASES.map((phase) => {
          const isActive = phase.id === profile.currentPhaseId;
          const isPast = phase.order < currentPhaseOrder;
          return (
            <button
              key={phase.id}
              type="button"
              onClick={() => handleSetPhase(phase.id, phase.shortName)}
              className={`pressable text-left rounded-2xl p-4 border transition-all ${
                isActive
                  ? 'ko-monolith-active border-[#9FE823]/60'
                  : isPast
                    ? 'bg-[#121610] border-[#9FE823]/30 hover:border-[#9FE823]/50'
                    : 'ko-monolith hover:border-[#4A4E57]'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-3">
                <PhaseEmblem order={phase.order} active={isActive || isPast} sizeClass="w-8 h-8" />
                <Badge tone={isActive ? 'lime' : isPast ? 'sky' : 'neutral'}>
                  {isActive ? 'Active' : isPast ? 'Done' : `0${phase.order}`}
                </Badge>
              </div>
              <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#A5A5AA] block">
                Phase 0{phase.order} · {phase.durationLabel}
              </span>
              <p className="font-display text-lg font-extrabold tracking-tight text-white mt-0.5">
                {phase.shortName}
              </p>
            </button>
          );
        })}
      </div>

      {/* Rule-Based Progression Engine */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-2xl font-display font-bold tracking-tight text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#9FE823]" />
            Live Progressive Overload Engine
          </h2>
          <span className="text-xs text-[#A5A5AA]">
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
                    <h3 className="text-sm font-bold text-white">{item.exerciseName}</h3>
                    <p className="text-[11px] text-[#A5A5AA] font-mono mt-0.5">
                      {item.currentTarget}
                    </p>
                  </div>
                  <Badge tone={tone}>{item.decision}</Badge>
                </div>
                <p className="text-xs text-[#D1D5DB] leading-relaxed">{item.reason}</p>
                <p className="text-xs text-[#D4FF94] font-medium pt-2 border-t border-[#262930]">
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
          <h2 className="text-2xl font-display font-bold tracking-tight text-white flex items-center gap-2">
            <Compass className="w-5 h-5 text-[#9FE823]" />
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
                  isActive ? 'border-[#9FE823]/45 bg-[#121710]' : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5">
                    <PhaseEmblem order={phase.order} active={isActive} sizeClass="w-10 h-10" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <Badge tone={isActive ? 'lime' : isPast ? 'sky' : 'neutral'}>
                          {isActive
                            ? 'Active Phase'
                            : isPast
                              ? 'Completed'
                              : phase.durationLabel}
                        </Badge>
                        <span className="text-xs font-mono text-[#A5A5AA]">{phase.durationLabel}</span>
                      </div>
                      <h3 className="text-xl sm:text-2xl font-display font-extrabold tracking-tight text-white">
                        {phase.name}
                      </h3>
                      <p className="text-sm text-[#D1D5DB] mt-1">{phase.goal}</p>
                    </div>
                  </div>

                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => handleSetPhase(phase.id, phase.shortName)}
                      className="pressable min-h-[42px] px-4 py-2 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-xs font-semibold text-white"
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
                    <h4 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#A5A5AA] mb-2">
                      Objectives &amp; Unlock Criteria
                    </h4>
                    <ul className="space-y-1.5 text-xs text-[#D1D5DB]">
                      {phase.objectives.map((obj, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#9FE823] shrink-0 mt-0.5" />
                          <span>{obj}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 pt-3 border-t border-[#262930]">
                      <p className="text-[11px] font-semibold text-[#A5A5AA] mb-1">
                        Readiness Benchmarks:
                      </p>
                      {phase.unlockRequirements.map((req, idx) => (
                        <p key={idx} className="text-xs text-[#A5A5AA]">
                          • {req}
                        </p>
                      ))}
                    </div>
                  </div>

                  <div className="surface-inset rounded-xl p-4">
                    <h4 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#A5A5AA] mb-2 flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-[#9FE823]" />
                      Progression Pathways
                    </h4>
                    <div className="space-y-2.5">
                      {phase.progressionTracks.map((track) => (
                        <div key={track.movement}>
                          <p className="text-xs font-semibold text-white">
                            {track.movement}
                          </p>
                          <div className="flex flex-wrap items-center gap-1 mt-1 text-[11px] text-[#A5A5AA]">
                            {track.path.map((step, i) => (
                              <React.Fragment key={step}>
                                <span className="px-2 py-0.5 rounded bg-[#16191E] border border-[#262930] text-[#D1D5DB]">
                                  {step}
                                </span>
                                {i < track.path.length - 1 && (
                                  <ArrowRight className="w-3 h-3 text-[#71717A]" />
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

      {/* Achievements & Milestones (+100 XP each) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-2xl font-display font-bold tracking-tight text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-[#9FE823]" />
              Achievements &amp; Milestones
            </h2>
            <p className="text-xs text-[#A5A5AA] mt-0.5">
              Each unlocked milestone awards <span className="font-mono text-[#9FE823]">+100 XP</span> · Total earned: <span className="font-mono text-white">{athleteXp.milestoneXp} XP</span> (Lv.{athleteXp.level})
            </p>
          </div>
          <Badge tone="lime">
            {unlockedCount} / {achievements.length} Unlocked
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
                  item.unlocked ? 'border-[#9FE823]/40 bg-[#121710]' : 'opacity-95'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {item.unlocked ? (
                      <Award className="w-4 h-4 text-[#9FE823] shrink-0" />
                    ) : (
                      <Lock className="w-4 h-4 text-[#71717A] shrink-0" />
                    )}
                    <h3 className="text-sm font-bold text-white">
                      {item.definition.title}
                    </h3>
                  </div>
                  <Badge tone={item.unlocked ? 'lime' : 'neutral'}>
                    {item.unlocked ? '+100 XP' : item.definition.category}
                  </Badge>
                </div>

                <p className="text-xs text-[#A5A5AA]">{item.definition.description}</p>

                <div>
                  <div className="flex justify-between text-[11px] text-[#A5A5AA] mb-1">
                    <span>{item.definition.requirementText}</span>
                    <span className="font-mono tabular-nums text-white">
                      {item.current}/{item.definition.target}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#1E2229] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        item.unlocked ? 'bg-[#9FE823]' : 'bg-[#4A4E57]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {item.unlocked && item.unlockedAt && (
                    <p className="text-[10px] font-mono text-[#D4FF94] mt-1.5">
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
