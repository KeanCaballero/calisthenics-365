import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bar,
  BarChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  Camera,
  ChevronDown,
  ChevronUp,
  History,
  Plus,
  Scale,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { EXERCISE_MAP } from '../data/exercises';
import { db } from '../db/database';
import {
  useAchievementRecords,
  useBodyMeasurements,
  useProfile,
  useRecoveryLogs,
  useSetLogs,
  useWorkoutSessions,
} from '../hooks/useAppData';
import { motionTokens } from '../lib/motionTokens';
import { evaluateAchievements } from '../services/achievements';
import {
  calculateAthleteXp,
  calculateBmi,
  formatWeight,
  getExercisePersonalRecord,
} from '../services/metrics';
import type { BodyMeasurement } from '../types';
import {
  formatDuration,
  formatShortDate,
  getLocalDateString,
  getWeekDates,
} from '../utils/dates';
import { ChartTooltip } from '../components/ChartTooltip';
import { OriginMenuSelect } from '../components/MicroInteractions';
import { useToast } from '../components/ToastProvider';
import {
  Badge,
  Card,
  EmptyState,
  PageSkeleton,
  SectionHeader,
  StatTile,
} from '../components/UiPrimitives';

const TRACKED_EXERCISES = [
  { id: 'standard-pushups', label: 'Standard Push-ups', unit: 'reps' },
  { id: 'bodyweight-squats', label: 'Bodyweight Squats', unit: 'reps' },
  { id: 'pike-pushups', label: 'Pike Push-ups', unit: 'reps' },
  { id: 'side-planks', label: 'Side Planks', unit: 'sec' },
  { id: 'dead-bugs', label: 'Dead Bugs', unit: '/side' },
  { id: 'pull-ups', label: 'Pull-ups', unit: 'reps' },
];

export const ProgressPage: React.FC = () => {
  const { showToast } = useToast();
  const profile = useProfile();
  const sessions = useWorkoutSessions();
  const setLogs = useSetLogs();
  const measurements = useBodyMeasurements();
  const recoveryLogs = useRecoveryLogs();
  const achievementRecords = useAchievementRecords();

  const [rangeFilter, setRangeFilter] = useState<'weekly' | 'monthly'>('monthly');
  const [chartExerciseId, setChartExerciseId] = useState('standard-pushups');
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);

  const [date, setDate] = useState(getLocalDateString());
  const [weightKg, setWeightKg] = useState('');
  const [waistCm, setWaistCm] = useState('');
  const [chestCm, setChestCm] = useState('');
  const [armCm, setArmCm] = useState('');
  const [thighCm, setThighCm] = useState('');
  const [notes, setNotes] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const completedSessions = useMemo(
    () => sessions.filter((s) => s.status === 'completed'),
    [sessions]
  );
  const completedSessionIds = useMemo(
    () => new Set(completedSessions.map((s) => s.id)),
    [completedSessions]
  );

  const cutoffDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - (rangeFilter === 'weekly' ? 7 : 30));
    return getLocalDateString(d);
  }, [rangeFilter]);

  const weightChartData = useMemo(() => {
    return measurements
      .filter((m) => m.weightKg !== null && m.date >= cutoffDate)
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((m) => ({
        date: formatShortDate(m.date),
        weight: m.weightKg as number,
      }));
  }, [measurements, cutoffDate]);

  const exerciseChartData = useMemo(() => {
    const bySession = new Map<string, number>();
    for (const log of setLogs) {
      if (
        log.exerciseId === chartExerciseId &&
        log.completed &&
        completedSessionIds.has(log.sessionId)
      ) {
        const cur = bySession.get(log.sessionId) ?? 0;
        if (log.completedValue > cur) bySession.set(log.sessionId, log.completedValue);
      }
    }
    return completedSessions
      .filter((s) => bySession.has(s.id) && s.date >= cutoffDate)
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((s) => ({
        date: formatShortDate(s.date),
        best: bySession.get(s.id) ?? 0,
      }));
  }, [completedSessions, setLogs, completedSessionIds, chartExerciseId, cutoffDate]);

  const weeklyBars = useMemo(() => {
    const weeks: { label: string; strength: number; cardio: number }[] = [];
    const today = new Date();
    for (let i = 5; i >= 0; i--) {
      const ref = new Date(today);
      ref.setDate(today.getDate() - i * 7);
      const dates = getWeekDates(getLocalDateString(ref));
      const set = new Set(dates);
      const strength = completedSessions.filter(
        (s) => set.has(s.date) && s.type === 'strength'
      ).length;
      const cardio = completedSessions.filter(
        (s) => set.has(s.date) && s.type === 'cardio'
      ).length;
      weeks.push({
        label: formatShortDate(dates[0]),
        strength,
        cardio,
      });
    }
    return weeks;
  }, [completedSessions]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2.5 * 1024 * 1024) {
      setFormError('Please keep optional progress photos under 2.5 MB for local storage.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
        setFormError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveMeasurement = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedWeight = weightKg ? Number(weightKg) : null;
    const parsedWaist = waistCm ? Number(waistCm) : null;
    const parsedChest = chestCm ? Number(chestCm) : null;
    const parsedArm = armCm ? Number(armCm) : null;
    const parsedThigh = thighCm ? Number(thighCm) : null;

    if (
      parsedWeight === null &&
      parsedWaist === null &&
      parsedChest === null &&
      parsedArm === null &&
      parsedThigh === null &&
      !photoDataUrl
    ) {
      setFormError('Enter at least one measurement or optional photo before saving.');
      return;
    }

    if (parsedWeight !== null && (parsedWeight < 25 || parsedWeight > 250)) {
      setFormError('Please enter a realistic bodyweight between 25 and 250 kg.');
      return;
    }

    const record: BodyMeasurement = {
      id: `bm-${Date.now()}`,
      date,
      weightKg: parsedWeight,
      waistCm: parsedWaist,
      chestCm: parsedChest,
      armCm: parsedArm,
      thighCm: parsedThigh,
      photoDataUrl,
      notes: notes.trim(),
      createdAt: new Date().toISOString(),
    };

    await db.bodyMeasurements.put(record);
    if (parsedWeight !== null) {
      await db.profile.update('default', {
        weightKg: parsedWeight,
        updatedAt: new Date().toISOString(),
      });
    }

    setWeightKg('');
    setWaistCm('');
    setChestCm('');
    setArmCm('');
    setThighCm('');
    setNotes('');
    setPhotoDataUrl(null);
    showToast({ message: `Saved measurement for ${formatShortDate(date)}`, tone: 'lime' });
  };

  const handleDeleteMeasurement = async (item: BodyMeasurement) => {
    await db.bodyMeasurements.delete(item.id);
    showToast({
      message: 'Measurement removed',
      tone: 'neutral',
      actionLabel: 'Undo',
      onAction: () => {
        void db.bodyMeasurements.put(item);
      },
    });
  };

  if (!profile) return <PageSkeleton />;

  const latestWeight =
    measurements.find((m) => m.weightKg !== null)?.weightKg ?? profile.weightKg;
  const bmi = calculateBmi(profile.heightCm, latestWeight);
  const unlockedMilestonesCount = evaluateAchievements(
    profile,
    sessions,
    setLogs,
    achievementRecords
  ).filter((a) => a.unlocked).length;
  const athleteXp = calculateAthleteXp({
    completedWorkoutsCount: completedSessions.length,
    recoveryLogsCount: recoveryLogs.length,
    unlockedAchievementsCount: unlockedMilestonesCount,
  });
  const selectedExerciseMeta =
    TRACKED_EXERCISES.find((ex) => ex.id === chartExerciseId) ?? TRACKED_EXERCISES[0];

  return (
    <div className="space-y-7">
      <SectionHeader
        title="Progress Tracker"
        subtitle="Track real strength personal records, Athlete XP, bodyweight measurements, and workout history. All charts use your actual saved logs."
        action={
          <div className="inline-flex rounded-full bg-[#121418] border border-[#262930] p-1">
            <button
              type="button"
              onClick={() => setRangeFilter('weekly')}
              className={`pressable min-h-[38px] px-4 py-1.5 rounded-full text-xs font-semibold ${
                rangeFilter === 'weekly' ? 'bg-[#9FE823] text-[#090A0C]' : 'text-[#A5A5AA]'
              }`}
            >
              7 Days
            </button>
            <button
              type="button"
              onClick={() => setRangeFilter('monthly')}
              className={`pressable min-h-[38px] px-4 py-1.5 rounded-full text-xs font-semibold ${
                rangeFilter === 'monthly' ? 'bg-[#9FE823] text-[#090A0C]' : 'text-[#A5A5AA]'
              }`}
            >
              30 Days
            </button>
          </div>
        }
      />

      {/* Active Plan Baseline Benchmarks & Assessment Targets (planned, never fabricated PRs) */}
      {profile.assessmentTargets && (
        <Card className="border-[#9FE823]/30 bg-[#11150F] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge tone="lime">Baseline &amp; Assessment Targets</Badge>
              {profile.assessmentTargets.frequencyDays && (
                <Badge tone="neutral">
                  Re-test every {profile.assessmentTargets.frequencyDays} days
                </Badge>
              )}
            </div>
            <span className="text-[11px] text-[#A5A5AA]">
              Planned targets · Actual PRs come strictly from logged sets
            </span>
          </div>
          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            {profile.assessmentTargets.startingBenchmarks &&
              profile.assessmentTargets.startingBenchmarks.length > 0 && (
                <div className="rounded-xl bg-[#0A0C0F] border border-[#222731] p-3 space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#9FE823]">
                    Starting Benchmarks
                  </p>
                  <ul className="space-y-1 text-[#D1D5DB]">
                    {profile.assessmentTargets.startingBenchmarks.map((b, i) => (
                      <li key={i}>• {b}</li>
                    ))}
                  </ul>
                </div>
              )}
            {profile.assessmentTargets.milestones &&
              profile.assessmentTargets.milestones.length > 0 && (
                <div className="rounded-xl bg-[#0A0C0F] border border-[#222731] p-3 space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#9FE823]">
                    Planned Milestones
                  </p>
                  <ul className="space-y-1 text-[#D1D5DB]">
                    {profile.assessmentTargets.milestones.map((m, i) => (
                      <li key={i}>• {m}</li>
                    ))}
                  </ul>
                </div>
              )}
          </div>
        </Card>
      )}

      {/* Deterministic Athlete XP & Rank Breakdown */}
      <Card className="border-[#9FE823]/25 bg-gradient-to-r from-[#121610] via-[#121418] to-[#121418]">
        <div className="grid md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-5 flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#213600]/80 border border-[#9FE823]/45 flex items-center justify-center shrink-0">
              <Award className="w-6 h-6 text-[#9FE823]" />
            </div>
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#9FE823]">
                Level {athleteXp.level} · {athleteXp.rankTitle}
              </p>
              <p className="font-display text-3xl font-extrabold text-white tabular-nums leading-tight">
                {athleteXp.totalXp} XP
              </p>
              <p className="text-[11px] text-[#A5A5AA]">
                {athleteXp.currentLevelXp} / {athleteXp.nextLevelXp} XP toward Level{' '}
                {athleteXp.level + 1}
              </p>
            </div>
          </div>

          <div className="md:col-span-7 grid grid-cols-3 gap-2.5">
            <div className="surface-inset rounded-xl p-3">
              <p className="text-[11px] text-[#A5A5AA]">Workouts</p>
              <p className="font-mono text-lg font-bold text-[#9FE823] tabular-nums mt-0.5">
                +{athleteXp.workoutXp} XP
              </p>
              <p className="text-[10px] text-[#71717A]">50 XP / session</p>
            </div>
            <div className="surface-inset rounded-xl p-3">
              <p className="text-[11px] text-[#A5A5AA]">Recovery</p>
              <p className="font-mono text-lg font-bold text-[#C4F970] tabular-nums mt-0.5">
                +{athleteXp.recoveryXp} XP
              </p>
              <p className="text-[10px] text-[#71717A]">15 XP / check-in</p>
            </div>
            <div className="surface-inset rounded-xl p-3">
              <p className="text-[11px] text-[#A5A5AA]">Milestones</p>
              <p className="font-mono text-lg font-bold text-white tabular-nums mt-0.5">
                +{athleteXp.milestoneXp} XP
              </p>
              <p className="text-[10px] text-[#71717A]">100 XP / unlock</p>
            </div>
          </div>
        </div>
      </Card>

      {/* Strength Personal Records */}
      <section className="space-y-3">
        <h2 className="text-xl font-display font-bold tracking-tight text-white">
          Strength Personal Records
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {TRACKED_EXERCISES.map((item) => {
            const pr = getExercisePersonalRecord(item.id, setLogs, completedSessionIds);
            const isPullupWithoutBar =
              item.id === 'pull-ups' &&
              !profile.availableEquipment.includes('pull_up_bar');
            return (
              <StatTile
                key={item.id}
                label={item.label}
                value={
                  pr !== null ? `${pr} ${item.unit}` : isPullupWithoutBar ? 'No bar' : '—'
                }
                sublabel={
                  pr !== null
                    ? 'Best logged set'
                    : isPullupWithoutBar
                      ? 'Add bar in Settings'
                      : 'Not logged yet'
                }
                accent={pr !== null}
              />
            );
          })}
        </div>
      </section>

      {/* Charts Grid */}
      <div className="grid lg:grid-cols-2 gap-5">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-xl font-display font-bold tracking-tight text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#9FE823]" />
                Exercise Progression
              </h3>
              <p className="text-xs text-[#A5A5AA]">Best set per completed session</p>
            </div>
            <OriginMenuSelect
              ariaLabel="Select exercise for progression chart"
              value={chartExerciseId}
              onChange={setChartExerciseId}
              menuWidthClass="w-52"
              options={TRACKED_EXERCISES.map((ex) => ({
                value: ex.id,
                label: ex.label,
              }))}
            />
          </div>

          {exerciseChartData.length >= 2 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={exerciseChartData}>
                  <XAxis dataKey="date" stroke="#71717A" fontSize={11} tickLine={false} />
                  <YAxis stroke="#71717A" fontSize={11} tickLine={false} width={34} />
                  <Tooltip
                    content={
                      <ChartTooltip
                        unit={selectedExerciseMeta.unit}
                        valueLabel="Best Set"
                      />
                    }
                  />
                  <Line
                    type="monotone"
                    dataKey="best"
                    name="Best Set"
                    stroke="#9FE823"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: '#9FE823' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={<TrendingUp className="w-5 h-5" />}
              title="Need 2+ logged sessions"
              description="Complete at least two sessions with this exercise in the selected timeframe to plot its real progression curve."
            />
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-xl font-display font-bold tracking-tight text-white flex items-center gap-2">
                <Scale className="w-4 h-4 text-[#9FE823]" />
                Bodyweight Trend
              </h3>
              <p className="text-xs text-[#A5A5AA]">
                Current: {formatWeight(latestWeight, profile.unitSystem)} · Informational BMI {bmi.value}
              </p>
            </div>
          </div>

          {weightChartData.length >= 2 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weightChartData}>
                  <XAxis dataKey="date" stroke="#71717A" fontSize={11} tickLine={false} />
                  <YAxis
                    stroke="#71717A"
                    fontSize={11}
                    tickLine={false}
                    domain={['dataMin - 1', 'dataMax + 1']}
                    width={36}
                  />
                  <Tooltip content={<ChartTooltip unit="kg" valueLabel="Weight" />} />
                  <Line
                    type="monotone"
                    dataKey="weight"
                    name="Weight"
                    stroke="#9FE823"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: '#9FE823' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={<Scale className="w-5 h-5" />}
              title="Record weigh-ins to view trend"
              description="Use the Body Measurements form below to record your weight. BMI is shown for reference only—never as a sole indicator of fitness."
            />
          )}
        </Card>
      </div>

      {/* Weekly Completion Bar Chart */}
      <Card>
        <div className="mb-4">
          <h3 className="text-xl font-display font-bold tracking-tight text-white">
            Weekly Workout Completion (Last 6 Weeks)
          </h3>
          <p className="text-xs text-[#A5A5AA]">
            Completed strength and cardio sessions grouped by week
          </p>
        </div>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weeklyBars}>
              <XAxis dataKey="label" stroke="#71717A" fontSize={11} tickLine={false} />
              <YAxis stroke="#71717A" fontSize={11} tickLine={false} allowDecimals={false} width={28} />
              <Tooltip
                cursor={{ fill: 'rgba(159,232,35,0.06)' }}
                content={<ChartTooltip unit="sessions" />}
              />
              <Bar dataKey="strength" name="Strength" fill="#9FE823" radius={[6, 6, 0, 0]} />
              <Bar dataKey="cardio" name="Cardio" fill="#C4F970" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Body Measurement Entry + Log */}
      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5">
          <h3 className="text-xl font-display font-bold tracking-tight text-white mb-1">
            Log Body Measurements
          </h3>
          <p className="text-xs text-[#A5A5AA] mb-4">
            All fields are optional. Progress photos stay strictly on your device and are never required.
          </p>

          <form onSubmit={handleSaveMeasurement} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#A5A5AA] mb-1">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#060709] border border-[#262930] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5AA] mb-1">Weight (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="55.0"
                  className="w-full min-h-[44px] rounded-xl bg-[#060709] border border-[#262930] px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#A5A5AA] mb-1">Waist (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  value={waistCm}
                  onChange={(e) => setWaistCm(e.target.value)}
                  placeholder="Optional"
                  className="w-full min-h-[44px] rounded-xl bg-[#060709] border border-[#262930] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5AA] mb-1">Chest (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  value={chestCm}
                  onChange={(e) => setChestCm(e.target.value)}
                  placeholder="Optional"
                  className="w-full min-h-[44px] rounded-xl bg-[#060709] border border-[#262930] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5AA] mb-1">Arm (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  value={armCm}
                  onChange={(e) => setArmCm(e.target.value)}
                  placeholder="Optional"
                  className="w-full min-h-[44px] rounded-xl bg-[#060709] border border-[#262930] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-[#A5A5AA] mb-1">Thigh (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  value={thighCm}
                  onChange={(e) => setThighCm(e.target.value)}
                  placeholder="Optional"
                  className="w-full min-h-[44px] rounded-xl bg-[#060709] border border-[#262930] px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#A5A5AA] mb-1">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Morning weigh-in, fasted..."
                className="w-full min-h-[44px] rounded-xl bg-[#060709] border border-[#262930] px-3 py-2 text-sm text-white"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <label className="pressable min-h-[44px] inline-flex items-center gap-1.5 text-xs font-medium text-[#A5A5AA] hover:text-white cursor-pointer px-3.5 py-2 rounded-full bg-[#060709] border border-[#262930]">
                <Camera className="w-4 h-4 text-[#9FE823]" />
                {photoDataUrl ? 'Photo Attached' : 'Optional Photo'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>

              <button
                type="submit"
                className="pressable btn-electric-lime min-h-[44px] inline-flex items-center gap-1.5 rounded-full text-sm px-5 py-2.5"
              >
                <Plus className="w-4 h-4" /> Save Entry
              </button>
            </div>

            {formError && <p className="text-xs text-rose-400">{formError}</p>}
          </form>
        </Card>

        <Card className="lg:col-span-7">
          <h3 className="text-xl font-display font-bold tracking-tight text-white mb-3">
            Saved Body Measurements ({measurements.length})
          </h3>
          {measurements.length === 0 ? (
            <EmptyState
              icon={<Scale className="w-5 h-5" />}
              title="No measurements recorded yet"
              description="Your initial profile weight is 55 kg. Add entries whenever you want to track bodyweight or circumference changes."
            />
          ) : (
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {measurements.map((m) => (
                <div
                  key={m.id}
                  className="surface-inset rounded-xl p-3.5 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#F3F4F6]">
                        {formatShortDate(m.date)}
                      </span>
                      {m.weightKg !== null && (
                        <Badge tone="lime">
                          {formatWeight(m.weightKg, profile.unitSystem)}
                        </Badge>
                      )}
                      {m.waistCm !== null && <Badge>Waist {m.waistCm} cm</Badge>}
                      {m.chestCm !== null && <Badge>Chest {m.chestCm} cm</Badge>}
                      {m.armCm !== null && <Badge>Arm {m.armCm} cm</Badge>}
                      {m.thighCm !== null && <Badge>Thigh {m.thighCm} cm</Badge>}
                    </div>
                    {m.notes && <p className="text-xs text-[#9CA3AF]">{m.notes}</p>}
                    {m.photoDataUrl && (
                      <img
                        src={m.photoDataUrl}
                        alt={`Progress photo from ${m.date}`}
                        className="mt-2 h-24 w-24 object-cover rounded-lg"
                      />
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteMeasurement(m)}
                    aria-label="Delete measurement"
                    className="pressable min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#6B7280] hover:text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Workout History with smooth AnimatePresence Accordion */}
      <Card>
        <h3 className="text-xl font-display font-bold tracking-tight text-white flex items-center gap-2 mb-4">
          <History className="w-4 h-4 text-[#9FE823]" />
          Workout History ({completedSessions.length})
        </h3>

        {completedSessions.length === 0 ? (
          <EmptyState
            icon={<History className="w-5 h-5" />}
            title="No completed workouts yet"
            description="Complete your first Workout A, Workout B, or Cardio session and it will appear here with full set-by-set details."
          />
        ) : (
          <div className="space-y-2.5">
            {completedSessions.map((sess) => {
              const sessLogs = setLogs.filter((l) => l.sessionId === sess.id && l.completed);
              const isOpen = expandedSessionId === sess.id;
              return (
                <div
                  key={sess.id}
                  className="surface-inset rounded-xl overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedSessionId(isOpen ? null : sess.id)}
                    className="pressable w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#171B22]"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[#F3F4F6]">
                          {sess.templateName}
                        </span>
                        <Badge tone={sess.type === 'strength' ? 'lime' : 'sky'}>
                          {sess.type}
                        </Badge>
                      </div>
                      <p className="text-xs text-[#9CA3AF] mt-0.5">
                        {formatShortDate(sess.date)} · {formatDuration(sess.durationSeconds)} ·{' '}
                        {sessLogs.length} completed sets
                      </p>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-[#9CA3AF]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#9CA3AF]" />
                    )}
                  </button>

                  <AnimatePresence>
                    {isOpen && (
                      <motion.div
                        key="details"
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: motionTokens.duration.fast }}
                        className="px-4 pb-4 pt-2 border-t border-[#222731] space-y-2"
                      >
                        {sess.notes && (
                          <p className="text-xs text-[#D1D5DB] italic">&ldquo;{sess.notes}&rdquo;</p>
                        )}
                        {sessLogs.length > 0 ? (
                          <div className="grid sm:grid-cols-2 gap-2">
                            {sessLogs.map((l) => (
                              <div
                                key={l.id}
                                className="text-xs rounded-lg bg-[#15181D] border border-[#242934] px-3 py-2 flex justify-between"
                              >
                                <span className="text-[#E5E7EB]">
                                  {EXERCISE_MAP[l.exerciseId]?.name ?? l.exerciseId} · Set #{l.setNumber}
                                </span>
                                <span className="font-mono text-[#BEF264]">
                                  {l.completedValue} {l.rir !== null ? `(RIR ${l.rir})` : ''}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-[#9CA3AF]">No individual sets recorded.</p>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};
