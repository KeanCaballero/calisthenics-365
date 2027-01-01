import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Droplets,
  HeartPulse,
  Minus,
  Moon,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { db } from '../db/database';
import { useProfile, useRecoveryLogs } from '../hooks/useAppData';
import { springs } from '../lib/motionTokens';
import { calculateReadinessScore } from '../services/metrics';
import type { RecoveryLog, RecoveryStatus } from '../types';
import { formatShortDate, getLocalDateString } from '../utils/dates';
import { AnimatedCheckbox } from '../components/MicroInteractions';
import { useToast } from '../components/ToastProvider';
import {
  Badge,
  Card,
  EmptyState,
  ProgressRing,
  SectionHeader,
} from '../components/UiPrimitives';

const STATUS_OPTIONS: { value: RecoveryStatus; label: string; desc: string }[] = [
  { value: 'feeling_good', label: 'Feeling good', desc: 'Rested and ready for full sets' },
  { value: 'normal_fatigue', label: 'Normal fatigue', desc: 'Mild tiredness from training' },
  { value: 'moderately_sore', label: 'Moderately sore', desc: 'Extra warm-up & controlled reps' },
  { value: 'very_tired', label: 'Very tired', desc: 'Prioritize rest, sleep, or mobility' },
];

function getRecoverySuggestion(log: {
  sleepHours: number;
  status: RecoveryStatus;
  sharpPainReported: boolean;
  waterLiters: number;
}): { tone: 'lime' | 'amber' | 'rose'; title: string; advice: string } {
  if (log.sharpPainReported) {
    return {
      tone: 'rose',
      title: 'Stop & Protect — Sharp Pain Reported',
      advice:
        'Never train through sharp, pinching, or radiating pain. Skip loaded movements for the affected area, rest today, and seek professional medical evaluation if pain persists.',
    };
  }
  if (log.status === 'very_tired' || log.sleepHours < 6) {
    return {
      tone: 'amber',
      title: 'Prioritize Recovery Today',
      advice:
        'Low sleep (<6h) or high fatigue reduces recovery capacity. Consider marking today as a Recovery Day (light walking + 10 min mobility) and aiming for 7–9 hours of sleep tonight.',
    };
  }
  if (log.status === 'moderately_sore') {
    return {
      tone: 'amber',
      title: 'Train Smoothly with Controlled Volume',
      advice:
        'Normal muscular soreness is fine to move through gently. Extend your warm-up by 5 minutes, start with 2 clean sets, and keep ~2–3 reps in reserve.',
    };
  }
  return {
    tone: 'lime',
    title: 'Green Light for Training',
    advice:
      log.waterLiters < 2
        ? 'Recovery indicators look strong. Bump hydration toward 2–2.5L today and focus on crisp form.'
        : 'Sleep, hydration, and readiness look solid. Great day to execute your scheduled session cleanly.',
  };
}

export const RecoveryPage: React.FC = () => {
  const { showToast } = useToast();
  const profile = useProfile();
  const logs = useRecoveryLogs();
  const [date, setDate] = useState(getLocalDateString());
  const [sleepHours, setSleepHours] = useState(7.5);
  const [energyLevel, setEnergyLevel] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [sorenessLevel, setSorenessLevel] = useState<1 | 2 | 3 | 4 | 5>(2);
  const [status, setStatus] = useState<RecoveryStatus>('feeling_good');
  const [waterLiters, setWaterLiters] = useState(2.25);
  const [mood, setMood] = useState('Focused');
  const [mobilityCompleted, setMobilityCompleted] = useState(false);
  const [markedRecoveryDay, setMarkedRecoveryDay] = useState(false);
  const [sharpPainReported, setSharpPainReported] = useState(false);
  const [notes, setNotes] = useState('');
  const [heartPulse, setHeartPulse] = useState(0);

  const liveGuidance = getRecoverySuggestion({
    sleepHours,
    status,
    sharpPainReported,
    waterLiters,
  });

  const readiness = calculateReadinessScore({
    sleepHours,
    energyLevel,
    sorenessLevel,
    waterLiters,
    sharpPainReported,
  });

  const ringColor =
    readiness.label === 'Recover'
      ? '#EF4444'
      : readiness.label === 'Moderate'
        ? '#F59E0B'
        : '#9FE823';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const existing = logs.find((l) => l.date === date);
    const entry: RecoveryLog = {
      id: existing?.id ?? `rec-${date}`,
      date,
      sleepHours,
      energyLevel,
      sorenessLevel,
      status,
      waterLiters,
      mood: mood.trim(),
      mobilityCompleted,
      markedRecoveryDay,
      sharpPainReported,
      notes: notes.trim(),
      createdAt: new Date().toISOString(),
    };

    await db.recoveryLogs.put(entry);
    setHeartPulse((p) => p + 1);

    if (markedRecoveryDay) {
      await db.scheduleOverrides.put({
        id: `ovr-${date}`,
        date,
        templateId: 'active-recovery',
        reason: 'Switched to Recovery Day via Daily Check-In',
        createdAt: new Date().toISOString(),
      });
    }

    showToast({
      message: markedRecoveryDay
        ? `Check-in saved (+15 XP) & ${formatShortDate(date)} set to Recovery`
        : `Recovery check-in saved (+15 XP · Readiness ${readiness.score}/100)`,
      tone: 'lime',
    });
  };

  const handleDelete = async (item: RecoveryLog) => {
    await db.recoveryLogs.delete(item.id);
    showToast({
      message: `Removed check-in for ${formatShortDate(item.date)}`,
      tone: 'neutral',
      actionLabel: 'Undo',
      onAction: () => {
        void db.recoveryLogs.put(item);
      },
    });
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Recovery & Habit Tracker"
        subtitle={
          profile?.recoveryTargets
            ? `Active plan targets: ${profile.recoveryTargets.sleepHoursMin}–${profile.recoveryTargets.sleepHoursMax}h sleep · ${profile.recoveryTargets.waterLiters}L hydration daily. Sustainable progress happens when you recover as intentionally as you train.`
            : 'Track sleep (7–9 hour goal), soreness, hydration, and mobility. Sustainable progress happens when you recover as intentionally as you train.'
        }
      />

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Daily Check-In Form */}
        <Card className="lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-bold uppercase tracking-wide text-[#F3F4F6] flex items-center gap-2">
              <motion.span
                key={heartPulse}
                initial={{ scale: 1 }}
                animate={heartPulse > 0 ? { scale: [1, 1.38, 0.9, 1.15, 1] } : { scale: 1 }}
                transition={springs.bouncy}
                className="inline-flex"
              >
                <HeartPulse className="w-5 h-5 text-[#A3E635]" />
              </motion.span>
              Daily Recovery Check-In
            </h2>
            <input
              type="date"
              aria-label="Recovery check-in date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-[40px] rounded-xl bg-[#101216] border border-[#262B35] px-3 py-1.5 text-xs text-[#F3F4F6]"
            />
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="surface-inset rounded-xl p-3.5">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-[#9CA3AF] flex items-center gap-1.5">
                    <Moon className="w-3.5 h-3.5 text-[#A3E635]" /> Sleep Duration
                  </span>
                  <span className="font-mono font-bold text-[#F3F4F6] tabular-nums">
                    {sleepHours} hrs
                  </span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={11}
                  step={0.5}
                  value={sleepHours}
                  onChange={(e) => setSleepHours(Number(e.target.value))}
                  className="w-full accent-[#A3E635]"
                />
                <p className="text-[11px] text-[#6B7280] mt-1">Adult target: 7–9 hours</p>
              </div>

              <div className="surface-inset rounded-xl p-3.5">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-[#A5A5AA] flex items-center gap-1.5">
                    <Droplets className="w-3.5 h-3.5 text-[#C4F970]" /> Water Intake
                  </span>
                  <span className="font-mono font-bold text-white tabular-nums">
                    {waterLiters.toFixed(2)} L
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={4.5}
                  step={0.25}
                  value={waterLiters}
                  onChange={(e) => setWaterLiters(Number(e.target.value))}
                  className="w-full accent-[#9FE823]"
                />
                <div className="flex items-center justify-between gap-2 mt-2">
                  <p className="text-[11px] text-[#71717A]">Aim for ~2.0–3.0 L</p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Remove 250 ml water"
                      onClick={() =>
                        setWaterLiters((w) => Math.max(0, Math.round((w - 0.25) * 100) / 100))
                      }
                      className="pressable min-h-[32px] px-2.5 rounded-lg bg-[#16191E] hover:bg-[#1E2229] text-[11px] font-semibold text-[#E5E7EB] inline-flex items-center gap-0.5"
                    >
                      <Minus className="w-3 h-3" /> 250ml
                    </button>
                    <button
                      type="button"
                      aria-label="Add 250 ml water"
                      onClick={() =>
                        setWaterLiters((w) => Math.min(5, Math.round((w + 0.25) * 100) / 100))
                      }
                      className="pressable min-h-[32px] px-2.5 rounded-lg bg-[#213600]/80 hover:bg-[#213600] border border-[#9FE823]/35 text-[11px] font-semibold text-[#D4FF94] inline-flex items-center gap-0.5"
                    >
                      <Plus className="w-3 h-3" /> 250ml
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Recovery Status */}
            <div>
              <label className="block text-xs font-medium text-[#9CA3AF] mb-2">
                How does your body feel today?
              </label>
              <div className="grid sm:grid-cols-2 gap-2">
                {STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStatus(opt.value)}
                    className={`pressable text-left rounded-xl p-3 border ${
                      status === opt.value
                        ? 'bg-[#A3E635]/12 border-[#A3E635]/45'
                        : 'bg-[#101216] border-[#212630]'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#F3F4F6]">{opt.label}</p>
                    <p className="text-[11px] text-[#9CA3AF] mt-0.5">{opt.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Energy & Soreness 1-5 */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1.5">
                  Energy Level (1 low – 5 high)
                </label>
                <div className="flex gap-1.5">
                  {([1, 2, 3, 4, 5] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setEnergyLevel(n)}
                      className={`pressable flex-1 min-h-[42px] rounded-xl text-xs font-semibold border ${
                        energyLevel === n
                          ? 'bg-[#A3E635] border-[#A3E635] text-[#0E1013]'
                          : 'bg-[#101216] border-[#262B35] text-[#9CA3AF]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1.5">
                  Muscle Soreness (1 none – 5 high)
                </label>
                <div className="flex gap-1.5">
                  {([1, 2, 3, 4, 5] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setSorenessLevel(n)}
                      className={`pressable flex-1 min-h-[42px] rounded-xl text-xs font-semibold border ${
                        sorenessLevel === n
                          ? 'bg-[#A3E635] border-[#A3E635] text-[#0E1013]'
                          : 'bg-[#101216] border-[#262B35] text-[#9CA3AF]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Animated SVG Checkboxes */}
            <div className="space-y-1 pt-1">
              <AnimatedCheckbox
                checked={mobilityCompleted}
                onChange={setMobilityCompleted}
                label="Completed light walking or gentle mobility today"
              />
              <AnimatedCheckbox
                checked={markedRecoveryDay}
                onChange={setMarkedRecoveryDay}
                label={`Mark ${formatShortDate(date)} as a Recovery Day instead of a workout`}
              />
              <AnimatedCheckbox
                checked={sharpPainReported}
                onChange={setSharpPainReported}
                tone="rose"
                label="I am experiencing sharp joint pain or unusual symptoms today"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Mood (optional)</label>
                <input
                  type="text"
                  value={mood}
                  onChange={(e) => setMood(e.target.value)}
                  placeholder="Focused, calm, tired..."
                  className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3 py-2 text-sm text-[#F3F4F6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional recovery notes..."
                  className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3 py-2 text-sm text-[#F3F4F6]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="pressable btn-electric-lime w-full min-h-[48px] rounded-full text-sm py-3"
            >
              Save Recovery Check-In · +15 XP
            </button>
          </form>
        </Card>

        {/* Transparent Readiness Ring + Live Guidance + History */}
        <div className="lg:col-span-5 space-y-5">
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold uppercase tracking-wide text-[#F3F4F6]">
                Readiness Index
              </h3>
              <Badge
                tone={
                  readiness.label === 'Recover'
                    ? 'rose'
                    : readiness.label === 'Moderate'
                      ? 'amber'
                      : 'lime'
                }
              >
                {readiness.label}
              </Badge>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-5">
              <ProgressRing
                percent={readiness.score}
                size={122}
                strokeWidth={10}
                color={ringColor}
                label="Transparent Score"
                valueText={`${readiness.score}`}
                subText="out of 100"
              />
              <div className="flex-1 w-full space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#9CA3AF]">Sleep (7–9h)</span>
                  <span className="font-mono text-[#E5E7EB]">{readiness.factors.sleep} / 35</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9CA3AF]">Energy</span>
                  <span className="font-mono text-[#E5E7EB]">{readiness.factors.energy} / 25</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9CA3AF]">Low Soreness</span>
                  <span className="font-mono text-[#E5E7EB]">{readiness.factors.soreness} / 20</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9CA3AF]">Hydration</span>
                  <span className="font-mono text-[#E5E7EB]">{readiness.factors.hydration} / 20</span>
                </div>
                {sharpPainReported && (
                  <p className="text-[11px] text-rose-300 pt-1">
                    Capped at 25 due to sharp-pain safety guard.
                  </p>
                )}
              </div>
            </div>
          </Card>

          <Card
            className={
              liveGuidance.tone === 'rose'
                ? 'border-rose-500/35 bg-rose-500/5'
                : liveGuidance.tone === 'amber'
                  ? 'border-amber-500/35 bg-amber-500/5'
                  : 'border-[#A3E635]/30'
            }
          >
            <div className="flex items-start gap-2.5">
              {liveGuidance.tone === 'rose' ? (
                <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              ) : (
                <Sparkles className="w-5 h-5 text-[#A3E635] shrink-0 mt-0.5" />
              )}
              <div>
                <h3 className="text-sm font-bold text-[#F3F4F6]">{liveGuidance.title}</h3>
                <p className="text-xs text-[#D1D5DB] mt-1.5 leading-relaxed">
                  {liveGuidance.advice}
                </p>
              </div>
            </div>
          </Card>

          <Card>
            <h3 className="text-xl font-bold uppercase tracking-wide text-[#F3F4F6] mb-3">
              Recent Check-Ins ({logs.length})
            </h3>
            {logs.length === 0 ? (
              <EmptyState
                icon={<HeartPulse className="w-5 h-5" />}
                title="No recovery logs yet"
                description="Log your first daily sleep and readiness check-in to help the progression engine adapt to fatigue."
              />
            ) : (
              <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
                {logs.map((l) => (
                  <div
                    key={l.id}
                    className="surface-inset rounded-xl p-3 flex items-start justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-[#F3F4F6]">
                          {formatShortDate(l.date)}
                        </span>
                        <Badge
                          tone={
                            l.sharpPainReported
                              ? 'rose'
                              : l.status === 'feeling_good'
                                ? 'lime'
                                : 'amber'
                          }
                        >
                          {l.status.replace(/_/g, ' ')}
                        </Badge>
                        {l.markedRecoveryDay && <Badge tone="sky">Recovery Day</Badge>}
                      </div>
                      <p className="text-[11px] text-[#9CA3AF]">
                        Sleep {l.sleepHours}h · Water {l.waterLiters}L · Energy {l.energyLevel}/5 ·
                        Soreness {l.sorenessLevel}/5
                      </p>
                      {l.notes && <p className="text-xs text-[#D1D5DB]">{l.notes}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(l)}
                      aria-label="Delete recovery check-in"
                      className="pressable min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#6B7280] hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};
