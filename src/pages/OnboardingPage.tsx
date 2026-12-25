import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { Activity, ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { EXERCISE_MAP } from '../data/exercises';
import {
  CHALLENGE_TRACKS,
  INTENSITY_PRESETS,
  getAdaptedTemplates,
} from '../data/program';
import { db } from '../db/database';
import { useAuth } from '../context/AuthContext';
import { useProfile } from '../hooks/useAppData';
import { springs } from '../lib/motionTokens';
import { calculateBmi, calculateProteinTarget } from '../services/metrics';
import type {
  ChallengeDurationMonths,
  EquipmentItem,
  ExperienceLevel,
  IntensityLevel,
} from '../types';
import { getLocalDateString } from '../utils/dates';
import { SquashToggle } from '../components/MicroInteractions';
import { useToast } from '../components/ToastProvider';
import { Badge, Card } from '../components/UiPrimitives';

const EQUIPMENT_LIST: { id: EquipmentItem; label: string; desc: string }[] = [
  { id: 'pull_up_bar', label: 'Pull-up Bar', desc: 'Unlocks Pull-ups & Chin-ups' },
  { id: 'gymnastic_rings', label: 'Gymnastic Rings', desc: 'Unlocks Inverted Rows' },
  { id: 'parallettes', label: 'Parallettes', desc: 'Helps wrist comfort & L-sits' },
  { id: 'resistance_bands', label: 'Resistance Bands', desc: 'Warm-up & pulling assistance' },
];

export const OnboardingPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const profile = useProfile();
  const { user, syncNow } = useAuth();
  const { showToast } = useToast();

  const initialMonths = ([3, 6, 12].includes(Number(searchParams.get('challenge')))
    ? Number(searchParams.get('challenge'))
    : 3) as ChallengeDurationMonths;
  const initialIntensity = (['easy', 'moderate', 'hard', 'max'].includes(
    String(searchParams.get('intensity'))
  )
    ? String(searchParams.get('intensity'))
    : 'moderate') as IntensityLevel;

  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState(
    profile?.name && profile.name !== 'Kean'
      ? profile.name
      : user?.email?.split('@')[0] ?? ''
  );
  const [age, setAge] = useState(21);
  const [heightCm, setHeightCm] = useState(170);
  const [weightKg, setWeightKg] = useState(62);
  const [goal, setGoal] = useState('Overall fitness and athletic physique');
  const [experience, setExperience] = useState<ExperienceLevel>('Beginner');
  const [equipment, setEquipment] = useState<EquipmentItem[]>([]);
  const [challengeMonths, setChallengeMonths] =
    useState<ChallengeDurationMonths>(initialMonths);
  const [intensityLevel, setIntensityLevel] = useState<IntensityLevel>(initialIntensity);
  const [saving, setSaving] = useState(false);

  const bmi = calculateBmi(heightCm, weightKg);
  const protein = calculateProteinTarget(weightKg);
  const previewWorkoutA = getAdaptedTemplates(equipment, intensityLevel).find(
    (t) => t.id === 'workout-a'
  )!;

  const toggleEq = (id: EquipmentItem) => {
    setEquipment((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      const today = getLocalDateString();
      await db.profile.update('default', {
        name: name.trim() || 'Athlete',
        age: Math.max(13, Math.min(100, age)),
        heightCm: Math.max(110, Math.min(230, heightCm)),
        weightKg: Math.max(30, Math.min(240, weightKg)),
        goal: goal.trim() || 'Overall fitness and athletic physique',
        experience,
        availableEquipment: equipment,
        pullupBaseline: {
          reportedMinimum: 0,
          reportedMaximum: 0,
          currentEquipmentAccess: equipment.includes('pull_up_bar'),
        },
        challengeDurationMonths: challengeMonths,
        intensityLevel,
        onboardingCompleted: true,
        programStartDate: today,
        updatedAt: new Date().toISOString(),
      });
      if (user) {
        await syncNow();
      }
      showToast({
        message: `Welcome ${name.trim() || 'Athlete'}! Your ${challengeMonths}-month plan is ready.`,
        tone: 'lime',
      });
      navigate('/', { replace: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0E1013] text-[#F3F4F6] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-[#A3E635]" />
            <span className="font-display font-bold text-xl uppercase tracking-wider">
              Calisthenics 365
            </span>
          </div>
          <Badge tone="lime">Step {step} of 2</Badge>
        </div>

        <Card className="p-5 sm:p-7 space-y-5 border-[#2C3342]">
          {step === 1 ? (
            <>
              <div>
                <h1 className="text-3xl font-bold uppercase tracking-wide text-[#F3F4F6]">
                  Personalize Your Profile
                </h1>
                <p className="text-xs text-[#9CA3AF] mt-1">
                  We calculate your daily protein target and tailor equipment-free workouts to you.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">Your Name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your first name"
                    className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3.5 text-sm text-[#F3F4F6]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">Experience</label>
                  <select
                    value={experience}
                    onChange={(e) => setExperience(e.target.value as ExperienceLevel)}
                    className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3.5 text-sm text-[#F3F4F6]"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#9CA3AF] mb-1">Age</label>
                  <input
                    type="number"
                    value={age}
                    onChange={(e) => setAge(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3.5 text-sm text-[#F3F4F6]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs text-[#9CA3AF] mb-1">Height (cm)</label>
                    <input
                      type="number"
                      value={heightCm}
                      onChange={(e) => setHeightCm(Number(e.target.value))}
                      className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3 text-sm text-[#F3F4F6]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#9CA3AF] mb-1">Weight (kg)</label>
                    <input
                      type="number"
                      value={weightKg}
                      onChange={(e) => setWeightKg(Number(e.target.value))}
                      className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3 text-sm text-[#F3F4F6]"
                    />
                  </div>
                </div>
              </div>

              <div className="surface-inset rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  Informational BMI: <strong className="font-mono text-[#F3F4F6]">{bmi.value}</strong>
                </span>
                <span>
                  Auto Protein Target:{' '}
                  <strong className="font-mono text-[#A3E635]">
                    {protein.min}–{protein.max}g / day
                  </strong>
                </span>
              </div>

              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Primary Fitness Goal</label>
                <input
                  type="text"
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3.5 text-sm text-[#F3F4F6]"
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#9CA3AF]">
                  Home Equipment (leave off for 100% equipment-free)
                </p>
                <div className="grid sm:grid-cols-2 gap-2">
                  {EQUIPMENT_LIST.map((eq) => (
                    <SquashToggle
                      key={eq.id}
                      checked={equipment.includes(eq.id)}
                      onChange={() => toggleEq(eq.id)}
                      label={eq.label}
                      description={eq.desc}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="pressable min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#0E1013] font-bold text-sm px-6"
                >
                  Next: Choose Challenge <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            <>
              <div>
                <h1 className="text-3xl font-bold uppercase tracking-wide text-[#F3F4F6]">
                  Choose Challenge &amp; Intensity
                </h1>
                <p className="text-xs text-[#9CA3AF] mt-1">
                  You can switch your challenge length or Easy / Moderate / Hard / Max intensity
                  anytime from your Dashboard.
                </p>
              </div>

              {/* 3 / 6 / 12 Month Cards */}
              <div className="grid sm:grid-cols-3 gap-2.5">
                {CHALLENGE_TRACKS.map((track) => {
                  const selected = track.months === challengeMonths;
                  return (
                    <button
                      key={track.months}
                      type="button"
                      onClick={() => setChallengeMonths(track.months)}
                      className={`pressable text-left rounded-xl p-3.5 border ${
                        selected
                          ? 'bg-[#A3E635]/12 border-[#A3E635]/55'
                          : 'bg-[#101216] border-[#242934]'
                      }`}
                    >
                      <span className="font-display text-2xl font-bold uppercase text-[#F3F4F6] block">
                        {track.months} Months
                      </span>
                      <span className="text-[11px] font-mono text-[#A3E635] block">
                        {track.days} days
                      </span>
                      <p className="text-[11px] text-[#9CA3AF] mt-1.5 leading-snug">
                        {track.tagline}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Easy / Moderate / Hard / Max Auto-Intensity */}
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#9CA3AF]">
                  Starting Intensity (Auto-Scales Exercises)
                </p>
                <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#101216] border border-[#242934]">
                  {INTENSITY_PRESETS.map((preset) => {
                    const selected = preset.id === intensityLevel;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setIntensityLevel(preset.id)}
                        className={`pressable relative min-h-[42px] rounded-lg text-xs font-bold ${
                          selected ? 'text-[#0E1013]' : 'text-[#9CA3AF]'
                        }`}
                      >
                        {selected && (
                          <motion.span
                            layoutId="onboarding-intensity-pill"
                            transition={springs.snappy}
                            className="absolute inset-0 rounded-lg bg-[#A3E635]"
                          />
                        )}
                        <span className="relative z-10">{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Day-1 Workout Preview */}
              <div className="surface-inset rounded-xl p-3.5 space-y-2">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#A3E635]">
                  Your Personalized Day-1 Workout A ({intensityLevel})
                </p>
                {previewWorkoutA.exercises.map((item, idx) => (
                  <div key={item.exerciseId} className="flex justify-between text-xs gap-2">
                    <span className="text-[#E5E7EB]">
                      {idx + 1}. {EXERCISE_MAP[item.exerciseId]?.name ?? item.exerciseId}
                    </span>
                    <span className="font-mono text-[#9CA3AF]">
                      {item.setsMin}–{item.setsMax} × {item.targetMin}–{item.targetMax}
                      {item.trackingType.includes('seconds') ? 's' : ''}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="pressable min-h-[48px] inline-flex items-center gap-1.5 rounded-xl bg-[#1F242D] px-4 text-sm font-medium text-[#E5E7EB]"
                >
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleFinish}
                  className="pressable min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#0E1013] font-bold text-sm px-6"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {saving ? 'Building Plan...' : 'Launch My Plan'}
                </button>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
};
