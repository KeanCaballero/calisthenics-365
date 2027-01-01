import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { CalisthenicsDB, createDefaultProfile, initializeDatabase } from '../db/database';
import {
  generateChatGptExportPacket,
  parseChatGptWorkoutImport,
  SAMPLE_CHATGPT_REPLY,
  saveImportedWorkoutToDb,
} from '../services/aiBridge';
import type { NutritionLog, RecoveryLog, SetLog, WorkoutSession } from '../types';

const NO_WORKOUT_ERROR =
  'No importable workout found. Ask ChatGPT to include the complete JSON workout block from your exported coaching packet.';

const MANDATORY_JSON_DIRECTIVE =
  'Your response MUST include at least one valid importable workout JSON block using the exact schema below. Place the JSON inside a fenced ```json code block. Do not omit the JSON block even when providing coaching explanations.';

describe('ChatGPT Coaching Packet JSON Integration (M1–M6)', () => {
  const profile = createDefaultProfile('2026-01-05');

  const sampleNutrition: NutritionLog[] = [
    {
      id: 'n-1',
      date: '2026-01-14',
      meal: 'Lunch',
      foodName: 'Chicken Breast & Rice',
      servingQuantity: '1 bowl',
      proteinG: 42,
      calories: 520,
      carbsG: 55,
      fatG: 10,
      createdAt: '2026-01-14T12:00:00Z',
    },
  ];

  const sampleRecovery: RecoveryLog[] = [
    {
      id: 'r-1',
      date: '2026-01-14',
      sleepHours: 7.5,
      energyLevel: 4,
      sorenessLevel: 2,
      status: 'feeling_good',
      waterLiters: 2.4,
      mood: 'Focused',
      mobilityCompleted: true,
      markedRecoveryDay: false,
      sharpPainReported: false,
      notes: '',
      createdAt: '2026-01-14T07:00:00Z',
    },
  ];

  it('M1: includes the exact mandatory JSON directive, schema contract, and a parseable minimal example across workout presets', () => {
    for (const preset of ['build_workout', 'review_progress', 'break_plateau'] as const) {
      const packet = generateChatGptExportPacket(
        {
          profile,
          sessions: [],
          setLogs: [],
          bodyMeasurements: [],
          nutritionLogs: sampleNutrition,
          recoveryLogs: sampleRecovery,
          todayStr: '2026-01-15',
        },
        {
          preset,
          includeNutrition: true,
          includeRecovery: true,
        }
      );

      expect(packet).toContain(MANDATORY_JSON_DIRECTIVE);
      // Schema contract documentation
      expect(packet).toContain('Required Workout Properties');
      expect(packet).toContain('Optional Workout Properties');
      expect(packet).toContain('Exercise Object Structure');
      expect(packet).toContain('workoutName');
      expect(packet).toContain('exercises');
      expect(packet).toContain('trackingType');
      expect(packet).toContain('sets');
      expect(packet).toContain('reps');
      expect(packet).toContain('restSeconds');
      // Preserves nutrition and recovery summaries
      expect(packet).toContain('Nutrition Summary');
      expect(packet).toContain('Chicken Breast & Rice');
      expect(packet).toContain('Recovery Summary');
      expect(packet).toContain('Avg Sleep: 7.5h');

      // Minimal valid example embedded in the exported packet MUST parse cleanly
      const parsedExample = parseChatGptWorkoutImport(packet, []);
      expect(parsedExample.ok).toBe(true);
      if (parsedExample.ok) {
        expect(parsedExample.workout.name.length).toBeGreaterThan(0);
        expect(parsedExample.items.length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('M2: includes all 7 coaching response requirements and history/planned-vs-completed guardrails', () => {
    const packet = generateChatGptExportPacket(
      {
        profile,
        sessions: [],
        setLogs: [],
        bodyMeasurements: [],
        nutritionLogs: sampleNutrition,
        recoveryLogs: sampleRecovery,
        todayStr: '2026-01-15',
      },
      {
        preset: 'build_workout',
        includeNutrition: true,
        includeRecovery: true,
      }
    );

    expect(packet).toMatch(/coaching assessment/i);
    expect(packet).toMatch(/recommended workout/i);
    expect(packet).toMatch(/exercise instructions/i);
    expect(packet).toMatch(/sets and repetitions/i);
    expect(packet).toMatch(/progression recommendations/i);
    expect(packet).toMatch(/recovery and nutrition notes/i);
    expect(packet).toMatch(/valid importable json workout/i);
    expect(packet).toMatch(/do not fabricate|never fabricate/i);
    expect(packet).toMatch(/planned workout/i);
    expect(packet).toMatch(/completed workout/i);
  });

  it('M4 & M6.1: SAMPLE_CHATGPT_REPLY inserts a complete valid workout that parses with zero warnings', () => {
    const result = parseChatGptWorkoutImport(SAMPLE_CHATGPT_REPLY, []);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.workout.name).toBe('AI Coach — Push & Core Builder');
      expect(result.items.length).toBeGreaterThanOrEqual(3);
      expect(result.warnings).toEqual([]);
    }
  });

  it('M3 & M6.2–M6.4: parses valid ChatGPT replies with coaching explanation before, after, and harmless whitespace', () => {
    const validJson = `{
      "workoutName": "Lower Body & Core Control",
      "subtitle": "Equipment-free legs and trunk",
      "type": "strength",
      "estimatedDurationMin": 25,
      "coachNotes": "Control every rep with 2 RIR.",
      "exercises": [
        {
          "exerciseId": "bodyweight-squats",
          "name": "Bodyweight Squats",
          "category": "Quadriceps",
          "sets": 3,
          "reps": "12-15",
          "trackingType": "reps",
          "restSeconds": 75,
          "notes": "Full depth, knees tracking over toes."
        }
      ]
    }`;

    // Pure fenced block with whitespace
    const pureFenced = `\n\n   \`\`\`json\n  ${validJson}\n  \`\`\`   \n\n`;
    const rPure = parseChatGptWorkoutImport(pureFenced, []);
    expect(rPure.ok).toBe(true);

    // Coaching explanation BEFORE JSON
    const beforeOnly = `## Coaching Assessment\nYour consistency is solid this week. Keep focusing on clean tempo.\n\n\`\`\`json\n${validJson}\n\`\`\``;
    const rBefore = parseChatGptWorkoutImport(beforeOnly, []);
    expect(rBefore.ok).toBe(true);
    if (rBefore.ok) {
      expect(rBefore.workout.name).toBe('Lower Body & Core Control');
      expect(rBefore.items).toHaveLength(1);
    }

    // Coaching explanation AFTER JSON
    const afterOnly = `\`\`\`json\n${validJson}\n\`\`\`\n\n## Recovery & Nutrition Notes\nAim for 7-9h sleep and 90-110g protein today.`;
    const rAfter = parseChatGptWorkoutImport(afterOnly, []);
    expect(rAfter.ok).toBe(true);
    if (rAfter.ok) {
      expect(rAfter.workout.name).toBe('Lower Body & Core Control');
      expect(rAfter.items).toHaveLength(1);
    }
  });

  it('M3, M5 & M6.5: returns the exact helpful error when no JSON block is present (even with prose braces)', () => {
    const plainReply =
      'Great job this week! Focus on 3 sets of 8 push-ups and 3 sets of 12 squats. Keep rest at 90s.';
    const r1 = parseChatGptWorkoutImport(plainReply, []);
    expect(r1.ok).toBe(false);
    if (!r1.ok) {
      expect(r1.error).toBe(NO_WORKOUT_ERROR);
    }

    const proseWithBraces =
      'Try aiming for {RPE 7} on your push-ups and {RPE 8} on squats this week.';
    const r2 = parseChatGptWorkoutImport(proseWithBraces, []);
    expect(r2.ok).toBe(false);
    if (!r2.ok) {
      expect(r2.error).toBe(NO_WORKOUT_ERROR);
    }
  });

  it('M3, M5 & M6.6: returns a clear syntax error for malformed JSON inside a fenced block', () => {
    const brokenJson = `Here is your plan:\n\`\`\`json\n{\n  "workoutName": "Push Day",\n  "exercises": [\n    { "name": "Standard Push-ups", "sets": 3 "reps": "8-10" }\n  ]\n}\n\`\`\``;
    const result = parseChatGptWorkoutImport(brokenJson, []);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/invalid json/i);
      expect(result.error).not.toBe(NO_WORKOUT_ERROR);
    }
  });

  it('M3, M5 & M6.7: rejects arbitrary non-workout JSON and detects missing required fields', () => {
    // Arbitrary JSON object
    const arbitrary = '```json\n{"coach": "ChatGPT", "tip": "Sleep more"}\n```';
    const rArb = parseChatGptWorkoutImport(arbitrary, []);
    expect(rArb.ok).toBe(false);
    if (!rArb.ok) {
      expect(rArb.error).toMatch(/workoutName|exercises/i);
    }

    // Missing workoutName
    const noName = `\`\`\`json
    {
      "exercises": [
        { "name": "Standard Push-ups", "sets": 3, "reps": "8-10" }
      ]
    }
    \`\`\``;
    const rNoName = parseChatGptWorkoutImport(noName, []);
    expect(rNoName.ok).toBe(false);
    if (!rNoName.ok) {
      expect(rNoName.error).toMatch(/workoutName/i);
    }

    // Empty exercises array
    const emptyEx = `\`\`\`json
    {
      "workoutName": "Empty Session",
      "exercises": []
    }
    \`\`\``;
    const rEmpty = parseChatGptWorkoutImport(emptyEx, []);
    expect(rEmpty.ok).toBe(false);
    if (!rEmpty.ok) {
      expect(rEmpty.error).toMatch(/exercises/i);
    }

    // Exercise missing sets
    const missingSets = `\`\`\`json
    {
      "workoutName": "Push Session",
      "exercises": [
        { "name": "Standard Push-ups", "reps": "8-10" }
      ]
    }
    \`\`\``;
    const rNoSets = parseChatGptWorkoutImport(missingSets, []);
    expect(rNoSets.ok).toBe(false);
    if (!rNoSets.ok) {
      expect(rNoSets.error).toMatch(/sets/i);
    }

    // Exercise missing reps
    const missingReps = `\`\`\`json
    {
      "workoutName": "Push Session",
      "exercises": [
        { "name": "Standard Push-ups", "sets": 3 }
      ]
    }
    \`\`\``;
    const rNoReps = parseChatGptWorkoutImport(missingReps, []);
    expect(rNoReps.ok).toBe(false);
    if (!rNoReps.ok) {
      expect(rNoReps.error).toMatch(/reps/i);
    }

    // Invalid workout type
    const badType = `\`\`\`json
    {
      "workoutName": "Push Session",
      "type": "powerlifting",
      "exercises": [
        { "name": "Standard Push-ups", "sets": 3, "reps": "8-10" }
      ]
    }
    \`\`\``;
    const rBadType = parseChatGptWorkoutImport(badType, []);
    expect(rBadType.ok).toBe(false);
    if (!rBadType.ok) {
      expect(rBadType.error).toMatch(/type/i);
    }
  });

  it('M5 & M6.9–M6.10: confirming import saves the custom workout without altering existing workout history', async () => {
    const testDb = new CalisthenicsDB(`AiBridgeTestDB-${Date.now()}`);
    await initializeDatabase(testDb);

    // Seed existing completed workout history
    const existingSession: WorkoutSession = {
      id: 'hist-s1',
      templateId: 'workout-a',
      templateName: 'Workout A',
      type: 'strength',
      date: '2026-01-10',
      startedAt: '2026-01-10T08:00:00Z',
      completedAt: '2026-01-10T08:30:00Z',
      durationSeconds: 1800,
      status: 'completed',
      perceivedDifficulty: 3,
      notes: 'Solid baseline session',
      skippedExercises: [],
      substitutedExercises: [],
    };
    const existingSet: SetLog = {
      id: 'hist-set-1',
      sessionId: 'hist-s1',
      exerciseId: 'standard-pushups',
      setNumber: 1,
      plannedTarget: 6,
      completedValue: 8,
      rir: 2,
      completed: true,
      difficulty: 'moderate',
      notes: '',
      createdAt: '2026-01-10T08:10:00Z',
    };
    await testDb.workoutSessions.put(existingSession);
    await testDb.setLogs.put(existingSet);

    // Parse only — must NOT save anything yet
    const parsed = parseChatGptWorkoutImport(SAMPLE_CHATGPT_REPLY, []);
    expect(parsed.ok).toBe(true);
    expect(await testDb.customWorkouts.count()).toBe(0);
    expect(await testDb.customExercises.count()).toBe(0);

    if (parsed.ok) {
      const saved = await saveImportedWorkoutToDb(
        {
          workout: parsed.workout,
          items: parsed.items,
          newExercises: parsed.newExercises,
          scheduleDate: '2026-01-16',
        },
        testDb
      );

      const storedWorkouts = await testDb.customWorkouts.toArray();
      const storedCustomExercises = await testDb.customExercises.toArray();
      const storedOverrides = await testDb.scheduleOverrides.toArray();
      const storedSessions = await testDb.workoutSessions.toArray();
      const storedSets = await testDb.setLogs.toArray();

      expect(storedWorkouts).toHaveLength(1);
      expect(storedWorkouts[0].id).toBe(saved.id);
      expect(storedWorkouts[0].name).toBe('AI Coach — Push & Core Builder');
      expect(storedCustomExercises).toHaveLength(1);
      expect(storedCustomExercises[0].name).toBe('Scapular Push-ups');
      expect(storedOverrides).toHaveLength(1);
      expect(storedOverrides[0].date).toBe('2026-01-16');

      // Existing workout history MUST remain completely unchanged
      expect(storedSessions).toEqual([existingSession]);
      expect(storedSets).toEqual([existingSet]);
    }

    await testDb.delete();
  });
});
