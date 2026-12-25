import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Dumbbell,
  Eye,
  Flame,
  HeartPulse,
  Play,
  Scale,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EXERCISE_MAP } from '../data/exercises';
import { PROGRAM_PHASES } from '../data/program';
import {
  useAchievementRecords,
  useBodyMeasurements,
  useNutritionLogs,
  useProfile,
  useRecoveryLogs,
  useScheduleOverrides,
  useSetLogs,
  useWorkoutSessions,
} from '../hooks/useAppData';
import { evaluateAchievements } from '../services/achievements';
import {
  calculateBmi,
  calculateProteinTarget,
  calculateTrainingConsistency,
  formatWeight,
  getExercisePersonalRecord,
  getProgramDayAndWeek,
  getScheduledTemplateForDate,
  getWeeklySummary,
} from '../services/metrics';
import { evaluateKeyProgressions } from '../services/progression';
import type { Exercise } from '../types';
import {
  formatShortDate,
  formatWeekdayShort,
  getGreeting,
  getLocalDateString,
} from '../utils/dates';
import { ExerciseDetailModal } from '../components/ExerciseDetailModal';
import { Badge, Card, EmptyState, Modal, StatTile } from '../components/UiPrimitives';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const profile = useProfile();
  const sessions = useWorkoutSessions();
  const setLogs = useSetLogs();
  const bodyMeasurements = useBodyMeasurements();
  const recoveryLogs = useRecoveryLogs();
  const overrides = useScheduleOverrides();
  const achievementRecords = useAchievementRecords();

  const todayStr = getLocalDateString();
  const todayNutrition = useNutritionLogs(todayStr);

  const [showWorkoutPreview, setShowWorkoutPreview] = useState(false);
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);

  const completedSessions = useMemo(
    () => sessions.filter((s) => s.status === 'completed'),
    [sessions]
  );
  const completedSessionIds = useMemo(
    () => new Set(completedSessions.map((s) => s.id)),
    [completedSessions]
  );

  const todayCompleted = useMemo(
    () => completedSessions.some((s) => s.date === todayStr),
    [completedSessions, todayStr]
  );

  const todayProtein = useMemo(
    () => todayNutrition.reduce((sum, n) => sum + n.proteinG, 0),
    [todayNutrition]
  );

  // Bodyweight chart data (chronological, actual saved logs only)
  const weightSeries = useMemo(() => {
    return bodyMeasurements
      .filter((m) => m.weightKg !== null)
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-12)
      .map((m) => ({
        date: formatShortDate(m.date),
        weight: m.weightKg as number,
      }));
  }, [bodyMeasurements]);

  // Push-up progression chart (max reps per completed session)
  const pushupSeries = useMemo(() => {
    const bySession = new Map<string, number>();
    for (const l of setLogs) {
      if (
        l.exerciseId === 'standard-pushups' &&
        l.completed &&
        completedSessionIds.has(l.sessionId)
      ) {
        const cur = bySession.get(l.sessionId) ?? 0;
        if (l.completedValue > cur) bySession.set(l.sessionId, l.completedValue);
      }
    }
    return completedSessions
      .filter((s) => bySession.has(s.id))
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-10)
      .map((s) => ({
        date: formatShortDate(s.date),
        reps: bySession.get(s.id) ?? 0,
      }));
  }, [completedSessions, setLogs, completedSessionIds]);

  if (!profile) {
    return (
      <div className="py-20 text-center text-sm text-[#9CA3AF]">
        Loading your Calisthenics 365 workspace...
      </div>
    );
  }

  const currentPhase =
    PROGRAM_PHASES.find((p) => p.id === profile.currentPhaseId) ?? PROGRAM_PHASES[0];
  const { day: programDay, week: programWeek } = getProgramDayAndWeek(
    profile.programStartDate,
    todayStr
  );
  const todayTemplate = getScheduledTemplateForDate(todayStr, profile, overrides);
  const weekly = getWeeklySummary(sessions, recoveryLogs, profile, overrides, todayStr);
  const consistency = calculateTrainingConsistency(
    sessions,
    profile.programStartDate,
    todayStr
  );
  const latestWeightKg =
    bodyMeasurements.find((m) => m.weightKg !== null)?.weightKg ?? profile.weightKg;
  const bmi = calculateBmi(profile.heightCm, latestWeightKg);
  const proteinTarget = calculateProteinTarget(latestWeightKg, profile.proteinTargetOverride);

  const pushupPr = getExercisePersonalRecord(
    'standard-pushups',
    setLogs,
    completedSessionIds
  );
  const pullupPr = getExercisePersonalRecord('pull-ups', setLogs, completedSessionIds);

  const progressions = evaluateKeyProgressions(
    sessions,
    setLogs,
    recoveryLogs,
    profile
  );
  const highlightedProgression =
    progressions.find((p) => p.decision === 'Progress') ??
    progressions.find((p) => p.decision === 'Recover') ??
    progressions[0];

  const evaluatedAchievements = evaluateAchievements(
    profile,
    sessions,
    setLogs,
    achievementRecords
  );
  const nextMilestone =
    evaluatedAchievements.find((a) => !a.unlocked && a.definition.category === 'Strength') ??
    evaluatedAchievements.find((a) => !a.unlocked);

  const uniqueTrainingDays = new Set(completedSessions.map((s) => s.date)).size;
  const todayRecovery = recoveryLogs.find((r) => r.date === todayStr);

  return (
    <div className="space-y-6 panel-enter">
      {/* A. Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <Badge tone="lime">{currentPhase.name}</Badge>
            <Badge tone="neutral">
              Day {programDay} · Week {programWeek} of 52
            </Badge>
            <Badge tone="neutral">
              {uniqueTrainingDays} training {uniqueTrainingDays === 1 ? 'day' : 'days'} completed
            </Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F3F4F6] tracking-tight">
            {getGreeting()}, {profile.name}.
          </h1>
          <p className="text-sm text-[#9CA3AF] mt-1">
            {profile.goal} · Home bodyweight progression
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            to="/recovery"
            className="pressable inline-flex items-center gap-2 rounded-xl bg-[#181A1E] hover:bg-[#22252C] border border-[#2A2E37] px-3.5 py-2.5 text-xs font-medium text-[#D1D5DB]"
          >
            <HeartPulse className="w-4 h-4 text-[#A3E635]" />
            {todayRecovery ? 'Recovery Logged' : 'Daily Check-In'}
          </Link>
          <Link
            to="/nutrition"
            className="pressable inline-flex items-center gap-2 rounded-xl bg-[#181A1E] hover:bg-[#22252C] border border-[#2A2E37] px-3.5 py-2.5 text-xs font-medium text-[#D1D5DB]"
          >
            <span className="tabular-nums font-semibold text-[#A3E635]">
              {todayProtein}g
            </span>
            <span>/ {proteinTarget.min}–{proteinTarget.max}g protein</span>
          </Link>
        </div>
      </div>

      {/* B. Today's Workout Hero + C. Weekly Progress */}
      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 flex flex-col justify-between bg-[#181A1E] border-[#2C313C]">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#A3E635]">
                Today&apos;s Scheduled Activity · {formatShortDate(todayStr)}
              </span>
              {todayCompleted ? (
                <Badge tone="lime">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Completed Today
                </Badge>
              ) : (
                <Badge tone="neutral">{todayTemplate.type}</Badge>
              )}
            </div>

            <h2 className="text-2xl font-bold text-[#F3F4F6]">{todayTemplate.name}</h2>
            <p className="text-sm text-[#9CA3AF] mt-1">{todayTemplate.subtitle}</p>
            <p className="text-sm text-[#D1D5DB] mt-3 leading-relaxed">
              {todayTemplate.description}
            </p>

            <div className="flex flex-wrap items-center gap-4 mt-4 text-xs text-[#9CA3AF]">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#A3E635]" />
                {todayTemplate.estimatedDurationMin > 0
                  ? `~${todayTemplate.estimatedDurationMin} min`
                  : 'Full rest'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Dumbbell className="w-4 h-4 text-[#A3E635]" />
                {todayTemplate.exercises.length}{' '}
                {todayTemplate.exercises.length === 1 ? 'movement' : 'exercises'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 mt-6 pt-4 border-t border-[#262A34]">
            {todayTemplate.type !== 'rest' ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate(`/workouts?start=${todayTemplate.id}`)}
                  className="pressable inline-flex items-center justify-center gap-2 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#111214] font-semibold text-sm px-5 py-3"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {todayCompleted ? 'Log Another Session' : 'Start Workout'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowWorkoutPreview(true)}
                  className="pressable inline-flex items-center justify-center gap-2 rounded-xl bg-[#232730] hover:bg-[#2C313D] text-[#F3F4F6] font-medium text-sm px-4 py-3"
                >
                  <Eye className="w-4 h-4" />
                  View Exercise Details
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/recovery"
                  className="pressable inline-flex items-center justify-center gap-2 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#111214] font-semibold text-sm px-5 py-3"
                >
                  <HeartPulse className="w-4 h-4" />
                  Log Recovery Check-In
                </Link>
                <Link
                  to="/workouts"
                  className="pressable inline-flex items-center justify-center gap-2 rounded-xl bg-[#232730] hover:bg-[#2C313D] text-[#F3F4F6] font-medium text-sm px-4 py-3"
                >
                  Browse Workouts
                </Link>
              </>
            )}
          </div>
        </Card>

        {/* C. Weekly Progress */}
        <Card className="lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-[#F3F4F6]">Weekly Progress</h2>
              <span className="text-xl font-bold font-display tabular-nums text-[#A3E635]">
                {weekly.completionPercent}%
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-[#242830] overflow-hidden mb-4">
              <div
                className="h-full bg-[#A3E635] rounded-full transition-all duration-300"
                style={{ width: `${weekly.completionPercent}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-[#14161A] border border-[#242830] p-3">
                <p className="text-[#9CA3AF]">Strength Workouts</p>
                <p className="text-lg font-bold font-display tabular-nums mt-0.5">
                  {weekly.completedStrength} / {weekly.plannedStrength}
                </p>
              </div>
              <div className="rounded-xl bg-[#14161A] border border-[#242830] p-3">
                <p className="text-[#9CA3AF]">Cardio Sessions</p>
                <p className="text-lg font-bold font-display tabular-nums mt-0.5">
                  {weekly.completedCardio} / {weekly.plannedCardio}
                </p>
              </div>
              <div className="rounded-xl bg-[#14161A] border border-[#242830] p-3">
                <p className="text-[#9CA3AF]">Recovery Logged</p>
                <p className="text-lg font-bold font-display tabular-nums mt-0.5">
                  {weekly.recoveryDays} {weekly.recoveryDays === 1 ? 'day' : 'days'}
                </p>
              </div>
              <div className="rounded-xl bg-[#14161A] border border-[#242830] p-3">
                <p className="text-[#9CA3AF]">Planned Active</p>
                <p className="text-lg font-bold font-display tabular-nums mt-0.5">
                  {weekly.totalCompletedActive} / {weekly.totalPlannedActive}
                </p>
              </div>
            </div>
          </div>

          {/* 7-day strip */}
          <div className="mt-4 pt-3 border-t border-[#242830]">
            <div className="grid grid-cols-7 gap-1.5">
              {weekly.weekDates.map((d) => {
                const tpl = getScheduledTemplateForDate(d, profile, overrides);
                const done = completedSessions.some((s) => s.date === d);
                const isToday = d === todayStr;
                return (
                  <Link
                    key={d}
                    to="/calendar"
                    className={`rounded-lg py-2 px-1 text-center border transition-colors ${
                      done
                        ? 'bg-[#A3E635]/15 border-[#A3E635]/35 text-[#BEF264]'
                        : isToday
                          ? 'bg-[#232730] border-[#A3E635]/60 text-[#F3F4F6]'
                          : 'bg-[#14161A] border-[#242830] text-[#9CA3AF]'
                    }`}
                  >
                    <span className="text-[10px] block font-medium">
                      {formatWeekdayShort(d).slice(0, 2)}
                    </span>
                    <span className="text-[10px] block mt-0.5 opacity-80">
                      {done
                        ? '✓'
                        : tpl.id === 'workout-a'
                          ? 'A'
                          : tpl.id === 'workout-b'
                            ? 'B'
                            : tpl.type === 'cardio'
                              ? 'W'
                              : tpl.type === 'recovery'
                                ? 'R'
                                : '–'}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </Card>
      </div>

      {/* D. Fitness Statistics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <StatTile
          label="Current Weight"
          value={formatWeight(latestWeightKg, profile.unitSystem)}
          sublabel={`BMI ${bmi.value} (info only)`}
        />
        <StatTile
          label="Push-up PR"
          value={pushupPr !== null ? `${pushupPr} reps` : '—'}
          sublabel={
            pushupPr !== null
              ? 'Logged max in 1 set'
              : `Baseline: ${profile.pushupBaseline.minimum}–${profile.pushupBaseline.maximum} reps`
          }
          accent={pushupPr !== null}
        />
        <StatTile
          label="Pull-up PR"
          value={pullupPr !== null ? `${pullupPr} reps` : 'No bar'}
          sublabel={
            profile.availableEquipment.includes('pull_up_bar')
              ? pullupPr !== null
                ? 'Logged max in 1 set'
                : 'Ready to log'
              : 'Add bar in Settings'
          }
        />
        <StatTile
          label="Completed Workouts"
          value={consistency.totalWorkouts}
          sublabel="All recorded sessions"
        />
        <StatTile
          label="7-Day Consistency"
          value={`${consistency.currentStreakDays} / 7`}
          sublabel={`${consistency.activeWeeks} active ${consistency.activeWeeks === 1 ? 'week' : 'weeks'}`}
          accent={consistency.currentStreakDays >= 3}
        />
      </div>

      {/* E. Progress Visualizations (real data only) */}
      <div className="grid lg:grid-cols-2 gap-5">
        <Card>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-bold text-[#F3F4F6] flex items-center gap-2">
                <Scale className="w-4 h-4 text-[#A3E635]" />
                Bodyweight History
              </h2>
              <p className="text-xs text-[#9CA3AF]">Actual logged weigh-ins</p>
            </div>
            <Link
              to="/progress"
              className="text-xs font-medium text-[#A3E635] hover:underline inline-flex items-center gap-1"
            >
              Log weight <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {weightSeries.length >= 2 ? (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weightSeries}>
                  <XAxis dataKey="date" stroke="#6B7280" fontSize={11} tickLine={false} />
                  <YAxis
                    stroke="#6B7280"
                    fontSize={11}
                    tickLine={false}
                    domain={['dataMin - 1', 'dataMax + 1']}
                    width={36}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#181A1E',
                      border: '1px solid #2D323D',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="weight"
                    name="Weight (kg)"
                    stroke="#A3E635"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: '#A3E635' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={<Scale className="w-5 h-5" />}
              title="No bodyweight trend yet"
              description="Log at least 2 bodyweight entries in Progress to plot your real trend. Starting profile weight is 55 kg."
              action={
                <Link
                  to="/progress"
                  className="pressable inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl bg-[#232730] hover:bg-[#2C313D] text-[#F3F4F6]"
                >
                  Record Weigh-In
                </Link>
              }
            />
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-base font-bold text-[#F3F4F6] flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#A3E635]" />
                Push-up Progression
              </h2>
              <p className="text-xs text-[#9CA3AF]">Best set reps per completed session</p>
            </div>
            <Link
              to="/progress"
              className="text-xs font-medium text-[#A3E635] hover:underline inline-flex items-center gap-1"
            >
              Full charts <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {pushupSeries.length >= 2 ? (
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={pushupSeries}>
                  <XAxis dataKey="date" stroke="#6B7280" fontSize={11} tickLine={false} />
                  <YAxis stroke="#6B7280" fontSize={11} tickLine={false} width={32} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#181A1E',
                      border: '1px solid #2D323D',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="reps"
                    name="Max Reps"
                    stroke="#A3E635"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: '#A3E635' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={<Flame className="w-5 h-5" />}
              title="Complete 2 push-up sessions to chart progress"
              description="Your real set logs will automatically populate this chart once you finish Workout A sessions."
              action={
                <button
                  type="button"
                  onClick={() => navigate('/workouts?start=workout-a')}
                  className="pressable inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl bg-[#A3E635] text-[#111214]"
                >
                  Start Workout A
                </button>
              }
            />
          )}
        </Card>
      </div>

      {/* F. Upcoming Milestones & Suggested Progression */}
      <div className="grid lg:grid-cols-2 gap-5">
        <Card>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-[#F3F4F6] flex items-center gap-2">
              <Award className="w-4 h-4 text-[#A3E635]" />
              Next Strength Milestone
            </h2>
            <Link to="/program" className="text-xs font-medium text-[#A3E635] hover:underline">
              View Program
            </Link>
          </div>
          {nextMilestone ? (
            <div className="rounded-xl bg-[#14161A] border border-[#242830] p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#F3F4F6]">
                  {nextMilestone.definition.title}
                </p>
                <Badge tone="neutral">{nextMilestone.definition.category}</Badge>
              </div>
              <p className="text-xs text-[#9CA3AF] mt-1">
                {nextMilestone.definition.description}
              </p>
              <div className="mt-3">
                <div className="flex justify-between text-xs text-[#9CA3AF] mb-1">
                  <span>{nextMilestone.definition.requirementText}</span>
                  <span className="tabular-nums font-mono text-[#E5E7EB]">
                    {nextMilestone.current} / {nextMilestone.definition.target}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#242830] overflow-hidden">
                  <div
                    className="h-full bg-[#A3E635] rounded-full"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (nextMilestone.current / Math.max(1, nextMilestone.definition.target)) *
                            100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#9CA3AF]">All current milestones unlocked!</p>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-[#F3F4F6] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#A3E635]" />
              Progression Recommendation
            </h2>
            <Badge
              tone={
                highlightedProgression.decision === 'Progress'
                  ? 'lime'
                  : highlightedProgression.decision === 'Recover'
                    ? 'rose'
                    : highlightedProgression.decision === 'Regress'
                      ? 'amber'
                      : 'neutral'
              }
            >
              {highlightedProgression.decision}
            </Badge>
          </div>

          <div className="rounded-xl bg-[#14161A] border border-[#242830] p-4">
            <p className="text-sm font-semibold text-[#F3F4F6]">
              {highlightedProgression.exerciseName}
            </p>
            <p className="text-xs text-[#9CA3AF] mt-1 leading-relaxed">
              {highlightedProgression.reason}
            </p>
            <p className="text-xs text-[#BEF264] mt-2 font-medium">
              Next step: {highlightedProgression.recommendedAction}
            </p>
          </div>
        </Card>
      </div>

      {/* Today's Workout Preview Modal */}
      <Modal
        open={showWorkoutPreview}
        onClose={() => setShowWorkoutPreview(false)}
        title={todayTemplate.name}
        subtitle={`${todayTemplate.exercises.length} exercises · ~${todayTemplate.estimatedDurationMin} min`}
      >
        <div className="space-y-2.5">
          {todayTemplate.exercises.map((item, idx) => {
            const ex = EXERCISE_MAP[item.exerciseId];
            if (!ex) return null;
            return (
              <div
                key={item.exerciseId}
                className="flex items-center justify-between gap-3 rounded-xl bg-[#14161A] border border-[#242830] p-3.5"
              >
                <div>
                  <p className="text-sm font-semibold text-[#F3F4F6]">
                    {idx + 1}. {ex.name}
                  </p>
                  <p className="text-xs text-[#9CA3AF] mt-0.5">
                    {item.setsMin}–{item.setsMax} sets · {item.targetMin}
                    {item.targetMax !== item.targetMin ? `–${item.targetMax}` : ''}{' '}
                    {item.trackingType.includes('seconds')
                      ? 'sec'
                      : item.trackingType === 'minutes'
                        ? 'min'
                        : 'reps'}
                    {item.trackingType.includes('per_side') ? ' / side' : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedExercise(ex)}
                  className="pressable text-xs font-medium px-3 py-1.5 rounded-lg bg-[#232730] hover:bg-[#2C313D] text-[#E5E7EB]"
                >
                  Form Guide
                </button>
              </div>
            );
          })}
          <div className="pt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowWorkoutPreview(false)}
              className="pressable px-4 py-2 rounded-xl bg-[#232730] text-sm text-[#D1D5DB]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                setShowWorkoutPreview(false);
                navigate(`/workouts?start=${todayTemplate.id}`);
              }}
              className="pressable px-4 py-2 rounded-xl bg-[#A3E635] text-[#111214] font-semibold text-sm"
            >
              Start Workout
            </button>
          </div>
        </div>
      </Modal>

      <ExerciseDetailModal
        exercise={selectedExercise}
        onClose={() => setSelectedExercise(null)}
        onSelectVariation={(id) => setSelectedExercise(EXERCISE_MAP[id] ?? null)}
      />
    </div>
  );
};
