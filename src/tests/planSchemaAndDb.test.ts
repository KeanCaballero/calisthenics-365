import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import {
  CalisthenicsDB,
  CURRENT_SCHEMA_VERSION,
  db,
  initializeDatabase,
} from '../db/database';
import {
  createBackupPayload,
  importBackupPayload,
  validateBackupPayload,
} from '../services/backup';
import type { BackupPayload, PlanSetupRecord } from '../types';

function makeSampleSetup(id = 'plan-setup-test-1'): PlanSetupRecord {
  const now = new Date().toISOString();
  return {
    id,
    name: 'Calisthenics 365 — New Year, New Strength',
    schemaVersion: 1,
    status: 'draft',
    sourceFormat: 'example',
    fingerprint: 'fp-sample-90d',
    rawPrompt: 'Sample 90-day challenge prompt',
    plan: {
      schemaVersion: 1,
      type: 'calisthenics365-plan',
      challenge: {
        name: 'Calisthenics 365 — New Year, New Strength',
        startDate: '2027-01-01',
        endDate: '2027-03-31',
        durationDays: 90,
        timezone: 'Asia/Manila',
        objectives: ['Build consistent bodyweight strength'],
      },
      profile: {
        age: 21,
        heightCm: 167,
        weightKg: 55,
        experience: 'Beginner',
        goal: 'Overall fitness and athletic physique',
        trainingLocation: 'Home',
        equipment: [],
        limitations: [],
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
          goal: 'Establish consistency and clean form',
          objectives: ['Train 3x/week'],
          milestones: ['Complete 12 strength sessions'],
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
          { date: '2027-01-01', templateKey: 'workout-a', label: 'Baseline Check-in & Workout A' },
        ],
      },
      workouts: [],
      nutrition: {
        proteinTargetGrams: { min: 90, max: 110 },
        calorieTarget: null,
        noAggressiveDeficit: true,
        goals: ['Hit daily protein target'],
        mealGuidance: [],
      },
      recovery: {
        sleepHoursTarget: { min: 7, max: 9 },
        hydrationLitersTarget: 2.5,
        mobilityActivities: ['10-15 min mobility flow'],
      },
      progress: {
        assessmentFrequencyDays: 28,
        startingBenchmarks: ['Push-ups: 5-10 clean reps'],
        milestones: ['Final assessment March 26-31'],
        performanceGoals: ['Consistent clean reps'],
      },
    },
    summary: {
      startDate: '2027-01-01',
      endDate: '2027-03-31',
      durationDays: 90,
      phaseCount: 1,
      workoutTemplateCount: 2,
      plannedActiveDays: 77,
    },
    appliedTemplateIds: [],
    createdExerciseIds: [],
    createdAt: now,
    updatedAt: now,
  };
}

describe('Dexie v3 PlanSetups Schema & Backup Compatibility', () => {
  it('uses schema version 3 and persists PlanSetupRecord in planSetups table', async () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(3);

    const testDb = new CalisthenicsDB(`TestPlanSchema_${Date.now()}`);
    await initializeDatabase(testDb);
    const setup = makeSampleSetup();
    await testDb.planSetups.put(setup);

    const loaded = await testDb.planSetups.get(setup.id);
    expect(loaded).toBeDefined();
    expect(loaded?.name).toBe('Calisthenics 365 — New Year, New Strength');
    expect(loaded?.plan.challenge.timezone).toBe('Asia/Manila');

    await testDb.delete();
  });

  it('exports and imports planSetups in v3 backups and stays compatible with legacy v2 backups', async () => {
    await initializeDatabase(db);
    await db.planSetups.clear();

    const setup = makeSampleSetup('plan-backup-1');
    await db.planSetups.put(setup);

    const exported = await createBackupPayload();
    expect(exported.schemaVersion).toBe(3);
    expect(exported.data.planSetups?.length).toBe(1);
    expect(exported.data.planSetups?.[0].id).toBe('plan-backup-1');

    const v3Check = validateBackupPayload(exported);
    expect(v3Check.valid).toBe(true);

    // Clear and restore v3 backup
    await db.planSetups.clear();
    await importBackupPayload(exported, 'replace');
    expect((await db.planSetups.get('plan-backup-1'))?.name).toBe(setup.name);

    // Legacy v2 backup without planSetups should still validate and import cleanly
    const legacyV2: BackupPayload = {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      appName: 'Calisthenics 365',
      data: {
        profile: exported.data.profile,
        workoutSessions: [],
        setLogs: [],
        bodyMeasurements: [],
        nutritionLogs: [],
        recoveryLogs: [],
        scheduleOverrides: [],
        achievements: [],
        customExercises: [],
        customWorkouts: [],
      },
    };
    const v2Check = validateBackupPayload(legacyV2);
    expect(v2Check.valid).toBe(true);
    await importBackupPayload(legacyV2, 'merge');
    expect(await db.profile.get('default')).toBeDefined();
  });
});
