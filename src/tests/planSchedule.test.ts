import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { CalisthenicsDB, initializeDatabase } from '../db/database';
import {
  getPlanScheduleSummary,
  getProgramDayAndWeek,
  getScheduledTemplateForDate,
  getWeeklySummary,
} from '../services/metrics';
import { applyPlanSetup } from '../services/planApply';
import { OFFICIAL_90_DAY_EXAMPLE_PROMPT, parseFitnessPlanPrompt } from '../services/planParser';
import type { ScheduleOverride } from '../types';

describe('Active-Plan Calendar & Weekly Scheduler Integration', () => {
  it('aligns Jan 1–4, 2027 (Asia/Manila) accurately: Fri Workout A, Sat Walk, Sun Rest, Mon alternating sequence', async () => {
    const testDb = new CalisthenicsDB(`PlanScheduleTest_${Date.now()}`);
    await initializeDatabase(testDb);
    const parsed = parseFitnessPlanPrompt(OFFICIAL_90_DAY_EXAMPLE_PROMPT);
    const { setup } = await applyPlanSetup(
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
    const customWorkouts = await testDb.customWorkouts.toArray();

    // Jan 1, 2027 (Fri) -> Workout A
    expect(
      getScheduledTemplateForDate('2027-01-01', profile, [], customWorkouts, setup).name
    ).toContain('Workout A');
    // Jan 2, 2027 (Sat) -> Brisk Walking (Cardio)
    expect(
      getScheduledTemplateForDate('2027-01-02', profile, [], customWorkouts, setup).type
    ).toBe('cardio');
    // Jan 3, 2027 (Sun) -> Rest
    expect(
      getScheduledTemplateForDate('2027-01-03', profile, [], customWorkouts, setup).type
    ).toBe('rest');

    // Jan 4, 2027 (Mon) -> normal alternating A/B sequence starts: Mon A, Wed B, Fri A
    expect(
      getScheduledTemplateForDate('2027-01-04', profile, [], customWorkouts, setup).name
    ).toContain('Workout A');
    expect(
      getScheduledTemplateForDate('2027-01-05', profile, [], customWorkouts, setup).type
    ).toBe('cardio');
    expect(
      getScheduledTemplateForDate('2027-01-06', profile, [], customWorkouts, setup).name
    ).toContain('Workout B');
    expect(
      getScheduledTemplateForDate('2027-01-07', profile, [], customWorkouts, setup).type
    ).toBe('recovery');
    expect(
      getScheduledTemplateForDate('2027-01-08', profile, [], customWorkouts, setup).name
    ).toContain('Workout A');

    // Week 2 (Jan 11 Mon) -> Workout B (alternating B/A/B)
    expect(
      getScheduledTemplateForDate('2027-01-11', profile, [], customWorkouts, setup).name
    ).toContain('Workout B');

    // Explicit ScheduleOverride takes top priority
    const manualOverride: ScheduleOverride = {
      id: 'ovr-2027-01-06',
      date: '2027-01-06',
      templateId: 'active-recovery',
      createdAt: new Date().toISOString(),
    };
    expect(
      getScheduledTemplateForDate('2027-01-06', profile, [manualOverride], customWorkouts, setup)
        .type
    ).toBe('recovery');

    // Program day & week honors 90-day active plan duration
    const dayInfo = getProgramDayAndWeek(profile.programStartDate, '2027-01-01', 12, setup);
    expect(dayInfo.totalDays).toBe(90);
    expect(dayInfo.day).toBe(1);

    // Weekly summary counts strength & cardio accurately with active plan
    const weekSummary = getWeeklySummary(
      [],
      [],
      profile,
      [],
      '2027-01-06',
      customWorkouts,
      setup
    );
    expect(weekSummary.plannedStrength).toBe(3);
    expect(weekSummary.plannedCardio).toBe(2);

    // Plan schedule summary computes total 90 days and next activity
    const schedSummary = getPlanScheduleSummary(
      setup.plan,
      customWorkouts,
      profile.availableEquipment,
      profile.intensityLevel ?? 'moderate',
      '2027-01-01'
    );
    expect(schedSummary.totalDays).toBe(90);
    expect(schedSummary.nextActivity?.date).toBe('2027-01-01');

    await testDb.delete();
  });
});
