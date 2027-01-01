import { db, type CalisthenicsDB } from '../db/database';
import { EXERCISES } from '../data/exercises';
import { getChallengeTrack, PROGRAM_PHASES } from '../data/program';
import type {
  AiPromptPreset,
  BodyMeasurement,
  Exercise,
  ExerciseCategory,
  ExperienceLevel,
  IllustrationKey,
  NutritionLog,
  RecoveryLog,
  SetLog,
  TemplateExercise,
  TrackingType,
  UserProfile,
  WorkoutSession,
  WorkoutTemplate,
} from '../types';
import { getLocalDateString, parseLocalDate } from '../utils/dates';
import {
  calculateBmi,
  calculateProteinTarget,
  calculateReadinessScore,
  calculateTrainingConsistency,
  getExercisePersonalRecord,
  getProgramDayAndWeek,
} from './metrics';

export interface AiPresetMeta {
  id: AiPromptPreset;
  label: string;
  shortDesc: string;
  includesJsonSchema: boolean;
}

export const AI_PROMPT_PRESETS: AiPresetMeta[] = [
  {
    id: 'build_workout',
    label: 'Build Workout',
    shortDesc: 'Tailored session + paste-ready JSON',
    includesJsonSchema: true,
  },
  {
    id: 'review_progress',
    label: 'Review Progress',
    shortDesc: 'Critique 30d stats + JSON workout',
    includesJsonSchema: true,
  },
  {
    id: 'break_plateau',
    label: 'Break Plateau',
    shortDesc: 'Fix stalls & weak links + JSON plan',
    includesJsonSchema: true,
  },
  {
    id: 'meal_plan',
    label: 'Meal & Protein',
    shortDesc: 'Affordable Filipino protein ideas',
    includesJsonSchema: false,
  },
];

export interface ExportPacketInput {
  profile: UserProfile;
  sessions: WorkoutSession[];
  setLogs: SetLog[];
  bodyMeasurements: BodyMeasurement[];
  nutritionLogs: NutritionLog[];
  recoveryLogs: RecoveryLog[];
  customExercises?: Exercise[];
  todayStr?: string;
}

export interface ExportPacketOptions {
  preset: AiPromptPreset;
  includeNutrition: boolean;
  includeRecovery: boolean;
  daysWindow?: number;
  extraUserGoal?: string;
}

export interface WorkoutImportExerciseJson {
  name: string;
  sets: number | string;
  reps: number | string;
  exerciseId?: string;
  category?: ExerciseCategory;
  trackingType?: TrackingType;
  restSeconds?: number;
  notes?: string;
}

export interface WorkoutImportJson {
  workoutName: string;
  subtitle?: string;
  type?: 'strength' | 'cardio' | 'recovery';
  estimatedDurationMin?: number;
  coachNotes?: string;
  exercises: WorkoutImportExerciseJson[];
}

export const NO_IMPORTABLE_WORKOUT_ERROR =
  'No importable workout found. Ask ChatGPT to include the complete JSON workout block from your exported coaching packet.';

export const MANDATORY_JSON_EXPORT_DIRECTIVE =
  'Your response MUST include at least one valid importable workout JSON block using the exact schema below. Place the JSON inside a fenced ```json code block. Do not omit the JSON block even when providing coaching explanations.';

export const MINIMAL_VALID_WORKOUT_EXAMPLE: WorkoutImportJson = {
  workoutName: 'AI Coach — Upper Push & Core Builder',
  subtitle: 'Equipment-free chest, shoulders & hollow core',
  type: 'strength',
  estimatedDurationMin: 30,
  coachNotes: 'Keep ~2 reps in reserve on every set; slow 2s lowering phase.',
  exercises: [
    {
      exerciseId: 'standard-pushups',
      name: 'Standard Push-ups',
      category: 'Chest',
      sets: 3,
      reps: '5-8',
      trackingType: 'reps',
      restSeconds: 90,
      notes: 'Chest 2 cm above floor, crisp lockout.',
    },
    {
      name: 'Scapular Push-ups',
      category: 'Shoulders',
      sets: 2,
      reps: '10-12',
      trackingType: 'reps',
      restSeconds: 60,
      notes: 'Arms locked straight; protract and retract shoulder blades smoothly.',
    },
  ],
};

function getCutoffDate(todayStr: string, daysWindow: number): string {
  const d = parseLocalDate(todayStr);
  d.setDate(d.getDate() - Math.max(1, daysWindow - 1));
  return getLocalDateString(d);
}

/**
 * Builds a compact, privacy-safe Markdown prompt packet for ChatGPT.
 * Never includes email, user IDs, progress photos, or raw DB primary keys.
 */
export function generateChatGptExportPacket(
  input: ExportPacketInput,
  options: ExportPacketOptions
): string {
  const {
    profile,
    sessions,
    setLogs,
    bodyMeasurements,
    nutritionLogs,
    recoveryLogs,
    customExercises = [],
    todayStr = getLocalDateString(),
  } = input;

  const daysWindow = options.daysWindow ?? 30;
  const cutoff = getCutoffDate(todayStr, daysWindow);
  const allExercises = [...EXERCISES, ...customExercises];
  const exerciseNameById = Object.fromEntries(allExercises.map((e) => [e.id, e.name]));

  const bmi = calculateBmi(profile.heightCm, profile.weightKg);
  const proteinTarget = calculateProteinTarget(profile.weightKg, profile.proteinTargetOverride);
  const challengeMonths = profile.challengeDurationMonths ?? 12;
  const track = getChallengeTrack(challengeMonths);
  const { day, week, totalDays } = getProgramDayAndWeek(
    profile.programStartDate,
    todayStr,
    challengeMonths
  );
  const phase =
    PROGRAM_PHASES.find((p) => p.id === profile.currentPhaseId) ?? PROGRAM_PHASES[0];

  const completedAll = sessions.filter((s) => s.status === 'completed');
  const completedAllIds = new Set(completedAll.map((s) => s.id));
  const recentCompleted = completedAll.filter((s) => s.date >= cutoff && s.date <= todayStr);
  const consistency = calculateTrainingConsistency(
    sessions,
    profile.programStartDate,
    todayStr
  );

  // Latest bodyweight from measurements or profile
  const latestWeightLog = bodyMeasurements
    .filter((m) => m.weightKg !== null)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const currentWeightKg = latestWeightLog?.weightKg ?? profile.weightKg;

  // Key PRs from actual logs (never fabricated)
  const keyPrIds = [
    'standard-pushups',
    'bodyweight-squats',
    'pike-pushups',
    'side-planks',
    'dead-bugs',
    'pull-ups',
  ];
  const prLines: string[] = [];
  for (const id of keyPrIds) {
    const pr = getExercisePersonalRecord(id, setLogs, completedAllIds);
    if (pr !== null) {
      const unit = id === 'side-planks' ? 's/side' : id === 'dead-bugs' ? ' reps/side' : ' reps';
      prLines.push(`- ${exerciseNameById[id] ?? id}: ${pr}${unit}`);
    }
  }

  const equipmentLabel =
    profile.availableEquipment.length > 0
      ? profile.availableEquipment.map((e) => e.replace(/_/g, ' ')).join(', ')
      : 'None (100% equipment-free home training; NO pull-up bar)';

  const lines: string[] = [
    `# Calisthenics 365 — Athlete Coaching Packet (Last ${daysWindow} Days)`,
    `Generated: ${todayStr} | Privacy-safe summary (no personal email or photos)`,
    '',
    '## Athlete Profile',
    `- Name: ${profile.name || 'Athlete'} | Age: ${profile.age} | Height: ${profile.heightCm} cm | Weight: ${currentWeightKg} kg (BMI ${bmi.value}, informational only)`,
    `- Experience: ${profile.experience} | Location: ${profile.trainingLocation}`,
    `- Goal: ${profile.goal}`,
    `- Available Equipment: ${equipmentLabel}`,
    `- Limitations: ${profile.reportedLimitations.length > 0 ? profile.reportedLimitations.join(', ') : 'None reported'}`,
    `- Active Track: ${track.title} (Day ${day}/${totalDays}, Week ${week}) · ${phase.name}`,
    `- Current Intensity Mode: ${(profile.intensityLevel ?? 'moderate').toUpperCase()}`,
    `- Baseline Push-ups: ${profile.pushupBaseline.minimum}–${profile.pushupBaseline.maximum} reps`,
    '',
    `## Training Summary (Last ${daysWindow} Days)`,
    `- Workouts Completed (30d): ${recentCompleted.length} (${recentCompleted.filter((s) => s.type === 'strength').length} strength, ${recentCompleted.filter((s) => s.type === 'cardio').length} cardio)`,
    `- Lifetime Completed Workouts: ${consistency.totalWorkouts} | Active Days (Last 7d): ${consistency.currentStreakDays}`,
  ];

  if (recentCompleted.length > 0) {
    lines.push('- Recent Sessions:');
    for (const s of recentCompleted.slice(0, 6)) {
      const mins = Math.max(1, Math.round(s.durationSeconds / 60));
      const diff = s.perceivedDifficulty ? ` · RPE ${s.perceivedDifficulty}/5` : '';
      lines.push(`  - ${s.date}: ${s.templateName} (${mins}m${diff})`);
    }
  } else {
    lines.push('- Recent Sessions: None logged yet (just getting started).');
  }

  lines.push('', '## Recorded Strength PRs');
  if (prLines.length > 0) {
    lines.push(...prLines);
  } else {
    lines.push('- No completed workout set logs recorded yet.');
  }

  if (options.includeNutrition) {
    const recentNutrition = nutritionLogs.filter((n) => n.date >= cutoff && n.date <= todayStr);
    const byDay = new Map<string, number>();
    for (const n of recentNutrition) {
      byDay.set(n.date, (byDay.get(n.date) ?? 0) + n.proteinG);
    }
    const dayTotals = Array.from(byDay.values());
    const avgProtein =
      dayTotals.length > 0
        ? Math.round(dayTotals.reduce((a, b) => a + b, 0) / dayTotals.length)
        : null;
    const topFoods = Array.from(new Set(recentNutrition.map((n) => n.foodName))).slice(0, 8);

    lines.push(
      '',
      `## Nutrition Summary (Last ${daysWindow} Days)`,
      `- Daily Protein Target: ${proteinTarget.min}–${proteinTarget.max} g/day (1.6–2.0 g/kg maintenance-oriented)`,
      `- Calorie Target: ${profile.calorieTarget ? `${profile.calorieTarget} kcal` : 'Maintenance (no aggressive deficit)'}`,
      `- Logged Days: ${dayTotals.length} | Avg Daily Protein: ${avgProtein !== null ? `${avgProtein} g` : 'No meals logged yet'}`,
      topFoods.length > 0 ? `- Recent Foods: ${topFoods.join(', ')}` : '- Recent Foods: None logged yet'
    );
  }

  if (options.includeRecovery) {
    const recentRecovery = recoveryLogs.filter((r) => r.date >= cutoff && r.date <= todayStr);
    if (recentRecovery.length > 0) {
      const avgSleep =
        Math.round(
          (recentRecovery.reduce((s, r) => s + r.sleepHours, 0) / recentRecovery.length) * 10
        ) / 10;
      const avgWater =
        Math.round(
          (recentRecovery.reduce((s, r) => s + r.waterLiters, 0) / recentRecovery.length) * 10
        ) / 10;
      const latest = recentRecovery[0];
      const latestReadiness = calculateReadinessScore(latest);
      const painCount = recentRecovery.filter((r) => r.sharpPainReported).length;

      lines.push(
        '',
        `## Recovery Summary (Last ${daysWindow} Days)`,
        `- Check-ins: ${recentRecovery.length} | Avg Sleep: ${avgSleep}h (goal 7–9h) | Avg Water: ${avgWater}L`,
        `- Latest Readiness: ${latestReadiness.score}/100 (${latestReadiness.label}) · Soreness ${latest.sorenessLevel}/5 · Energy ${latest.energyLevel}/5`,
        painCount > 0
          ? `- Sharp Pain Reported: ${painCount} day(s) — prioritize joint-safe modifications!`
          : '- Sharp Pain Reported: None'
      );
    } else {
      lines.push(
        '',
        `## Recovery Summary (Last ${daysWindow} Days)`,
        '- No recovery check-ins logged yet (sleep target: 7–9h).'
      );
    }
  }

  if (options.extraUserGoal?.trim()) {
    lines.push('', '## Specific Request From Me', options.extraUserGoal.trim());
  }

  lines.push('', '## Coaching Request');
  if (options.preset === 'build_workout') {
    lines.push(
      'Act as my calisthenics coach. Based strictly on my equipment, experience, and recorded performance above, design ONE focused bodyweight workout I can run next. Respect my equipment limits (never prescribe pull-up bar exercises if I have no pull-up bar).'
    );
  } else if (options.preset === 'review_progress') {
    lines.push(
      'Act as my calisthenics coach. Review my last 30 days honestly: highlight what is working, identify 1–2 weak links or recovery/consistency gaps, tell me what to focus on next week, and design ONE recommended tune-up workout I can import straight into Calisthenics 365.'
    );
  } else if (options.preset === 'break_plateau') {
    lines.push(
      'Act as my calisthenics coach. I want to break through a strength or endurance plateau using progressive bodyweight variations, tempo work, or smarter volume—strictly matching my available equipment. Explain the strategy concisely and provide ONE importable workout.'
    );
  } else {
    lines.push(
      'Act as my practical sports nutrition coach. Keep it maintenance-oriented (no aggressive crash deficits). Using my bodyweight and daily protein target, give me a realistic 1-day meal plan and 5 quick high-protein swaps using affordable Filipino staples (eggs, chicken, fish, monggo, tofu, milk, rice, oats, bananas, vegetables) with approximate protein grams per serving.'
    );
  }

  if (options.preset !== 'meal_plan') {
    const builtInCatalog = EXERCISES.filter((ex) =>
      ex.equipmentRequired.every((eq) => profile.availableEquipment.includes(eq))
    )
      .map((ex) => `${ex.id} (${ex.name})`)
      .join(', ');

    lines.push(
      '',
      '### Required Coaching Response Structure',
      'Include all of the following in your reply:',
      '1. Coaching assessment — honest review based ONLY on the recorded data above. Do not fabricate workout history, PRs, or completed sessions.',
      '2. Recommended workout — clearly label this as a **planned workout** (distinct from **completed workouts** in my history above).',
      '3. Exercise instructions — concise, joint-safe form cues matching my available equipment.',
      '4. Sets and repetitions — explicit sets, rep/hold targets, and rest intervals.',
      '5. Progression recommendations — when and how to progress or regress safely.',
      '6. Recovery and nutrition notes — when applicable, aligned with maintenance-oriented protein and sleep targets.',
      '7. One valid importable JSON workout — placed at the end of your reply using the exact schema below.',
      '',
      '## Required Output Format for Calisthenics 365 Auto-Import',
      MANDATORY_JSON_EXPORT_DIRECTIVE,
      '',
      '### Exact Workout JSON Schema',
      '- **Required Workout Properties**:',
      '  - `workoutName` (`string`, non-empty): Title of the planned workout.',
      '  - `exercises` (`array`, non-empty): Ordered list of exercise objects.',
      '- **Optional Workout Properties**:',
      '  - `subtitle` (`string`): Short focus summary.',
      '  - `type` (`"strength" | "cardio" | "recovery"`, default `"strength"`).',
      '  - `estimatedDurationMin` (`number`, 5–180): Estimated session duration in minutes.',
      '  - `coachNotes` (`string`): Overall coaching cues or RPE/RIR guidance.',
      '- **Exercise Object Structure** (each item in `exercises`):',
      '  - Required: `name` (`string`, non-empty), `sets` (`number` 1–8 or range string like `"2-3"`), `reps` (`number` or range string like `"5-8"`, `"20-30s"`, `"10/side"`).',
      '  - Optional: `exerciseId` (`string` from built-in catalog below), `category` (`"Chest" | "Back" | "Shoulders" | "Arms" | "Core" | "Quadriceps" | "Hamstrings" | "Glutes" | "Calves" | "Cardio" | "Mobility"`), `trackingType` (`"reps" | "seconds" | "reps_per_side" | "seconds_per_side" | "minutes"`, default `"reps"`), `restSeconds` (`number` 0–300, default `75`), `notes` (`string`).',
      '- **Parser Requirements**:',
      '  - Strict valid JSON only (double quotes, no comments, no trailing commas).',
      '  - Represent ONE planned workout template (never completed workout logs or history).',
      '  - Reuse built-in `exerciseId` values when they fit, or omit `exerciseId` and give a clear `name` so the app can create a custom exercise.',
      '',
      '### Minimal Valid Example',
      '```json',
      JSON.stringify(MINIMAL_VALID_WORKOUT_EXAMPLE, null, 2),
      '```',
      '',
      `Built-in compatible exercise IDs you can reuse: ${builtInCatalog}`
    );
  }

  return lines.join('\n');
}

// ============================================================================
// FORGIVING CHATGPT REPLY PARSER & EXERCISE MATCHER
// ============================================================================

export interface ParsedExercisePreview {
  templateExercise: TemplateExercise;
  exercise: Exercise;
  matchedBuiltIn: boolean;
  isNewCustom: boolean;
}

export interface ParsedWorkoutImportResult {
  ok: true;
  workout: WorkoutTemplate;
  items: ParsedExercisePreview[];
  newExercises: Exercise[];
  matchedCount: number;
  warnings: string[];
}

export interface ParsedWorkoutImportError {
  ok: false;
  error: string;
}

export type ParseImportOutcome = ParsedWorkoutImportResult | ParsedWorkoutImportError;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function normalizeName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

const VALID_CATEGORIES: ExerciseCategory[] = [
  'Chest',
  'Back',
  'Shoulders',
  'Arms',
  'Core',
  'Quadriceps',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Cardio',
  'Mobility',
];

function inferCategory(rawCategory: unknown, name: string): ExerciseCategory {
  if (typeof rawCategory === 'string') {
    const exact = VALID_CATEGORIES.find(
      (c) => c.toLowerCase() === rawCategory.trim().toLowerCase()
    );
    if (exact) return exact;
  }
  const n = name.toLowerCase();
  if (/(push-?up|dip|chest|pec|fly)/.test(n)) return 'Chest';
  if (/(pike|handstand|shoulder|delt|scap)/.test(n)) return 'Shoulders';
  if (/(pull-?up|chin-?up|row|snow angel|ytw|superman|back|lat)/.test(n)) return 'Back';
  if (/(curl|bicep|tricep|arm|forearm)/.test(n)) return 'Arms';
  if (/(plank|hollow|dead bug|l-sit|crunch|leg raise|core|ab|v-up|mountain climber|bear crawl)/.test(n))
    return 'Core';
  if (/(squat|lunge|split|pistol|wall sit|step-?up|quad)/.test(n)) return 'Quadriceps';
  if (/(hinge|rdl|hamstring|nordic|good morning)/.test(n)) return 'Hamstrings';
  if (/(bridge|hip thrust|glute|donkey|kickback)/.test(n)) return 'Glutes';
  if (/(calf|calves|ankle hop|tiptoe)/.test(n)) return 'Calves';
  if (/(walk|jog|run|jump|burpee|jumping jack|high knee|cardio|hiit|sprint)/.test(n))
    return 'Cardio';
  if (/(stretch|mobility|yoga|cat-?cow|flow|warm-?up|cool-?down)/.test(n)) return 'Mobility';
  return 'Core';
}

export function inferIllustrationKey(category: ExerciseCategory, name: string): IllustrationKey {
  const n = name.toLowerCase();
  if (/handstand/.test(n)) return 'handstand';
  if (/l-?sit/.test(n)) return 'l_sit';
  if (/hollow/.test(n)) return 'hollow_hold';
  if (/side plank/.test(n)) return 'side_plank';
  if (/pike/.test(n)) return 'pike_pushup';
  if (/lunge|split/.test(n)) return 'lunge';
  if (/pull-?up|chin-?up|row/.test(n)) return 'pullup';
  if (/bridge/.test(n)) return 'glute_bridge';
  if (/hinge/.test(n)) return 'hip_hinge';
  if (/ytw|y-t-w/.test(n)) return 'ytw_raise';

  switch (category) {
    case 'Chest':
      return 'pushup';
    case 'Shoulders':
      return 'pike_pushup';
    case 'Back':
      return 'snow_angel';
    case 'Arms':
      return 'bicep_curl';
    case 'Core':
      return 'dead_bug';
    case 'Quadriceps':
      return 'squat';
    case 'Hamstrings':
      return 'hip_hinge';
    case 'Glutes':
      return 'glute_bridge';
    case 'Calves':
      return 'calf_raise';
    case 'Cardio':
      return 'cardio';
    case 'Mobility':
      return 'mobility';
  }
}

function parseStrictRange(
  raw: unknown
): { min: number; max: number; inferredUnit?: TrackingType } | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    const v = Math.round(raw);
    return { min: v, max: v };
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim().toLowerCase();
    if (!trimmed) return null;
    const isPerSide = /\/side|per side|each|per leg|per arm/.test(trimmed);
    const isSec = /\b(s|sec|secs|second|seconds)\b|\d+s\b/.test(trimmed);
    const isMin = /\b(m|min|mins|minute|minutes)\b/.test(trimmed);

    const nums = trimmed.match(/\d+/g)?.map(Number).filter((n) => n > 0) ?? [];
    let inferredUnit: TrackingType | undefined;
    if (isMin) inferredUnit = 'minutes';
    else if (isSec) inferredUnit = isPerSide ? 'seconds_per_side' : 'seconds';
    else if (isPerSide) inferredUnit = 'reps_per_side';

    if (nums.length >= 2) {
      return {
        min: Math.min(nums[0], nums[1]),
        max: Math.max(nums[0], nums[1]),
        inferredUnit,
      };
    }
    if (nums.length === 1) {
      return { min: nums[0], max: nums[0], inferredUnit };
    }
  }
  return null;
}

function normalizeTrackingType(
  raw: unknown,
  inferred?: TrackingType,
  fallback: TrackingType = 'reps'
): { ok: true; value: TrackingType } | { ok: false; error: string } {
  const valid: TrackingType[] = [
    'reps',
    'seconds',
    'reps_per_side',
    'seconds_per_side',
    'minutes',
  ];
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, value: inferred ?? fallback };
  }
  if (typeof raw === 'string') {
    const lowered = raw.trim().toLowerCase().replace(/\s+/g, '_');
    if (valid.includes(lowered as TrackingType)) return { ok: true, value: lowered as TrackingType };
    if (lowered.includes('sec') && lowered.includes('side'))
      return { ok: true, value: 'seconds_per_side' };
    if (lowered.includes('sec') || lowered === 'time' || lowered === 'hold')
      return { ok: true, value: 'seconds' };
    if (lowered.includes('min')) return { ok: true, value: 'minutes' };
    if (lowered.includes('side') || lowered.includes('leg') || lowered.includes('arm'))
      return { ok: true, value: 'reps_per_side' };
  }
  return {
    ok: false,
    error: `Invalid "trackingType" (${String(raw)}). Must be one of: ${valid.join(', ')}.`,
  };
}

interface JsonCandidate {
  text: string;
  source: 'fenced' | 'raw' | 'brace';
}

/**
 * Extracts JSON candidates from a raw ChatGPT reply that may contain
 * intro/outro prose, markdown code fences, or harmless whitespace.
 */
function extractJsonCandidates(rawText: string): JsonCandidate[] {
  const candidates: JsonCandidate[] = [];
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (!trimmed) return candidates;

  // 1. Fenced code blocks (```json ... ``` or ``` ... ```)
  const fenceRegex = /```(?:json|JSON)?[ \t]*\r?\n?([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(trimmed)) !== null) {
    const block = match[1]?.trim();
    if (block) {
      candidates.push({ text: block, source: 'fenced' });
    }
  }

  // 2. Raw text itself if it starts with { and ends with }
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    candidates.push({ text: trimmed, source: 'raw' });
  }

  // 3. First outermost { ... } substring (fallback if ChatGPT omitted code fences)
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const slice = trimmed.slice(firstBrace, lastBrace + 1).trim();
    if (!candidates.some((c) => c.text === slice)) {
      candidates.push({ text: slice, source: 'brace' });
    }
  }

  return candidates;
}

function tryParseJsonWithError(
  text: string
): { ok: true; value: unknown } | { ok: false; syntaxError: string } {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (err) {
    // Strip trailing commas before } or ] (common LLM slip)
    const cleaned = text.replace(/,\s*([}\]])/g, '$1');
    try {
      return { ok: true, value: JSON.parse(cleaned) };
    } catch {
      const msg = err instanceof Error ? err.message : 'Malformed JSON syntax';
      return { ok: false, syntaxError: msg };
    }
  }
}

export function parseChatGptWorkoutImport(
  rawText: string,
  existingCustomExercises: Exercise[] = []
): ParseImportOutcome {
  const candidates = extractJsonCandidates(rawText);
  if (candidates.length === 0) {
    return {
      ok: false,
      error: NO_IMPORTABLE_WORKOUT_ERROR,
    };
  }

  const parsedObjects: Record<string, unknown>[] = [];
  let firstFencedOrRawSyntaxError: string | null = null;
  let sawNonObjectJson = false;

  for (const candidate of candidates) {
    const attempt = tryParseJsonWithError(candidate.text);
    if (!attempt.ok) {
      if (
        (candidate.source === 'fenced' || candidate.source === 'raw') &&
        !firstFencedOrRawSyntaxError
      ) {
        firstFencedOrRawSyntaxError = attempt.syntaxError;
      }
      continue;
    }
    if (attempt.value && typeof attempt.value === 'object' && !Array.isArray(attempt.value)) {
      parsedObjects.push(attempt.value as Record<string, unknown>);
    } else {
      sawNonObjectJson = true;
    }
  }

  if (parsedObjects.length === 0) {
    if (firstFencedOrRawSyntaxError) {
      return {
        ok: false,
        error: `Invalid JSON syntax in workout block: ${firstFencedOrRawSyntaxError}.`,
      };
    }
    if (sawNonObjectJson) {
      return {
        ok: false,
        error:
          'Invalid workout JSON: root value must be a JSON object containing "workoutName" and "exercises".',
      };
    }
    return {
      ok: false,
      error: NO_IMPORTABLE_WORKOUT_ERROR,
    };
  }

  // Prefer a candidate that contains an `exercises` array (or nested `workout.exercises`),
  // otherwise validate the first parsed JSON object so arbitrary JSON fails with schema errors.
  let parsedObj: Record<string, unknown> = parsedObjects[0];
  for (const rec of parsedObjects) {
    if (Array.isArray(rec.exercises)) {
      parsedObj = rec;
      break;
    }
    if (
      rec.workout &&
      typeof rec.workout === 'object' &&
      !Array.isArray(rec.workout) &&
      Array.isArray((rec.workout as Record<string, unknown>).exercises)
    ) {
      parsedObj = rec.workout as Record<string, unknown>;
      break;
    }
  }

  // Validate required workout-level properties
  const rawTitle =
    (typeof parsedObj.workoutName === 'string' && parsedObj.workoutName.trim()) ||
    (typeof parsedObj.name === 'string' && parsedObj.name.trim()) ||
    (typeof parsedObj.title === 'string' && parsedObj.title.trim()) ||
    '';

  if (!rawTitle) {
    return {
      ok: false,
      error:
        'Invalid workout JSON: missing required property "workoutName" (non-empty string).',
    };
  }

  if (!Array.isArray(parsedObj.exercises) || parsedObj.exercises.length === 0) {
    return {
      ok: false,
      error:
        'Invalid workout JSON: missing required property "exercises" (must be a non-empty array).',
    };
  }

  const rawType = parsedObj.type;
  if (
    rawType !== undefined &&
    rawType !== 'strength' &&
    rawType !== 'cardio' &&
    rawType !== 'recovery'
  ) {
    return {
      ok: false,
      error: `Invalid workout JSON: "type" must be "strength", "cardio", or "recovery" (received ${JSON.stringify(rawType)}).`,
    };
  }
  const workoutType: 'strength' | 'cardio' | 'recovery' =
    rawType === 'cardio' || rawType === 'recovery' ? rawType : 'strength';

  if (
    parsedObj.estimatedDurationMin !== undefined &&
    (typeof parsedObj.estimatedDurationMin !== 'number' ||
      !Number.isFinite(parsedObj.estimatedDurationMin) ||
      parsedObj.estimatedDurationMin < 5 ||
      parsedObj.estimatedDurationMin > 180)
  ) {
    return {
      ok: false,
      error:
        'Invalid workout JSON: "estimatedDurationMin" must be a number between 5 and 180.',
    };
  }

  const allExisting = [...EXERCISES, ...existingCustomExercises];
  const byId = new Map<string, Exercise>();
  const byNormName = new Map<string, Exercise>();
  for (const ex of allExisting) {
    byId.set(ex.id.toLowerCase(), ex);
    byNormName.set(normalizeName(ex.name), ex);
  }

  const now = new Date().toISOString();
  const warnings: string[] = [];
  const items: ParsedExercisePreview[] = [];
  const newExercisesMap = new Map<string, Exercise>();

  const rawExercises = parsedObj.exercises as unknown[];

  for (let idx = 0; idx < rawExercises.length; idx++) {
    const rawItem = rawExercises[idx];
    const label = `Exercise #${idx + 1}`;
    if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem)) {
      return {
        ok: false,
        error: `Invalid workout JSON: ${label} must be an object.`,
      };
    }
    const r = rawItem as Record<string, unknown>;
    const rawId =
      typeof r.exerciseId === 'string'
        ? r.exerciseId.trim()
        : typeof r.id === 'string'
          ? r.id.trim()
          : '';
    const rawName =
      typeof r.name === 'string' && r.name.trim()
        ? r.name.trim()
        : typeof r.exercise === 'string' && r.exercise.trim()
          ? r.exercise.trim()
          : rawId
            ? rawId.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
            : '';

    if (!rawName) {
      return {
        ok: false,
        error: `Invalid workout JSON: ${label} is missing required property "name" (or "exerciseId").`,
      };
    }

    // Attempt match: exact ID -> slugified ID -> exact normalized name -> partial built-in match
    let matched: Exercise | undefined =
      (rawId ? byId.get(rawId.toLowerCase()) : undefined) ??
      byId.get(slugify(rawName)) ??
      byNormName.get(normalizeName(rawName));

    if (!matched) {
      const norm = normalizeName(rawName);
      matched = allExisting.find((ex) => {
        const exNorm = normalizeName(ex.name);
        return exNorm.includes(norm) || norm.includes(exNorm);
      });
    }

    // Strictly require `sets` (or `setsMin`/`setsMax`)
    let setsParsed: { min: number; max: number } | null = null;
    if (r.setsMin !== undefined || r.setsMax !== undefined) {
      const sMin = Number(r.setsMin ?? r.setsMax);
      const sMax = Number(r.setsMax ?? r.setsMin);
      if (Number.isFinite(sMin) && Number.isFinite(sMax) && sMin > 0 && sMax > 0) {
        setsParsed = {
          min: Math.round(Math.min(sMin, sMax)),
          max: Math.round(Math.max(sMin, sMax)),
        };
      }
    } else if (r.sets !== undefined) {
      setsParsed = parseStrictRange(r.sets);
    }

    if (!setsParsed) {
      return {
        ok: false,
        error: `Invalid workout JSON: ${label} ("${rawName}") is missing or has invalid required property "sets" (expected positive number 1–8 or range like "2-3").`,
      };
    }

    // Strictly require `reps` (or `target` / `duration` / `hold` / `targetMin` / `targetMax`)
    const targetRaw = r.reps ?? r.target ?? r.duration ?? r.hold;
    let targetParsed: { min: number; max: number; inferredUnit?: TrackingType } | null = null;
    if (r.targetMin !== undefined || r.targetMax !== undefined) {
      const tMin = Number(r.targetMin ?? r.targetMax);
      const tMax = Number(r.targetMax ?? r.targetMin);
      if (Number.isFinite(tMin) && Number.isFinite(tMax) && tMin > 0 && tMax > 0) {
        targetParsed = {
          min: Math.round(Math.min(tMin, tMax)),
          max: Math.round(Math.max(tMin, tMax)),
        };
      }
    } else if (targetRaw !== undefined) {
      targetParsed = parseStrictRange(targetRaw);
    }

    if (!targetParsed) {
      return {
        ok: false,
        error: `Invalid workout JSON: ${label} ("${rawName}") is missing or has invalid required property "reps" (expected positive number or range like "8-12" or "20-30s").`,
      };
    }

    const trackingRes = normalizeTrackingType(
      r.trackingType ?? r.unit,
      targetParsed.inferredUnit,
      matched?.trackingType ?? 'reps'
    );
    if (!trackingRes.ok) {
      return {
        ok: false,
        error: `Invalid workout JSON: ${label} ("${rawName}") — ${trackingRes.error}`,
      };
    }
    const trackingType = trackingRes.value;

    const restRaw = r.restSeconds ?? r.rest;
    const restSeconds =
      typeof restRaw === 'number' && Number.isFinite(restRaw) && restRaw >= 0
        ? Math.min(300, Math.round(restRaw))
        : typeof restRaw === 'string'
          ? Math.min(300, Math.max(0, Number(restRaw.match(/\d+/)?.[0] ?? 60)))
          : trackingType === 'minutes'
            ? 0
            : 75;

    const noteText =
      typeof r.notes === 'string' && r.notes.trim()
        ? r.notes.trim()
        : typeof r.cues === 'string' && r.cues.trim()
          ? r.cues.trim()
          : '';

    let exerciseRecord: Exercise;
    let isNewCustom = false;

    if (matched) {
      exerciseRecord = matched;
    } else {
      const customId = `custom-${slugify(rawName) || `ex-${idx + 1}`}`;
      const existingNew = newExercisesMap.get(customId);
      if (existingNew) {
        exerciseRecord = existingNew;
        isNewCustom = true;
      } else {
        const category = inferCategory(r.category, rawName);
        const illustrationKey = inferIllustrationKey(category, rawName);
        const difficulty: ExperienceLevel =
          r.difficulty === 'Intermediate' || r.difficulty === 'Advanced'
            ? r.difficulty
            : 'Beginner';
        const customSteps = Array.isArray(r.steps)
          ? r.steps.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
          : noteText
            ? [
                'Set up with braced core and clean joint alignment.',
                noteText,
                'Move with controlled tempo and stop with ~2 reps in reserve.',
              ]
            : [
                'Set up with braced core and stable posture.',
                'Perform each repetition with full control and steady tempo.',
                'Avoid momentum and stop if form breaks down.',
              ];

        exerciseRecord = {
          id: customId,
          name: rawName,
          category,
          primaryMuscles:
            Array.isArray(r.primaryMuscles) && r.primaryMuscles.length > 0
              ? r.primaryMuscles.filter((m): m is string => typeof m === 'string')
              : [category],
          secondaryMuscles: ['Core', 'Stabilizers'],
          equipmentRequired: [],
          equipmentDependent: false,
          difficulty,
          trackingType,
          defaultSetsMin: Math.max(1, Math.min(8, setsParsed.min)),
          defaultSetsMax: Math.max(1, Math.min(8, Math.max(setsParsed.min, setsParsed.max))),
          defaultTargetMin: targetParsed.min,
          defaultTargetMax: Math.max(targetParsed.min, targetParsed.max),
          startingPosition:
            typeof r.startingPosition === 'string' && r.startingPosition.trim()
              ? r.startingPosition.trim()
              : `Prepare in a stable, controlled starting posture for ${rawName}.`,
          steps: customSteps,
          breathingGuidance: 'Inhale during the lowering/eccentric phase; exhale on exertion.',
          commonMistakes: ['Rushing tempo with momentum', 'Losing core tension'],
          easierVariations: [],
          harderVariations: [],
          safetyNotes:
            'Imported via AI Coach Bridge. Stop immediately if you feel sharp joint pain.',
          illustrationKey,
          isCustom: true,
          createdAt: now,
        };
        newExercisesMap.set(customId, exerciseRecord);
        isNewCustom = true;
      }
    }

    const templateExercise: TemplateExercise = {
      exerciseId: exerciseRecord.id,
      setsMin: Math.max(1, Math.min(8, setsParsed.min)),
      setsMax: Math.max(1, Math.min(8, Math.max(setsParsed.min, setsParsed.max))),
      targetMin: Math.max(1, targetParsed.min),
      targetMax: Math.max(targetParsed.min, targetParsed.max),
      trackingType,
      restSeconds,
      notes: noteText || undefined,
    };

    items.push({
      templateExercise,
      exercise: exerciseRecord,
      matchedBuiltIn: Boolean(matched && !matched.isCustom),
      isNewCustom,
    });
  }

  const rawSubtitle =
    (typeof parsedObj.subtitle === 'string' && parsedObj.subtitle.trim()) ||
    `Imported from ChatGPT · ${items.length} exercises`;

  const estimatedDurationMin =
    typeof parsedObj.estimatedDurationMin === 'number'
      ? Math.round(parsedObj.estimatedDurationMin)
      : Math.max(15, items.length * 6);

  const coachNotes =
    (typeof parsedObj.coachNotes === 'string' && parsedObj.coachNotes.trim()) ||
    (typeof parsedObj.notes === 'string' && parsedObj.notes.trim()) ||
    (typeof parsedObj.description === 'string' && parsedObj.description.trim()) ||
    'Custom bodyweight session imported via AI Coach Bridge.';

  const workout: WorkoutTemplate = {
    id: `custom-wk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: rawTitle,
    subtitle: rawSubtitle,
    type: workoutType,
    phaseId: 'phase-1',
    estimatedDurationMin,
    description: coachNotes,
    coachNotes,
    exercises: items.map((i) => i.templateExercise),
    isCustom: true,
    source: 'chatgpt',
    createdAt: now,
  };

  return {
    ok: true,
    workout,
    items,
    newExercises: Array.from(newExercisesMap.values()),
    matchedCount: items.filter((i) => !i.isNewCustom).length,
    warnings,
  };
}

export interface SaveImportedWorkoutParams {
  workout: WorkoutTemplate;
  items: ParsedExercisePreview[];
  newExercises: Exercise[];
  scheduleDate?: string;
}

/**
 * Persists a user-confirmed imported workout template (and any newly created custom exercises)
 * to IndexedDB without modifying existing workoutSessions or setLogs history.
 */
export async function saveImportedWorkoutToDb(
  params: SaveImportedWorkoutParams,
  database: CalisthenicsDB = db
): Promise<WorkoutTemplate> {
  const { workout, items, newExercises, scheduleDate } = params;
  const finalWorkout: WorkoutTemplate = {
    ...workout,
    name: workout.name.trim() || 'AI Coach Custom Workout',
    exercises: items.map((i) => i.templateExercise),
  };

  const usedIds = new Set(finalWorkout.exercises.map((e) => e.exerciseId));
  const newExercisesToSave = newExercises.filter((ex) => usedIds.has(ex.id));

  await database.transaction(
    'rw',
    [database.customExercises, database.customWorkouts, database.scheduleOverrides],
    async () => {
      if (newExercisesToSave.length > 0) {
        await database.customExercises.bulkPut(newExercisesToSave);
      }
      await database.customWorkouts.put(finalWorkout);
      if (scheduleDate) {
        await database.scheduleOverrides.put({
          id: `ovr-${scheduleDate}`,
          date: scheduleDate,
          templateId: finalWorkout.id,
          reason: 'Scheduled from AI Coach Bridge',
          createdAt: new Date().toISOString(),
        });
      }
    }
  );

  return finalWorkout;
}

export const SAMPLE_WORKOUT_JSON: WorkoutImportJson = {
  workoutName: 'AI Coach — Push & Core Builder',
  subtitle: 'Equipment-free chest, shoulders & hollow core',
  type: 'strength',
  estimatedDurationMin: 28,
  coachNotes:
    'Keep ~2 reps in reserve on every set and focus on a smooth 2-second lowering phase.',
  exercises: [
    {
      exerciseId: 'standard-pushups',
      name: 'Standard Push-ups',
      category: 'Chest',
      sets: 3,
      reps: '5-8',
      trackingType: 'reps',
      restSeconds: 90,
      notes: 'Pause briefly 2 cm above the floor.',
    },
    {
      exerciseId: 'pike-pushups',
      name: 'Pike Push-ups',
      category: 'Shoulders',
      sets: 2,
      reps: '4-6',
      trackingType: 'reps',
      restSeconds: 90,
      notes: 'Lower crown of head forward of hands.',
    },
    {
      name: 'Scapular Push-ups',
      category: 'Shoulders',
      sets: 2,
      reps: '10-12',
      trackingType: 'reps',
      restSeconds: 60,
      notes: 'Keep elbows locked straight; glide shoulder blades apart and together.',
    },
    {
      exerciseId: 'hollow-body-hold',
      name: 'Hollow-Body Hold',
      category: 'Core',
      sets: 3,
      reps: '20-30s',
      trackingType: 'seconds',
      restSeconds: 60,
      notes: 'Press lower back firmly into the floor.',
    },
  ],
};

export const SAMPLE_CHATGPT_REPLY = `### Coaching Assessment
Great consistency with your equipment-free home setup! Here is a **planned workout** (not a completed session) designed to build pushing strength, scapular control, and hollow-body core tension without a pull-up bar.

### Progression & Recovery Notes
Once you hit the top of each rep/hold range across all sets with ~2 reps in reserve, add 1 rep per set or slow the lowering phase to 3 seconds. Aim for 7–9 hours of sleep and your daily protein target.

\`\`\`json
${JSON.stringify(SAMPLE_WORKOUT_JSON, null, 2)}
\`\`\`

Let me know how your RPE feels after this planned session!`;
