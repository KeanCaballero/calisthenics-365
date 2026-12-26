import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { CHALLENGE_TRACKS, getAdaptedTemplates } from '../data/program';
import { CalisthenicsDB, createDefaultProfile, initializeDatabase } from '../db/database';
import { seedOfflineDemoData } from '../db/demoSeed';
import { ATHLETE_RIGS } from '../components/biomechanics/athleteRig';
import { evaluateAchievements } from '../services/achievements';
import {
  generateChatGptExportPacket,
  parseChatGptWorkoutImport,
  SAMPLE_CHATGPT_REPLY,
} from '../services/aiBridge';
import { validateBackupPayload } from '../services/backup';
import {
  calculateAthleteXp,
  calculateBmi,
  calculateProteinTarget,
  calculateReadinessScore,
  formatHeight,
  formatWeight,
  getProgramDayAndWeek,
  getScheduledTemplateForDate,
  getWeeklySummary,
} from '../services/metrics';
import { evaluateExerciseProgression } from '../services/progression';
import {
  COACH_VOICE_PRESETS,
  EXERCISE_TEMPO_PROFILES,
  getHoldStopwatchVoiceCue,
  getRestCountdownVoiceCue,
  resolveCoachVoice,
} from '../utils/voiceCoach';
import type { IllustrationKey, RecoveryLog, ScheduleOverride, SetLog, WorkoutSession } from '../types';

describe('Calisthenics 365 Core Domain & Persistence', () => {
  it('prepopulates Kean profile with accurate BMI (~19.7) and protein range (90-110g)', () => {
    const profile = createDefaultProfile('2026-01-05'); // Monday
    expect(profile.name).toBe('Kean');
    expect(profile.age).toBe(21);
    expect(profile.heightCm).toBe(167);
    expect(profile.weightKg).toBe(55);
    expect(profile.availableEquipment).toEqual([]);
    expect(profile.pullupBaseline.currentEquipmentAccess).toBe(false);

    const bmi = calculateBmi(profile.heightCm, profile.weightKg);
    expect(bmi.value).toBe(19.7);

    const protein = calculateProteinTarget(profile.weightKg);
    expect(protein).toEqual({ min: 90, max: 110 });

    expect(formatWeight(55, 'metric')).toBe('55 kg');
    expect(formatWeight(55, 'imperial')).toBe('121.3 lb');
    expect(formatHeight(167, 'metric')).toBe('167 cm');
    expect(formatHeight(167, 'imperial')).toBe(`5'6"`);
  });

  it('schedules Week 1 (A/B/A), alternates Week 2 (B/A/B), and honors ScheduleOverrides', () => {
    const profile = createDefaultProfile('2026-01-05'); // Monday
    expect(getScheduledTemplateForDate('2026-01-05', profile).id).toBe('workout-a');
    expect(getScheduledTemplateForDate('2026-01-06', profile).id).toBe('cardio-walk');
    expect(getScheduledTemplateForDate('2026-01-07', profile).id).toBe('workout-b');
    expect(getScheduledTemplateForDate('2026-01-08', profile).id).toBe('active-recovery');
    expect(getScheduledTemplateForDate('2026-01-09', profile).id).toBe('workout-a');
    expect(getScheduledTemplateForDate('2026-01-10', profile).id).toBe('cardio-walk');
    expect(getScheduledTemplateForDate('2026-01-11', profile).id).toBe('rest');

    // Week 2 alternates: Mon=B, Wed=A, Fri=B
    expect(getScheduledTemplateForDate('2026-01-12', profile).id).toBe('workout-b');
    expect(getScheduledTemplateForDate('2026-01-14', profile).id).toBe('workout-a');
    expect(getScheduledTemplateForDate('2026-01-16', profile).id).toBe('workout-b');

    // Reschedule override
    const overrides: ScheduleOverride[] = [
      {
        id: 'ovr-2026-01-05',
        date: '2026-01-05',
        templateId: 'active-recovery',
        createdAt: '2026-01-05T00:00:00Z',
      },
    ];
    expect(getScheduledTemplateForDate('2026-01-05', profile, overrides).id).toBe(
      'active-recovery'
    );
  });

  it('adapts workout templates when a pull-up bar is added in equipment', () => {
    const noEquip = getAdaptedTemplates([]);
    const workoutANoBar = noEquip.find((t) => t.id === 'workout-a')!;
    expect(workoutANoBar.exercises.some((e) => e.exerciseId === 'prone-reverse-snow-angels')).toBe(
      true
    );

    const withBar = getAdaptedTemplates(['pull_up_bar']);
    const workoutAWithBar = withBar.find((t) => t.id === 'workout-a')!;
    const workoutBWithBar = withBar.find((t) => t.id === 'workout-b')!;
    expect(workoutAWithBar.exercises.some((e) => e.exerciseId === 'pull-ups')).toBe(true);
    expect(workoutBWithBar.exercises.some((e) => e.exerciseId === 'chin-ups')).toBe(true);
  });

  it('evaluates progressive overload rules accurately (Progress, Maintain, Regress, Recover)', () => {
    const profile = createDefaultProfile('2026-01-05');

    const sessions: WorkoutSession[] = [
      {
        id: 's1',
        templateId: 'workout-a',
        templateName: 'Workout A',
        type: 'strength',
        date: '2026-01-05',
        startedAt: '2026-01-05T08:00:00Z',
        completedAt: '2026-01-05T08:30:00Z',
        durationSeconds: 1800,
        status: 'completed',
        perceivedDifficulty: 3,
        notes: '',
        skippedExercises: [],
        substitutedExercises: [],
      },
      {
        id: 's2',
        templateId: 'workout-a',
        templateName: 'Workout A',
        type: 'strength',
        date: '2026-01-09',
        startedAt: '2026-01-09T08:00:00Z',
        completedAt: '2026-01-09T08:30:00Z',
        durationSeconds: 1800,
        status: 'completed',
        perceivedDifficulty: 2,
        notes: '',
        skippedExercises: [],
        substitutedExercises: [],
      },
    ];

    const strongSets: SetLog[] = ['s1', 's2'].flatMap((sid) =>
      [1, 2, 3].map((num) => ({
        id: `${sid}-${num}`,
        sessionId: sid,
        exerciseId: 'standard-pushups',
        setNumber: num,
        plannedTarget: 6,
        completedValue: 6,
        rir: 2,
        completed: true,
        difficulty: 'moderate' as const,
        notes: '',
        createdAt: '2026-01-09T08:20:00Z',
      }))
    );

    const progressEval = evaluateExerciseProgression(
      'standard-pushups',
      sessions,
      strongSets,
      [],
      profile
    );
    expect(progressEval.decision).toBe('Progress');
    expect(progressEval.nextVariationName).toBe('Slow-Tempo Push-ups (3-1-1)');

    const tiredRecovery: RecoveryLog[] = [
      {
        id: 'r1',
        date: '2026-01-10',
        sleepHours: 5,
        energyLevel: 2,
        sorenessLevel: 4,
        status: 'very_tired',
        waterLiters: 1.5,
        mood: 'Tired',
        mobilityCompleted: false,
        markedRecoveryDay: false,
        sharpPainReported: false,
        notes: '',
        createdAt: '2026-01-10T07:00:00Z',
      },
    ];
    const recoverEval = evaluateExerciseProgression(
      'standard-pushups',
      sessions,
      strongSets,
      tiredRecovery,
      profile
    );
    expect(recoverEval.decision).toBe('Recover');
  });

  it('computes transparent Readiness Score and enforces sharp-pain safety cap', () => {
    const optimal = calculateReadinessScore({
      sleepHours: 8,
      energyLevel: 5,
      sorenessLevel: 1,
      waterLiters: 2.5,
      sharpPainReported: false,
    });
    expect(optimal.score).toBe(100);
    expect(optimal.label).toBe('Optimal');

    const painGuard = calculateReadinessScore({
      sleepHours: 8,
      energyLevel: 5,
      sorenessLevel: 1,
      waterLiters: 2.5,
      sharpPainReported: true,
    });
    expect(painGuard.score).toBe(25);
    expect(painGuard.label).toBe('Recover');
  });

  it('unlocks achievements strictly from real recorded performance', () => {
    const profile = createDefaultProfile('2026-01-05');
    const emptyEval = evaluateAchievements(profile, [], [], []);
    expect(emptyEval.filter((a) => a.unlocked)).toHaveLength(0);

    const session: WorkoutSession = {
      id: 's1',
      templateId: 'workout-a',
      templateName: 'Workout A',
      type: 'strength',
      date: '2026-01-05',
      startedAt: '2026-01-05T08:00:00Z',
      completedAt: '2026-01-05T08:30:00Z',
      durationSeconds: 1800,
      status: 'completed',
      perceivedDifficulty: 3,
      notes: '',
      skippedExercises: [],
      substitutedExercises: [],
    };
    const pushupSet: SetLog = {
      id: 'set-1',
      sessionId: 's1',
      exerciseId: 'standard-pushups',
      setNumber: 1,
      plannedTarget: 6,
      completedValue: 10,
      rir: 2,
      completed: true,
      difficulty: 'moderate',
      notes: '',
      createdAt: '2026-01-05T08:15:00Z',
    };

    const unlocked = evaluateAchievements(profile, [session], [pushupSet], []).filter(
      (a) => a.unlocked
    );
    const ids = unlocked.map((u) => u.definition.id);
    expect(ids).toContain('first-workout');
    expect(ids).toContain('pushups-10');
    expect(ids).not.toContain('pushups-20');
  });

  it('persists profile and sessions in IndexedDB and validates JSON backups', async () => {
    const testDb = new CalisthenicsDB(`TestDB-${Date.now()}`);
    const seeded = await initializeDatabase(testDb);
    expect(seeded.name).toBe('Kean');

    const reloaded = await testDb.profile.get('default');
    expect(reloaded?.weightKg).toBe(55);

    const summary = getWeeklySummary([], [], seeded, [], '2026-01-05');
    expect(summary.completedStrength).toBe(0);
    expect(summary.completionPercent).toBe(0);

    const invalidCheck = validateBackupPayload({ appName: 'Other' });
    expect(invalidCheck.valid).toBe(false);

    const validCheck = validateBackupPayload({
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      appName: 'Calisthenics 365',
      data: {
        profile: [seeded],
        workoutSessions: [],
        setLogs: [],
        bodyMeasurements: [],
        nutritionLogs: [],
        recoveryLogs: [],
        scheduleOverrides: [],
        achievements: [],
      },
    });
    expect(validCheck.valid).toBe(true);
    await testDb.delete();
  });

  it('provides spoken tempo scripts for all 18 movement patterns and accurate countdown/hold cues', () => {
    const keys: IllustrationKey[] = [
      'pushup',
      'squat',
      'snow_angel',
      'glute_bridge',
      'dead_bug',
      'pike_pushup',
      'lunge',
      'bicep_curl',
      'hip_hinge',
      'side_plank',
      'ytw_raise',
      'pullup',
      'hollow_hold',
      'l_sit',
      'handstand',
      'cardio',
      'mobility',
      'calf_raise',
    ];
    for (const k of keys) {
      const profile = EXERCISE_TEMPO_PROFILES[k];
      expect(profile).toBeDefined();
      expect(profile.spokenPhases.length).toBe(profile.phases.length);
      expect(profile.spokenIntro.length).toBeGreaterThan(10);
    }

    expect(getRestCountdownVoiceCue(30, 90)).toBe('30 seconds left');
    expect(getRestCountdownVoiceCue(10, 60)).toBe('10 seconds. Get ready.');
    expect(getRestCountdownVoiceCue(3, 60)).toBe('3');
    expect(getRestCountdownVoiceCue(0, 60)).toBe('Time! Next set.');
    expect(getRestCountdownVoiceCue(42, 90)).toBeNull();

    expect(getHoldStopwatchVoiceCue(10, 20)).toBe('10 seconds');
    expect(getHoldStopwatchVoiceCue(20, 20)).toBe('20 seconds! Target reached.');
    expect(getHoldStopwatchVoiceCue(7, 20)).toBeNull();
  });

  it('auto-scales exercises across Easy, Moderate, Hard, and Max intensity tiers and 3/6/12m tracks', () => {
    expect(CHALLENGE_TRACKS.map((t) => t.days)).toEqual([90, 180, 365]);
    const day3m = getProgramDayAndWeek('2026-01-05', '2026-01-14', 3);
    expect(day3m.totalDays).toBe(90);
    expect(day3m.day).toBe(10);

    const easyA = getAdaptedTemplates([], 'easy').find((t) => t.id === 'workout-a')!;
    const modA = getAdaptedTemplates([], 'moderate').find((t) => t.id === 'workout-a')!;
    const hardA = getAdaptedTemplates([], 'hard').find((t) => t.id === 'workout-a')!;
    const maxA = getAdaptedTemplates([], 'max').find((t) => t.id === 'workout-a')!;
    const maxB = getAdaptedTemplates([], 'max').find((t) => t.id === 'workout-b')!;

    expect(easyA.exercises[0].exerciseId).toBe('incline-pushups');
    expect(modA.exercises[0].exerciseId).toBe('standard-pushups');
    expect(hardA.exercises[0].exerciseId).toBe('slow-tempo-pushups');
    expect(maxA.exercises[0].exerciseId).toBe('diamond-pushups');
    expect(maxA.exercises[1].exerciseId).toBe('bulgarian-split-squats');
    expect(maxB.exercises[0].exerciseId).toBe('wall-handstand-hold');
  });

  it('generates privacy-safe ChatGPT export packets and parses forgiving ChatGPT replies', () => {
    const profile = createDefaultProfile('2026-01-05');
    const packet = generateChatGptExportPacket(
      {
        profile,
        sessions: [],
        setLogs: [],
        bodyMeasurements: [
          {
            id: 'bm-1',
            date: '2026-01-10',
            weightKg: 56,
            waistCm: null,
            chestCm: null,
            armCm: null,
            thighCm: null,
            photoDataUrl: 'data:image/png;base64,SECRET_PHOTO_DATA',
            notes: '',
            createdAt: '2026-01-10T00:00:00Z',
          },
        ],
        nutritionLogs: [],
        recoveryLogs: [],
        todayStr: '2026-01-15',
      },
      {
        preset: 'build_workout',
        includeNutrition: true,
        includeRecovery: true,
        extraUserGoal: 'Focus on crisp push-ups and hollow core in 25 mins',
      }
    );

    expect(packet).toContain('Calisthenics 365 — Athlete Coaching Packet');
    expect(packet).toContain('NO pull-up bar');
    expect(packet).toContain('Focus on crisp push-ups and hollow core in 25 mins');
    expect(packet).toContain('Required Output Format for Calisthenics 365 Auto-Import');
    // Privacy check: never leak photoDataUrl or raw IDs
    expect(packet).not.toContain('SECRET_PHOTO_DATA');
    expect(packet).not.toContain('bm-1');

    // Meal plan preset should NOT require workout JSON schema
    const mealPacket = generateChatGptExportPacket(
      {
        profile,
        sessions: [],
        setLogs: [],
        bodyMeasurements: [],
        nutritionLogs: [],
        recoveryLogs: [],
        todayStr: '2026-01-15',
      },
      { preset: 'meal_plan', includeNutrition: true, includeRecovery: false }
    );
    expect(mealPacket).toContain('affordable Filipino staples');
    expect(mealPacket).not.toContain('Required Output Format for Calisthenics 365 Auto-Import');

    // Forgiving parser: full ChatGPT reply with prose + fenced JSON
    const parsed = parseChatGptWorkoutImport(SAMPLE_CHATGPT_REPLY, []);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.workout.name).toBe('AI Coach — Push & Core Builder');
      expect(parsed.workout.isCustom).toBe(true);
      expect(parsed.workout.source).toBe('chatgpt');
      expect(parsed.items).toHaveLength(4);
      // 3 built-in matches (standard-pushups, pike-pushups, hollow-body-hold) + 1 new custom (Scapular Push-ups)
      expect(parsed.matchedCount).toBe(3);
      expect(parsed.newExercises).toHaveLength(1);
      expect(parsed.newExercises[0].name).toBe('Scapular Push-ups');
      expect(parsed.newExercises[0].isCustom).toBe(true);
      expect(parsed.newExercises[0].illustrationKey).toBe('pike_pushup');

      // Verify custom workout can be scheduled via ScheduleOverride
      const override: ScheduleOverride = {
        id: 'ovr-2026-01-15',
        date: '2026-01-15',
        templateId: parsed.workout.id,
        createdAt: '2026-01-15T00:00:00Z',
      };
      const resolved = getScheduledTemplateForDate(
        '2026-01-15',
        profile,
        [override],
        [parsed.workout]
      );
      expect(resolved.id).toBe(parsed.workout.id);
    }

    // Invalid input handling
    const bad = parseChatGptWorkoutImport('Here are some tips without any JSON!', []);
    expect(bad.ok).toBe(false);
  });

  it('computes deterministic Athlete XP honestly starting at 0 XP on fresh profiles', () => {
    const fresh = calculateAthleteXp({
      completedWorkoutsCount: 0,
      recoveryLogsCount: 0,
      unlockedAchievementsCount: 0,
    });
    expect(fresh.totalXp).toBe(0);
    expect(fresh.level).toBe(1);
    expect(fresh.levelPercent).toBe(0);

    const active = calculateAthleteXp({
      completedWorkoutsCount: 6, // 300 XP
      recoveryLogsCount: 4, // 60 XP
      unlockedAchievementsCount: 2, // 200 XP
    });
    expect(active.totalXp).toBe(560);
    expect(active.level).toBe(3);
    expect(active.currentLevelXp).toBe(60);
    expect(active.workoutXp).toBe(300);
    expect(active.recoveryXp).toBe(60);
    expect(active.milestoneXp).toBe(200);
  });

  it('seeds 4-week offline preview data safely and never overwrites existing logs', async () => {
    const testDb = new CalisthenicsDB(`DemoSeedDB-${Date.now()}`);
    await initializeDatabase(testDb);

    const first = await seedOfflineDemoData(testDb, { todayStr: '2026-02-15' });
    expect(first.seeded).toBe(true);
    expect(first.sessionsCount).toBe(16);
    expect(first.unlockedCount).toBeGreaterThanOrEqual(8);

    const [sessions, sets, measurements, nutrition, recovery, achievements] = await Promise.all([
      testDb.workoutSessions.toArray(),
      testDb.setLogs.toArray(),
      testDb.bodyMeasurements.toArray(),
      testDb.nutritionLogs.toArray(),
      testDb.recoveryLogs.toArray(),
      testDb.achievements.toArray(),
    ]);
    expect(sessions).toHaveLength(16);
    expect(sets.length).toBeGreaterThan(100);
    expect(measurements).toHaveLength(6);
    expect(nutrition.filter((n) => n.date === '2026-02-15').length).toBeGreaterThanOrEqual(4);
    expect(recovery).toHaveLength(7);
    expect(achievements.length).toBeGreaterThanOrEqual(8);

    // Calling again without force must NOT overwrite existing user records
    const second = await seedOfflineDemoData(testDb, { todayStr: '2026-02-15' });
    expect(second.seeded).toBe(false);
    await testDb.delete();
  });

  it('provides a complete 2.5D anatomical athlete rig for all 18 movement types', () => {
    const keys = Object.keys(EXERCISE_TEMPO_PROFILES) as IllustrationKey[];
    expect(keys).toHaveLength(18);
    for (const k of keys) {
      const rig = ATHLETE_RIGS[k];
      expect(rig).toBeDefined();
      expect(rig.frames.length).toBeGreaterThanOrEqual(2);
      expect(rig.muscleBadge.length).toBeGreaterThan(2);
    }
  });

  it('resolves curated Coach Voice Personas and explicit system voice overrides accurately', () => {
    expect(COACH_VOICE_PRESETS).toHaveLength(6);
    const mockVoices = [
      { name: 'Microsoft Aria Online (Natural)', lang: 'en-US', voiceURI: 'aria-uri' },
      { name: 'Microsoft Guy Online (Natural)', lang: 'en-US', voiceURI: 'guy-uri' },
      { name: 'Google UK English Male', lang: 'en-GB', voiceURI: 'uk-male-uri' },
    ] as unknown as SpeechSynthesisVoice[];

    expect(resolveCoachVoice(mockVoices, 'aria-coach', '')?.voiceURI).toBe('aria-uri');
    expect(resolveCoachVoice(mockVoices, 'marcus-pro', '')?.voiceURI).toBe('guy-uri');
    expect(resolveCoachVoice(mockVoices, 'oliver-uk', '')?.voiceURI).toBe('uk-male-uri');
    // Explicit override always takes precedence over persona auto-match
    expect(resolveCoachVoice(mockVoices, 'aria-coach', 'uk-male-uri')?.voiceURI).toBe(
      'uk-male-uri'
    );
  });
});
