export type ExperienceLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export type IntensityLevel = 'easy' | 'moderate' | 'hard' | 'max';

export type ChallengeDurationMonths = 3 | 6 | 12;

export type EquipmentItem =
  | 'pull_up_bar'
  | 'gymnastic_rings'
  | 'resistance_bands'
  | 'parallettes'
  | 'dip_station'
  | 'jump_rope';

export type ExerciseCategory =
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Arms'
  | 'Core'
  | 'Quadriceps'
  | 'Hamstrings'
  | 'Glutes'
  | 'Calves'
  | 'Cardio'
  | 'Mobility';

export type TrackingType =
  | 'reps'
  | 'seconds'
  | 'reps_per_side'
  | 'seconds_per_side'
  | 'minutes';

export type ProgressionDecision = 'Progress' | 'Maintain' | 'Regress' | 'Recover';

export interface UserProfile {
  id: 'default';
  name: string;
  age: number;
  heightCm: number;
  weightKg: number;
  goal: string;
  experience: ExperienceLevel;
  trainingLocation: string;
  availableEquipment: EquipmentItem[];
  reportedLimitations: string[];
  pushupBaseline: {
    minimum: number;
    maximum: number;
  };
  pullupBaseline: {
    reportedMinimum: number;
    reportedMaximum: number;
    currentEquipmentAccess: boolean;
  };
  availableWorkoutDays: number[]; // 0 = Sun, 1 = Mon, ..., 6 = Sat
  preferredWorkoutDurationMin: number;
  unitSystem: 'metric' | 'imperial';
  calorieTarget: number | null; // Optional; maintenance-oriented by default
  proteinTargetOverride: { min: number; max: number } | null;
  notificationsEnabled: boolean;
  appearance: 'dark' | 'oled';
  challengeDurationMonths?: ChallengeDurationMonths;
  intensityLevel?: IntensityLevel;
  onboardingCompleted?: boolean;
  programStartDate: string; // YYYY-MM-DD
  currentPhaseId: PhaseId;
  lastBackupAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type PhaseId = 'phase-1' | 'phase-2' | 'phase-3' | 'phase-4';

export type IllustrationKey =
  | 'pushup'
  | 'squat'
  | 'snow_angel'
  | 'glute_bridge'
  | 'dead_bug'
  | 'pike_pushup'
  | 'lunge'
  | 'bicep_curl'
  | 'hip_hinge'
  | 'side_plank'
  | 'ytw_raise'
  | 'pullup'
  | 'hollow_hold'
  | 'l_sit'
  | 'handstand'
  | 'cardio'
  | 'mobility'
  | 'calf_raise';

export interface Exercise {
  id: string;
  name: string;
  category: ExerciseCategory;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  equipmentRequired: EquipmentItem[];
  equipmentDependent: boolean;
  difficulty: ExperienceLevel;
  trackingType: TrackingType;
  defaultSetsMin: number;
  defaultSetsMax: number;
  defaultTargetMin: number;
  defaultTargetMax: number;
  startingPosition: string;
  steps: string[];
  breathingGuidance: string;
  commonMistakes: string[];
  easierVariations: string[];
  harderVariations: string[];
  safetyNotes: string;
  illustrationKey: IllustrationKey;
  isCustom?: boolean;
  createdAt?: string;
}

export interface ProgramPhase {
  id: PhaseId;
  order: number;
  name: string;
  shortName: string;
  durationLabel: string;
  goal: string;
  objectives: string[];
  progressionTracks: {
    movement: string;
    path: string[];
  }[];
  unlockRequirements: string[];
  equipmentNotice?: string;
}

export interface TemplateExercise {
  exerciseId: string;
  setsMin: number;
  setsMax: number;
  targetMin: number;
  targetMax: number;
  trackingType: TrackingType;
  restSeconds: number;
  notes?: string;
}

export type WorkoutType = 'strength' | 'cardio' | 'recovery' | 'rest';

export interface WorkoutTemplate {
  id: string;
  name: string;
  subtitle: string;
  type: WorkoutType;
  phaseId: PhaseId;
  estimatedDurationMin: number;
  exercises: TemplateExercise[];
  description: string;
  isCustom?: boolean;
  source?: 'chatgpt' | 'manual';
  coachNotes?: string;
  createdAt?: string;
}

export type AiPromptPreset =
  | 'build_workout'
  | 'review_progress'
  | 'break_plateau'
  | 'meal_plan';

export interface ScheduleOverride {
  id: string;
  date: string; // YYYY-MM-DD
  templateId: string;
  reason?: string;
  createdAt: string;
}

export interface SkippedExercise {
  exerciseId: string;
  reason: string;
}

export interface SubstitutedExercise {
  originalId: string;
  replacementId: string;
}

export interface WorkoutSession {
  id: string;
  templateId: string;
  templateName: string;
  type: 'strength' | 'cardio' | 'recovery';
  date: string; // YYYY-MM-DD
  startedAt: string;
  completedAt: string | null;
  durationSeconds: number;
  status: 'in_progress' | 'completed' | 'abandoned';
  perceivedDifficulty: 1 | 2 | 3 | 4 | 5 | null;
  notes: string;
  skippedExercises: SkippedExercise[];
  substitutedExercises: SubstitutedExercise[];
  cardioMinutes?: number;
}

export interface SetLog {
  id: string;
  sessionId: string;
  exerciseId: string;
  setNumber: number;
  plannedTarget: number;
  completedValue: number;
  rir: number | null;
  completed: boolean;
  difficulty: 'easy' | 'moderate' | 'hard' | 'max';
  notes: string;
  createdAt: string;
}

export interface BodyMeasurement {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg: number | null;
  waistCm: number | null;
  chestCm: number | null;
  armCm: number | null;
  thighCm: number | null;
  photoDataUrl: string | null;
  notes: string;
  createdAt: string;
}

export type MealCategory = 'Breakfast' | 'Lunch' | 'Snack' | 'Dinner';

export interface NutritionLog {
  id: string;
  date: string; // YYYY-MM-DD
  meal: MealCategory;
  foodName: string;
  servingQuantity: string;
  proteinG: number;
  calories: number | null;
  carbsG: number | null;
  fatG: number | null;
  createdAt: string;
}

export type RecoveryStatus =
  | 'feeling_good'
  | 'normal_fatigue'
  | 'moderately_sore'
  | 'very_tired';

export interface RecoveryLog {
  id: string;
  date: string; // YYYY-MM-DD
  sleepHours: number;
  energyLevel: 1 | 2 | 3 | 4 | 5;
  sorenessLevel: 1 | 2 | 3 | 4 | 5;
  status: RecoveryStatus;
  waterLiters: number;
  mood: string;
  mobilityCompleted: boolean;
  markedRecoveryDay: boolean;
  sharpPainReported: boolean;
  notes: string;
  createdAt: string;
}

export interface AchievementDefinition {
  id: string;
  category: 'Consistency' | 'Strength' | 'Fitness' | 'Program';
  title: string;
  description: string;
  requirementText: string;
  target: number;
}

export interface AchievementRecord {
  id: string;
  unlockedAt: string;
}

export interface ProgressionEvaluation {
  exerciseId: string;
  exerciseName: string;
  decision: ProgressionDecision;
  reason: string;
  currentTarget: string;
  recommendedAction: string;
  nextVariationName?: string;
  sessionsEvaluated: number;
}

export interface BackupPayload {
  schemaVersion: number;
  exportedAt: string;
  appName: 'Calisthenics 365';
  data: {
    profile: UserProfile[];
    workoutSessions: WorkoutSession[];
    setLogs: SetLog[];
    bodyMeasurements: BodyMeasurement[];
    nutritionLogs: NutritionLog[];
    recoveryLogs: RecoveryLog[];
    scheduleOverrides: ScheduleOverride[];
    achievements: AchievementRecord[];
    customExercises?: Exercise[];
    customWorkouts?: WorkoutTemplate[];
  };
}
