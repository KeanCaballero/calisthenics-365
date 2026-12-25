import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  HeartPulse,
  Moon,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { db } from '../db/database';
import { useRecoveryLogs } from '../hooks/useAppData';
import type { RecoveryLog, RecoveryStatus } from '../types';
import { formatShortDate, getLocalDateString } from '../utils/dates';
import { Badge, Card, EmptyState, SectionHeader } from '../components/UiPrimitives';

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
  const logs = useRecoveryLogs();
  const [date, setDate] = useState(getLocalDateString());
  const [sleepHours, setSleepHours] = useState(7.5);
  const [energyLevel, setEnergyLevel] = useState<1 | 2 | 3 | 4 | 5>(4);
  const [sorenessLevel, setSorenessLevel] = useState<1 | 2 | 3 | 4 | 5>(2);
  const [status, setStatus] = useState<RecoveryStatus>('feeling_good');
  const [waterLiters, setWaterLiters] = useState(2.2);
  const [mood, setMood] = useState('Focused');
  const [mobilityCompleted, setMobilityCompleted] = useState(false);
  const [markedRecoveryDay, setMarkedRecoveryDay] = useState(false);
  const [sharpPainReported, setSharpPainReported] = useState(false);
  const [notes, setNotes] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const liveGuidance = getRecoverySuggestion({
    sleepHours,
    status,
    sharpPainReported,
    waterLiters,
  });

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

    // If user marked a recovery day instead of a workout, update schedule override for that date
    if (markedRecoveryDay) {
      await db.scheduleOverrides.put({
        id: `ovr-${date}`,
        date,
        templateId: 'active-recovery',
        reason: 'Switched to Recovery Day via Daily Check-In',
        createdAt: new Date().toISOString(),
      });
    }

    setSavedNotice(
      markedRecoveryDay
        ? `Recovery check-in saved and ${formatShortDate(date)} switched to Active Recovery.`
        : `Recovery check-in saved for ${formatShortDate(date)}.`
    );
    window.setTimeout(() => setSavedNotice(null), 4000);
  };

  const handleDelete = async (id: string) => {
    await db.recoveryLogs.delete(id);
  };

  return (
    <div className="space-y-6 panel-enter">
      <SectionHeader
        title="Recovery & Habit Tracker"
        subtitle="Track sleep (7–9 hour goal), soreness, hydration, and mobility. Sustainable progress happens when you recover as intentionally as you train."
      />

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Daily Check-In Form */}
        <Card className="lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#F3F4F6] flex items-center gap-2">
              <HeartPulse className="w-4 h-4 text-[#A3E635]" />
              Daily Recovery Check-In
            </h2>
            <input
              type="date"
              aria-label="Recovery check-in date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-xl bg-[#14161A] border border-[#272B33] px-3 py-1.5 text-xs text-[#F3F4F6]"
            />
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="rounded-xl bg-[#14161A] border border-[#242830] p-3.5">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-[#9CA3AF] flex items-center gap-1.5">
                    <Moon className="w-3.5 h-3.5 text-[#A3E635]" /> Sleep Duration
                  </span>
                  <span className="font-mono font-bold text-[#F3F4F6]">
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

              <div className="rounded-xl bg-[#14161A] border border-[#242830] p-3.5">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-[#9CA3AF] flex items-center gap-1.5">
                    <Droplets className="w-3.5 h-3.5 text-sky-400" /> Water Intake
                  </span>
                  <span className="font-mono font-bold text-[#F3F4F6]">
                    {waterLiters.toFixed(1)} L
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={4.5}
                  step={0.25}
                  value={waterLiters}
                  onChange={(e) => setWaterLiters(Number(e.target.value))}
                  className="w-full accent-[#A3E635]"
                />
                <p className="text-[11px] text-[#6B7280] mt-1">Aim for ~2.0–3.0 L/day</p>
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
                        : 'bg-[#14161A] border-[#242830]'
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
                      className={`pressable flex-1 py-2 rounded-lg text-xs font-semibold border ${
                        energyLevel === n
                          ? 'bg-[#A3E635] border-[#A3E635] text-[#111214]'
                          : 'bg-[#14161A] border-[#272B33] text-[#9CA3AF]'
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
                      className={`pressable flex-1 py-2 rounded-lg text-xs font-semibold border ${
                        sorenessLevel === n
                          ? 'bg-[#A3E635] border-[#A3E635] text-[#111214]'
                          : 'bg-[#14161A] border-[#272B33] text-[#9CA3AF]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Checkboxes */}
            <div className="space-y-2.5 pt-1">
              <label className="flex items-center gap-2.5 text-xs text-[#D1D5DB] cursor-pointer">
                <input
                  type="checkbox"
                  checked={mobilityCompleted}
                  onChange={(e) => setMobilityCompleted(e.target.checked)}
                  className="accent-[#A3E635] w-4 h-4"
                />
                Completed light walking or gentle mobility today
              </label>

              <label className="flex items-center gap-2.5 text-xs text-[#D1D5DB] cursor-pointer">
                <input
                  type="checkbox"
                  checked={markedRecoveryDay}
                  onChange={(e) => setMarkedRecoveryDay(e.target.checked)}
                  className="accent-[#A3E635] w-4 h-4"
                />
                Mark {formatShortDate(date)} as a Recovery Day instead of a workout
              </label>

              <label className="flex items-center gap-2.5 text-xs text-rose-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sharpPainReported}
                  onChange={(e) => setSharpPainReported(e.target.checked)}
                  className="accent-rose-400 w-4 h-4"
                />
                I am experiencing sharp joint pain or unusual symptoms today
              </label>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Mood (optional)</label>
                <input
                  type="text"
                  value={mood}
                  onChange={(e) => setMood(e.target.value)}
                  placeholder="Focused, calm, tired..."
                  className="w-full rounded-xl bg-[#14161A] border border-[#272B33] px-3 py-2 text-sm text-[#F3F4F6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional recovery notes..."
                  className="w-full rounded-xl bg-[#14161A] border border-[#272B33] px-3 py-2 text-sm text-[#F3F4F6]"
                />
              </div>
            </div>

            {savedNotice && (
              <p className="text-xs text-[#BEF264] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                {savedNotice}
              </p>
            )}

            <button
              type="submit"
              className="pressable w-full rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#111214] font-semibold text-sm py-3"
            >
              Save Recovery Check-In
            </button>
          </form>
        </Card>

        {/* Live Guidance + History */}
        <div className="lg:col-span-5 space-y-5">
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
            <h3 className="text-base font-bold text-[#F3F4F6] mb-3">
              Recent Check-Ins ({logs.length})
            </h3>
            {logs.length === 0 ? (
              <EmptyState
                icon={<HeartPulse className="w-5 h-5" />}
                title="No recovery logs yet"
                description="Log your first daily sleep and readiness check-in to help the progression engine adapt to fatigue."
              />
            ) : (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {logs.map((l) => (
                  <div
                    key={l.id}
                    className="rounded-xl bg-[#14161A] border border-[#242830] p-3 flex items-start justify-between gap-2"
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
                      onClick={() => handleDelete(l.id)}
                      aria-label="Delete recovery check-in"
                      className="pressable p-1 text-[#6B7280] hover:text-rose-400"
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
