import React from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Dumbbell,
  HeartPulse,
  Info,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
  User,
  Utensils,
  XCircle,
} from 'lucide-react';
import type { PlanApplyDiff } from '../services/planApply';
import type { PlanValidationResult } from '../services/planParser';
import type {
  CalisthenicsPlanSchemaV1,
  Exercise,
  ExperienceLevel,
  PlanDiagnosticStatus,
} from '../types';
import { diffDays, formatShortDate } from '../utils/dates';
import { Badge, Card } from './UiPrimitives';

interface Props {
  plan: CalisthenicsPlanSchemaV1;
  validation: PlanValidationResult;
  diff: PlanApplyDiff;
  overrideConflictMode: 'keep' | 'replace_future';
  onChangeOverrideConflictMode: (mode: 'keep' | 'replace_future') => void;
  confirmedApply: boolean;
  onChangeConfirmedApply: (checked: boolean) => void;
  applying: boolean;
  savingDraft: boolean;
  onChangePlan: (next: CalisthenicsPlanSchemaV1) => void;
  onApply: () => void;
  onSaveDraft: () => void;
  catalog: Exercise[];
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function diagnosticBadgeTone(status: PlanDiagnosticStatus): 'lime' | 'amber' | 'neutral' | 'rose' {
  if (status === 'parsed') return 'lime';
  if (status === 'needs_review') return 'amber';
  if (status === 'error') return 'rose';
  return 'neutral';
}

function diagnosticStatusLabel(status: PlanDiagnosticStatus): string {
  if (status === 'parsed') return 'Parsed';
  if (status === 'needs_review') return 'Needs Review';
  if (status === 'error') return 'Error';
  return 'Unresolved';
}

export const PromptToPlanPreview: React.FC<Props> = ({
  plan,
  validation,
  diff,
  overrideConflictMode,
  onChangeOverrideConflictMode,
  confirmedApply,
  onChangeConfirmedApply,
  applying,
  savingDraft,
  onChangePlan,
  onApply,
  onSaveDraft,
  catalog,
}) => {
  const catalogIds = new Set(catalog.map((e) => e.id.toLowerCase()));
  const catalogNames = new Set(catalog.map((e) => e.name.toLowerCase().replace(/[^a-z0-9]/g, '')));

  const updateChallenge = (patch: Partial<CalisthenicsPlanSchemaV1['challenge']>) => {
    const nextChallenge = { ...plan.challenge, ...patch };
    if (nextChallenge.startDate && nextChallenge.endDate) {
      const span = diffDays(nextChallenge.startDate, nextChallenge.endDate) + 1;
      if (span > 0) nextChallenge.durationDays = span;
    }
    onChangePlan({ ...plan, challenge: nextChallenge });
  };

  const updateProfile = (patch: Partial<CalisthenicsPlanSchemaV1['profile']>) => {
    onChangePlan({ ...plan, profile: { ...plan.profile, ...patch } });
  };

  const updateWorkoutExercise = (
    wIdx: number,
    eIdx: number,
    patch: Partial<CalisthenicsPlanSchemaV1['workouts'][number]['exercises'][number]>
  ) => {
    const nextWorkouts = plan.workouts.map((w, wi) =>
      wi === wIdx
        ? {
            ...w,
            exercises: w.exercises.map((ex, ei) => (ei === eIdx ? { ...ex, ...patch } : ex)),
          }
        : w
    );
    onChangePlan({ ...plan, workouts: nextWorkouts });
  };

  const removeWorkoutExercise = (wIdx: number, eIdx: number) => {
    const nextWorkouts = plan.workouts.map((w, wi) =>
      wi === wIdx ? { ...w, exercises: w.exercises.filter((_, ei) => ei !== eIdx) } : w
    );
    onChangePlan({ ...plan, workouts: nextWorkouts });
  };

  const canApply =
    validation.errors.length === 0 && !diff.isDuplicateActivePlan && confirmedApply && !applying;

  return (
    <div className="space-y-5">
      {/* 1. Honest 8-Domain Parse Diagnostic Checklist */}
      <Card className="space-y-4 border-[#262930]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#9FE823]">
              Analysis Diagnostics
            </p>
            <h3 className="text-lg font-display font-bold text-white">
              8-Domain Parse Verification
            </h3>
          </div>
          <Badge tone={validation.errors.length > 0 ? 'rose' : validation.warnings.length > 0 ? 'amber' : 'lime'}>
            {validation.errors.length > 0
              ? `${validation.errors.length} Blocking Error(s)`
              : validation.warnings.length > 0
                ? `${validation.warnings.length} Warning(s)`
                : 'Validated & Ready'}
          </Badge>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {validation.diagnostics.map((d) => (
            <div
              key={d.domain}
              className="rounded-xl bg-[#0A0C0F] border border-[#222731] p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-semibold text-white truncate">{d.label}</span>
                <Badge tone={diagnosticBadgeTone(d.status)}>
                  {diagnosticStatusLabel(d.status)}
                </Badge>
              </div>
              <p className="text-[11px] text-[#9CA3AF] leading-snug">{d.detail}</p>
            </div>
          ))}
        </div>

        {validation.errors.length > 0 && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/35 p-3.5 space-y-1.5">
            <p className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
              <XCircle className="w-4 h-4 shrink-0" /> Resolve these issues before applying:
            </p>
            <ul className="space-y-1 text-xs text-rose-200/90 list-disc pl-5">
              {validation.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {validation.warnings.length > 0 && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/35 p-3.5 space-y-1.5">
            <p className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" /> Important warnings &amp; limitations:
            </p>
            <ul className="space-y-1 text-xs text-amber-200/90 list-disc pl-5">
              {validation.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      {/* 2. Editable Challenge, Dates & Profile */}
      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#9FE823]" />
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">
              Challenge &amp; Dates
            </h4>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#9CA3AF] mb-1">
                Challenge Name
              </label>
              <input
                type="text"
                value={plan.challenge.name}
                onChange={(e) => updateChallenge({ name: e.target.value })}
                placeholder="e.g., Calisthenics 365 — New Year, New Strength"
                className="w-full min-h-[40px] rounded-xl bg-[#0A0C0F] border border-[#262B35] px-3 py-2 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#9CA3AF] mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={plan.challenge.startDate}
                  onChange={(e) => updateChallenge({ startDate: e.target.value })}
                  className="w-full min-h-[40px] rounded-xl bg-[#0A0C0F] border border-[#262B35] px-3 py-2 text-xs font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#9CA3AF] mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={plan.challenge.endDate}
                  onChange={(e) => updateChallenge({ endDate: e.target.value })}
                  className="w-full min-h-[40px] rounded-xl bg-[#0A0C0F] border border-[#262B35] px-3 py-2 text-xs font-mono text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#9CA3AF] mb-1">
                  Duration (Days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={plan.challenge.durationDays || ''}
                  onChange={(e) => updateChallenge({ durationDays: Number(e.target.value) || 0 })}
                  className="w-full min-h-[40px] rounded-xl bg-[#0A0C0F] border border-[#262B35] px-3 py-2 text-xs font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#9CA3AF] mb-1">
                  Timezone
                </label>
                <input
                  type="text"
                  value={plan.challenge.timezone}
                  onChange={(e) => updateChallenge({ timezone: e.target.value })}
                  placeholder="Asia/Manila"
                  className="w-full min-h-[40px] rounded-xl bg-[#0A0C0F] border border-[#262B35] px-3 py-2 text-xs font-mono text-white"
                />
              </div>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-[#9FE823]" />
              <h4 className="text-sm font-bold uppercase tracking-wider text-white">
                Athlete Profile Updates
              </h4>
            </div>
            <span className="text-[11px] text-[#9CA3AF]">Blank fields keep existing settings</span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-[#9CA3AF] mb-1">Age</label>
              <input
                type="number"
                value={plan.profile.age ?? ''}
                onChange={(e) =>
                  updateProfile({ age: e.target.value ? Number(e.target.value) : undefined })
                }
                placeholder="Keep"
                className="w-full min-h-[40px] rounded-xl bg-[#0A0C0F] border border-[#262B35] px-2.5 py-2 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#9CA3AF] mb-1">
                Height (cm)
              </label>
              <input
                type="number"
                value={plan.profile.heightCm ?? ''}
                onChange={(e) =>
                  updateProfile({ heightCm: e.target.value ? Number(e.target.value) : undefined })
                }
                placeholder="Keep"
                className="w-full min-h-[40px] rounded-xl bg-[#0A0C0F] border border-[#262B35] px-2.5 py-2 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#9CA3AF] mb-1">
                Weight (kg)
              </label>
              <input
                type="number"
                value={plan.profile.weightKg ?? ''}
                onChange={(e) =>
                  updateProfile({ weightKg: e.target.value ? Number(e.target.value) : undefined })
                }
                placeholder="Keep"
                className="w-full min-h-[40px] rounded-xl bg-[#0A0C0F] border border-[#262B35] px-2.5 py-2 text-xs font-mono text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-[#9CA3AF] mb-1">
                Experience
              </label>
              <select
                value={plan.profile.experience ?? ''}
                onChange={(e) =>
                  updateProfile({
                    experience: (e.target.value || undefined) as ExperienceLevel | undefined,
                  })
                }
                className="w-full min-h-[40px] rounded-xl bg-[#0A0C0F] border border-[#262B35] px-2.5 py-2 text-xs text-white"
              >
                <option value="">Keep existing</option>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#9CA3AF] mb-1">
                Location
              </label>
              <input
                type="text"
                value={plan.profile.trainingLocation ?? ''}
                onChange={(e) =>
                  updateProfile({ trainingLocation: e.target.value || undefined })
                }
                placeholder="Home"
                className="w-full min-h-[40px] rounded-xl bg-[#0A0C0F] border border-[#262B35] px-2.5 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#9CA3AF] mb-1">Goal</label>
            <input
              type="text"
              value={plan.profile.goal ?? ''}
              onChange={(e) => updateProfile({ goal: e.target.value || undefined })}
              placeholder="Overall fitness and athletic physique"
              className="w-full min-h-[40px] rounded-xl bg-[#0A0C0F] border border-[#262B35] px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#A5A5AA]">
            <span>Equipment:</span>
            <Badge tone="neutral">
              {plan.profile.equipment === undefined
                ? 'Unchanged'
                : plan.profile.equipment.length === 0
                  ? 'None (Equipment-Free)'
                  : plan.profile.equipment.map((e) => e.replace(/_/g, ' ')).join(', ')}
            </Badge>
            {plan.profile.pushupBaseline && (
              <Badge tone="lime">
                Push-ups {plan.profile.pushupBaseline.minimum}–{plan.profile.pushupBaseline.maximum}
              </Badge>
            )}
          </div>
        </Card>
      </div>

      {/* 3. Training Phases & Weekly Schedule */}
      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">
              Training Phases ({plan.phases.length})
            </h4>
            <span className="text-[11px] text-[#9CA3AF]">Performance-gated progression</span>
          </div>
          {plan.phases.length === 0 ? (
            <p className="text-xs text-[#9CA3AF]">
              No explicit phases parsed — the app&apos;s default phase roadmap will remain active.
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-2.5">
              {plan.phases.map((p, idx) => (
                <div
                  key={p.id}
                  className="rounded-xl bg-[#0A0C0F] border border-[#222731] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={p.isAssessment ? 'sky' : 'lime'}>
                      {p.isAssessment ? 'Assessment' : `Phase ${p.order}`}
                    </Badge>
                    {p.dayStart > 0 && p.dayEnd > 0 && (
                      <span className="text-[10px] font-mono text-[#9CA3AF]">
                        Days {p.dayStart}–{p.dayEnd}
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={p.name}
                    onChange={(e) => {
                      const next = plan.phases.map((ph, pi) =>
                        pi === idx ? { ...ph, name: e.target.value } : ph
                      );
                      onChangePlan({ ...plan, phases: next });
                    }}
                    className="w-full rounded-lg bg-[#12151B] border border-[#222731] px-2 py-1 text-xs font-bold text-white"
                  />
                  {p.startDate && p.endDate && (
                    <p className="text-[11px] font-mono text-[#D4FF94]">
                      {formatShortDate(p.startDate)} – {formatShortDate(p.endDate)}
                    </p>
                  )}
                  {p.goal && <p className="text-[11px] text-[#9CA3AF] leading-snug">{p.goal}</p>}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5 space-y-3">
          <h4 className="text-sm font-bold uppercase tracking-wider text-white">
            Weekly Schedule &amp; Exceptions
          </h4>
          <div className="grid grid-cols-7 gap-1 text-center">
            {[1, 2, 3, 4, 5, 6, 0].map((dow) => {
              const role = plan.schedule.strengthDays.includes(dow)
                ? 'Strength'
                : plan.schedule.cardioDays.includes(dow)
                  ? 'Cardio'
                  : plan.schedule.recoveryDays.includes(dow)
                    ? 'Recovery'
                    : 'Rest';
              return (
                <div
                  key={dow}
                  className={`rounded-lg p-2 border text-[10px] ${
                    role === 'Strength'
                      ? 'bg-[#121710] border-[#9FE823]/45 text-[#D4FF94]'
                      : role === 'Cardio'
                        ? 'bg-[#10151C] border-sky-400/35 text-sky-300'
                        : role === 'Recovery'
                          ? 'bg-[#161510] border-amber-400/35 text-amber-300'
                          : 'bg-[#0A0C0F] border-[#222731] text-[#71717A]'
                  }`}
                >
                  <p className="font-bold">{DAY_LABELS[dow]}</p>
                  <p className="mt-0.5 truncate">{role}</p>
                </div>
              );
            })}
          </div>

          {plan.schedule.specialDates && plan.schedule.specialDates.length > 0 && (
            <div className="rounded-xl bg-[#0A0C0F] border border-[#222731] p-3 space-y-1.5">
              <p className="text-[10px] font-mono uppercase tracking-wider text-[#9FE823]">
                Onboarding / Special Dates
              </p>
              <ul className="space-y-1 text-xs text-[#D1D5DB]">
                {plan.schedule.specialDates.map((sd, i) => (
                  <li key={i} className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[#A5A5AA]">{sd.date}</span>
                    <span className="font-medium text-white truncate">
                      {sd.label || sd.templateKey}
                    </span>
                  </li>
                ))}
              </ul>
              {plan.schedule.normalSequenceStartDate && (
                <p className="text-[11px] text-[#9CA3AF] pt-1 border-t border-[#222731]">
                  Normal A/B rotation starts:{' '}
                  <span className="font-mono text-[#D4FF94]">
                    {plan.schedule.normalSequenceStartDate}
                  </span>
                </p>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* 4. Workout Templates & Editable Exercises */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Dumbbell className="w-4 h-4 text-[#9FE823]" />
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">
              Workout Templates ({plan.workouts.length})
            </h4>
          </div>
          <div className="flex items-center gap-1.5">
            <Badge tone="lime">{validation.matchedExerciseCount} Library Matched</Badge>
            {validation.newExerciseNames.length > 0 && (
              <Badge tone="sky">+{validation.newExerciseNames.length} New Custom</Badge>
            )}
          </div>
        </div>

        {plan.workouts.length === 0 ? (
          <p className="text-xs text-[#9CA3AF]">
            No custom workout templates extracted — your existing adapted Workout A &amp; B will be used.
          </p>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {plan.workouts.map((w, wIdx) => (
              <div
                key={`${w.key}-${wIdx}`}
                className="rounded-xl bg-[#0A0C0F] border border-[#222731] p-3.5 space-y-3"
              >
                <input
                  type="text"
                  value={w.name}
                  onChange={(e) => {
                    const next = plan.workouts.map((item, i) =>
                      i === wIdx ? { ...item, name: e.target.value } : item
                    );
                    onChangePlan({ ...plan, workouts: next });
                  }}
                  className="w-full rounded-lg bg-[#12151B] border border-[#262B35] px-2.5 py-1.5 text-sm font-bold text-white"
                />
                <ul className="space-y-2">
                  {w.exercises.map((ex, eIdx) => {
                    const isMatched =
                      (ex.exerciseId && catalogIds.has(ex.exerciseId.toLowerCase())) ||
                      catalogNames.has(ex.name.toLowerCase().replace(/[^a-z0-9]/g, ''));
                    const unit = ex.trackingType.includes('seconds')
                      ? 's'
                      : ex.trackingType === 'minutes'
                        ? 'm'
                        : 'reps';
                    const side = ex.trackingType.includes('per_side') ? '/side' : '';
                    return (
                      <li
                        key={`${ex.name}-${eIdx}`}
                        className="rounded-lg bg-[#12151B] border border-[#222731] p-2.5 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white">
                              {eIdx + 1}. {ex.name}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <Badge tone={isMatched ? 'lime' : 'sky'}>
                                {isMatched ? 'Matched' : 'New Custom'}
                              </Badge>
                              <span className="text-[11px] font-mono text-[#D4FF94]">
                                {ex.setsMin === ex.setsMax ? ex.setsMax : `${ex.setsMin}–${ex.setsMax}`} ×{' '}
                                {ex.targetMin === ex.targetMax
                                  ? ex.targetMax
                                  : `${ex.targetMin}–${ex.targetMax}`}{' '}
                                {unit}
                                {side}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeWorkoutExercise(wIdx, eIdx)}
                            aria-label={`Remove ${ex.name}`}
                            className="pressable w-7 h-7 rounded-lg bg-[#1A1E26] text-[#9CA3AF] hover:text-rose-400 flex items-center justify-center shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#9CA3AF]">
                          <input
                            type="number"
                            min={1}
                            max={10}
                            value={ex.setsMax}
                            onChange={(e) => {
                              const v = Math.max(1, Number(e.target.value) || 1);
                              updateWorkoutExercise(wIdx, eIdx, { setsMin: v, setsMax: v });
                            }}
                            className="w-12 h-7 rounded bg-[#0A0C0F] border border-[#262B35] text-center font-mono text-white"
                          />
                          <span>sets ×</span>
                          <input
                            type="number"
                            min={1}
                            max={300}
                            value={ex.targetMin}
                            onChange={(e) => {
                              const v = Math.max(1, Number(e.target.value) || 1);
                              updateWorkoutExercise(wIdx, eIdx, {
                                targetMin: v,
                                targetMax: Math.max(v, ex.targetMax),
                              });
                            }}
                            className="w-12 h-7 rounded bg-[#0A0C0F] border border-[#262B35] text-center font-mono text-white"
                          />
                          <span>–</span>
                          <input
                            type="number"
                            min={1}
                            max={300}
                            value={ex.targetMax}
                            onChange={(e) => {
                              const v = Math.max(1, Number(e.target.value) || 1);
                              updateWorkoutExercise(wIdx, eIdx, {
                                targetMin: Math.min(ex.targetMin, v),
                                targetMax: v,
                              });
                            }}
                            className="w-12 h-7 rounded bg-[#0A0C0F] border border-[#262B35] text-center font-mono text-white"
                          />
                          <span>
                            {unit}
                            {side}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 5. Nutrition & Recovery Targets */}
      <div className="grid md:grid-cols-2 gap-5">
        <Card className="space-y-3">
          <div className="flex items-center gap-2">
            <Utensils className="w-4 h-4 text-[#9FE823]" />
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">
              Nutrition Targets
            </h4>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-[#9CA3AF] mb-1">Protein Min (g)</label>
              <input
                type="number"
                value={plan.nutrition.proteinTargetGrams?.min ?? ''}
                onChange={(e) => {
                  const min = Number(e.target.value);
                  onChangePlan({
                    ...plan,
                    nutrition: {
                      ...plan.nutrition,
                      proteinTargetGrams: e.target.value
                        ? { min, max: Math.max(min, plan.nutrition.proteinTargetGrams?.max ?? min) }
                        : null,
                    },
                  });
                }}
                placeholder="Keep"
                className="w-full min-h-[38px] rounded-xl bg-[#0A0C0F] border border-[#262B35] px-2.5 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#9CA3AF] mb-1">Protein Max (g)</label>
              <input
                type="number"
                value={plan.nutrition.proteinTargetGrams?.max ?? ''}
                onChange={(e) => {
                  const max = Number(e.target.value);
                  onChangePlan({
                    ...plan,
                    nutrition: {
                      ...plan.nutrition,
                      proteinTargetGrams: e.target.value
                        ? { min: plan.nutrition.proteinTargetGrams?.min ?? max, max }
                        : null,
                    },
                  });
                }}
                placeholder="Keep"
                className="w-full min-h-[38px] rounded-xl bg-[#0A0C0F] border border-[#262B35] px-2.5 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#9CA3AF] mb-1">Calories (opt)</label>
              <input
                type="number"
                value={plan.nutrition.calorieTarget ?? ''}
                onChange={(e) =>
                  onChangePlan({
                    ...plan,
                    nutrition: {
                      ...plan.nutrition,
                      calorieTarget: e.target.value ? Number(e.target.value) : null,
                    },
                  })
                }
                placeholder="Maint."
                className="w-full min-h-[38px] rounded-xl bg-[#0A0C0F] border border-[#262B35] px-2.5 text-xs font-mono text-white"
              />
            </div>
          </div>
          {plan.nutrition.noAggressiveDeficit && (
            <p className="text-[11px] text-[#D4FF94] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" /> Maintenance-oriented (no aggressive calorie deficit)
            </p>
          )}
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2">
            <HeartPulse className="w-4 h-4 text-[#9FE823]" />
            <h4 className="text-sm font-bold uppercase tracking-wider text-white">
              Recovery Targets
            </h4>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-[#9CA3AF] mb-1">Sleep Min (h)</label>
              <input
                type="number"
                step="0.5"
                value={plan.recovery.sleepHoursTarget?.min ?? ''}
                onChange={(e) => {
                  const min = Number(e.target.value);
                  onChangePlan({
                    ...plan,
                    recovery: {
                      ...plan.recovery,
                      sleepHoursTarget: e.target.value
                        ? { min, max: Math.max(min, plan.recovery.sleepHoursTarget?.max ?? min) }
                        : null,
                    },
                  });
                }}
                placeholder="7"
                className="w-full min-h-[38px] rounded-xl bg-[#0A0C0F] border border-[#262B35] px-2.5 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#9CA3AF] mb-1">Sleep Max (h)</label>
              <input
                type="number"
                step="0.5"
                value={plan.recovery.sleepHoursTarget?.max ?? ''}
                onChange={(e) => {
                  const max = Number(e.target.value);
                  onChangePlan({
                    ...plan,
                    recovery: {
                      ...plan.recovery,
                      sleepHoursTarget: e.target.value
                        ? { min: plan.recovery.sleepHoursTarget?.min ?? max, max }
                        : null,
                    },
                  });
                }}
                placeholder="9"
                className="w-full min-h-[38px] rounded-xl bg-[#0A0C0F] border border-[#262B35] px-2.5 text-xs font-mono text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#9CA3AF] mb-1">Water (L/day)</label>
              <input
                type="number"
                step="0.25"
                value={plan.recovery.hydrationLitersTarget ?? ''}
                onChange={(e) =>
                  onChangePlan({
                    ...plan,
                    recovery: {
                      ...plan.recovery,
                      hydrationLitersTarget: e.target.value ? Number(e.target.value) : null,
                    },
                  })
                }
                placeholder="2.5"
                className="w-full min-h-[38px] rounded-xl bg-[#0A0C0F] border border-[#262B35] px-2.5 text-xs font-mono text-white"
              />
            </div>
          </div>
        </Card>
      </div>

      {/* 6. Change Diff, Conflict Check & Safe Apply Confirmation */}
      <Card className="border-[#9FE823]/40 bg-[#11150F] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#9FE823]">
              Safe Apply · History Preserved
            </p>
            <h4 className="text-lg font-display font-bold text-white">
              Review Changes &amp; Confirm Setup
            </h4>
          </div>
          <Badge tone="neutral">Pre-Apply Snapshot Enabled</Badge>
        </div>

        {diff.isDuplicateActivePlan && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/40 p-3 text-xs text-amber-200 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" />
            This exact challenge configuration is already active. Edit a setting above if you want
            to apply an updated version.
          </div>
        )}

        {diff.existingActivePlan && !diff.isDuplicateActivePlan && (
          <div className="rounded-xl bg-[#0A0C0F] border border-[#262B35] p-3 text-xs text-[#D1D5DB] flex items-start gap-2">
            <Info className="w-4 h-4 text-[#9FE823] shrink-0 mt-0.5" />
            <span>
              Applying will archive your current active plan (
              <strong className="text-white">{diff.existingActivePlan.name}</strong>) as{' '}
              <em>Superseded</em>. All completed workouts, PRs, nutrition, and recovery logs remain
              untouched, and you can revert in one click from Setup History.
            </span>
          </div>
        )}

        {diff.profileChanges.length > 0 && (
          <div className="rounded-xl bg-[#0A0C0F] border border-[#222731] p-3 space-y-2">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#9CA3AF]">
              Settings That Will Update ({diff.profileChanges.length})
            </p>
            <div className="grid sm:grid-cols-2 gap-2 text-xs">
              {diff.profileChanges.map((c) => (
                <div
                  key={c.field}
                  className="flex items-center justify-between gap-2 rounded-lg bg-[#12151B] px-2.5 py-1.5"
                >
                  <span className="text-[#9CA3AF]">{c.label}</span>
                  <span className="font-mono text-[11px] text-white truncate">
                    <span className="text-[#71717A] line-through mr-1.5">{c.before}</span>
                    <span className="text-[#D4FF94]">{c.after}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {diff.conflictingFutureOverrides.length > 0 && (
          <div className="rounded-xl bg-[#0A0C0F] border border-amber-500/35 p-3.5 space-y-2">
            <p className="text-xs font-bold text-amber-300">
              {diff.conflictingFutureOverrides.length} future manual calendar override(s) fall
              inside this challenge window:
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onChangeOverrideConflictMode('keep')}
                className={`pressable px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                  overrideConflictMode === 'keep'
                    ? 'bg-[#121710] border-[#9FE823] text-[#D4FF94]'
                    : 'bg-[#15181D] border-[#262B35] text-[#9CA3AF]'
                }`}
              >
                Keep my future overrides
              </button>
              <button
                type="button"
                onClick={() => onChangeOverrideConflictMode('replace_future')}
                className={`pressable px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                  overrideConflictMode === 'replace_future'
                    ? 'bg-[#121710] border-[#9FE823] text-[#D4FF94]'
                    : 'bg-[#15181D] border-[#262B35] text-[#9CA3AF]'
                }`}
              >
                Replace future overrides only (past stays untouched)
              </button>
            </div>
          </div>
        )}

        <label className="flex items-start gap-2.5 text-xs text-[#D1D5DB] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={confirmedApply}
            onChange={(e) => onChangeConfirmedApply(e.target.checked)}
            className="mt-0.5 accent-[#9FE823] w-4 h-4 rounded"
          />
          <span>
            I reviewed the configuration above and confirm applying it to Calisthenics 365
            (completed workout, nutrition, recovery, and PR history will be preserved).
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={!canApply}
            onClick={onApply}
            className="pressable btn-electric-lime flex-1 min-w-[200px] min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full text-sm font-bold disabled:opacity-40"
          >
            <Sparkles className="w-4 h-4" />
            {applying ? 'Applying Setup...' : 'Apply to Calisthenics 365'}
          </button>
          <button
            type="button"
            disabled={savingDraft}
            onClick={onSaveDraft}
            className="pressable min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] px-5 text-xs font-semibold text-white disabled:opacity-45"
          >
            <Save className="w-4 h-4 text-[#9FE823]" />
            {savingDraft ? 'Saving...' : 'Save as Draft'}
          </button>
        </div>
      </Card>
    </div>
  );
};
