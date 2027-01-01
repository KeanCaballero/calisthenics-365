import Dexie, { type Table } from 'dexie';
import type {
  AchievementRecord,
  BodyMeasurement,
  Exercise,
  NutritionLog,
  PlanSetupRecord,
  RecoveryLog,
  ScheduleOverride,
  SetLog,
  UserProfile,
  WorkoutSession,
  WorkoutTemplate,
} from '../types';
import { getLocalDateString } from '../utils/dates';

export const CURRENT_SCHEMA_VERSION = 3;

export class CalisthenicsDB extends Dexie {
  profile!: Table<UserProfile, string>;
  workoutSessions!: Table<WorkoutSession, string>;
  setLogs!: Table<SetLog, string>;
  bodyMeasurements!: Table<BodyMeasurement, string>;
  nutritionLogs!: Table<NutritionLog, string>;
  recoveryLogs!: Table<RecoveryLog, string>;
  scheduleOverrides!: Table<ScheduleOverride, string>;
  achievements!: Table<AchievementRecord, string>;
  customExercises!: Table<Exercise, string>;
  customWorkouts!: Table<WorkoutTemplate, string>;
  planSetups!: Table<PlanSetupRecord, string>;

  constructor(name = 'Calisthenics365DB') {
    super(name);
    this.version(1).stores({
      profile: 'id',
      workoutSessions: 'id, templateId, date, status, type, [date+status]',
      setLogs: 'id, sessionId, exerciseId, [sessionId+exerciseId], createdAt',
      bodyMeasurements: 'id, date, createdAt',
      nutritionLogs: 'id, date, meal, [date+meal], createdAt',
      recoveryLogs: 'id, date, status, createdAt',
      scheduleOverrides: 'id, date, templateId',
      achievements: 'id, unlockedAt',
    });
    this.version(2).stores({
      profile: 'id',
      workoutSessions: 'id, templateId, date, status, type, [date+status]',
      setLogs: 'id, sessionId, exerciseId, [sessionId+exerciseId], createdAt',
      bodyMeasurements: 'id, date, createdAt',
      nutritionLogs: 'id, date, meal, [date+meal], createdAt',
      recoveryLogs: 'id, date, status, createdAt',
      scheduleOverrides: 'id, date, templateId',
      achievements: 'id, unlockedAt',
      customExercises: 'id, category, name, createdAt',
      customWorkouts: 'id, type, createdAt',
    });
    this.version(3).stores({
      profile: 'id',
      workoutSessions: 'id, templateId, date, status, type, [date+status]',
      setLogs: 'id, sessionId, exerciseId, [sessionId+exerciseId], createdAt',
      bodyMeasurements: 'id, date, createdAt',
      nutritionLogs: 'id, date, meal, [date+meal], createdAt',
      recoveryLogs: 'id, date, status, createdAt',
      scheduleOverrides: 'id, date, templateId',
      achievements: 'id, unlockedAt',
      customExercises: 'id, category, name, createdAt',
      customWorkouts: 'id, type, createdAt',
      planSetups: 'id, status, fingerprint, createdAt, updatedAt, appliedAt',
    });
  }
}

export const db = new CalisthenicsDB();

export function createDefaultProfile(today = getLocalDateString()): UserProfile {
  const now = new Date().toISOString();
  return {
    id: 'default',
    name: 'Kean',
    age: 21,
    heightCm: 167,
    weightKg: 55,
    goal: 'Overall fitness and athletic physique',
    experience: 'Beginner',
    trainingLocation: 'Home',
    availableEquipment: [],
    reportedLimitations: [],
    pushupBaseline: {
      minimum: 5,
      maximum: 10,
    },
    pullupBaseline: {
      reportedMinimum: 4,
      reportedMaximum: 8,
      currentEquipmentAccess: false,
    },
    availableWorkoutDays: [1, 3, 5], // Mon, Wed, Fri
    preferredWorkoutDurationMin: 35,
    unitSystem: 'metric',
    calorieTarget: null,
    proteinTargetOverride: null,
    notificationsEnabled: false,
    appearance: 'dark',
    challengeDurationMonths: 12,
    intensityLevel: 'moderate',
    onboardingCompleted: true,
    programStartDate: today,
    currentPhaseId: 'phase-1',
    lastBackupAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

export async function initializeDatabase(database: CalisthenicsDB = db): Promise<UserProfile> {
  const existing = await database.profile.get('default');
  if (existing) {
    // Backfill newly added challenge/intensity defaults without touching history
    if (
      !existing.challengeDurationMonths ||
      !existing.intensityLevel ||
      existing.onboardingCompleted === undefined
    ) {
      const patched: UserProfile = {
        ...existing,
        challengeDurationMonths: existing.challengeDurationMonths ?? 12,
        intensityLevel: existing.intensityLevel ?? 'moderate',
        onboardingCompleted: existing.onboardingCompleted ?? true,
      };
      await database.profile.put(patched);
      return patched;
    }
    return existing;
  }
  const initialProfile = createDefaultProfile();
  await database.profile.put(initialProfile);
  return initialProfile;
}

export async function resetLocalDatabaseForNewUser(
  profileOverrides: Partial<UserProfile>
): Promise<UserProfile> {
  const base = createDefaultProfile();
  const nextProfile: UserProfile = {
    ...base,
    ...profileOverrides,
    id: 'default',
    updatedAt: new Date().toISOString(),
  };
  await db.transaction(
    'rw',
    [
      db.profile,
      db.workoutSessions,
      db.setLogs,
      db.bodyMeasurements,
      db.nutritionLogs,
      db.recoveryLogs,
      db.scheduleOverrides,
      db.achievements,
      db.customExercises,
      db.customWorkouts,
      db.planSetups,
    ],
    async () => {
      await Promise.all([
        db.profile.clear(),
        db.workoutSessions.clear(),
        db.setLogs.clear(),
        db.bodyMeasurements.clear(),
        db.nutritionLogs.clear(),
        db.recoveryLogs.clear(),
        db.scheduleOverrides.clear(),
        db.achievements.clear(),
        db.customExercises.clear(),
        db.customWorkouts.clear(),
        db.planSetups.clear(),
      ]);
      await db.profile.put(nextProfile);
    }
  );
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem('cali365_active_workout_draft_v1');
    } catch {
      // ignore storage access errors
    }
  }
  return nextProfile;
}
