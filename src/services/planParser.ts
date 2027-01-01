import { EXERCISES } from '../data/exercises';
import type {
  CalisthenicsPlanSchemaV1,
  EquipmentItem,
  Exercise,
  ExerciseCategory,
  ExperienceLevel,
  PlanDiagnosticStatus,
  PlanParseDiagnostic,
  PlanPhaseConfig,
  PlanSourceFormat,
  PlanSpecialDate,
  PlanWorkoutConfig,
  PlanWorkoutExerciseConfig,
  TrackingType,
  UserProfile,
} from '../types';
import { addDays, diffDays } from '../utils/dates';

export const OFFICIAL_90_DAY_EXAMPLE_NAME = 'Calisthenics 365 — New Year, New Strength';

export const OFFICIAL_90_DAY_EXAMPLE_PROMPT = `Challenge: Calisthenics 365 — New Year, New Strength
Dates: January 1–March 31, 2027 (90 calendar days)
Timezone: Asia/Manila

Athlete Profile:
- Age: 21
- Height: 167 cm
- Weight: 55 kg
- Fitness level: Beginner
- Training location: Home
- Equipment: None
- Goal: Overall fitness and athletic physique
- Push-ups: 5–10 clean repetitions
- Previous pull-ups: 4–8 (Current pull-up bar access: None)
- Physical limitations: None

Training Phases:
### Phase 1 — Foundation
January 1–28, 2027 (Days 1–28)
Goal: Build training consistency, clean bodyweight technique, and core stability.

### Phase 2 — Muscle and Strength
January 29–February 25, 2027 (Days 29–56)
Goal: Increase working volume, tempo control, and pushing/lower-body strength.

### Phase 3 — Athletic Development
February 26–March 25, 2027 (Days 57–84)
Goal: Develop unilateral strength, coordination, stamina, and movement control.

### Final Assessment
March 26–31, 2027 (Days 85–90)
Goal: Re-test baseline push-ups, squats, planks, and review 90-day progress.

Weekly Schedule:
- Monday — Strength
- Tuesday — Cardio
- Wednesday — Strength
- Thursday — Recovery and mobility
- Friday — Strength
- Saturday — Cardio
- Sunday — Rest
Alternate A/B between strength sessions.
January 1, 2027 is Friday: Workout A and baseline check-in on January 1, brisk walking on January 2, rest on January 3. Begin normal alternating weekly sequence on January 4, 2027.

Workouts:
## Workout A — Full Body
1. Standard push-ups — 2 sets, 3–6 reps
2. Bodyweight squats — 2 sets, 10–15 reps
3. Prone reverse snow angels — 2 sets, 10–12 reps
4. Glute bridges — 2 sets, 12–15 reps
5. Dead bugs — 2 sets, 8 reps per side

## Workout B — Athletic Foundation
1. Pike push-ups — 2 sets, 4–6 reps
2. Reverse lunges — 2 sets, 8 reps per leg
3. Self-resisted bicep curls — 2 sets, 10 reps per arm
4. Single-leg hip hinges — 2 sets, 8 reps per leg
5. Side planks — 2 sets, 20 seconds per side
6. Prone Y-T-W raises — 2 sets, 6 reps per position

Nutrition:
- Daily protein target: 90–110 grams per day
- No aggressive calorie deficit
- Focus on sustainable whole-food meals and consistent protein intake

Recovery:
- Sleep target: 7–9 hours per night
- Hydration target: 2.5 liters per day
- Thursday mobility flow (10–15 minutes) and daily recovery check-ins

Progress & Rules:
- No mandatory pull-up or muscle-up exercises (no pull-up bar access)
- Progress based on clean technique, performance, and recovery—never automatically by date
- Reassess benchmarks every 28 days and during Final Assessment (Days 85–90)`;

export interface PlanValidationResult {
  diagnostics: PlanParseDiagnostic[];
  errors: string[];
  warnings: string[];
  unresolvedFields: string[];
  fingerprint: string;
  matchedExerciseCount: number;
  newExerciseNames: string[];
}

export interface PlanParseResult extends PlanValidationResult {
  ok: boolean;
  plan: CalisthenicsPlanSchemaV1;
  sourceFormat: PlanSourceFormat;
}

export interface PlanParserAdapter {
  id: string;
  parse(rawText: string, existingCustomExercises?: Exercise[]): PlanParseResult;
}

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const DAY_NAME_TO_INDEX: Record<string, number> = {
  sunday: 0,
  sun: 0,
  monday: 1,
  mon: 1,
  tuesday: 2,
  tue: 2,
  tues: 2,
  wednesday: 3,
  wed: 3,
  thursday: 4,
  thu: 4,
  thur: 4,
  thurs: 4,
  friday: 5,
  fri: 5,
  saturday: 6,
  sat: 6,
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toIsoDate(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
    return null;
  }
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function isValidIsoDate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return false;
  return toIsoDate(Number(m[1]), Number(m[2]), Number(m[3])) !== null;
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

function createEmptyPlan(): CalisthenicsPlanSchemaV1 {
  return {
    schemaVersion: 1,
    type: 'calisthenics365-plan',
    challenge: {
      name: '',
      startDate: '',
      endDate: '',
      durationDays: 0,
      timezone: 'Asia/Manila',
      objectives: [],
    },
    profile: {},
    phases: [],
    schedule: {
      strengthDays: [],
      cardioDays: [],
      recoveryDays: [],
      restDays: [],
      rotationOrder: [],
      specialDates: [],
    },
    workouts: [],
    nutrition: {
      proteinTargetGrams: null,
      calorieTarget: null,
      noAggressiveDeficit: false,
      goals: [],
      mealGuidance: [],
    },
    recovery: {
      sleepHoursTarget: null,
      hydrationLitersTarget: null,
      mobilityActivities: [],
    },
    progress: {
      assessmentFrequencyDays: null,
      startingBenchmarks: [],
      milestones: [],
      performanceGoals: [],
    },
  };
}

export function generatePlanBuilderPromptForChatGpt(
  profile: UserProfile,
  extraGoal = ''
): string {
  const equipmentLabel =
    profile.availableEquipment.length > 0
      ? profile.availableEquipment.map((e) => e.replace(/_/g, ' ')).join(', ')
      : 'None (100% equipment-free home training; NO pull-up bar)';

  const exampleJson: CalisthenicsPlanSchemaV1 = {
    schemaVersion: 1,
    type: 'calisthenics365-plan',
    challenge: {
      name: 'Calisthenics 365 — 90-Day Custom Challenge',
      startDate: '2027-01-01',
      endDate: '2027-03-31',
      durationDays: 90,
      timezone: profile.timezone || 'Asia/Manila',
      objectives: ['Build consistent bodyweight strength', 'Improve athletic physique'],
    },
    profile: {
      age: profile.age,
      heightCm: profile.heightCm,
      weightKg: profile.weightKg,
      experience: profile.experience,
      goal: extraGoal.trim() || profile.goal,
      trainingLocation: profile.trainingLocation,
      equipment: profile.availableEquipment,
      limitations: profile.reportedLimitations,
    },
    phases: [
      {
        id: 'phase-1',
        order: 1,
        name: 'Phase 1 — Foundation',
        shortName: 'Foundation',
        startDate: '2027-01-01',
        endDate: '2027-01-28',
        dayStart: 1,
        dayEnd: 28,
        goal: 'Build consistency and clean bodyweight mechanics',
        objectives: ['Complete 3 strength sessions per week'],
        milestones: ['Clean top-range reps with ~2 RIR'],
      },
    ],
    schedule: {
      strengthDays: [1, 3, 5],
      cardioDays: [2, 6],
      recoveryDays: [4],
      restDays: [0],
      rotationOrder: ['workout-a', 'workout-b'],
      normalSequenceStartDate: '2027-01-04',
      specialDates: [
        { date: '2027-01-01', templateKey: 'workout-a', label: 'Baseline & Workout A' },
      ],
    },
    workouts: [
      {
        key: 'workout-a',
        name: 'Workout A — Full Body',
        subtitle: 'Push, Squat, Upper-Back & Core',
        type: 'strength',
        estimatedDurationMin: 30,
        description: 'Balanced full-body bodyweight session.',
        exercises: [
          {
            exerciseId: 'standard-pushups',
            name: 'Standard Push-ups',
            setsMin: 2,
            setsMax: 3,
            targetMin: 4,
            targetMax: 8,
            trackingType: 'reps',
            restSeconds: 90,
            notes: 'Keep ~2 reps in reserve.',
          },
        ],
      },
    ],
    nutrition: {
      proteinTargetGrams: profile.proteinTargetOverride ?? {
        min: Math.max(40, Math.round((profile.weightKg * 1.6) / 5) * 5),
        max: Math.max(60, Math.round((profile.weightKg * 2.0) / 5) * 5),
      },
      calorieTarget: profile.calorieTarget,
      noAggressiveDeficit: true,
      goals: ['Hit daily protein target consistently'],
      mealGuidance: ['Prioritize affordable whole-food protein at each meal'],
    },
    recovery: {
      sleepHoursTarget: { min: 7, max: 9 },
      hydrationLitersTarget: 2.5,
      mobilityActivities: ['10–15 min gentle full-body mobility flow'],
      checkInNotes: 'Log sleep, soreness, and energy before training.',
    },
    progress: {
      assessmentFrequencyDays: 28,
      startingBenchmarks: [
        `Push-ups: ${profile.pushupBaseline.minimum}–${profile.pushupBaseline.maximum} clean reps`,
      ],
      milestones: ['Re-test benchmarks at end of challenge'],
      performanceGoals: ['Progress only when technique and recovery are solid'],
    },
  };

  const builtInIds = EXERCISES.filter((ex) =>
    ex.equipmentRequired.every((eq) => profile.availableEquipment.includes(eq))
  )
    .map((ex) => ex.id)
    .join(', ');

  return [
    '# Calisthenics 365 — Prompt-to-Plan Builder Request',
    'Privacy-safe summary (no email, photos, or account IDs included).',
    '',
    '## My Current Context',
    `- Age: ${profile.age} | Height: ${profile.heightCm} cm | Weight: ${profile.weightKg} kg`,
    `- Experience: ${profile.experience} | Location: ${profile.trainingLocation}`,
    `- Available Equipment: ${equipmentLabel}`,
    `- Physical Limitations: ${profile.reportedLimitations.length > 0 ? profile.reportedLimitations.join(', ') : 'None reported'}`,
    `- Current Goal: ${profile.goal}`,
    extraGoal.trim() ? `- New Plan Request: ${extraGoal.trim()}` : '',
    '',
    '## Instructions for ChatGPT',
    'Design my complete calisthenics challenge plan strictly matching my available equipment and experience level.',
    'Do NOT prescribe pull-up bar or ring exercises if I have no equipment.',
    'Do NOT invent completed workout history—return ONLY planned workouts, phases, schedule, and targets.',
    'Your response MUST include a single fenced ```json code block matching `"type": "calisthenics365-plan"` and `"schemaVersion": 1` below so I can paste it straight into Calisthenics 365 Prompt-to-Plan.',
    '',
    '### Required JSON Format (`calisthenics365-plan` v1)',
    '```json',
    JSON.stringify(exampleJson, null, 2),
    '```',
    '',
    `Compatible built-in exerciseId values: ${builtInIds}`,
  ]
    .filter(Boolean)
    .join('\n');
}

function extractJsonCandidates(rawText: string): { text: string; source: 'fenced' | 'raw' }[] {
  const candidates: { text: string; source: 'fenced' | 'raw' }[] = [];
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (!trimmed) return candidates;

  const fenceRegex = /```(?:json|JSON)?[ \t]*\r?\n?([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(trimmed)) !== null) {
    const block = match[1]?.trim();
    if (block) candidates.push({ text: block, source: 'fenced' });
  }

  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    candidates.push({ text: trimmed, source: 'raw' });
  }

  return candidates;
}

function tryParseJson(
  text: string
): { ok: true; value: unknown } | { ok: false; error: string } {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (err) {
    const cleaned = text.replace(/,\s*([}\]])/g, '$1');
    try {
      return { ok: true, value: JSON.parse(cleaned) };
    } catch {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Malformed JSON syntax',
      };
    }
  }
}

function normalizeExperience(raw: unknown): ExperienceLevel | undefined {
  if (typeof raw !== 'string') return undefined;
  const v = raw.trim().toLowerCase();
  if (v.includes('begin')) return 'Beginner';
  if (v.includes('inter')) return 'Intermediate';
  if (v.includes('adv')) return 'Advanced';
  return undefined;
}

function normalizeEquipmentList(raw: unknown): EquipmentItem[] | undefined {
  if (Array.isArray(raw)) {
    const valid: EquipmentItem[] = [
      'pull_up_bar',
      'gymnastic_rings',
      'resistance_bands',
      'parallettes',
      'dip_station',
      'jump_rope',
    ];
    const mapped: EquipmentItem[] = [];
    for (const item of raw) {
      if (typeof item !== 'string') continue;
      const key = item.trim().toLowerCase().replace(/[\s-]+/g, '_');
      if (valid.includes(key as EquipmentItem) && !mapped.includes(key as EquipmentItem)) {
        mapped.push(key as EquipmentItem);
      }
    }
    return mapped;
  }
  return undefined;
}

function matchExerciseFromCatalog(
  name: string,
  exerciseId: string | undefined,
  catalog: Exercise[]
): Exercise | undefined {
  if (exerciseId) {
    const exactId = catalog.find((e) => e.id.toLowerCase() === exerciseId.trim().toLowerCase());
    if (exactId) return exactId;
  }
  const norm = normalizeName(name);
  if (!norm) return undefined;
  const exactName = catalog.find((e) => normalizeName(e.name) === norm);
  if (exactName) return exactName;

  // Common singular/plural & phrasing aliases
  const slug = slugify(name);
  const bySlug = catalog.find((e) => e.id === slug || `${e.id}s` === slug || e.id === `${slug}s`);
  if (bySlug) return bySlug;

  return catalog.find((e) => {
    const eNorm = normalizeName(e.name);
    return eNorm.length >= 6 && (norm.includes(eNorm) || eNorm.includes(norm));
  });
}

function parseJsonPlanObject(
  obj: Record<string, unknown>,
  catalog: Exercise[]
): { plan: CalisthenicsPlanSchemaV1; errors: string[] } {
  const plan = createEmptyPlan();
  const errors: string[] = [];

  if (obj.schemaVersion !== undefined && obj.schemaVersion !== 1) {
    errors.push(`Unsupported schemaVersion (${String(obj.schemaVersion)}). Expected 1.`);
  }
  if (obj.type !== undefined && obj.type !== 'calisthenics365-plan') {
    errors.push(
      `Unsupported plan type (${String(obj.type)}). Expected "calisthenics365-plan".`
    );
  }

  const ch = (obj.challenge && typeof obj.challenge === 'object'
    ? obj.challenge
    : {}) as Record<string, unknown>;
  if (typeof ch.name === 'string') plan.challenge.name = ch.name.trim();
  if (typeof ch.startDate === 'string') plan.challenge.startDate = ch.startDate.trim();
  if (typeof ch.endDate === 'string') plan.challenge.endDate = ch.endDate.trim();
  if (typeof ch.durationDays === 'number' && Number.isFinite(ch.durationDays)) {
    plan.challenge.durationDays = Math.round(ch.durationDays);
  }
  if (typeof ch.timezone === 'string' && ch.timezone.trim()) {
    plan.challenge.timezone = ch.timezone.trim();
  }
  if (Array.isArray(ch.objectives)) {
    plan.challenge.objectives = ch.objectives
      .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      .map((x) => x.trim());
  }

  if (plan.challenge.startDate && plan.challenge.endDate && !plan.challenge.durationDays) {
    if (isValidIsoDate(plan.challenge.startDate) && isValidIsoDate(plan.challenge.endDate)) {
      plan.challenge.durationDays = diffDays(plan.challenge.startDate, plan.challenge.endDate) + 1;
    }
  } else if (
    plan.challenge.startDate &&
    isValidIsoDate(plan.challenge.startDate) &&
    plan.challenge.durationDays > 0 &&
    !plan.challenge.endDate
  ) {
    plan.challenge.endDate = addDays(plan.challenge.startDate, plan.challenge.durationDays - 1);
  }

  const prof = (obj.profile && typeof obj.profile === 'object'
    ? obj.profile
    : {}) as Record<string, unknown>;
  if (typeof prof.age === 'number' && Number.isFinite(prof.age)) plan.profile.age = prof.age;
  if (typeof prof.heightCm === 'number' && Number.isFinite(prof.heightCm))
    plan.profile.heightCm = prof.heightCm;
  if (typeof prof.weightKg === 'number' && Number.isFinite(prof.weightKg))
    plan.profile.weightKg = prof.weightKg;
  const exp = normalizeExperience(prof.experience);
  if (exp) plan.profile.experience = exp;
  if (typeof prof.goal === 'string' && prof.goal.trim()) plan.profile.goal = prof.goal.trim();
  if (typeof prof.trainingLocation === 'string' && prof.trainingLocation.trim())
    plan.profile.trainingLocation = prof.trainingLocation.trim();
  const eq = normalizeEquipmentList(prof.equipment);
  if (eq !== undefined) plan.profile.equipment = eq;
  if (Array.isArray(prof.limitations)) {
    plan.profile.limitations = prof.limitations
      .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      .map((x) => x.trim());
  }
  if (prof.pushupBaseline && typeof prof.pushupBaseline === 'object') {
    const pb = prof.pushupBaseline as Record<string, unknown>;
    if (typeof pb.minimum === 'number' && typeof pb.maximum === 'number') {
      plan.profile.pushupBaseline = { minimum: pb.minimum, maximum: pb.maximum };
    }
  }
  if (prof.pullupBaseline && typeof prof.pullupBaseline === 'object') {
    const pl = prof.pullupBaseline as Record<string, unknown>;
    if (typeof pl.reportedMinimum === 'number' && typeof pl.reportedMaximum === 'number') {
      plan.profile.pullupBaseline = {
        reportedMinimum: pl.reportedMinimum,
        reportedMaximum: pl.reportedMaximum,
        currentEquipmentAccess: Boolean(pl.currentEquipmentAccess),
      };
    }
  }

  if (Array.isArray(obj.phases)) {
    plan.phases = obj.phases
      .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
      .map((p, idx): PlanPhaseConfig => {
        const name = typeof p.name === 'string' ? p.name.trim() : `Phase ${idx + 1}`;
        const shortName =
          typeof p.shortName === 'string' && p.shortName.trim()
            ? p.shortName.trim()
            : name.replace(/^Phase\s*\d+\s*[—:-]\s*/i, '').trim() || name;
        return {
          id: typeof p.id === 'string' && p.id.trim() ? p.id.trim() : `phase-${idx + 1}`,
          order: typeof p.order === 'number' ? p.order : idx + 1,
          name,
          shortName,
          startDate: typeof p.startDate === 'string' ? p.startDate.trim() : '',
          endDate: typeof p.endDate === 'string' ? p.endDate.trim() : '',
          dayStart: typeof p.dayStart === 'number' ? p.dayStart : 0,
          dayEnd: typeof p.dayEnd === 'number' ? p.dayEnd : 0,
          goal: typeof p.goal === 'string' ? p.goal.trim() : '',
          objectives: Array.isArray(p.objectives)
            ? p.objectives.filter((x): x is string => typeof x === 'string')
            : [],
          milestones: Array.isArray(p.milestones)
            ? p.milestones.filter((x): x is string => typeof x === 'string')
            : [],
          isAssessment:
            typeof p.isAssessment === 'boolean'
              ? p.isAssessment
              : /assessment/i.test(name),
        };
      });
  }

  if (obj.schedule && typeof obj.schedule === 'object') {
    const sc = obj.schedule as Record<string, unknown>;
    const toDays = (v: unknown): number[] =>
      Array.isArray(v)
        ? v.filter((d): d is number => typeof d === 'number' && d >= 0 && d <= 6)
        : [];
    plan.schedule = {
      strengthDays: toDays(sc.strengthDays),
      cardioDays: toDays(sc.cardioDays),
      recoveryDays: toDays(sc.recoveryDays),
      restDays: toDays(sc.restDays),
      rotationOrder: Array.isArray(sc.rotationOrder)
        ? sc.rotationOrder.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        : [],
      normalSequenceStartDate:
        typeof sc.normalSequenceStartDate === 'string'
          ? sc.normalSequenceStartDate.trim()
          : undefined,
      specialDates: Array.isArray(sc.specialDates)
        ? sc.specialDates
            .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
            .map((d): PlanSpecialDate => ({
              date: typeof d.date === 'string' ? d.date.trim() : '',
              templateKey: typeof d.templateKey === 'string' ? d.templateKey.trim() : '',
              label: typeof d.label === 'string' ? d.label.trim() : undefined,
              note: typeof d.note === 'string' ? d.note.trim() : undefined,
            }))
            .filter((d) => Boolean(d.date && d.templateKey))
        : [],
    };
  }

  if (Array.isArray(obj.workouts)) {
    plan.workouts = obj.workouts
      .filter((w): w is Record<string, unknown> => Boolean(w && typeof w === 'object'))
      .map((w, idx): PlanWorkoutConfig => {
        const name = typeof w.name === 'string' && w.name.trim() ? w.name.trim() : `Workout ${idx + 1}`;
        const key =
          typeof w.key === 'string' && w.key.trim() ? slugify(w.key) : slugify(name) || `workout-${idx + 1}`;
        const type =
          w.type === 'cardio' || w.type === 'recovery' ? w.type : 'strength';
        const rawExercises = Array.isArray(w.exercises) ? w.exercises : [];
        const exercises: PlanWorkoutExerciseConfig[] = rawExercises
          .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
          .map((e) => {
            const exName = typeof e.name === 'string' ? e.name.trim() : '';
            const rawId = typeof e.exerciseId === 'string' ? e.exerciseId.trim() : undefined;
            const matched = matchExerciseFromCatalog(exName, rawId, catalog);
            const trackingType: TrackingType =
              e.trackingType === 'seconds' ||
              e.trackingType === 'reps_per_side' ||
              e.trackingType === 'seconds_per_side' ||
              e.trackingType === 'minutes'
                ? e.trackingType
                : matched?.trackingType ?? 'reps';
            return {
              exerciseId: matched?.id ?? rawId,
              name: exName || matched?.name || '',
              category: (typeof e.category === 'string' ? e.category : matched?.category) as
                | ExerciseCategory
                | undefined,
              setsMin: typeof e.setsMin === 'number' ? e.setsMin : Number(e.sets) || 0,
              setsMax: typeof e.setsMax === 'number' ? e.setsMax : Number(e.sets) || 0,
              targetMin: typeof e.targetMin === 'number' ? e.targetMin : Number(e.reps) || 0,
              targetMax: typeof e.targetMax === 'number' ? e.targetMax : Number(e.reps) || 0,
              trackingType,
              restSeconds: typeof e.restSeconds === 'number' ? e.restSeconds : 75,
              notes: typeof e.notes === 'string' ? e.notes.trim() : undefined,
              equipmentRequired: matched?.equipmentRequired,
            };
          });
        return {
          key,
          name,
          subtitle: typeof w.subtitle === 'string' ? w.subtitle.trim() : '',
          type,
          estimatedDurationMin:
            typeof w.estimatedDurationMin === 'number' ? w.estimatedDurationMin : 30,
          description: typeof w.description === 'string' ? w.description.trim() : '',
          coachNotes: typeof w.coachNotes === 'string' ? w.coachNotes.trim() : undefined,
          exercises,
        };
      });
  }

  if (obj.nutrition && typeof obj.nutrition === 'object') {
    const nut = obj.nutrition as Record<string, unknown>;
    if (nut.proteinTargetGrams && typeof nut.proteinTargetGrams === 'object') {
      const pt = nut.proteinTargetGrams as Record<string, unknown>;
      if (typeof pt.min === 'number' && typeof pt.max === 'number') {
        plan.nutrition.proteinTargetGrams = { min: pt.min, max: pt.max };
      }
    }
    if (typeof nut.calorieTarget === 'number') plan.nutrition.calorieTarget = nut.calorieTarget;
    else if (nut.calorieTarget === null) plan.nutrition.calorieTarget = null;
    if (typeof nut.noAggressiveDeficit === 'boolean')
      plan.nutrition.noAggressiveDeficit = nut.noAggressiveDeficit;
    if (Array.isArray(nut.goals)) {
      plan.nutrition.goals = nut.goals.filter((x): x is string => typeof x === 'string');
    }
    if (Array.isArray(nut.mealGuidance)) {
      plan.nutrition.mealGuidance = nut.mealGuidance.filter(
        (x): x is string => typeof x === 'string'
      );
    }
  }

  if (obj.recovery && typeof obj.recovery === 'object') {
    const rec = obj.recovery as Record<string, unknown>;
    if (rec.sleepHoursTarget && typeof rec.sleepHoursTarget === 'object') {
      const st = rec.sleepHoursTarget as Record<string, unknown>;
      if (typeof st.min === 'number' && typeof st.max === 'number') {
        plan.recovery.sleepHoursTarget = { min: st.min, max: st.max };
      }
    }
    if (typeof rec.hydrationLitersTarget === 'number') {
      plan.recovery.hydrationLitersTarget = rec.hydrationLitersTarget;
    }
    if (Array.isArray(rec.mobilityActivities)) {
      plan.recovery.mobilityActivities = rec.mobilityActivities.filter(
        (x): x is string => typeof x === 'string'
      );
    }
    if (typeof rec.checkInNotes === 'string') plan.recovery.checkInNotes = rec.checkInNotes;
  }

  if (obj.progress && typeof obj.progress === 'object') {
    const pr = obj.progress as Record<string, unknown>;
    if (typeof pr.assessmentFrequencyDays === 'number') {
      plan.progress.assessmentFrequencyDays = pr.assessmentFrequencyDays;
    }
    if (Array.isArray(pr.startingBenchmarks)) {
      plan.progress.startingBenchmarks = pr.startingBenchmarks.filter(
        (x): x is string => typeof x === 'string'
      );
    }
    if (Array.isArray(pr.milestones)) {
      plan.progress.milestones = pr.milestones.filter((x): x is string => typeof x === 'string');
    }
    if (Array.isArray(pr.performanceGoals)) {
      plan.progress.performanceGoals = pr.performanceGoals.filter(
        (x): x is string => typeof x === 'string'
      );
    }
  }

  return { plan, errors };
}

function parseMonthDayRange(
  text: string,
  defaultYear: number
): { startDate: string; endDate: string } | null {
  // Pattern 1: "January 1–March 31, 2027" or "January 29–February 25"
  const twoMonth =
    /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+(\d{1,2})\s*(?:–|—|-|to)\s*(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+(\d{1,2})(?:,?\s*(\d{4}))?/i.exec(
      text
    );
  if (twoMonth) {
    const m1 = MONTH_MAP[twoMonth[1].toLowerCase()];
    const d1 = Number(twoMonth[2]);
    const m2 = MONTH_MAP[twoMonth[3].toLowerCase()];
    const d2 = Number(twoMonth[4]);
    const y2 = twoMonth[5] ? Number(twoMonth[5]) : defaultYear;
    const y1 = m1 > m2 ? y2 - 1 : y2;
    const startDate = toIsoDate(y1, m1, d1);
    const endDate = toIsoDate(y2, m2, d2);
    if (startDate && endDate) return { startDate, endDate };
  }

  // Pattern 2: "January 1–28, 2027" or "March 26–31"
  const sameMonth =
    /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+(\d{1,2})\s*(?:–|—|-|to)\s*(\d{1,2})(?:,?\s*(\d{4}))?/i.exec(
      text
    );
  if (sameMonth) {
    const m1 = MONTH_MAP[sameMonth[1].toLowerCase()];
    const d1 = Number(sameMonth[2]);
    const d2 = Number(sameMonth[3]);
    const y = sameMonth[4] ? Number(sameMonth[4]) : defaultYear;
    const startDate = toIsoDate(y, m1, d1);
    const endDate = toIsoDate(y, m1, d2);
    if (startDate && endDate) return { startDate, endDate };
  }

  // Pattern 3: ISO range "2027-01-01 to 2027-03-31"
  const isoRange = /(\d{4}-\d{2}-\d{2})\s*(?:–|—|-|to)\s*(\d{4}-\d{2}-\d{2})/i.exec(text);
  if (isoRange && isValidIsoDate(isoRange[1]) && isValidIsoDate(isoRange[2])) {
    return { startDate: isoRange[1], endDate: isoRange[2] };
  }

  return null;
}

function parseSingleNaturalDate(text: string, defaultYear: number): string | null {
  const iso = /(\d{4}-\d{2}-\d{2})/.exec(text);
  if (iso && isValidIsoDate(iso[1])) return iso[1];

  const mdy =
    /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+(\d{1,2})(?:,?\s*(\d{4}))?/i.exec(
      text
    );
  if (mdy) {
    const m = MONTH_MAP[mdy[1].toLowerCase()];
    const d = Number(mdy[2]);
    const y = mdy[3] ? Number(mdy[3]) : defaultYear;
    return toIsoDate(y, m, d);
  }
  return null;
}

function parseNaturalLanguagePlan(
  rawText: string,
  catalog: Exercise[]
): CalisthenicsPlanSchemaV1 {
  const plan = createEmptyPlan();
  const text = rawText.replace(/\r\n/g, '\n');
  const lines = text.split('\n');

  // 1. Challenge Name
  const challengeLine = lines.find((l) => /^\s*(?:challenge(?:\s+name)?|title)\s*:/i.test(l));
  if (challengeLine) {
    const extracted = challengeLine.replace(/^\s*(?:challenge(?:\s+name)?|title)\s*:\s*/i, '').trim();
    if (extracted) plan.challenge.name = extracted;
  } else {
    const heading = lines.find((l) => /^#\s+.+/.test(l));
    if (heading) {
      plan.challenge.name = heading.replace(/^#+\s*/, '').trim();
    }
  }

  // 2. Dates, Duration, Timezone
  const yearMatch = /\b(20\d{2})\b/.exec(text);
  const inferredYear = yearMatch ? Number(yearMatch[1]) : new Date().getFullYear();

  const dateRange = parseMonthDayRange(text, inferredYear);
  if (dateRange) {
    plan.challenge.startDate = dateRange.startDate;
    plan.challenge.endDate = dateRange.endDate;
  } else {
    const startLine = /(?:start(?:ing)?(?:\s+date)?|begins?)\s*:?\s*([^\n.;]+)/i.exec(text);
    if (startLine) {
      const parsedStart = parseSingleNaturalDate(startLine[1], inferredYear);
      if (parsedStart) plan.challenge.startDate = parsedStart;
    }
  }

  const durMatch = /\b(\d{1,3})\s*(?:-|\s)?(?:calendar\s+)?days?\b/i.exec(text);
  if (durMatch) {
    plan.challenge.durationDays = Number(durMatch[1]);
  }
  if (plan.challenge.startDate && plan.challenge.endDate && !plan.challenge.durationDays) {
    plan.challenge.durationDays = diffDays(plan.challenge.startDate, plan.challenge.endDate) + 1;
  } else if (
    plan.challenge.startDate &&
    plan.challenge.durationDays > 0 &&
    !plan.challenge.endDate
  ) {
    plan.challenge.endDate = addDays(plan.challenge.startDate, plan.challenge.durationDays - 1);
  }

  const tzMatch = /(?:timezone|time\s+zone)\s*:?\s*([A-Za-z_]+\/[A-Za-z_]+)/i.exec(text);
  if (tzMatch) {
    plan.challenge.timezone = tzMatch[1];
  } else if (/Asia\/Manila/i.test(text)) {
    plan.challenge.timezone = 'Asia/Manila';
  }

  // 3. Profile
  const ageMatch = /\bage\s*:?\s*(\d{1,2})\b/i.exec(text);
  if (ageMatch) plan.profile.age = Number(ageMatch[1]);

  const heightMatch = /\bheight\s*:?\s*(\d{2,3})\s*cm\b/i.exec(text);
  if (heightMatch) plan.profile.heightCm = Number(heightMatch[1]);

  const weightMatch = /\bweight\s*:?\s*(\d{2,3}(?:\.\d+)?)\s*kg\b/i.exec(text);
  if (weightMatch) plan.profile.weightKg = Number(weightMatch[1]);

  const expMatch =
    /(?:fitness\s+level|experience(?:\s+level)?|level)\s*:?\s*(beginner|intermediate|advanced)/i.exec(
      text
    ) || /\b(beginner|intermediate|advanced)\s+calisthenics\b/i.exec(text);
  if (expMatch) {
    plan.profile.experience = normalizeExperience(expMatch[1]);
  }

  const locMatch = /(?:training\s+location|location)\s*:?\s*([^\n.,;]+)/i.exec(text);
  if (locMatch) {
    plan.profile.trainingLocation = locMatch[1].trim();
  } else if (/\btrain(?:ing)?\s+at\s+home\b/i.test(text)) {
    plan.profile.trainingLocation = 'Home';
  }

  const goalMatch = /^\s*(?:-\s*)?(?:primary\s+)?(?:fitness\s+)?goal\s*:\s*(.+)$/im.exec(text);
  if (goalMatch) {
    plan.profile.goal = goalMatch[1].trim();
  } else if (/athletic physique/i.test(text)) {
    plan.profile.goal = 'Overall fitness and athletic physique';
  }

  // Equipment
  const eqLine = /^\s*(?:-\s*)?(?:available\s+)?equipment\s*:\s*(.+)$/im.exec(text);
  if (eqLine) {
    const val = eqLine[1].toLowerCase();
    if (/\b(none|no equipment|bodyweight only)\b/.test(val)) {
      plan.profile.equipment = [];
    } else {
      const items: EquipmentItem[] = [];
      if (/pull[- ]?up bar/.test(val)) items.push('pull_up_bar');
      if (/rings?/.test(val)) items.push('gymnastic_rings');
      if (/band/.test(val)) items.push('resistance_bands');
      if (/parallette/.test(val)) items.push('parallettes');
      if (/dip/.test(val)) items.push('dip_station');
      if (/jump rope/.test(val)) items.push('jump_rope');
      plan.profile.equipment = items;
    }
  } else if (/\b(no equipment|without equipment|equipment[- ]free)\b/i.test(text)) {
    plan.profile.equipment = [];
  }

  // Limitations
  const limLine = /^\s*(?:-\s*)?(?:reported\s+)?(?:physical\s+)?limitations?\s*:\s*(.+)$/im.exec(
    text
  );
  if (limLine) {
    const v = limLine[1].trim();
    if (/^none\b/i.test(v)) {
      plan.profile.limitations = [];
    } else {
      plan.profile.limitations = v
        .split(/[,;]/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }

  // Push-up & pull-up baselines
  const pushupMatch = /push[- ]?ups?\s*:?\s*(\d+)\s*(?:–|—|-|to)\s*(\d+)/i.exec(text);
  if (pushupMatch) {
    plan.profile.pushupBaseline = {
      minimum: Number(pushupMatch[1]),
      maximum: Number(pushupMatch[2]),
    };
  }
  const pullupMatch = /(?:previous\s+)?pull[- ]?ups?\s*:?\s*(\d+)\s*(?:–|—|-|to)\s*(\d+)/i.exec(
    text
  );
  if (pullupMatch) {
    const noBar = /pull[- ]?up bar access\s*:?\s*(?:none|no|false)/i.test(text);
    plan.profile.pullupBaseline = {
      reportedMinimum: Number(pullupMatch[1]),
      reportedMaximum: Number(pullupMatch[2]),
      currentEquipmentAccess: !noBar && Boolean(plan.profile.equipment?.includes('pull_up_bar')),
    };
  }

  // 4. Phases (detect ### Phase N — ... or ### Final Assessment blocks)
  const phaseHeaderRegex = /^#{2,4}\s+((?:Phase\s+\d+|Final\s+Assessment)[^\n]*)$/gim;
  const phaseMatches: { title: string; index: number; endOfHeader: number }[] = [];
  let pm: RegExpExecArray | null;
  while ((pm = phaseHeaderRegex.exec(text)) !== null) {
    phaseMatches.push({
      title: pm[1].trim(),
      index: pm.index,
      endOfHeader: pm.index + pm[0].length,
    });
  }
  const baseYear = plan.challenge.startDate
    ? Number(plan.challenge.startDate.slice(0, 4))
    : inferredYear;

  for (let i = 0; i < phaseMatches.length; i++) {
    const cur = phaseMatches[i];
    const nextIdx =
      i + 1 < phaseMatches.length
        ? phaseMatches[i + 1].index
        : text.indexOf('\n\nWeekly Schedule', cur.endOfHeader) !== -1
          ? text.indexOf('\n\nWeekly Schedule', cur.endOfHeader)
          : Math.min(text.length, cur.endOfHeader + 400);
    const block = text.slice(cur.endOfHeader, nextIdx);
    const range = parseMonthDayRange(block, baseYear);
    const daysMatch = /days?\s*(\d+)\s*(?:–|—|-|to)\s*(\d+)/i.exec(block);
    const goalLine = /goal\s*:\s*([^\n]+)/i.exec(block);

    const startDate = range?.startDate ?? '';
    const endDate = range?.endDate ?? '';
    const dayStart = daysMatch
      ? Number(daysMatch[1])
      : startDate && plan.challenge.startDate
        ? diffDays(plan.challenge.startDate, startDate) + 1
        : 0;
    const dayEnd = daysMatch
      ? Number(daysMatch[2])
      : endDate && plan.challenge.startDate
        ? diffDays(plan.challenge.startDate, endDate) + 1
        : 0;

    const shortName = cur.title.replace(/^Phase\s*\d+\s*[—:-]\s*/i, '').trim() || cur.title;
    plan.phases.push({
      id: `phase-${i + 1}`,
      order: i + 1,
      name: cur.title,
      shortName,
      startDate,
      endDate,
      dayStart,
      dayEnd,
      goal: goalLine ? goalLine[1].trim() : '',
      objectives: [],
      milestones: [],
      isAssessment: /assessment/i.test(cur.title),
    });
  }

  // 5. Weekly Schedule
  const strengthDays = new Set<number>();
  const cardioDays = new Set<number>();
  const recoveryDays = new Set<number>();
  const restDays = new Set<number>();

  for (const line of lines) {
    const dayAssign =
      /^\s*(?:-\s*)?(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\s*(?:—|–|-|:)\s*(.+)$/i.exec(
        line
      );
    if (dayAssign) {
      const idx = DAY_NAME_TO_INDEX[dayAssign[1].toLowerCase()];
      const role = dayAssign[2].toLowerCase();
      if (/strength|workout|full body|upper|lower/.test(role)) strengthDays.add(idx);
      else if (/cardio|walk|run|jog|conditioning/.test(role)) cardioDays.add(idx);
      else if (/recovery|mobility|stretch/.test(role)) recoveryDays.add(idx);
      else if (/rest|off/.test(role)) restDays.add(idx);
    }
  }

  // Inline "Train Monday, Wednesday and Friday"
  if (strengthDays.size === 0) {
    const trainInline =
      /\btrain(?:ing)?\s+(?:on\s+)?((?:(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tue|Wed|Thu|Fri|Sat|Sun)(?:,\s*|\s+and\s+|\s*\/\s*)?)+)/i.exec(
        text
      );
    if (trainInline) {
      const found =
        trainInline[1].match(
          /\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/gi
        ) ?? [];
      for (const d of found) {
        const idx = DAY_NAME_TO_INDEX[d.toLowerCase()];
        if (idx !== undefined) strengthDays.add(idx);
      }
    }
  }

  plan.schedule.strengthDays = Array.from(strengthDays).sort((a, b) => a - b);
  plan.schedule.cardioDays = Array.from(cardioDays).sort((a, b) => a - b);
  plan.schedule.recoveryDays = Array.from(recoveryDays).sort((a, b) => a - b);
  plan.schedule.restDays = Array.from(restDays).sort((a, b) => a - b);

  // Special onboarding dates (e.g. Jan 1 Workout A, Jan 2 walking, Jan 3 rest, Jan 4 normal sequence)
  const specialDates: PlanSpecialDate[] = [];
  const normalSeqMatch =
    /(?:normal|regular)\s+(?:alternating\s+)?(?:weekly\s+)?sequence\s+on\s+([A-Za-z]+\s+\d{1,2}(?:,?\s*\d{4})?|\d{4}-\d{2}-\d{2})/i.exec(
      text
    );
  if (normalSeqMatch) {
    const normalDate = parseSingleNaturalDate(normalSeqMatch[1], baseYear);
    if (normalDate) plan.schedule.normalSequenceStartDate = normalDate;
  }

  const jan1WorkoutA =
    /workout\s+a[^.\n]*?(?:on\s+([A-Za-z]+\s+\d{1,2}(?:,?\s*\d{4})?)|on\s+that\s+day)/i.exec(text);
  if (jan1WorkoutA) {
    const d1 = jan1WorkoutA[1]
      ? parseSingleNaturalDate(jan1WorkoutA[1], baseYear)
      : plan.challenge.startDate || null;
    if (d1) {
      specialDates.push({
        date: d1,
        templateKey: 'workout-a',
        label: /baseline/i.test(jan1WorkoutA[0]) ? 'Workout A & Baseline Check-in' : 'Workout A',
      });
    }
  }
  const walkDate =
    /(?:brisk\s+)?walking\s+on\s+([A-Za-z]+\s+\d{1,2}(?:,?\s*\d{4})?)/i.exec(text);
  if (walkDate) {
    const d2 = parseSingleNaturalDate(walkDate[1], baseYear);
    if (d2) {
      specialDates.push({
        date: d2,
        templateKey: 'cardio-walk',
        label: 'Brisk Walking',
      });
    }
  }
  const restDate = /\brest\s+on\s+([A-Za-z]+\s+\d{1,2}(?:,?\s*\d{4})?)/i.exec(text);
  if (restDate) {
    const d3 = parseSingleNaturalDate(restDate[1], baseYear);
    if (d3) {
      specialDates.push({
        date: d3,
        templateKey: 'rest',
        label: 'Rest Day',
      });
    }
  }
  plan.schedule.specialDates = specialDates;

  // 6. Workouts (## Workout A — Full Body, etc.)
  const workoutHeaderRegex = /^#{2,4}\s+(Workout\s+[A-Z0-9][^\n]*)$/gim;
  const workoutHeaders: { title: string; index: number; endOfHeader: number }[] = [];
  let wm: RegExpExecArray | null;
  while ((wm = workoutHeaderRegex.exec(text)) !== null) {
    workoutHeaders.push({
      title: wm[1].trim(),
      index: wm.index,
      endOfHeader: wm.index + wm[0].length,
    });
  }

  for (let i = 0; i < workoutHeaders.length; i++) {
    const cur = workoutHeaders[i];
    let endIdx = i + 1 < workoutHeaders.length ? workoutHeaders[i + 1].index : text.length;
    // Stop at next top-level section like "Nutrition:" or "# "
    const stopMatch = /\n(?:Nutrition|Recovery|Progress|Schedule)\s*:/i.exec(
      text.slice(cur.endOfHeader, endIdx)
    );
    if (stopMatch) {
      endIdx = cur.endOfHeader + stopMatch.index;
    }
    const block = text.slice(cur.endOfHeader, endIdx);
    const exercises = parseExercisesFromBlock(block, catalog);

    const shortKeyMatch = /^Workout\s+([A-Z0-9]+)/i.exec(cur.title);
    const key = shortKeyMatch
      ? `workout-${shortKeyMatch[1].toLowerCase()}`
      : slugify(cur.title);
    const subtitleParts = cur.title.split(/[—–-]/);
    const subtitle = subtitleParts.length > 1 ? subtitleParts.slice(1).join(' — ').trim() : 'Strength Session';

    plan.workouts.push({
      key,
      name: cur.title,
      subtitle,
      type: 'strength',
      estimatedDurationMin: Math.max(20, exercises.length * 5),
      description: `${cur.title} (${exercises.length} exercises)`,
      exercises,
    });
  }

  if (plan.workouts.length > 0) {
    plan.schedule.rotationOrder = plan.workouts
      .filter((w) => w.type === 'strength')
      .map((w) => w.key);
  }

  // 7. Nutrition
  const proteinMatch =
    /(\d{2,3})\s*(?:–|—|-|to)\s*(\d{2,3})\s*(?:g|grams?)\s*(?:of\s+)?protein|protein(?:\s+target)?\s*:?\s*(\d{2,3})\s*(?:–|—|-|to)\s*(\d{2,3})\s*(?:g|grams?)/i.exec(
      text
    );
  if (proteinMatch) {
    const min = Number(proteinMatch[1] ?? proteinMatch[3]);
    const max = Number(proteinMatch[2] ?? proteinMatch[4]);
    plan.nutrition.proteinTargetGrams = { min, max };
  }
  if (/no\s+aggressive\s+calorie\s+deficit/i.test(text)) {
    plan.nutrition.noAggressiveDeficit = true;
    plan.nutrition.goals = [...(plan.nutrition.goals ?? []), 'No aggressive calorie deficit'];
  }
  const calMatch = /calorie\s+target\s*:?\s*(\d{3,4})\s*(?:kcal|cal)/i.exec(text);
  if (calMatch) {
    plan.nutrition.calorieTarget = Number(calMatch[1]);
  }

  // 8. Recovery
  const sleepMatch = /sleep(?:\s+target)?\s*:?\s*(\d(?:\.\d)?)\s*(?:–|—|-|to)\s*(\d(?:\.\d)?)\s*(?:h|hrs?|hours?)/i.exec(
    text
  );
  if (sleepMatch) {
    plan.recovery.sleepHoursTarget = {
      min: Number(sleepMatch[1]),
      max: Number(sleepMatch[2]),
    };
  }
  const waterMatch =
    /(?:hydration|water)(?:\s+target)?\s*:?\s*(\d(?:\.\d+)?)\s*(?:l|liters?|litres?)/i.exec(text);
  if (waterMatch) {
    plan.recovery.hydrationLitersTarget = Number(waterMatch[1]);
  }
  if (/mobility\s+flow/i.test(text)) {
    plan.recovery.mobilityActivities = ['Mobility flow (10–15 min)'];
  }

  // 9. Progress
  const freqMatch = /every\s+(\d{1,2})\s+days/i.exec(text);
  if (freqMatch) {
    plan.progress.assessmentFrequencyDays = Number(freqMatch[1]);
  }
  if (plan.profile.pushupBaseline) {
    plan.progress.startingBenchmarks = [
      `Push-ups: ${plan.profile.pushupBaseline.minimum}–${plan.profile.pushupBaseline.maximum} clean reps`,
    ];
  }
  const finalPhase = plan.phases.find((p) => p.isAssessment);
  if (finalPhase) {
    plan.progress.milestones = [`${finalPhase.name} (${finalPhase.startDate} to ${finalPhase.endDate})`];
  }

  return plan;
}

function parseExercisesFromBlock(
  block: string,
  catalog: Exercise[]
): PlanWorkoutExerciseConfig[] {
  const results: PlanWorkoutExerciseConfig[] = [];
  const blockLines = block.split('\n');

  for (let i = 0; i < blockLines.length; i++) {
    const line = blockLines[i].trim();
    const itemMatch = /^(?:\d+\.|-|\*)\s+(.+)$/.exec(line);
    if (!itemMatch) continue;

    let body = itemMatch[1].trim();
    // Look ahead one line if prescription is on the next indented line
    const nextLine = blockLines[i + 1]?.trim() ?? '';
    if (nextLine && !/^(?:\d+\.|-|\*|#)/.test(nextLine) && /\d+\s*sets?/i.test(nextLine)) {
      body = `${body} — ${nextLine}`;
      i++;
    }

    const setsMatch = /(\d+)(?:\s*(?:–|—|-|to)\s*(\d+))?\s*sets?/i.exec(body);
    if (!setsMatch) continue;

    const setsMin = Number(setsMatch[1]);
    const setsMax = setsMatch[2] ? Number(setsMatch[2]) : setsMin;

    // Extract name before dash or before sets
    const beforeSets = body.slice(0, setsMatch.index).replace(/[—–:,-]+\s*$/, '').trim();
    const afterSets = body.slice(setsMatch.index + setsMatch[0].length);

    const targetMatch =
      /(\d+)(?:\s*(?:–|—|-|to)\s*(\d+))?\s*(seconds?|secs?|s|minutes?|mins?|reps?)?(?:\s*(per\s+side|per\s+leg|per\s+arm|per\s+position|\/side|each))?/i.exec(
        afterSets
      );
    const targetMin = targetMatch ? Number(targetMatch[1]) : 10;
    const targetMax = targetMatch?.[2] ? Number(targetMatch[2]) : targetMin;
    const unitRaw = (targetMatch?.[3] ?? '').toLowerCase();
    const sideRaw = (targetMatch?.[4] ?? '').toLowerCase();
    const isPerSide = /per\s+(?:side|leg|arm)|\/side|each/.test(sideRaw);

    let trackingType: TrackingType = 'reps';
    if (unitRaw.startsWith('min')) {
      trackingType = 'minutes';
    } else if (unitRaw.startsWith('sec') || unitRaw === 's') {
      trackingType = isPerSide ? 'seconds_per_side' : 'seconds';
    } else if (isPerSide) {
      trackingType = 'reps_per_side';
    }

    const matched = matchExerciseFromCatalog(beforeSets, undefined, catalog);
    results.push({
      exerciseId: matched?.id,
      name: matched?.name ?? beforeSets,
      category: matched?.category,
      setsMin,
      setsMax,
      targetMin,
      targetMax,
      trackingType,
      restSeconds: trackingType === 'minutes' ? 0 : 75,
      notes: /per\s+position/i.test(afterSets) ? 'Per position (Y, T, W)' : undefined,
      equipmentRequired: matched?.equipmentRequired,
    });
  }

  return results;
}

function mergeHybridPlans(
  jsonPlan: CalisthenicsPlanSchemaV1,
  nlPlan: CalisthenicsPlanSchemaV1
): CalisthenicsPlanSchemaV1 {
  return {
    ...jsonPlan,
    challenge: {
      name: jsonPlan.challenge.name || nlPlan.challenge.name,
      startDate: jsonPlan.challenge.startDate || nlPlan.challenge.startDate,
      endDate: jsonPlan.challenge.endDate || nlPlan.challenge.endDate,
      durationDays: jsonPlan.challenge.durationDays || nlPlan.challenge.durationDays,
      timezone: jsonPlan.challenge.timezone || nlPlan.challenge.timezone,
      objectives:
        jsonPlan.challenge.objectives.length > 0
          ? jsonPlan.challenge.objectives
          : nlPlan.challenge.objectives,
    },
    profile: {
      ...nlPlan.profile,
      ...jsonPlan.profile,
    },
    phases: jsonPlan.phases.length > 0 ? jsonPlan.phases : nlPlan.phases,
    schedule:
      jsonPlan.schedule.strengthDays.length > 0 ? jsonPlan.schedule : nlPlan.schedule,
    workouts: jsonPlan.workouts.length > 0 ? jsonPlan.workouts : nlPlan.workouts,
    nutrition: {
      proteinTargetGrams:
        jsonPlan.nutrition.proteinTargetGrams ?? nlPlan.nutrition.proteinTargetGrams,
      calorieTarget:
        jsonPlan.nutrition.calorieTarget !== undefined
          ? jsonPlan.nutrition.calorieTarget
          : nlPlan.nutrition.calorieTarget,
      noAggressiveDeficit:
        jsonPlan.nutrition.noAggressiveDeficit ?? nlPlan.nutrition.noAggressiveDeficit,
      goals:
        jsonPlan.nutrition.goals && jsonPlan.nutrition.goals.length > 0
          ? jsonPlan.nutrition.goals
          : nlPlan.nutrition.goals,
      mealGuidance:
        jsonPlan.nutrition.mealGuidance && jsonPlan.nutrition.mealGuidance.length > 0
          ? jsonPlan.nutrition.mealGuidance
          : nlPlan.nutrition.mealGuidance,
    },
    recovery: {
      sleepHoursTarget: jsonPlan.recovery.sleepHoursTarget ?? nlPlan.recovery.sleepHoursTarget,
      hydrationLitersTarget:
        jsonPlan.recovery.hydrationLitersTarget ?? nlPlan.recovery.hydrationLitersTarget,
      mobilityActivities:
        jsonPlan.recovery.mobilityActivities && jsonPlan.recovery.mobilityActivities.length > 0
          ? jsonPlan.recovery.mobilityActivities
          : nlPlan.recovery.mobilityActivities,
      checkInNotes: jsonPlan.recovery.checkInNotes ?? nlPlan.recovery.checkInNotes,
    },
    progress: {
      assessmentFrequencyDays:
        jsonPlan.progress.assessmentFrequencyDays ?? nlPlan.progress.assessmentFrequencyDays,
      startingBenchmarks:
        jsonPlan.progress.startingBenchmarks && jsonPlan.progress.startingBenchmarks.length > 0
          ? jsonPlan.progress.startingBenchmarks
          : nlPlan.progress.startingBenchmarks,
      milestones:
        jsonPlan.progress.milestones && jsonPlan.progress.milestones.length > 0
          ? jsonPlan.progress.milestones
          : nlPlan.progress.milestones,
      performanceGoals:
        jsonPlan.progress.performanceGoals && jsonPlan.progress.performanceGoals.length > 0
          ? jsonPlan.progress.performanceGoals
          : nlPlan.progress.performanceGoals,
    },
  };
}

export function computePlanFingerprint(plan: CalisthenicsPlanSchemaV1): string {
  const canonical = JSON.stringify({
    name: plan.challenge.name.trim().toLowerCase(),
    startDate: plan.challenge.startDate,
    endDate: plan.challenge.endDate,
    timezone: plan.challenge.timezone,
    phases: plan.phases.map((p) => [p.name, p.startDate, p.endDate]),
    schedule: {
      s: plan.schedule.strengthDays,
      c: plan.schedule.cardioDays,
      r: plan.schedule.recoveryDays,
      x: plan.schedule.restDays,
      rot: plan.schedule.rotationOrder,
      sp: plan.schedule.specialDates,
    },
    workouts: plan.workouts.map((w) => [
      w.key,
      w.name,
      w.exercises.map((e) => [e.exerciseId ?? e.name, e.setsMin, e.setsMax, e.targetMin, e.targetMax]),
    ]),
    protein: plan.nutrition.proteinTargetGrams,
  });

  // Deterministic FNV-1a 32-bit hash (fast, browser-safe, zero crypto async needed)
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `plan-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function validatePlanConfig(
  plan: CalisthenicsPlanSchemaV1,
  existingCustomExercises: Exercise[] = [],
  sourceFormatLabel: PlanSourceFormat = 'natural_language'
): PlanValidationResult {
  const catalog = [...EXERCISES, ...existingCustomExercises];
  const errors: string[] = [];
  const warnings: string[] = [];
  const unresolvedFields: string[] = [];

  // 1. Challenge Dates & Name
  if (!plan.challenge.name.trim()) {
    unresolvedFields.push('challenge.name');
    warnings.push('Challenge name was not detected — you can add one in the preview.');
  }
  let datesStatus: PlanDiagnosticStatus = 'parsed';
  let datesDetail = '';
  if (!plan.challenge.startDate || !isValidIsoDate(plan.challenge.startDate)) {
    errors.push('Missing or invalid challenge start date (expected YYYY-MM-DD).');
    unresolvedFields.push('challenge.startDate');
    datesStatus = 'error';
    datesDetail = 'Missing valid start date.';
  } else if (!plan.challenge.endDate || !isValidIsoDate(plan.challenge.endDate)) {
    errors.push('Missing or invalid challenge end date (expected YYYY-MM-DD).');
    unresolvedFields.push('challenge.endDate');
    datesStatus = 'error';
    datesDetail = 'Missing valid end date.';
  } else {
    const span = diffDays(plan.challenge.startDate, plan.challenge.endDate) + 1;
    if (span <= 0) {
      errors.push(
        `Invalid date range: end date (${plan.challenge.endDate}) is before start date (${plan.challenge.startDate}).`
      );
      datesStatus = 'error';
      datesDetail = 'End date precedes start date.';
    } else {
      datesDetail = `${plan.challenge.startDate} → ${plan.challenge.endDate} (${span} days · ${plan.challenge.timezone || 'local'})`;
    }
  }

  // 2. Profile
  const profileKeys = Object.entries(plan.profile).filter(([, v]) => v !== undefined);
  let profileStatus: PlanDiagnosticStatus = profileKeys.length > 0 ? 'parsed' : 'unresolved';
  if (profileKeys.length === 0) {
    unresolvedFields.push('profile');
  }
  if (plan.profile.age !== undefined && (plan.profile.age < 13 || plan.profile.age > 100)) {
    errors.push(`Invalid age (${plan.profile.age}). Must be between 13 and 100.`);
    profileStatus = 'error';
  }
  if (
    plan.profile.heightCm !== undefined &&
    (plan.profile.heightCm < 100 || plan.profile.heightCm > 250)
  ) {
    errors.push(`Invalid height (${plan.profile.heightCm} cm). Must be between 100 and 250 cm.`);
    profileStatus = 'error';
  }
  if (
    plan.profile.weightKg !== undefined &&
    (plan.profile.weightKg < 30 || plan.profile.weightKg > 250)
  ) {
    errors.push(`Invalid weight (${plan.profile.weightKg} kg). Must be between 30 and 250 kg.`);
    profileStatus = 'error';
  }

  // 3. Phases
  let phasesStatus: PlanDiagnosticStatus = plan.phases.length > 0 ? 'parsed' : 'unresolved';
  let phasesDetail =
    plan.phases.length > 0
      ? `${plan.phases.length} phase${plan.phases.length === 1 ? '' : 's'} detected`
      : 'No explicit training phases detected.';
  if (plan.phases.length === 0) {
    unresolvedFields.push('phases');
  } else {
    const sorted = [...plan.phases].sort((a, b) => a.startDate.localeCompare(b.startDate));
    for (let i = 0; i < sorted.length; i++) {
      const p = sorted[i];
      if (p.startDate && p.endDate) {
        if (!isValidIsoDate(p.startDate) || !isValidIsoDate(p.endDate)) {
          errors.push(`Phase "${p.name}" has an invalid date format.`);
          phasesStatus = 'error';
        } else if (diffDays(p.startDate, p.endDate) < 0) {
          errors.push(`Phase "${p.name}" ends before it starts (${p.startDate} → ${p.endDate}).`);
          phasesStatus = 'error';
        } else if (i > 0 && sorted[i - 1].endDate && p.startDate <= sorted[i - 1].endDate) {
          errors.push(
            `Conflicting phase dates: "${p.name}" (${p.startDate}) overlaps with "${sorted[i - 1].name}" (ends ${sorted[i - 1].endDate}).`
          );
          phasesStatus = 'error';
          phasesDetail = 'Overlapping phase dates detected.';
        }
      }
    }
  }

  // 4. Workouts & Exercise Matching + Equipment Safety
  let matchedExerciseCount = 0;
  const newExerciseNames: string[] = [];
  let workoutsStatus: PlanDiagnosticStatus = plan.workouts.length > 0 ? 'parsed' : 'unresolved';
  const availableEq = new Set<EquipmentItem>(plan.profile.equipment ?? []);

  if (plan.workouts.length === 0) {
    unresolvedFields.push('workouts');
  } else {
    for (const w of plan.workouts) {
      if (w.exercises.length === 0) {
        errors.push(`Workout "${w.name}" has no exercises.`);
        workoutsStatus = 'error';
        continue;
      }
      for (const ex of w.exercises) {
        if (!ex.name.trim()) {
          errors.push(`Workout "${w.name}" contains an unnamed exercise.`);
          workoutsStatus = 'error';
          continue;
        }
        if (ex.setsMin <= 0 || ex.setsMax < ex.setsMin || ex.targetMin <= 0 || ex.targetMax < ex.targetMin) {
          errors.push(
            `Invalid exercise prescription for "${ex.name}" in "${w.name}" (${ex.setsMin}–${ex.setsMax} sets × ${ex.targetMin}–${ex.targetMax}).`
          );
          workoutsStatus = 'error';
        }
        const matched = matchExerciseFromCatalog(ex.name, ex.exerciseId, catalog);
        if (matched) {
          matchedExerciseCount++;
          const missingEq = matched.equipmentRequired.filter((req) => !availableEq.has(req));
          if (missingEq.length > 0 && plan.profile.equipment !== undefined) {
            warnings.push(
              `Equipment warning: "${matched.name}" requires ${missingEq.map((e) => e.replace(/_/g, ' ')).join(', ')}, which is not in your profile equipment.`
            );
            if (workoutsStatus === 'parsed') workoutsStatus = 'needs_review';
          }
        } else {
          if (!newExerciseNames.includes(ex.name)) newExerciseNames.push(ex.name);
          if (/(pull[- ]?up|chin[- ]?up|muscle[- ]?up|ring\s+row|dip\s+bar)/i.test(ex.name) && plan.profile.equipment && plan.profile.equipment.length === 0) {
            warnings.push(
              `Equipment warning: "${ex.name}" appears to require bar/ring equipment while equipment is set to None.`
            );
            if (workoutsStatus === 'parsed') workoutsStatus = 'needs_review';
          }
        }
      }
    }
  }

  // 5. Weekly Schedule
  const totalScheduledDays =
    plan.schedule.strengthDays.length +
    plan.schedule.cardioDays.length +
    plan.schedule.recoveryDays.length +
    plan.schedule.restDays.length;
  let scheduleStatus: PlanDiagnosticStatus =
    plan.schedule.strengthDays.length > 0 ? 'parsed' : 'unresolved';
  if (plan.schedule.strengthDays.length === 0) {
    unresolvedFields.push('schedule.strengthDays');
  }

  // 6. Nutrition & Recovery
  let nutRecStatus: PlanDiagnosticStatus =
    plan.nutrition.proteinTargetGrams || plan.recovery.sleepHoursTarget || plan.recovery.hydrationLitersTarget
      ? 'parsed'
      : 'unresolved';
  if (plan.nutrition.proteinTargetGrams) {
    const { min, max } = plan.nutrition.proteinTargetGrams;
    if (min <= 0 || max < min || max > 400) {
      errors.push(`Invalid protein target (${min}–${max} g/day). Ensure 0 < min <= max <= 400.`);
      nutRecStatus = 'error';
    }
  } else {
    unresolvedFields.push('nutrition.proteinTargetGrams');
  }
  if (plan.nutrition.calorieTarget !== null && plan.nutrition.calorieTarget !== undefined) {
    if (plan.nutrition.calorieTarget < 1000 || plan.nutrition.calorieTarget > 8000) {
      errors.push(`Invalid calorie target (${plan.nutrition.calorieTarget} kcal).`);
      nutRecStatus = 'error';
    }
  }
  if (plan.recovery.sleepHoursTarget) {
    const { min, max } = plan.recovery.sleepHoursTarget;
    if (min < 3 || max > 14 || max < min) {
      errors.push(`Invalid sleep target (${min}–${max} hrs).`);
      nutRecStatus = 'error';
    }
  }

  const diagnostics: PlanParseDiagnostic[] = [
    {
      domain: 'format',
      label: 'Prompt Format',
      status: 'parsed',
      detail:
        sourceFormatLabel === 'json'
          ? 'Embedded calisthenics365-plan v1 JSON'
          : sourceFormatLabel === 'hybrid'
            ? 'Hybrid JSON + natural language'
            : sourceFormatLabel === 'example'
              ? 'Built-in 90-day structured prompt'
              : 'Structured natural language',
    },
    {
      domain: 'profile',
      label: 'Fitness Profile',
      status: profileStatus,
      detail:
        profileKeys.length > 0
          ? `${profileKeys.length} profile field${profileKeys.length === 1 ? '' : 's'} extracted`
          : 'No profile changes specified (keeps current profile)',
    },
    {
      domain: 'dates',
      label: 'Challenge Dates & Timezone',
      status: datesStatus,
      detail: datesDetail,
    },
    {
      domain: 'phases',
      label: 'Training Phases',
      status: phasesStatus,
      detail: phasesDetail,
    },
    {
      domain: 'workouts',
      label: 'Workout Templates & Exercises',
      status: workoutsStatus,
      detail:
        plan.workouts.length > 0
          ? `${plan.workouts.length} template${plan.workouts.length === 1 ? '' : 's'} (${matchedExerciseCount} matched${newExerciseNames.length > 0 ? `, +${newExerciseNames.length} new custom` : ''})`
          : 'No workout templates extracted',
    },
    {
      domain: 'schedule',
      label: 'Weekly Schedule & Exceptions',
      status: scheduleStatus,
      detail:
        plan.schedule.strengthDays.length > 0
          ? `${plan.schedule.strengthDays.length} strength / ${totalScheduledDays} configured days${plan.schedule.specialDates?.length ? ` · ${plan.schedule.specialDates.length} date exception(s)` : ''}`
          : 'No weekly schedule detected',
    },
    {
      domain: 'nutrition_recovery',
      label: 'Nutrition & Recovery Targets',
      status: nutRecStatus,
      detail: plan.nutrition.proteinTargetGrams
        ? `Protein ${plan.nutrition.proteinTargetGrams.min}–${plan.nutrition.proteinTargetGrams.max} g/day${plan.recovery.sleepHoursTarget ? ` · Sleep ${plan.recovery.sleepHoursTarget.min}–${plan.recovery.sleepHoursTarget.max}h` : ''}`
        : 'Optional targets unresolved (keeps existing settings)',
    },
    {
      domain: 'validation',
      label: 'Configuration Validation',
      status: errors.length > 0 ? 'error' : warnings.length > 0 ? 'needs_review' : 'parsed',
      detail:
        errors.length > 0
          ? `${errors.length} blocking issue${errors.length === 1 ? '' : 's'} to resolve`
          : warnings.length > 0
            ? `Ready with ${warnings.length} warning${warnings.length === 1 ? '' : 's'} to review`
            : 'All required fields valid and ready to apply',
    },
  ];

  return {
    diagnostics,
    errors,
    warnings,
    unresolvedFields,
    fingerprint: computePlanFingerprint(plan),
    matchedExerciseCount,
    newExerciseNames,
  };
}

export const deterministicPlanParser: PlanParserAdapter = {
  id: 'local-deterministic-v1',
  parse(rawText: string, existingCustomExercises: Exercise[] = []): PlanParseResult {
    const trimmed = rawText.trim();
    const emptyPlan = createEmptyPlan();

    if (!trimmed) {
      const validation = validatePlanConfig(emptyPlan, existingCustomExercises);
      return {
        ok: false,
        plan: emptyPlan,
        sourceFormat: 'natural_language',
        ...validation,
        errors: ['Prompt is empty. Paste a challenge prompt, ChatGPT plan JSON, or load the built-in 90-day example.'],
      };
    }

    const catalog = [...EXERCISES, ...existingCustomExercises];
    const jsonCandidates = extractJsonCandidates(trimmed);
    let parsedJsonPlan: CalisthenicsPlanSchemaV1 | null = null;
    const jsonErrors: string[] = [];

    for (const candidate of jsonCandidates) {
      const attempt = tryParseJson(candidate.text);
      if (!attempt.ok) {
        jsonErrors.push(`Invalid JSON syntax in plan block: ${attempt.error}`);
        continue;
      }
      if (attempt.value && typeof attempt.value === 'object' && !Array.isArray(attempt.value)) {
        const res = parseJsonPlanObject(attempt.value as Record<string, unknown>, catalog);
        parsedJsonPlan = res.plan;
        jsonErrors.push(...res.errors);
        break;
      }
    }

    if (!parsedJsonPlan && jsonErrors.length > 0) {
      const validation = validatePlanConfig(emptyPlan, existingCustomExercises, 'json');
      return {
        ok: false,
        plan: emptyPlan,
        sourceFormat: 'json',
        ...validation,
        errors: jsonErrors,
      };
    }

    const nlPlan = parseNaturalLanguagePlan(trimmed, catalog);
    let finalPlan: CalisthenicsPlanSchemaV1;
    let sourceFormat: PlanSourceFormat;

    if (parsedJsonPlan) {
      const hasProseOutsideJson =
        trimmed.replace(/```(?:json|JSON)?[\s\S]*?```/g, '').trim().length > 80;
      const nlHasFields = Boolean(nlPlan.challenge.startDate || nlPlan.workouts.length > 0);
      finalPlan = hasProseOutsideJson && nlHasFields ? mergeHybridPlans(parsedJsonPlan, nlPlan) : parsedJsonPlan;
      sourceFormat = hasProseOutsideJson && nlHasFields ? 'hybrid' : 'json';
    } else {
      finalPlan = nlPlan;
      sourceFormat =
        trimmed === OFFICIAL_90_DAY_EXAMPLE_PROMPT.trim() ? 'example' : 'natural_language';
    }

    const validation = validatePlanConfig(finalPlan, existingCustomExercises, sourceFormat);
    const allErrors = [...jsonErrors, ...validation.errors];

    // If literally nothing useful was recognized from raw text, surface a clear unsupported format error
    const recognizedAnything =
      Boolean(finalPlan.challenge.name) ||
      Boolean(finalPlan.challenge.startDate) ||
      finalPlan.phases.length > 0 ||
      finalPlan.workouts.length > 0 ||
      Object.keys(finalPlan.profile).length > 0;
    if (!recognizedAnything && allErrors.length === 0) {
      allErrors.push(
        'Unsupported prompt format: no recognizable challenge dates, workouts, or calisthenics365-plan JSON block found.'
      );
    }

    return {
      ok: allErrors.length === 0,
      plan: finalPlan,
      sourceFormat,
      ...validation,
      errors: allErrors,
    };
  },
};

export function parseFitnessPlanPrompt(
  rawText: string,
  existingCustomExercises: Exercise[] = [],
  adapter: PlanParserAdapter = deterministicPlanParser
): PlanParseResult {
  return adapter.parse(rawText, existingCustomExercises);
}
