import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { CalisthenicsDB, initializeDatabase } from '../db/database';
import {
  applyPlanSetup,
  buildPlanApplyDiff,
  deletePlanDraft,
  revertPlanSetup,
  savePlanDraft,
} from '../services/planApply';
import { OFFICIAL_90_DAY_EXAMPLE_PROMPT, parseFitnessPlanPrompt } from '../services/planParser';
import type { NutritionLog, RecoveryLog, ScheduleOverride, WorkoutSession } from '../types';

async function createIsolatedDb() {
  const testDb = new CalisthenicsDB(`PlanApplyTest_${Date.now()}_${Math.random()}`);
  await initializeDatabase(testDb);
  return testDb;
}

describe('Prompt-to-Plan Safe Apply, Diff, Drafts & Revert Engine', () => {
  it('applies a plan atomically while preserving all completed workout, nutrition, and recovery history', async () => {
    const testDb = await createIsolatedDb();
    const now = new Date().toISOString();

    // Seed pre-existing historical data
    const pastSession: WorkoutSession = {
      id: 'sess-hist-1',
      templateId: 'workout-a',
      templateName: 'Workout A — Full Body',
      type: 'strength',
      date: '2026-12-20',
      startedAt: now,
      completedAt: now,
      durationSeconds: 1800,
      status: 'completed',
      perceivedDifficulty: 3,
      notes: 'Historical session',
      skippedExercises: [],
      substitutedExercises: [],
    };
    const pastNut: NutritionLog = {
      id: 'nut-hist-1',
      date: '2026-12-20',
      meal: 'Lunch',
      foodName: 'Chicken Breast',
      servingQuantity: '150g',
      proteinG: 45,
      calories: 250,
      carbsG: 0,
      fatG: 5,
      createdAt: now,
    };
    const pastRec: RecoveryLog = {
      id: 'rec-hist-1',
      date: '2026-12-20',
      sleepHours: 8,
      energyLevel: 4,
      sorenessLevel: 2,
      status: 'feeling_good',
      waterLiters: 2.5,
      mood: 'Good',
      mobilityCompleted: true,
      markedRecoveryDay: false,
      sharpPainReported: false,
      notes: '',
      createdAt: now,
    };
    await testDb.workoutSessions.put(pastSession);
    await testDb.nutritionLogs.put(pastNut);
    await testDb.recoveryLogs.put(pastRec);
    await testDb.profile.update('default', {
      name: 'Kean Custom',
      appearance: 'oled',
      notificationsEnabled: true,
    });

    const parsed = parseFitnessPlanPrompt(OFFICIAL_90_DAY_EXAMPLE_PROMPT);
    expect(parsed.ok).toBe(true);

    const applied = await applyPlanSetup(
      {
        rawPrompt: OFFICIAL_90_DAY_EXAMPLE_PROMPT,
        plan: parsed.plan,
        sourceFormat: parsed.sourceFormat,
        overrideConflictMode: 'keep',
        todayStr: '2027-01-01',
      },
      testDb
    );

    expect(applied.setup.status).toBe('active');
    const updatedProfile = await testDb.profile.get('default');
    expect(updatedProfile?.activePlanId).toBe(applied.setup.id);
    expect(updatedProfile?.programStartDate).toBe('2027-01-01');
    expect(updatedProfile?.timezone).toBe('Asia/Manila');
    expect(updatedProfile?.proteinTargetOverride).toEqual({ min: 90, max: 110 });
    expect(updatedProfile?.recoveryTargets?.sleepHoursMin).toBe(7);
    expect(updatedProfile?.recoveryTargets?.waterLiters).toBe(2.5);
    // Unrelated personal settings preserved
    expect(updatedProfile?.name).toBe('Kean Custom');
    expect(updatedProfile?.appearance).toBe('oled');
    expect(updatedProfile?.notificationsEnabled).toBe(true);

    // Historical logs preserved 100%
    expect(await testDb.workoutSessions.count()).toBe(1);
    expect(await testDb.nutritionLogs.count()).toBe(1);
    expect(await testDb.recoveryLogs.count()).toBe(1);

    await testDb.delete();
  });

  it('prevents accidental duplicate application of the same active plan', async () => {
    const testDb = await createIsolatedDb();
    const parsed = parseFitnessPlanPrompt(OFFICIAL_90_DAY_EXAMPLE_PROMPT);

    const first = await applyPlanSetup(
      {
        rawPrompt: OFFICIAL_90_DAY_EXAMPLE_PROMPT,
        plan: parsed.plan,
        sourceFormat: parsed.sourceFormat,
        overrideConflictMode: 'keep',
        todayStr: '2027-01-01',
      },
      testDb
    );

    const profile = (await testDb.profile.get('default'))!;
    const diff = buildPlanApplyDiff(parsed.plan, profile, first.setup, [], [], [], '2027-01-01');
    expect(diff.isDuplicateActivePlan).toBe(true);

    await expect(
      applyPlanSetup(
        {
          rawPrompt: OFFICIAL_90_DAY_EXAMPLE_PROMPT,
          plan: parsed.plan,
          sourceFormat: parsed.sourceFormat,
          overrideConflictMode: 'keep',
          todayStr: '2027-01-01',
        },
        testDb
      )
    ).rejects.toThrow(/already active/i);

    await testDb.delete();
  });

  it('handles future scheduleOverride conflicts and supports one-click revert without deleting post-apply logs', async () => {
    const testDb = await createIsolatedDb();
    const now = new Date().toISOString();

    const pastOvr: ScheduleOverride = {
      id: 'ovr-2026-12-28',
      date: '2026-12-28',
      templateId: 'cardio-walk',
      createdAt: now,
    };
    const futureOvr: ScheduleOverride = {
      id: 'ovr-2027-01-10',
      date: '2027-01-10',
      templateId: 'active-recovery',
      createdAt: now,
    };
    await testDb.scheduleOverrides.bulkPut([pastOvr, futureOvr]);

    const parsed = parseFitnessPlanPrompt(OFFICIAL_90_DAY_EXAMPLE_PROMPT);
    const applied = await applyPlanSetup(
      {
        rawPrompt: OFFICIAL_90_DAY_EXAMPLE_PROMPT,
        plan: parsed.plan,
        sourceFormat: parsed.sourceFormat,
        overrideConflictMode: 'replace_future',
        todayStr: '2027-01-01',
      },
      testDb
    );

    // Past override untouched; future override removed and snapshotted
    expect(await testDb.scheduleOverrides.get('ovr-2026-12-28')).toBeDefined();
    expect(await testDb.scheduleOverrides.get('ovr-2027-01-10')).toBeUndefined();
    expect(applied.setup.preApplySnapshot?.replacedFutureOverrides).toHaveLength(1);

    // User logs a workout AFTER applying the plan
    await testDb.workoutSessions.put({
      id: 'sess-post-apply',
      templateId: 'workout-a',
      templateName: 'Workout A — Full Body',
      type: 'strength',
      date: '2027-01-01',
      startedAt: now,
      completedAt: now,
      durationSeconds: 1500,
      status: 'completed',
      perceivedDifficulty: 3,
      notes: 'Day 1 done',
      skippedExercises: [],
      substitutedExercises: [],
    });

    // Revert the applied plan
    const { revertedSetup } = await revertPlanSetup(applied.setup.id, testDb);
    expect(revertedSetup.status).toBe('reverted');

    // Profile & replaced future override restored; post-apply workout preserved!
    const restoredProfile = await testDb.profile.get('default');
    expect(restoredProfile?.activePlanId ?? null).toBeNull();
    expect(await testDb.scheduleOverrides.get('ovr-2027-01-10')).toBeDefined();
    expect(await testDb.workoutSessions.get('sess-post-apply')).toBeDefined();

    await testDb.delete();
  });

  it('saves and deletes drafts without affecting active profile state', async () => {
    const testDb = await createIsolatedDb();
    const parsed = parseFitnessPlanPrompt(OFFICIAL_90_DAY_EXAMPLE_PROMPT);

    const draft = await savePlanDraft(
      {
        rawPrompt: OFFICIAL_90_DAY_EXAMPLE_PROMPT,
        plan: parsed.plan,
        sourceFormat: parsed.sourceFormat,
      },
      testDb
    );
    expect(draft.status).toBe('draft');
    expect((await testDb.profile.get('default'))?.activePlanId ?? null).toBeNull();

    await deletePlanDraft(draft.id, testDb);
    expect(await testDb.planSetups.get(draft.id)).toBeUndefined();

    await testDb.delete();
  });
});
