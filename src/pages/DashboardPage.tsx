import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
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
  useCustomExercises,
  useCustomWorkouts,
  useNutritionLogs,
  useProfile,
  useRecoveryLogs,
  useScheduleOverrides,
  useSetLogs,
  useWorkoutSessions,
} from '../hooks/useAppData';
import { motionTokens, springs } from '../lib/motionTokens';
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
import { ChallengeIntensityBar } from '../components/ChallengeIntensityBar';
import { ExerciseDetailModal } from '../components/ExerciseDetailModal';
import {
  Badge,
  Card,
  EmptyState,
  Modal,
  PageSkeleton,
  ProgressRing,
  StatTile,
} from '../components/UiPrimitives';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const profile = useProfile();
  const sessions = useWorkoutSessions();
  const setLogs = useSetLogs();
  const bodyMeasurements = useBodyMeasurements();
  const recoveryLogs = useRecoveryLogs();
  const overrides = useScheduleOverrides();
  const achievementRecords = useAchievementRecords();
  const customExercises = useCustomExercises();
  const customWorkouts = useCustomWorkouts();

  const exerciseMap = useMemo(
    () => ({
      ...EXERCISE_MAP,
      ...Object.fromEntries(customExercises.map((e) => [e.id, e])),
    }),
    [customExercises]
  );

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
    return <PageSkeleton />;
  }

  const currentPhase =
    PROGRAM_PHASES.find((p) => p.id === profile.currentPhaseId) ?? PROGRAM_PHASES[0];
  const challengeMonths = profile.challengeDurationMonths ?? 12;
  const { day: programDay, week: programWeek, totalDays, totalWeeks } = getProgramDayAndWeek(
    profile.programStartDate,
    todayStr,
    challengeMonths
  );
  const todayTemplate = getScheduledTemplateForDate(todayStr, profile, overrides, customWorkouts);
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
  const proteinPct = Math.min(100, Math.round((todayProtein / proteinTarget.min) * 100));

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

  const kpiCards = [
    {
      label: 'Current Weight',
      value: formatWeight(latestWeightKg, profile.unitSystem),
      sublabel: `BMI ${bmi.value} (info only)`,
      accent: false,
    },
    {
      label: 'Push-up PR',
      value: pushupPr !== null ? `${pushupPr} reps` : '—',
      sublabel:
        pushupPr !== null
          ? 'Logged max in 1 set'
          : `Baseline: ${profile.pushupBaseline.minimum}–${profile.pushupBaseline.maximum} reps`,
      accent: pushupPr !== null,
    },
    {
      label: 'Pull-up PR',
      value: pullupPr !== null ? `${pullupPr} reps` : 'No bar',
      sublabel: profile.availableEquipment.includes('pull_up_bar')
        ? pullupPr !== null
          ? 'Logged max in 1 set'
          : 'Ready to log'
        : 'Add bar in Settings',
      accent: pullupPr !== null,
    },
    {
      label: 'Completed Workouts',
      value: consistency.totalWorkouts,
      sublabel: 'All recorded sessions',
      accent: false,
    },
    {
      label: '7-Day Consistency',
      value: `${consistency.currentStreakDays} / 7`,
      sublabel: `${consistency.activeWeeks} active ${consistency.activeWeeks === 1 ? 'week' : 'weeks'}`,
      accent: consistency.currentStreakDays >= 3,
    },
  ];

  return (
    <div className="space-y-6">
      {/* A. Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2.5">
            <Badge tone="lime">{currentPhase.name}</Badge>
            <Badge tone="neutral">
              Day {programDay} of {totalDays} · Week {programWeek}/{totalWeeks}
            </Badge>
            <Badge tone="neutral">
              {uniqueTrainingDays} training {uniqueTrainingDays === 1 ? 'day' : 'days'} completed
            </Badge>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold uppercase tracking-wide text-[#F3F4F6] leading-none">
            {getGreeting()}, {profile.name}.
          </h1>
          <p className="text-sm text-[#9CA3AF] mt-1.5">
            {profile.goal} · Home bodyweight progression
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/recovery"
            className="pressable inline-flex items-center gap-2 rounded-xl bg-[#15181D] hover:bg-[#1E232B] border border-[#262B35] px-3.5 min-h-[44px] text-xs font-medium text-[#D1D5DB]"
          >
            <HeartPulse className="w-4 h-4 text-[#A3E635]" />
            {todayRecovery ? 'Recovery Logged' : 'Daily Check-In'}
          </Link>
          <Link
            to="/nutrition"
            className="pressable inline-flex items-center gap-2 rounded-xl bg-[#15181D] hover:bg-[#1E232B] border border-[#262B35] px-3.5 min-h-[44px] text-xs font-medium text-[#D1D5DB]"
          >
            <span className="tabular-nums font-mono font-semibold text-[#A3E635]">
              {Math.round(todayProtein)}g
            </span>
            <span>
              / {proteinTarget.min}–{proteinTarget.max}g protein
            </span>
          </Link>
        </div>
      </div>

      {/* Self-Challenge (3m / 6m / 12m) & Auto-Intensity Switcher (Easy / Moderate / Hard / Max) */}
      <ChallengeIntensityBar profile={profile} />

      {/* B. Athletic Bento Hero: Today's Mission + Dual Animated Rings */}
      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 flex flex-col justify-between border-[#2C3340] relative overflow-hidden">
          {/* Subtle top lime hairline accent */}
          <div
            className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#A3E635]/70 via-[#A3E635]/20 to-transparent"
            aria-hidden="true"
          />

          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs font-semibold uppercase tracking-widest text-[#A3E635]">
                Today&apos;s Mission · {formatShortDate(todayStr)}
              </span>
              {todayCompleted ? (
                <Badge tone="lime">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Completed Today
                </Badge>
              ) : (
                <Badge tone={todayTemplate.type === 'cardio' ? 'sky' : 'neutral'}>
                  {todayTemplate.type}
                </Badge>
              )}
            </div>

            <h2 className="text-3xl sm:text-4xl font-bold uppercase tracking-wide text-[#F3F4F6] leading-tight">
              {todayTemplate.name}
            </h2>
            <p className="text-xs font-medium text-[#9CA3AF] mt-1">
              {todayTemplate.subtitle}
            </p>
            <p className="text-sm text-[#D1D5DB] mt-3 leading-relaxed">
              {todayTemplate.description}
            </p>

            {/* Quick movement preview pills */}
            {todayTemplate.exercises.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-4">
                {todayTemplate.exercises.slice(0, 5).map((item) => {
                  const ex = EXERCISE_MAP[item.exerciseId];
                  if (!ex) return null;
                  return (
                    <button
                      key={item.exerciseId}
                      type="button"
                      onClick={() => setSelectedExercise(ex)}
                      className="pressable text-[11px] font-medium px-2.5 py-1 rounded-lg bg-[#101216] hover:bg-[#1E232B] border border-[#242934] text-[#D1D5DB]"
                    >
                      {ex.name}
                    </button>
                  );
                })}
              </div>
            )}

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

          <div className="flex flex-wrap items-center gap-3 mt-6 pt-4 border-t border-[#222731]">
            {todayTemplate.type !== 'rest' ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate(`/workouts?start=${todayTemplate.id}`)}
                  className="pressable min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#0E1013] font-semibold text-sm px-6 py-3 shadow-[0_8px_24px_-10px_rgba(163,230,53,0.65)]"
                >
                  <Play className="w-4 h-4 fill-current translate-x-[0.5px]" />
                  {todayCompleted ? 'Log Another Session' : 'Start Workout'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowWorkoutPreview(true)}
                  className="pressable min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F242D] hover:bg-[#29303C] border border-[#2E3543] text-[#F3F4F6] font-medium text-sm px-4 py-3"
                >
                  <Eye className="w-4 h-4" />
                  View Exercise Details
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/recovery"
                  className="pressable min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#0E1013] font-semibold text-sm px-6 py-3"
                >
                  <HeartPulse className="w-4 h-4" />
                  Log Recovery Check-In
                </Link>
                <Link
                  to="/workouts"
                  className="pressable min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F242D] hover:bg-[#29303C] text-[#F3F4F6] font-medium text-sm px-4 py-3"
                >
                  Browse Workouts
                </Link>
              </>
            )}
          </div>
        </Card>

        {/* C. Dual Animated SVG Rings + 7-Day Consistency Strip */}
        <Card className="lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold uppercase tracking-wide text-[#F3F4F6]">
                Weekly &amp; Daily Rings
              </h2>
              <span className="text-xs font-mono text-[#9CA3AF]">
                {weekly.totalCompletedActive}/{weekly.totalPlannedActive} active
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 py-2">
              <ProgressRing
                percent={weekly.completionPercent}
                size={114}
                strokeWidth={9}
                color="#A3E635"
                label="Weekly Plan"
                valueText={`${weekly.completionPercent}%`}
                subText={`${weekly.completedStrength}/${weekly.plannedStrength} str · ${weekly.completedCardio}/${weekly.plannedCardio} car`}
              />
              <Link to="/nutrition" className="pressable rounded-xl focus:outline-none">
                <ProgressRing
                  percent={proteinPct}
                  size={114}
                  strokeWidth={9}
                  color="#38BDF8"
                  label="Today's Protein"
                  valueText={`${Math.round(todayProtein)}g`}
                  subText={`of ${proteinTarget.min}–${proteinTarget.max}g`}
                />
              </Link>
            </div>
          </div>

          {/* 7-day interactive rhythm strip */}
          <div className="mt-4 pt-3.5 border-t border-[#222731]">
            <div className="flex items-center justify-between text-[11px] text-[#9CA3AF] mb-2">
              <span>This Week (Mon–Sun)</span>
              <span>{weekly.recoveryDays} recovery logged</span>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {weekly.weekDates.map((d) => {
                const tpl = getScheduledTemplateForDate(d, profile, overrides);
                const done = completedSessions.some((s) => s.date === d);
                const isToday = d === todayStr;
                return (
                  <Link
                    key={d}
                    to="/calendar"
                    aria-label={`${formatWeekdayShort(d)} ${tpl.name}`}
                    className={`pressable rounded-xl py-2 px-1 text-center border ${
                      done
                        ? 'bg-[#A3E635]/15 border-[#A3E635]/40 text-[#BEF264]'
                        : isToday
                          ? 'bg-[#1F242D] border-[#A3E635]/65 text-[#F3F4F6]'
                          : 'bg-[#101216] border-[#212630] text-[#9CA3AF]'
                    }`}
                  >
                    <span className="text-[10px] block font-medium">
                      {formatWeekdayShort(d).slice(0, 2)}
                    </span>
                    <span className="text-[11px] font-mono block mt-0.5 font-semibold">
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

      {/* D. Staggered Fitness Statistics */}
      <motion.div
        className="grid grid-cols-2 lg:grid-cols-5 gap-3"
        initial="hidden"
        animate="visible"
        variants={{
          hidden: {},
          visible: {
            transition: {
              staggerChildren: reduced ? 0 : 0.06,
            },
          },
        }}
      >
        {kpiCards.map((tile) => (
          <motion.div
            key={tile.label}
            variants={{
              hidden: { opacity: 0, y: reduced ? 0 : motionTokens.distance.sm },
              visible: { opacity: 1, y: 0, transition: springs.gentle },
            }}
          >
            <StatTile
              label={tile.label}
              value={tile.value}
              sublabel={tile.sublabel}
              accent={tile.accent}
            />
          </motion.div>
        ))}
      </motion.div>

      {/* E. Progress Visualizations (real saved records only) */}
      <div className="grid lg:grid-cols-2 gap-5">
        <Card>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-xl font-bold uppercase tracking-wide text-[#F3F4F6] flex items-center gap-2">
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
                      backgroundColor: '#15181D',
                      border: '1px solid #2C323F',
                      borderRadius: '12px',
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
                  className="pressable inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2.5 rounded-xl bg-[#1F242D] hover:bg-[#29303C] text-[#F3F4F6]"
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
              <h2 className="text-xl font-bold uppercase tracking-wide text-[#F3F4F6] flex items-center gap-2">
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
                      backgroundColor: '#15181D',
                      border: '1px solid #2C323F',
                      borderRadius: '12px',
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
                  className="pressable inline-flex items-center gap-1.5 text-xs font-semibold px-4 py-2.5 rounded-xl bg-[#A3E635] text-[#0E1013]"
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
            <h2 className="text-xl font-bold uppercase tracking-wide text-[#F3F4F6] flex items-center gap-2">
              <Award className="w-4 h-4 text-[#A3E635]" />
              Next Strength Milestone
            </h2>
            <Link to="/program" className="text-xs font-medium text-[#A3E635] hover:underline">
              View Program
            </Link>
          </div>
          {nextMilestone ? (
            <div className="surface-inset rounded-xl p-4">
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
                <div className="flex justify-between text-xs text-[#9CA3AF] mb-1.5">
                  <span>{nextMilestone.definition.requirementText}</span>
                  <span className="tabular-nums font-mono text-[#E5E7EB]">
                    {nextMilestone.current} / {nextMilestone.definition.target}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#222731] overflow-hidden">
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
            <h2 className="text-xl font-bold uppercase tracking-wide text-[#F3F4F6] flex items-center gap-2">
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

          <div className="surface-inset rounded-xl p-4">
            <p className="text-sm font-semibold text-[#F3F4F6]">
              {highlightedProgression.exerciseName}
            </p>
            <p className="text-xs text-[#9CA3AF] mt-1 leading-relaxed">
              {highlightedProgression.reason}
            </p>
            <p className="text-xs text-[#BEF264] mt-2.5 font-medium">
              Next step: {highlightedProgression.recommendedAction}
            </p>
          </div>
        </Card>
      </div>

      {/* AI Coach Bridge Quick Shortcut */}
      <Card className="border-[#A3E635]/25 bg-[#141916] flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2">
            <Badge tone="lime">
              <Sparkles className="w-3 h-3" /> AI Coach Bridge
            </Badge>
            <span className="text-[11px] text-[#9CA3AF]">ChatGPT 2-Way Export &amp; Import</span>
          </div>
          <p className="text-sm font-semibold text-[#F3F4F6]">
            Want ChatGPT to review your last 30 days or build a custom workout?
          </p>
          <p className="text-xs text-[#9CA3AF]">
            Copy a privacy-safe coaching packet in 1 tap, then paste ChatGPT&apos;s reply back to
            auto-add custom exercises and workouts.
          </p>
        </div>
        <Link
          to="/workouts?tab=ai"
          className="pressable min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#0E1013] font-bold text-xs px-4 py-2.5 shrink-0"
        >
          Open AI Coach Bridge <ArrowRight className="w-4 h-4" />
        </Link>
      </Card>

      {/* Today's Workout Preview Modal */}
      <Modal
        open={showWorkoutPreview}
        onClose={() => setShowWorkoutPreview(false)}
        title={todayTemplate.name}
        subtitle={`${todayTemplate.exercises.length} exercises · ~${todayTemplate.estimatedDurationMin} min`}
      >
        <div className="space-y-2.5">
          {todayTemplate.exercises.map((item, idx) => {
            const ex = exerciseMap[item.exerciseId];
            if (!ex) return null;
            return (
              <div
                key={item.exerciseId}
                className="surface-inset flex items-center justify-between gap-3 rounded-xl p-3.5"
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
                  className="pressable min-h-[40px] text-xs font-medium px-3 py-1.5 rounded-lg bg-[#1F242D] hover:bg-[#29303C] text-[#E5E7EB]"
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
              className="pressable min-h-[44px] px-4 py-2 rounded-xl bg-[#1F242D] text-sm text-[#D1D5DB]"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                setShowWorkoutPreview(false);
                navigate(`/workouts?start=${todayTemplate.id}`);
              }}
              className="pressable min-h-[44px] px-5 py-2 rounded-xl bg-[#A3E635] text-[#0E1013] font-semibold text-sm"
            >
              Start Workout
            </button>
          </div>
        </div>
      </Modal>

      <ExerciseDetailModal
        exercise={selectedExercise}
        onClose={() => setSelectedExercise(null)}
        onSelectVariation={(id) => setSelectedExercise(exerciseMap[id] ?? null)}
      />
    </div>
  );
};
