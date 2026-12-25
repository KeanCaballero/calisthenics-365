import Dexie, { type Table } from 'dexie';
import type {
  AchievementRecord,
  BodyMeasurement,
  NutritionLog,
  RecoveryLog,
  ScheduleOverride,
  SetLog,
  UserProfile,
  WorkoutSession,
} from '../types';
import { getLocalDateString } from '../utils/dates';

export const CURRENT_SCHEMA_VERSION = 1;

export class CalisthenicsDB extends Dexie {
  profile!: Table<UserProfile, string>;
  workoutSessions!: Table<WorkoutSession, string>;
  setLogs!: Table<SetLog, string>;
  bodyMeasurements!: Table<BodyMeasurement, string>;
  nutritionLogs!: Table<NutritionLog, string>;
  recoveryLogs!: Table<RecoveryLog, string>;
  scheduleOverrides!: Table<ScheduleOverride, string>;
  achievements!: Table<AchievementRecord, string>;

  constructor(name = 'Calisthenics365DB') {
    super(name);
    this.version(CURRENT_SCHEMA_VERSION).stores({
      profile: 'id',
      workoutSessions: 'id, templateId, date, status, type, [date+status]',
      setLogs: 'id, sessionId, exerciseId, [sessionId+exerciseId], createdAt',
      bodyMeasurements: 'id, date, createdAt',
      nutritionLogs: 'id, date, meal, [date+meal], createdAt',
      recoveryLogs: 'id, date, status, createdAt',
      scheduleOverrides: 'id, date, templateId',
      achievements: 'id, unlockedAt',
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
    return existing;
  }
  const initialProfile = createDefaultProfile();
  await database.profile.put(initialProfile);
  return initialProfile;
}
