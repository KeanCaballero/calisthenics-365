import { EXERCISES } from '../data/exercises';
import { BASE_WORKOUT_TEMPLATES } from '../data/program';
import { db, type CalisthenicsDB } from '../db/database';
import type {
  CalisthenicsPlanSchemaV1,
  Exercise,
  ExerciseCategory,
  PlanPreApplySnapshot,
  PlanSetupRecord,
  PlanSetupSummary,
  PlanSourceFormat,
  PlanWorkoutConfig,
  ScheduleOverride,
  TemplateExercise,
  UserProfile,
  WorkoutTemplate,
} from '../types';
import { diffDays, getLocalDateString } from '../utils/dates';
import { inferIllustrationKey } from './aiBridge';
import { computePlanFingerprint, validatePlanConfig } from './planParser';

export interface ProfileDiffItem {
  field: string;
  label: string;
  before: string;
  after: string;
}

export interface PlanApplyDiff {
  profileChanges: ProfileDiffItem[];
  existingActivePlan: PlanSetupRecord | null;
  isDuplicateActivePlan: boolean;
  conflictingFutureOverrides: ScheduleOverride[];
  templatesToReuse: string[];
  templatesToCreate: string[];
  newExercisesToCreate: string[];
}

function normalizeName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function findMatchingExercise(
  name: string,
  exerciseId: string | undefined,
  catalog: Exercise[]
): Exercise | undefined {
  if (exerciseId) {
    const exactId = catalog.find((e) => e.id.toLowerCase() === exerciseId.toLowerCase());
    if (exactId) return exactId;
  }
  const norm = normalizeName(name);
  return catalog.find((e) => normalizeName(e.name) === norm);
}

function workoutMatchesTemplate(planWorkout: PlanWorkoutConfig, template: WorkoutTemplate): boolean {
  if (
    planWorkout.key !== template.id &&
    normalizeName(planWorkout.name) !== normalizeName(template.name)
  ) {
    return false;
  }
  if (planWorkout.exercises.length !== template.exercises.length) return false;
  return planWorkout.exercises.every((ex, idx) => {
    const tEx = template.exercises[idx];
    return (
      (ex.exerciseId === tEx.exerciseId ||
        slugify(ex.name) === tEx.exerciseId) &&
      ex.setsMin === tEx.setsMin &&
      ex.setsMax === tEx.setsMax &&
      ex.targetMin === tEx.targetMin &&
      ex.targetMax === tEx.targetMax
    );
  });
}

function computeSummary(plan: CalisthenicsPlanSchemaV1): PlanSetupSummary {
  const durationDays =
    plan.challenge.startDate && plan.challenge.endDate
      ? Math.max(1, diffDays(plan.challenge.startDate, plan.challenge.endDate) + 1)
      : plan.challenge.durationDays || 0;

  const restDaysCount = plan.schedule.restDays.length;
  const activePerWeek = Math.max(0, 7 - restDaysCount);
  const plannedActiveDays =
    durationDays > 0 ? Math.round((durationDays / 7) * activePerWeek) : 0;

  return {
    startDate: plan.challenge.startDate,
    endDate: plan.challenge.endDate,
    durationDays,
    phaseCount: plan.phases.length,
    workoutTemplateCount: plan.workouts.length,
    plannedActiveDays,
  };
}

export function buildPlanApplyDiff(
  plan: CalisthenicsPlanSchemaV1,
  currentProfile: UserProfile,
  activePlan: PlanSetupRecord | null,
  existingOverrides: ScheduleOverride[],
  existingCustomWorkouts: WorkoutTemplate[],
  existingCustomExercises: Exercise[],
  todayStr: string = getLocalDateString()
): PlanApplyDiff {
  const profileChanges: ProfileDiffItem[] = [];
  const pushDiff = (field: string, label: string, before: string, after: string) => {
    if (before !== after) {
      profileChanges.push({ field, label, before, after });
    }
  };

  if (plan.challenge.startDate) {
    pushDiff('programStartDate', 'Program Start Date', currentProfile.programStartDate, plan.challenge.startDate);
  }
  if (plan.challenge.timezone) {
    pushDiff('timezone', 'Timezone', currentProfile.timezone ?? 'Local device', plan.challenge.timezone);
  }
  if (plan.profile.age !== undefined) {
    pushDiff('age', 'Age', String(currentProfile.age), String(plan.profile.age));
  }
  if (plan.profile.heightCm !== undefined) {
    pushDiff('heightCm', 'Height', `${currentProfile.heightCm} cm`, `${plan.profile.heightCm} cm`);
  }
  if (plan.profile.weightKg !== undefined) {
    pushDiff('weightKg', 'Weight', `${currentProfile.weightKg} kg`, `${plan.profile.weightKg} kg`);
  }
  if (plan.profile.experience) {
    pushDiff('experience', 'Experience', currentProfile.experience, plan.profile.experience);
  }
  if (plan.profile.goal) {
    pushDiff('goal', 'Primary Goal', currentProfile.goal, plan.profile.goal);
  }
  if (plan.profile.trainingLocation) {
    pushDiff('trainingLocation', 'Training Location', currentProfile.trainingLocation, plan.profile.trainingLocation);
  }
  if (plan.profile.equipment !== undefined) {
    const beforeEq =
      currentProfile.availableEquipment.length > 0
        ? currentProfile.availableEquipment.join(', ')
        : 'None';
    const afterEq =
      plan.profile.equipment.length > 0 ? plan.profile.equipment.join(', ') : 'None';
    pushDiff('availableEquipment', 'Equipment', beforeEq, afterEq);
  }
  if (plan.schedule.strengthDays.length > 0) {
    pushDiff(
      'availableWorkoutDays',
      'Strength Days',
      currentProfile.availableWorkoutDays.join(','),
      plan.schedule.strengthDays.join(',')
    );
  }
  if (plan.nutrition.proteinTargetGrams) {
    const beforeProt = currentProfile.proteinTargetOverride
      ? `${currentProfile.proteinTargetOverride.min}–${currentProfile.proteinTargetOverride.max} g/day`
      : 'Auto (1.6–2.0 g/kg)';
    const afterProt = `${plan.nutrition.proteinTargetGrams.min}–${plan.nutrition.proteinTargetGrams.max} g/day`;
    pushDiff('proteinTargetOverride', 'Protein Target', beforeProt, afterProt);
  }
  if (plan.nutrition.calorieTarget !== undefined && plan.nutrition.calorieTarget !== null) {
    pushDiff(
      'calorieTarget',
      'Calorie Target',
      currentProfile.calorieTarget ? `${currentProfile.calorieTarget} kcal` : 'Maintenance',
      `${plan.nutrition.calorieTarget} kcal`
    );
  }
  if (plan.recovery.sleepHoursTarget || plan.recovery.hydrationLitersTarget) {
    const beforeRec = currentProfile.recoveryTargets
      ? `${currentProfile.recoveryTargets.sleepHoursMin}–${currentProfile.recoveryTargets.sleepHoursMax}h · ${currentProfile.recoveryTargets.waterLiters}L`
      : 'Default (7–9h · 2.5L)';
    const afterSleep = plan.recovery.sleepHoursTarget
      ? `${plan.recovery.sleepHoursTarget.min}–${plan.recovery.sleepHoursTarget.max}h`
      : '7–9h';
    const afterWater = plan.recovery.hydrationLitersTarget
      ? `${plan.recovery.hydrationLitersTarget}L`
      : '2.5L';
    pushDiff('recoveryTargets', 'Recovery Targets', beforeRec, `${afterSleep} · ${afterWater}`);
  }

  const fingerprint = computePlanFingerprint(plan);
  const isDuplicateActivePlan = Boolean(activePlan && activePlan.fingerprint === fingerprint);

  const conflictingFutureOverrides = existingOverrides.filter((ovr) => {
    if (ovr.date < todayStr) return false;
    if (plan.challenge.startDate && ovr.date < plan.challenge.startDate) return false;
    if (plan.challenge.endDate && ovr.date > plan.challenge.endDate) return false;
    return true;
  });

  const existingTemplates = [...BASE_WORKOUT_TEMPLATES, ...existingCustomWorkouts];
  const templatesToReuse: string[] = [];
  const templatesToCreate: string[] = [];
  for (const w of plan.workouts) {
    const match = existingTemplates.find((t) => workoutMatchesTemplate(w, t));
    if (match) templatesToReuse.push(w.name);
    else templatesToCreate.push(w.name);
  }

  const catalog = [...EXERCISES, ...existingCustomExercises];
  const newExercisesToCreate: string[] = [];
  for (const w of plan.workouts) {
    for (const ex of w.exercises) {
      if (!findMatchingExercise(ex.name, ex.exerciseId, catalog)) {
        if (!newExercisesToCreate.includes(ex.name)) {
          newExercisesToCreate.push(ex.name);
        }
      }
    }
  }

  return {
    profileChanges,
    existingActivePlan: activePlan,
    isDuplicateActivePlan,
    conflictingFutureOverrides,
    templatesToReuse,
    templatesToCreate,
    newExercisesToCreate,
  };
}

export async function savePlanDraft(
  params: {
    rawPrompt: string;
    plan: CalisthenicsPlanSchemaV1;
    sourceFormat: PlanSourceFormat;
    draftId?: string;
  },
  database: CalisthenicsDB = db
): Promise<PlanSetupRecord> {
  const now = new Date().toISOString();
  const id = params.draftId ?? `plan-draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const existing = params.draftId ? await database.planSetups.get(params.draftId) : undefined;

  const record: PlanSetupRecord = {
    id,
    name: params.plan.challenge.name.trim() || 'Untitled Fitness Plan Draft',
    schemaVersion: params.plan.schemaVersion,
    status: 'draft',
    sourceFormat: params.sourceFormat,
    fingerprint: computePlanFingerprint(params.plan),
    rawPrompt: params.rawPrompt,
    plan: params.plan,
    summary: computeSummary(params.plan),
    appliedTemplateIds: [],
    createdExerciseIds: [],
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  await database.planSetups.put(record);
  return record;
}

export async function deletePlanDraft(
  draftId: string,
  database: CalisthenicsDB = db
): Promise<void> {
  const existing = await database.planSetups.get(draftId);
  if (existing && existing.status === 'draft') {
    await database.planSetups.delete(draftId);
  }
}

export async function applyPlanSetup(
  params: {
    rawPrompt: string;
    plan: CalisthenicsPlanSchemaV1;
    sourceFormat: PlanSourceFormat;
    overrideConflictMode: 'keep' | 'replace_future';
    existingDraftId?: string;
    todayStr?: string;
  },
  database: CalisthenicsDB = db
): Promise<{
  setup: PlanSetupRecord;
  createdTemplates: WorkoutTemplate[];
  createdExercises: Exercise[];
}> {
  const todayStr = params.todayStr ?? getLocalDateString();
  const existingCustomExercises = await database.customExercises.toArray();
  const validation = validatePlanConfig(params.plan, existingCustomExercises, params.sourceFormat);
  if (validation.errors.length > 0) {
    throw new Error(`Cannot apply plan with validation errors: ${validation.errors[0]}`);
  }

  const now = new Date().toISOString();
  const planId = `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const fingerprint = validation.fingerprint;

  let finalSetup!: PlanSetupRecord;
  const createdTemplates: WorkoutTemplate[] = [];
  const createdExercises: Exercise[] = [];

  await database.transaction(
    'rw',
    [
      database.profile,
      database.customExercises,
      database.customWorkouts,
      database.scheduleOverrides,
      database.planSetups,
    ],
    async () => {
      const currentProfile = await database.profile.get('default');
      if (!currentProfile) {
        throw new Error('User profile not initialized.');
      }

      const activePlan = currentProfile.activePlanId
        ? await database.planSetups.get(currentProfile.activePlanId)
        : undefined;
      if (activePlan && activePlan.status === 'active' && activePlan.fingerprint === fingerprint) {
        throw new Error(
          `This exact challenge ("${activePlan.name}") is already active. Edit the plan before re-applying.`
        );
      }

      const allOverrides = await database.scheduleOverrides.toArray();
      const conflictingFutureOverrides = allOverrides.filter((ovr) => {
        if (ovr.date < todayStr) return false;
        if (params.plan.challenge.startDate && ovr.date < params.plan.challenge.startDate)
          return false;
        if (params.plan.challenge.endDate && ovr.date > params.plan.challenge.endDate) return false;
        return true;
      });

      const replacedFutureOverrides: ScheduleOverride[] = [];
      if (params.overrideConflictMode === 'replace_future' && conflictingFutureOverrides.length > 0) {
        replacedFutureOverrides.push(...conflictingFutureOverrides);
        await database.scheduleOverrides.bulkDelete(conflictingFutureOverrides.map((o) => o.id));
      }

      const preApplySnapshot: PlanPreApplySnapshot = {
        capturedAt: now,
        previousProfile: { ...currentProfile },
        previousActivePlanId: currentProfile.activePlanId ?? null,
        replacedFutureOverrides,
      };

      // Archive previous active plan if present
      if (activePlan && activePlan.status === 'active') {
        await database.planSetups.put({
          ...activePlan,
          status: 'superseded',
          updatedAt: now,
        });
      }

      // Resolve exercises (reuse existing library/custom; only create genuinely new ones)
      const curCustomExercises = await database.customExercises.toArray();
      const catalog = [...EXERCISES, ...curCustomExercises];
      const newExercisesToSave: Exercise[] = [];

      const resolveExerciseId = (ex: PlanWorkoutConfig['exercises'][number]): string => {
        const matched = findMatchingExercise(ex.name, ex.exerciseId, [...catalog, ...newExercisesToSave]);
        if (matched) return matched.id;

        const category: ExerciseCategory = ex.category ?? 'Core';
        const customId = `custom-${slugify(ex.name) || 'exercise'}-${Date.now().toString(36).slice(-4)}`;
        const newEx: Exercise = {
          id: customId,
          name: ex.name,
          category,
          primaryMuscles: [category],
          secondaryMuscles: [],
          equipmentRequired: ex.equipmentRequired ?? [],
          equipmentDependent: Boolean(ex.equipmentRequired && ex.equipmentRequired.length > 0),
          difficulty: params.plan.profile.experience ?? currentProfile.experience,
          trackingType: ex.trackingType,
          defaultSetsMin: ex.setsMin,
          defaultSetsMax: ex.setsMax,
          defaultTargetMin: ex.targetMin,
          defaultTargetMax: ex.targetMax,
          startingPosition: 'Start with tall posture, braced core, and controlled joint alignment.',
          steps: [
            `Perform ${ex.name} through a smooth, pain-free range of motion.`,
            'Keep ~2 reps in reserve and maintain crisp form.',
          ],
          breathingGuidance: 'Exhale during effort, inhale with control on the return.',
          commonMistakes: ['Rushing reps or losing trunk tension.'],
          easierVariations: ['Reduce range of motion or reps'],
          harderVariations: ['Slow the lowering tempo to 3 seconds'],
          safetyNotes: 'Stop immediately if you feel sharp joint pain.',
          illustrationKey: inferIllustrationKey(category, ex.name),
          isCustom: true,
          createdAt: now,
        };
        newExercisesToSave.push(newEx);
        return customId;
      };

      // Resolve workout templates (avoid duplicates)
      const curCustomWorkouts = await database.customWorkouts.toArray();
      const existingTemplates = [...BASE_WORKOUT_TEMPLATES, ...curCustomWorkouts];
      const appliedTemplateIds: string[] = [];

      for (const w of params.plan.workouts) {
        const exactMatch = existingTemplates.find((t) => workoutMatchesTemplate(w, t));
        if (exactMatch) {
          appliedTemplateIds.push(exactMatch.id);
          continue;
        }

        const templateExercises: TemplateExercise[] = w.exercises.map((ex) => ({
          exerciseId: resolveExerciseId(ex),
          setsMin: ex.setsMin,
          setsMax: ex.setsMax,
          targetMin: ex.targetMin,
          targetMax: ex.targetMax,
          trackingType: ex.trackingType,
          restSeconds: ex.restSeconds,
          notes: ex.notes,
        }));

        const tplId = `plan-tpl-${slugify(w.key || w.name)}-${Date.now().toString(36).slice(-4)}`;
        const newTpl: WorkoutTemplate = {
          id: tplId,
          name: w.name,
          subtitle: w.subtitle || 'Prompt-to-Plan Workout',
          type: w.type,
          phaseId: 'phase-1',
          estimatedDurationMin: w.estimatedDurationMin || 30,
          description: w.description || `${w.name} from ${params.plan.challenge.name}`,
          exercises: templateExercises,
          isCustom: true,
          source: 'prompt-to-plan',
          planId,
          coachNotes: w.coachNotes,
          createdAt: now,
        };
        createdTemplates.push(newTpl);
        appliedTemplateIds.push(tplId);
      }

      if (newExercisesToSave.length > 0) {
        await database.customExercises.bulkPut(newExercisesToSave);
        createdExercises.push(...newExercisesToSave);
      }
      if (createdTemplates.length > 0) {
        await database.customWorkouts.bulkPut(createdTemplates);
      }

      // Patch only explicitly supplied profile fields
      const p = params.plan.profile;
      const nextRecoveryTargets =
        params.plan.recovery.sleepHoursTarget || params.plan.recovery.hydrationLitersTarget
          ? {
              sleepHoursMin:
                params.plan.recovery.sleepHoursTarget?.min ??
                currentProfile.recoveryTargets?.sleepHoursMin ??
                7,
              sleepHoursMax:
                params.plan.recovery.sleepHoursTarget?.max ??
                currentProfile.recoveryTargets?.sleepHoursMax ??
                9,
              waterLiters:
                params.plan.recovery.hydrationLitersTarget ??
                currentProfile.recoveryTargets?.waterLiters ??
                2.5,
              mobilityActivities: params.plan.recovery.mobilityActivities,
              notes: params.plan.recovery.checkInNotes,
            }
          : currentProfile.recoveryTargets ?? null;

      const nextAssessmentTargets =
        params.plan.progress.assessmentFrequencyDays ||
        (params.plan.progress.milestones && params.plan.progress.milestones.length > 0) ||
        (params.plan.progress.startingBenchmarks && params.plan.progress.startingBenchmarks.length > 0)
          ? {
              frequencyDays: params.plan.progress.assessmentFrequencyDays ?? undefined,
              startingBenchmarks: params.plan.progress.startingBenchmarks,
              milestones: params.plan.progress.milestones,
              performanceGoals: params.plan.progress.performanceGoals,
            }
          : currentProfile.assessmentTargets ?? null;

      const nextDurationMonths =
        params.plan.challenge.durationDays <= 110
          ? 3
          : params.plan.challenge.durationDays <= 210
            ? 6
            : 12;

      const updatedProfile: UserProfile = {
        ...currentProfile,
        age: p.age ?? currentProfile.age,
        heightCm: p.heightCm ?? currentProfile.heightCm,
        weightKg: p.weightKg ?? currentProfile.weightKg,
        experience: p.experience ?? currentProfile.experience,
        goal: p.goal ?? currentProfile.goal,
        trainingLocation: p.trainingLocation ?? currentProfile.trainingLocation,
        availableEquipment:
          p.equipment !== undefined ? p.equipment : currentProfile.availableEquipment,
        reportedLimitations:
          p.limitations !== undefined ? p.limitations : currentProfile.reportedLimitations,
        pushupBaseline: p.pushupBaseline ?? currentProfile.pushupBaseline,
        pullupBaseline: p.pullupBaseline ?? currentProfile.pullupBaseline,
        availableWorkoutDays:
          params.plan.schedule.strengthDays.length > 0
            ? params.plan.schedule.strengthDays
            : currentProfile.availableWorkoutDays,
        proteinTargetOverride:
          params.plan.nutrition.proteinTargetGrams ?? currentProfile.proteinTargetOverride,
        calorieTarget:
          params.plan.nutrition.calorieTarget !== undefined
            ? params.plan.nutrition.calorieTarget
            : currentProfile.calorieTarget,
        nutritionGuidance:
          params.plan.nutrition.mealGuidance && params.plan.nutrition.mealGuidance.length > 0
            ? params.plan.nutrition.mealGuidance
            : params.plan.nutrition.goals && params.plan.nutrition.goals.length > 0
              ? params.plan.nutrition.goals
              : currentProfile.nutritionGuidance,
        recoveryTargets: nextRecoveryTargets,
        assessmentTargets: nextAssessmentTargets,
        programStartDate: params.plan.challenge.startDate || currentProfile.programStartDate,
        timezone: params.plan.challenge.timezone || currentProfile.timezone,
        challengeDurationMonths: nextDurationMonths,
        currentPhaseId: 'phase-1',
        activePlanId: planId,
        updatedAt: now,
      };

      await database.profile.put(updatedProfile);

      finalSetup = {
        id: planId,
        name: params.plan.challenge.name.trim() || 'Custom Calisthenics Plan',
        schemaVersion: params.plan.schemaVersion,
        status: 'active',
        sourceFormat: params.sourceFormat,
        fingerprint,
        rawPrompt: params.rawPrompt,
        plan: params.plan,
        summary: computeSummary(params.plan),
        appliedTemplateIds,
        createdExerciseIds: createdExercises.map((e) => e.id),
        preApplySnapshot,
        createdAt: now,
        updatedAt: now,
        appliedAt: now,
      };

      await database.planSetups.put(finalSetup);

      // Remove source draft if applying directly from a saved draft
      if (params.existingDraftId) {
        const draft = await database.planSetups.get(params.existingDraftId);
        if (draft && draft.status === 'draft') {
          await database.planSetups.delete(params.existingDraftId);
        }
      }
    }
  );

  return { setup: finalSetup, createdTemplates, createdExercises };
}

export async function revertPlanSetup(
  setupId: string,
  database: CalisthenicsDB = db
): Promise<{ revertedSetup: PlanSetupRecord }> {
  const now = new Date().toISOString();
  let revertedSetup!: PlanSetupRecord;

  await database.transaction(
    'rw',
    [database.profile, database.scheduleOverrides, database.planSetups],
    async () => {
      const setup = await database.planSetups.get(setupId);
      if (!setup) {
        throw new Error('Plan setup record not found.');
      }
      if (!setup.preApplySnapshot) {
        throw new Error('No pre-apply snapshot available for this plan.');
      }

      const snap = setup.preApplySnapshot;
      await database.profile.put({
        ...snap.previousProfile,
        updatedAt: now,
      });

      if (snap.previousActivePlanId) {
        const prevPlan = await database.planSetups.get(snap.previousActivePlanId);
        if (prevPlan) {
          await database.planSetups.put({
            ...prevPlan,
            status: 'active',
            updatedAt: now,
          });
        }
      }

      if (snap.replacedFutureOverrides.length > 0) {
        await database.scheduleOverrides.bulkPut(snap.replacedFutureOverrides);
      }

      revertedSetup = {
        ...setup,
        status: 'reverted',
        revertedAt: now,
        updatedAt: now,
      };
      await database.planSetups.put(revertedSetup);
    }
  );

  return { revertedSetup };
}
