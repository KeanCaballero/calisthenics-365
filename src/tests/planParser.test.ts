import { describe, expect, it } from 'vitest';
import { createDefaultProfile } from '../db/database';
import {
  generatePlanBuilderPromptForChatGpt,
  OFFICIAL_90_DAY_EXAMPLE_NAME,
  OFFICIAL_90_DAY_EXAMPLE_PROMPT,
  parseFitnessPlanPrompt,
  validatePlanConfig,
} from '../services/planParser';

describe('Prompt-to-Plan Hybrid Local Parser', () => {
  it('parses the official 90-day natural-language challenge prompt completely', () => {
    const result = parseFitnessPlanPrompt(OFFICIAL_90_DAY_EXAMPLE_PROMPT);

    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.diagnostics).toHaveLength(8);

    const { plan } = result;
    expect(plan.challenge.name).toBe(OFFICIAL_90_DAY_EXAMPLE_NAME);
    expect(plan.challenge.startDate).toBe('2027-01-01');
    expect(plan.challenge.endDate).toBe('2027-03-31');
    expect(plan.challenge.durationDays).toBe(90);
    expect(plan.challenge.timezone).toBe('Asia/Manila');

    expect(plan.profile.age).toBe(21);
    expect(plan.profile.heightCm).toBe(167);
    expect(plan.profile.weightKg).toBe(55);
    expect(plan.profile.experience).toBe('Beginner');
    expect(plan.profile.trainingLocation).toBe('Home');
    expect(plan.profile.equipment).toEqual([]);
    expect(plan.profile.limitations).toEqual([]);
    expect(plan.profile.pushupBaseline).toEqual({ minimum: 5, maximum: 10 });
    expect(plan.profile.pullupBaseline).toEqual({
      reportedMinimum: 4,
      reportedMaximum: 8,
      currentEquipmentAccess: false,
    });

    expect(plan.phases).toHaveLength(4);
    expect(plan.phases[0]).toMatchObject({
      startDate: '2027-01-01',
      endDate: '2027-01-28',
      dayStart: 1,
      dayEnd: 28,
    });
    expect(plan.phases[1]).toMatchObject({
      startDate: '2027-01-29',
      endDate: '2027-02-25',
      dayStart: 29,
      dayEnd: 56,
    });
    expect(plan.phases[2]).toMatchObject({
      startDate: '2027-02-26',
      endDate: '2027-03-25',
      dayStart: 57,
      dayEnd: 84,
    });
    expect(plan.phases[3]).toMatchObject({
      startDate: '2027-03-26',
      endDate: '2027-03-31',
      dayStart: 85,
      dayEnd: 90,
      isAssessment: true,
    });

    expect(plan.schedule.strengthDays).toEqual([1, 3, 5]);
    expect(plan.schedule.cardioDays).toEqual([2, 6]);
    expect(plan.schedule.recoveryDays).toEqual([4]);
    expect(plan.schedule.restDays).toEqual([0]);
    expect(plan.schedule.normalSequenceStartDate).toBe('2027-01-04');
    expect(plan.schedule.specialDates?.map((d) => [d.date, d.templateKey])).toEqual([
      ['2027-01-01', 'workout-a'],
      ['2027-01-02', 'cardio-walk'],
      ['2027-01-03', 'rest'],
    ]);

    expect(plan.workouts).toHaveLength(2);
    expect(plan.workouts[0].name).toContain('Workout A');
    expect(plan.workouts[0].exercises).toHaveLength(5);
    expect(plan.workouts[0].exercises[0]).toMatchObject({
      exerciseId: 'standard-pushups',
      setsMin: 2,
      setsMax: 2,
      targetMin: 3,
      targetMax: 6,
      trackingType: 'reps',
    });
    expect(plan.workouts[0].exercises[4]).toMatchObject({
      exerciseId: 'dead-bugs',
      targetMin: 8,
      targetMax: 8,
      trackingType: 'reps_per_side',
    });

    expect(plan.workouts[1].name).toContain('Workout B');
    expect(plan.workouts[1].exercises).toHaveLength(6);
    expect(plan.workouts[1].exercises[4]).toMatchObject({
      exerciseId: 'side-planks',
      targetMin: 20,
      targetMax: 20,
      trackingType: 'seconds_per_side',
    });

    expect(plan.nutrition.proteinTargetGrams).toEqual({ min: 90, max: 110 });
    expect(plan.nutrition.noAggressiveDeficit).toBe(true);
    expect(plan.nutrition.calorieTarget).toBeNull();
  });

  it('parses fenced calisthenics365-plan v1 JSON embedded in ChatGPT prose with trailing commas', () => {
    const raw = `
Here is your customized plan for Calisthenics 365!

\`\`\`json
{
  "schemaVersion": 1,
  "type": "calisthenics365-plan",
  "challenge": {
    "name": "Spring Core & Push Sprint",
    "startDate": "2027-04-01",
    "endDate": "2027-05-30",
    "durationDays": 60,
    "timezone": "Asia/Manila",
    "objectives": ["Build hollow-body endurance",],
  },
  "profile": {
    "age": 22,
    "heightCm": 170,
    "weightKg": 60,
    "experience": "Intermediate",
    "goal": "Core strength",
    "trainingLocation": "Home",
    "equipment": [],
    "limitations": [],
  },
  "phases": [
    {
      "id": "phase-1",
      "order": 1,
      "name": "Phase 1 — Core Base",
      "shortName": "Core Base",
      "startDate": "2027-04-01",
      "endDate": "2027-05-30",
      "dayStart": 1,
      "dayEnd": 60,
      "goal": "Build hollow hold capacity",
      "objectives": ["3x/week core + push"],
      "milestones": ["45s hollow hold"],
    },
  ],
  "schedule": {
    "strengthDays": [1, 3, 5],
    "cardioDays": [2, 6],
    "recoveryDays": [4],
    "restDays": [0],
    "rotationOrder": ["workout-a"],
  },
  "workouts": [
    {
      "key": "workout-a",
      "name": "Core & Push A",
      "subtitle": "Push + hollow core",
      "type": "strength",
      "estimatedDurationMin": 30,
      "description": "Focused session",
      "exercises": [
        {
          "exerciseId": "standard-pushups",
          "name": "Standard Push-ups",
          "setsMin": 3,
          "setsMax": 3,
          "targetMin": 6,
          "targetMax": 10,
          "trackingType": "reps",
          "restSeconds": 90,
        },
        {
          "name": "Scapular Wall Slides",
          "setsMin": 2,
          "setsMax": 2,
          "targetMin": 12,
          "targetMax": 12,
          "trackingType": "reps",
          "restSeconds": 45,
        },
      ],
    },
  ],
  "nutrition": {
    "proteinTargetGrams": { "min": 100, "max": 120 },
    "calorieTarget": null,
  },
  "recovery": {
    "sleepHoursTarget": { "min": 7, "max": 9 },
    "hydrationLitersTarget": 2.5,
  },
  "progress": {
    "assessmentFrequencyDays": 14,
  },
}
\`\`\`
`;

    const result = parseFitnessPlanPrompt(raw);
    expect(result.ok).toBe(true);
    expect(result.sourceFormat).toBe('json');
    expect(result.plan.challenge.name).toBe('Spring Core & Push Sprint');
    expect(result.matchedExerciseCount).toBe(1);
    expect(result.newExerciseNames).toEqual(['Scapular Wall Slides']);
  });

  it('reports clear errors and warnings for empty, malformed, conflicting, or equipment-mismatched prompts', () => {
    const empty = parseFitnessPlanPrompt('   ');
    expect(empty.ok).toBe(false);
    expect(empty.errors[0]).toMatch(/empty/i);

    const badJson = parseFitnessPlanPrompt('```json\n{ "type": "calisthenics365-plan", bad }\n```');
    expect(badJson.ok).toBe(false);
    expect(badJson.errors.some((e) => /json/i.test(e))).toBe(true);

    const partial = parseFitnessPlanPrompt('90-day beginner calisthenics challenge at home. No equipment. 90-110g protein daily.');
    expect(partial.ok).toBe(false);
    expect(partial.errors.some((e) => /start date/i.test(e))).toBe(true);
    expect(partial.unresolvedFields.length).toBeGreaterThan(0);

    // Equipment mismatch + overlapping phases + invalid protein
    const base = parseFitnessPlanPrompt(OFFICIAL_90_DAY_EXAMPLE_PROMPT).plan;
    base.nutrition.proteinTargetGrams = { min: 150, max: 90 };
    base.phases[1].startDate = '2027-01-20'; // overlaps Phase 1 ending Jan 28
    base.workouts[0].exercises.push({
      exerciseId: 'pull-ups',
      name: 'Pull-ups',
      setsMin: 3,
      setsMax: 3,
      targetMin: 5,
      targetMax: 8,
      trackingType: 'reps',
      restSeconds: 120,
    });

    const validation = validatePlanConfig(base);
    expect(validation.errors.some((e) => /protein/i.test(e))).toBe(true);
    expect(validation.errors.some((e) => /overlap/i.test(e))).toBe(true);
    expect(validation.warnings.some((w) => /pull-up|equipment/i.test(w))).toBe(true);
  });

  it('generates a privacy-safe ChatGPT Plan-Builder prompt with schema v1 and equipment limits', () => {
    const profile = createDefaultProfile('2027-01-01');
    const prompt = generatePlanBuilderPromptForChatGpt(profile, 'Focus on 90-day home athleticism');
    expect(prompt).toContain('calisthenics365-plan');
    expect(prompt).toContain('"schemaVersion": 1');
    expect(prompt).toContain('Focus on 90-day home athleticism');
    expect(prompt).toContain('None');
    expect(prompt).not.toContain('@');
  });
});
