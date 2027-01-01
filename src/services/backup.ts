import { CURRENT_SCHEMA_VERSION, db } from '../db/database';
import type { BackupPayload } from '../types';

export async function createBackupPayload(): Promise<BackupPayload> {
  const [
    profile,
    workoutSessions,
    setLogs,
    bodyMeasurements,
    nutritionLogs,
    recoveryLogs,
    scheduleOverrides,
    achievements,
    customExercises,
    customWorkouts,
    planSetups,
  ] = await Promise.all([
    db.profile.toArray(),
    db.workoutSessions.toArray(),
    db.setLogs.toArray(),
    db.bodyMeasurements.toArray(),
    db.nutritionLogs.toArray(),
    db.recoveryLogs.toArray(),
    db.scheduleOverrides.toArray(),
    db.achievements.toArray(),
    db.customExercises.toArray(),
    db.customWorkouts.toArray(),
    db.planSetups.toArray(),
  ]);

  const now = new Date().toISOString();
  await db.profile.update('default', { lastBackupAt: now });

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: now,
    appName: 'Calisthenics 365',
    data: {
      profile,
      workoutSessions,
      setLogs,
      bodyMeasurements,
      nutritionLogs,
      recoveryLogs,
      scheduleOverrides,
      achievements,
      customExercises,
      customWorkouts,
      planSetups,
    },
  };
}

export function validateBackupPayload(raw: unknown): {
  valid: boolean;
  error?: string;
  payload?: BackupPayload;
  summary?: {
    sessions: number;
    setLogs: number;
    measurements: number;
    nutrition: number;
    recovery: number;
  };
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Backup file is not a valid JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.appName !== 'Calisthenics 365') {
    return { valid: false, error: 'This file is not a Calisthenics 365 backup.' };
  }
  if (typeof obj.schemaVersion !== 'number' || obj.schemaVersion > CURRENT_SCHEMA_VERSION) {
    return {
      valid: false,
      error: `Unsupported backup schema version (${String(obj.schemaVersion)}).`,
    };
  }
  const data = obj.data as Record<string, unknown> | undefined;
  if (!data || typeof data !== 'object') {
    return { valid: false, error: 'Backup file is missing the data section.' };
  }

  const requiredArrays = [
    'profile',
    'workoutSessions',
    'setLogs',
    'bodyMeasurements',
    'nutritionLogs',
    'recoveryLogs',
    'scheduleOverrides',
    'achievements',
  ];

  for (const key of requiredArrays) {
    if (!Array.isArray(data[key])) {
      return { valid: false, error: `Backup file is missing valid "${key}" records.` };
    }
  }

  const payload = obj as unknown as BackupPayload;
  return {
    valid: true,
    payload,
    summary: {
      sessions: payload.data.workoutSessions.length,
      setLogs: payload.data.setLogs.length,
      measurements: payload.data.bodyMeasurements.length,
      nutrition: payload.data.nutritionLogs.length,
      recovery: payload.data.recoveryLogs.length,
    },
  };
}

export async function importBackupPayload(
  payload: BackupPayload,
  mode: 'replace' | 'merge'
): Promise<void> {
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
      if (mode === 'replace') {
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
      }

      // bulkPut uses primary key `id`, preventing duplicates cleanly in both replace and merge modes
      if (payload.data.profile.length > 0) await db.profile.bulkPut(payload.data.profile);
      if (payload.data.workoutSessions.length > 0)
        await db.workoutSessions.bulkPut(payload.data.workoutSessions);
      if (payload.data.setLogs.length > 0) await db.setLogs.bulkPut(payload.data.setLogs);
      if (payload.data.bodyMeasurements.length > 0)
        await db.bodyMeasurements.bulkPut(payload.data.bodyMeasurements);
      if (payload.data.nutritionLogs.length > 0)
        await db.nutritionLogs.bulkPut(payload.data.nutritionLogs);
      if (payload.data.recoveryLogs.length > 0)
        await db.recoveryLogs.bulkPut(payload.data.recoveryLogs);
      if (payload.data.scheduleOverrides.length > 0)
        await db.scheduleOverrides.bulkPut(payload.data.scheduleOverrides);
      if (payload.data.achievements.length > 0)
        await db.achievements.bulkPut(payload.data.achievements);
      if (Array.isArray(payload.data.customExercises) && payload.data.customExercises.length > 0)
        await db.customExercises.bulkPut(payload.data.customExercises);
      if (Array.isArray(payload.data.customWorkouts) && payload.data.customWorkouts.length > 0)
        await db.customWorkouts.bulkPut(payload.data.customWorkouts);
      if (Array.isArray(payload.data.planSetups) && payload.data.planSetups.length > 0)
        await db.planSetups.bulkPut(payload.data.planSetups);
    }
  );
}

export function downloadJsonFile(payload: BackupPayload): void {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const datePart = new Date().toISOString().slice(0, 10);
  const a = document.createElement('a');
  a.href = url;
  a.download = `calisthenics-365-backup-${datePart}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
