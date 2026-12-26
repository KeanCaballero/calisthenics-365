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
    shortDesc: 'Critique 30d stats + optional workout',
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
      'Act as my calisthenics coach. Based strictly on my equipment, experience, and recent performance above, design ONE focused bodyweight workout I can run next. Respect my equipment limits (never prescribe pull-up bar exercises if I have no pull-up bar). Give brief coaching tips first, then include the exact JSON block below so I can paste your reply directly into Calisthenics 365.'
    );
  } else if (options.preset === 'review_progress') {
    lines.push(
      'Act as my calisthenics coach. Review my last 30 days honestly: highlight what is working, identify 1–2 weak links or recovery/consistency gaps, and tell me what to focus on next week. If helpful, also include ONE recommended tune-up workout in the exact JSON block below so I can import it straight into Calisthenics 365.'
    );
  } else if (options.preset === 'break_plateau') {
    lines.push(
      'Act as my calisthenics coach. I want to break through a strength or endurance plateau using progressive bodyweight variations, tempo work, or smarter volume—strictly matching my available equipment. Explain the strategy concisely, then include the exact JSON workout block below so I can import it into Calisthenics 365.'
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
      '## Required Output Format for Calisthenics 365 Auto-Import',
      'Include ONE fenced ```json block at the end of your reply using this exact structure (reuse existing exercise IDs when they fit, or invent a clear new name and the app will auto-create it):',
      '',
      '```json',
      JSON.stringify(
        {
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
        },
        null,
        2
      ),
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

function parseRange(
  raw: unknown,
  fallbackMin: number,
  fallbackMax: number
): { min: number; max: number; inferredUnit?: TrackingType } {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    const v = Math.round(raw);
    return { min: v, max: v };
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim().toLowerCase();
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
  return { min: fallbackMin, max: fallbackMax };
}

function normalizeTrackingType(
  raw: unknown,
  inferred?: TrackingType,
  fallback: TrackingType = 'reps'
): TrackingType {
  const valid: TrackingType[] = [
    'reps',
    'seconds',
    'reps_per_side',
    'seconds_per_side',
    'minutes',
  ];
  if (typeof raw === 'string') {
    const lowered = raw.trim().toLowerCase().replace(/\s+/g, '_');
    if (valid.includes(lowered as TrackingType)) return lowered as TrackingType;
    if (lowered.includes('sec') && lowered.includes('side')) return 'seconds_per_side';
    if (lowered.includes('sec') || lowered === 'time' || lowered === 'hold') return 'seconds';
    if (lowered.includes('min')) return 'minutes';
    if (lowered.includes('side') || lowered.includes('leg') || lowered.includes('arm'))
      return 'reps_per_side';
  }
  return inferred ?? fallback;
}

/**
 * Extracts a JSON object string from a raw ChatGPT reply that may contain
 * intro/outro prose, markdown code fences, or minor trailing commas.
 */
function extractJsonCandidates(rawText: string): string[] {
  const candidates: string[] = [];
  const trimmed = rawText.trim();
  if (!trimmed) return candidates;

  // 1. Fenced code blocks (```json ... ``` or ``` ... ```)
  const fenceRegex = /```(?:json|JSON)?\s*([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(trimmed)) !== null) {
    if (match[1]?.trim()) {
      candidates.push(match[1].trim());
    }
  }

  // 2. Raw text itself if it starts with {
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    candidates.push(trimmed);
  }

  // 3. First outermost balanced { ... } substring
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }

  return candidates;
}

function tryParseJsonRelaxed(text: string): unknown | null {
  try {
    return JSON.parse(text);
  } catch {
    // Strip trailing commas before } or ] (common LLM slip)
    const cleaned = text.replace(/,\s*([}\]])/g, '$1');
    try {
      return JSON.parse(cleaned);
    } catch {
      return null;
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
      error:
        'No JSON workout block found. Copy ChatGPT’s full reply (including the ```json ... ``` block) and paste it here.',
    };
  }

  let parsedObj: Record<string, unknown> | null = null;
  for (const candidate of candidates) {
    const attempt = tryParseJsonRelaxed(candidate);
    if (attempt && typeof attempt === 'object' && !Array.isArray(attempt)) {
      const rec = attempt as Record<string, unknown>;
      if (Array.isArray(rec.exercises)) {
        parsedObj = rec;
        break;
      }
      // Handle nested `{ workout: { exercises: [...] } }`
      if (
        rec.workout &&
        typeof rec.workout === 'object' &&
        Array.isArray((rec.workout as Record<string, unknown>).exercises)
      ) {
        parsedObj = rec.workout as Record<string, unknown>;
        break;
      }
    }
  }

  if (!parsedObj || !Array.isArray(parsedObj.exercises) || parsedObj.exercises.length === 0) {
    return {
      ok: false,
      error:
        'Found JSON, but it does not contain a non-empty "exercises" list. Ask ChatGPT to reply using the Calisthenics 365 JSON template.',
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

  rawExercises.forEach((rawItem, idx) => {
    if (!rawItem || typeof rawItem !== 'object') {
      warnings.push(`Skipped invalid entry #${idx + 1}.`);
      return;
    }
    const r = rawItem as Record<string, unknown>;
    const rawId = typeof r.exerciseId === 'string' ? r.exerciseId.trim() : typeof r.id === 'string' ? r.id.trim() : '';
    const rawName =
      typeof r.name === 'string' && r.name.trim()
        ? r.name.trim()
        : typeof r.exercise === 'string' && r.exercise.trim()
          ? r.exercise.trim()
          : rawId
            ? rawId.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
            : '';

    if (!rawName) {
      warnings.push(`Skipped exercise #${idx + 1} because it had no name.`);
      return;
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

    const setsParsed =
      r.setsMin !== undefined || r.setsMax !== undefined
        ? {
            min: Math.max(1, Number(r.setsMin ?? r.setsMax) || 2),
            max: Math.max(1, Number(r.setsMax ?? r.setsMin) || 3),
          }
        : parseRange(r.sets, matched?.defaultSetsMin ?? 2, matched?.defaultSetsMax ?? 3);

    const targetRaw = r.reps ?? r.target ?? r.duration ?? r.hold;
    const targetParsed =
      r.targetMin !== undefined || r.targetMax !== undefined
        ? {
            min: Math.max(1, Number(r.targetMin ?? r.targetMax) || 8),
            max: Math.max(1, Number(r.targetMax ?? r.targetMin) || 12),
            inferredUnit: undefined,
          }
        : parseRange(
            targetRaw,
            matched?.defaultTargetMin ?? 8,
            matched?.defaultTargetMax ?? 12
          );

    const trackingType = normalizeTrackingType(
      r.trackingType ?? r.unit,
      targetParsed.inferredUnit,
      matched?.trackingType ?? 'reps'
    );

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
          defaultSetsMin: setsParsed.min,
          defaultSetsMax: Math.max(setsParsed.min, setsParsed.max),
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
      setsMax: Math.max(setsParsed.min, Math.min(8, setsParsed.max)),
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
  });

  if (items.length === 0) {
    return {
      ok: false,
      error: 'None of the exercises in the JSON could be parsed cleanly.',
    };
  }

  const rawTitle =
    (typeof parsedObj.workoutName === 'string' && parsedObj.workoutName.trim()) ||
    (typeof parsedObj.name === 'string' && parsedObj.name.trim()) ||
    (typeof parsedObj.title === 'string' && parsedObj.title.trim()) ||
    'AI Coach Custom Workout';

  const rawSubtitle =
    (typeof parsedObj.subtitle === 'string' && parsedObj.subtitle.trim()) ||
    `Imported from ChatGPT · ${items.length} exercises`;

  const rawType = parsedObj.type;
  const workoutType: 'strength' | 'cardio' | 'recovery' =
    rawType === 'cardio' || rawType === 'recovery' ? rawType : 'strength';

  const estimatedDurationMin =
    typeof parsedObj.estimatedDurationMin === 'number' &&
    parsedObj.estimatedDurationMin >= 5 &&
    parsedObj.estimatedDurationMin <= 180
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

export const SAMPLE_CHATGPT_REPLY = `Great progress! Since you train at home with no pull-up bar, here is a crisp 30-minute Upper Push, Scapular Control & Core session you can import straight into Calisthenics 365:

\`\`\`json
{
  "workoutName": "AI Coach — Push & Core Builder",
  "subtitle": "Equipment-free chest, shoulders & hollow core",
  "type": "strength",
  "estimatedDurationMin": 28,
  "coachNotes": "Keep ~2 reps in reserve on every set and focus on a smooth 2-second lowering phase.",
  "exercises": [
    {
      "exerciseId": "standard-pushups",
      "name": "Standard Push-ups",
      "category": "Chest",
      "sets": 3,
      "reps": "5-8",
      "trackingType": "reps",
      "restSeconds": 90,
      "notes": "Pause briefly 2 cm above the floor."
    },
    {
      "exerciseId": "pike-pushups",
      "name": "Pike Push-ups",
      "category": "Shoulders",
      "sets": 2,
      "reps": "4-6",
      "trackingType": "reps",
      "restSeconds": 90,
      "notes": "Lower crown of head forward of hands."
    },
    {
      "name": "Scapular Push-ups",
      "category": "Shoulders",
      "sets": 2,
      "reps": "10-12",
      "trackingType": "reps",
      "restSeconds": 60,
      "notes": "Keep elbows locked straight; glide shoulder blades apart and together."
    },
    {
      "exerciseId": "hollow-body-hold",
      "name": "Hollow-Body Hold",
      "category": "Core",
      "sets": 3,
      "reps": "20-30s",
      "trackingType": "seconds",
      "restSeconds": 60,
      "notes": "Press lower back firmly into the floor."
    }
  ]
}
\`\`\`

Let me know how your RPE feels after this session!`;
