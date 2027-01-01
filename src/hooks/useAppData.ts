import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, initializeDatabase } from '../db/database';

export function useAppInit() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    initializeDatabase()
      .then(() => {
        if (active) setReady(true);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Database initialization failed.');
      });
    return () => {
      active = false;
    };
  }, []);

  return { ready, error };
}

export function useProfile() {
  return useLiveQuery(() => db.profile.get('default'), []);
}

export function useWorkoutSessions() {
  return useLiveQuery(() => db.workoutSessions.orderBy('date').reverse().toArray(), []) ?? [];
}

export function useSetLogs() {
  return useLiveQuery(() => db.setLogs.toArray(), []) ?? [];
}

export function useBodyMeasurements() {
  return useLiveQuery(() => db.bodyMeasurements.orderBy('date').reverse().toArray(), []) ?? [];
}

export function useNutritionLogs(date?: string) {
  return (
    useLiveQuery(
      () =>
        date
          ? db.nutritionLogs.where('date').equals(date).toArray()
          : db.nutritionLogs.orderBy('date').reverse().toArray(),
      [date]
    ) ?? []
  );
}

export function useRecoveryLogs() {
  return useLiveQuery(() => db.recoveryLogs.orderBy('date').reverse().toArray(), []) ?? [];
}

export function useScheduleOverrides() {
  return useLiveQuery(() => db.scheduleOverrides.toArray(), []) ?? [];
}

export function useAchievementRecords() {
  return useLiveQuery(() => db.achievements.toArray(), []) ?? [];
}

export function useCustomExercises() {
  return useLiveQuery(() => db.customExercises.orderBy('name').toArray(), []) ?? [];
}

export function useCustomWorkouts() {
  return useLiveQuery(() => db.customWorkouts.orderBy('createdAt').reverse().toArray(), []) ?? [];
}

export function usePlanSetups() {
  return useLiveQuery(() => db.planSetups.orderBy('updatedAt').reverse().toArray(), []) ?? [];
}

export function useActivePlanSetup(activePlanId?: string | null) {
  return useLiveQuery(
    async () => {
      if (!activePlanId) return null;
      const found = await db.planSetups.get(activePlanId);
      return found && found.status === 'active' ? found : null;
    },
    [activePlanId]
  );
}
