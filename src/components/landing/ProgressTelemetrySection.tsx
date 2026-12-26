import React, { useMemo, useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Award, CheckCircle2, Flame, ShieldAlert } from 'lucide-react';
import { ACHIEVEMENT_DEFINITIONS } from '../../data/achievements';
import type { AchievementDefinition, ProgressionDecision } from '../../types';
import { ChartTooltip } from '../ChartTooltip';
import { ProgressRing } from '../UiPrimitives';

type MetricMode = 'pushups' | 'plank' | 'cadence';

/**
 * Sample progression curves mirroring ProgressPage charts.
 * Clearly labeled as interactive sample previews — fresh user profiles always start honestly at zero.
 */
const SAMPLE_METRICS: Record<
  MetricMode,
  {
    label: string;
    title: string;
    unit: string;
    ringPct: number;
    ringLabel: string;
    ringSub: string;
    points: { label: string; value: number }[];
  }
> = {
  pushups: {
    label: 'Push-up Reps',
    title: 'Standard Push-ups · Top Set',
    unit: 'reps',
    ringPct: 78,
    ringLabel: '78%',
    ringSub: 'Phase target',
    points: [
      { label: 'W1', value: 4 },
      { label: 'W2', value: 6 },
      { label: 'W4', value: 8 },
      { label: 'W6', value: 10 },
      { label: 'W8', value: 13 },
      { label: 'W10', value: 16 },
      { label: 'W12', value: 20 },
    ],
  },
  plank: {
    label: 'Side Plank',
    title: 'Side Plank Hold · Seconds',
    unit: 'sec',
    ringPct: 84,
    ringLabel: '84%',
    ringSub: 'Core mastery',
    points: [
      { label: 'W1', value: 20 },
      { label: 'W2', value: 24 },
      { label: 'W4', value: 30 },
      { label: 'W6', value: 36 },
      { label: 'W8', value: 44 },
      { label: 'W10', value: 52 },
      { label: 'W12', value: 60 },
    ],
  },
  cadence: {
    label: 'Monthly Sessions',
    title: 'Completed Monthly Workouts',
    unit: 'sessions',
    ringPct: 92,
    ringLabel: '92%',
    ringSub: 'Consistency',
    points: [
      { label: 'M1', value: 12 },
      { label: 'M2', value: 14 },
      { label: 'M3', value: 15 },
      { label: 'M4', value: 16 },
      { label: 'M5', value: 18 },
      { label: 'M6', value: 19 },
    ],
  },
};

const PROGRESSION_RULES: { decision: ProgressionDecision; badgeClass: string; summary: string }[] = [
  {
    decision: 'Progress',
    badgeClass: 'text-[#D4FF94] bg-[#213600] border-[#9FE823]/45',
    summary: 'Top-range reps completed cleanly with ≥ 2 RIR — advance reps, sets, or variation.',
  },
  {
    decision: 'Maintain',
    badgeClass: 'text-[#C6F087] bg-[#1C2115] border-[#9FE823]/25',
    summary: 'Within target band — sharpen tempo control and full joint lockout.',
  },
  {
    decision: 'Regress',
    badgeClass: 'text-amber-300 bg-amber-500/12 border-amber-500/30',
    summary: 'Below minimum target — step down leverage to protect rep quality.',
  },
  {
    decision: 'Recover',
    badgeClass: 'text-red-300 bg-red-500/12 border-red-500/30',
    summary: 'Sharp pain or high fatigue flagged — prioritize recovery & mobility first.',
  },
];

const ACHIEVEMENT_FILTERS: ('All' | AchievementDefinition['category'])[] = [
  'All',
  'Consistency',
  'Strength',
  'Fitness',
  'Program',
];

export const ProgressTelemetrySection: React.FC = () => {
  const reduced = useReducedMotion();
  const [metricMode, setMetricMode] = useState<MetricMode>('pushups');
  const [achFilter, setAchFilter] = useState<(typeof ACHIEVEMENT_FILTERS)[number]>('All');

  const stageRef = useRef<HTMLDivElement>(null);
  const rawRx = useMotionValue(0);
  const rawRy = useMotionValue(0);
  const rotateX = useSpring(rawRx, { stiffness: 130, damping: 20 });
  const rotateY = useSpring(rawRy, { stiffness: 130, damping: 20 });

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduced || e.pointerType !== 'mouse' || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    rawRy.set(nx * 10);
    rawRx.set(-ny * 8);
  };

  const onPointerLeave = () => {
    rawRx.set(0);
    rawRy.set(0);
  };

  const activeMetric = SAMPLE_METRICS[metricMode];

  const visibleAchievements = useMemo(() => {
    const filtered =
      achFilter === 'All'
        ? ACHIEVEMENT_DEFINITIONS
        : ACHIEVEMENT_DEFINITIONS.filter((a) => a.category === achFilter);
    return filtered.slice(0, 8);
  }, [achFilter]);

  return (
    <section
      id="progress"
      className="relative scroll-mt-20 py-20 sm:py-28 lg:py-32 bg-[#060709] overflow-hidden border-t border-white/[0.06]"
    >
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        {/* Top Split: Story + Floating 3D Tilted Dark Glass Analytics */}
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* LEFT: Story + Metric Selector + 4-State RIR Engine */}
          <div className="lg:col-span-5 space-y-6 reveal-block">
            <div className="space-y-3">
              <p className="font-ko-mono text-xs font-semibold tracking-[0.12em] uppercase text-[#9FE823]">
                Track Your Progress
              </p>
              <h2 className="font-ko-display text-3xl sm:text-5xl font-extrabold text-white leading-[1.06]">
                Every Rep Logged. <span className="text-[#9FE823]">Every Milestone Earned.</span>
              </h2>
              <p className="text-base text-[#A5A5AA] leading-relaxed">
                See your strength curves, weekly consistency, personal records, and body
                measurements build strictly from your real training logs.
              </p>
            </div>

            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Switch sample analytics metric">
              {(Object.keys(SAMPLE_METRICS) as MetricMode[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={metricMode === key}
                  onClick={() => setMetricMode(key)}
                  className={`pressable min-h-[40px] px-4 rounded-full text-xs font-semibold border transition-colors ${
                    metricMode === key
                      ? 'bg-[#9FE823] text-[#090A0C] border-[#9FE823]'
                      : 'bg-[#16191E] text-[#D1D5DB] border-[#262930] hover:border-[#4A4E57]'
                  }`}
                >
                  {SAMPLE_METRICS[key].label}
                </button>
              ))}
            </div>

            <div className="space-y-2 pt-1">
              <p className="font-ko-mono text-xs font-semibold uppercase tracking-wider text-[#A5A5AA] flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-[#9FE823]" />
                4-State RIR Progression Rules
              </p>
              <div className="space-y-2">
                {PROGRESSION_RULES.map((rule) => (
                  <div
                    key={rule.decision}
                    className="rounded-xl bg-[#121418] border border-[#262930] px-3.5 py-2.5 flex items-start gap-3"
                  >
                    <span
                      className={`shrink-0 font-ko-mono text-[11px] font-bold px-2.5 py-0.5 rounded-full border mt-0.5 ${rule.badgeClass}`}
                    >
                      {rule.decision}
                    </span>
                    <p className="text-xs text-[#D1D5DB] leading-relaxed">{rule.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT: Floating 3D Tilted Dark Glass Analytics Composition */}
          <div
            ref={stageRef}
            onPointerMove={onPointerMove}
            onPointerLeave={onPointerLeave}
            style={{ perspective: 1200 }}
            className="lg:col-span-7 reveal-block"
          >
            <motion.div
              style={reduced ? undefined : { rotateX, rotateY, transformStyle: 'preserve-3d' }}
              className="relative grid sm:grid-cols-12 gap-4 items-end"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-6 rounded-full bg-[#9FE823]/12 blur-[100px]"
              />

              {/* Glass Panel 1: Glowing Electric-Lime Bar Chart */}
              <div className="relative z-10 sm:col-span-7 ko-glass rounded-3xl p-5 sm:p-6 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-ko-mono text-[11px] text-[#9FE823] block">
                      Interactive sample preview
                    </span>
                    <h3 className="font-ko-display text-base sm:text-lg font-bold text-white mt-0.5">
                      {activeMetric.title}
                    </h3>
                  </div>
                  <span className="font-ko-mono text-xs text-[#A5A5AA] bg-[#16191E] border border-[#262930] px-2.5 py-1 rounded-lg">
                    {activeMetric.unit}
                  </span>
                </div>

                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={activeMetric.points}
                      margin={{ top: 8, right: 4, left: -24, bottom: 0 }}
                    >
                      <XAxis
                        dataKey="label"
                        stroke="#4A4E57"
                        tick={{ fill: '#A5A5AA', fontSize: 11 }}
                        axisLine={{ stroke: '#262930' }}
                        tickLine={false}
                      />
                      <YAxis
                        stroke="#4A4E57"
                        tick={{ fill: '#A5A5AA', fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(159, 232, 35, 0.08)' }}
                        content={
                          <ChartTooltip unit={activeMetric.unit} valueLabel="Sample" />
                        }
                      />
                      <Bar dataKey="value" radius={[8, 8, 2, 2]}>
                        {activeMetric.points.map((_, i) => {
                          const isTop = i === activeMetric.points.length - 1;
                          return (
                            <Cell
                              key={i}
                              fill={isTop ? '#9FE823' : 'rgba(159, 232, 35, 0.52)'}
                            />
                          );
                        })}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Glass Panel 2: Consistency + Glowing Electric-Lime Progress Ring */}
              <div className="relative z-20 sm:col-span-5 space-y-4">
                <div className="ko-glass-lime rounded-3xl p-5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-ko-mono text-[11px] font-semibold text-[#C4F970] uppercase">
                      Real Earned XP
                    </span>
                    <Flame className="w-4 h-4 text-[#9FE823]" />
                  </div>
                  <p className="font-ko-display text-2xl font-extrabold text-white">
                    +50 XP / Workout
                  </p>
                  <p className="text-xs text-[#C6F087]/85 leading-relaxed">
                    +15 XP per recovery check-in &amp; +100 XP per unlocked milestone — computed
                    honestly from real logs starting at 0 XP.
                  </p>
                </div>

                <div className="ko-glass rounded-3xl p-6 flex flex-col items-center justify-center">
                  <ProgressRing
                    percent={activeMetric.ringPct}
                    size={136}
                    strokeWidth={10}
                    color="#9FE823"
                    trackColor="#262930"
                    label="Overall Progress (Sample)"
                    valueText={activeMetric.ringLabel}
                    subText={activeMetric.ringSub}
                  />
                </div>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Real 14-Milestone Achievement Vault */}
        <div className="ko-glass rounded-3xl p-6 sm:p-8 space-y-6 reveal-block">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-[#9FE823]" />
                <h3 className="font-ko-display text-xl sm:text-2xl font-extrabold text-white">
                  {ACHIEVEMENT_DEFINITIONS.length} Earned Milestones Built In
                </h3>
              </div>
              <p className="text-sm text-[#A5A5AA]">
                Unlocked exclusively from your logged workouts, reps, isometric holds, and phase
                advancements.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter milestones">
              {ACHIEVEMENT_FILTERS.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={achFilter === cat}
                  onClick={() => setAchFilter(cat)}
                  className={`pressable min-h-[38px] px-3.5 rounded-full text-xs font-semibold border transition-colors ${
                    achFilter === cat
                      ? 'bg-[#9FE823] text-[#090A0C] border-[#9FE823]'
                      : 'bg-[#16191E] text-[#A5A5AA] border-[#262930] hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {visibleAchievements.map((ach) => (
              <div
                key={ach.id}
                className="rounded-2xl bg-[#090A0C]/70 border border-[#262930] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-ko-mono text-[11px] font-semibold text-[#9FE823]">
                      {ach.category}
                    </span>
                    <CheckCircle2 className="w-4 h-4 text-[#4A4E57]" />
                  </div>
                  <h4 className="text-sm font-bold text-white">{ach.title}</h4>
                  <p className="text-xs text-[#A5A5AA] leading-relaxed">{ach.description}</p>
                </div>
                <p className="font-ko-mono text-[11px] text-[#D1D5DB] pt-2 border-t border-white/[0.07]">
                  {ach.requirementText}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
