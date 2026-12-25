import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Cloud,
  Dumbbell,
  Flame,
  HeartPulse,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
  Utensils,
  Volume2,
} from 'lucide-react';
import { EXERCISE_MAP } from '../data/exercises';
import {
  CHALLENGE_TRACKS,
  INTENSITY_PRESETS,
  getAdaptedTemplates,
} from '../data/program';
import { useAuth } from '../context/AuthContext';
import { motionTokens, springs } from '../lib/motionTokens';
import type { ChallengeDurationMonths, IntensityLevel } from '../types';
import { ExerciseIllustration } from '../components/ExerciseIllustration';
import { Badge, Card } from '../components/UiPrimitives';

const FEATURES = [
  {
    icon: Dumbbell,
    title: 'Live Animated Form + Voice Coach',
    desc: '60fps biomechanical exercise demos with spoken rep tempo ("Lowering chest · Hold · Press") and 30s/10s/3-2-1 rest countdowns.',
  },
  {
    icon: Flame,
    title: 'One-Tap Intensity Auto-Scaling',
    desc: 'Switch between Easy, Moderate, Hard, and Max anytime. Exercises, sets, rep targets, and rest periods adapt automatically.',
  },
  {
    icon: Target,
    title: '3, 6, or 12-Month Self-Challenges',
    desc: 'Commit to a 90-day sprint, 180-day athletic build, or full 365-day calisthenics mastery track at your own pace.',
  },
  {
    icon: Utensils,
    title: 'Practical Protein & Nutrition',
    desc: 'Personalized 1.6–2.0 g/kg protein ring with affordable Filipino food staples, Copy Yesterday, and maintenance-first guidance.',
  },
  {
    icon: HeartPulse,
    title: 'Transparent Readiness & Recovery',
    desc: 'Daily 0–100 readiness index from sleep, hydration, energy, and soreness with a sharp-pain safety guard.',
  },
  {
    icon: Cloud,
    title: 'Offline PWA + Private Cloud Sync',
    desc: 'Install straight to your phone. Works 100% offline in IndexedDB with private Row-Level Security cloud sync for every friend.',
  },
];

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { user, enterGuestMode } = useAuth();

  const [previewChallenge, setPreviewChallenge] = useState<ChallengeDurationMonths>(12);
  const [previewIntensity, setPreviewIntensity] = useState<IntensityLevel>('moderate');

  const previewWorkoutA = getAdaptedTemplates([], previewIntensity).find(
    (t) => t.id === 'workout-a'
  )!;
  const activeTrack =
    CHALLENGE_TRACKS.find((t) => t.months === previewChallenge) ?? CHALLENGE_TRACKS[2];
  const activeIntensityMeta =
    INTENSITY_PRESETS.find((i) => i.id === previewIntensity) ?? INTENSITY_PRESETS[1];

  const handleTryGuest = () => {
    enterGuestMode();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-[#0E1013] text-[#F3F4F6] flex flex-col">
      {/* Sticky Mobile-Friendly Header */}
      <header className="sticky top-0 z-40 bg-[#0E1013]/88 backdrop-blur-xl border-b border-[#1F242E]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#181C24] border border-[#2A3140] flex items-center justify-center">
              <Activity className="w-5 h-5 text-[#A3E635]" />
            </div>
            <div>
              <span className="font-display font-bold text-xl uppercase tracking-wider block leading-none">
                Calisthenics 365
              </span>
              <span className="text-[10px] text-[#9CA3AF] hidden sm:block">
                Personal Bodyweight Progression
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user ? (
              <Link
                to="/"
                className="pressable min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#0E1013] font-semibold text-xs sm:text-sm px-4"
              >
                Open Dashboard <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/auth?mode=signin"
                  className="pressable min-h-[42px] inline-flex items-center justify-center rounded-xl bg-[#181C24] hover:bg-[#232936] border border-[#2A3140] text-[#E5E7EB] font-semibold text-xs sm:text-sm px-4"
                >
                  Sign In
                </Link>
                <Link
                  to="/auth?mode=signup"
                  className="pressable min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#0E1013] font-semibold text-xs sm:text-sm px-4 shadow-[0_6px_22px_-8px_rgba(163,230,53,0.65)]"
                >
                  Start Free
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[#1B2029]">
          <div
            className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[680px] h-[340px] rounded-full bg-[#A3E635]/8 blur-[110px]"
            aria-hidden="true"
          />

          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20 grid lg:grid-cols-12 gap-10 items-center">
            <motion.div
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: motionTokens.distance.md }}
              animate={{ opacity: 1, y: 0 }}
              transition={springs.gentle}
              className="lg:col-span-7 space-y-5"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="lime">
                  <Users className="w-3.5 h-3.5" /> Built for You &amp; Your Friends
                </Badge>
                <Badge tone="neutral">100% Free · Offline PWA</Badge>
              </div>

              <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold uppercase tracking-wide text-[#F3F4F6] leading-[0.95]">
                Your Body. <br />
                <span className="text-[#A3E635]">Your Progress.</span> <br />
                Your Journey.
              </h1>

              <p className="text-base sm:text-lg text-[#9CA3AF] max-w-xl leading-relaxed">
                A personalized bodyweight training companion with live animated form guides,
                offline voice coaching, 3/6/12-month self-challenges, and auto-scaling workouts
                from Easy to Max—no gym or pull-up bar required.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/auth?mode=signup"
                  className="pressable min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#A3E635] hover:bg-[#BEF264] text-[#0E1013] font-bold text-sm sm:text-base px-7 shadow-[0_10px_28px_-8px_rgba(163,230,53,0.6)]"
                >
                  Create Personal Account <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/auth?mode=signin"
                  className="pressable min-h-[52px] inline-flex items-center justify-center rounded-2xl bg-[#181C24] hover:bg-[#222834] border border-[#2C3342] text-[#F3F4F6] font-semibold text-sm sm:text-base px-6"
                >
                  Sign In
                </Link>
                <button
                  type="button"
                  onClick={handleTryGuest}
                  className="pressable min-h-[48px] text-xs font-semibold text-[#9CA3AF] hover:text-[#BEF264] px-3 underline underline-offset-4"
                >
                  Preview Offline Mode
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-3 text-xs text-[#9CA3AF]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#A3E635]" /> Private per-user cloud sync
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Volume2 className="w-4 h-4 text-[#A3E635]" /> Spoken tempo &amp; rest countdown
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#A3E635]" /> Zero ads or subscriptions
                </span>
              </div>
            </motion.div>

            {/* Right Interactive Live Preview Card */}
            <motion.div
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: motionTokens.distance.lg }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...springs.gentle, delay: 0.08 }}
              className="lg:col-span-5"
            >
              <Card className="p-4 sm:p-5 space-y-4 border-[#2D3544] shadow-2xl">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono uppercase tracking-wider text-[#A3E635]">
                    Live Form &amp; Voice Demo
                  </span>
                  <Badge tone="neutral">Tap Voice to Hear</Badge>
                </div>
                <ExerciseIllustration
                  kind="pushup"
                  exerciseName="Standard Push-ups"
                  interactive
                  className="w-full h-56"
                />
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="surface-inset rounded-xl p-2.5">
                    <span className="font-display text-2xl font-bold text-[#A3E635] block leading-none">
                      90–365
                    </span>
                    <span className="text-[10px] text-[#9CA3AF]">Day Challenges</span>
                  </div>
                  <div className="surface-inset rounded-xl p-2.5">
                    <span className="font-display text-2xl font-bold text-[#F3F4F6] block leading-none">
                      4 Tiers
                    </span>
                    <span className="text-[10px] text-[#9CA3AF]">Easy → Max Auto</span>
                  </div>
                  <div className="surface-inset rounded-xl p-2.5">
                    <span className="font-display text-2xl font-bold text-[#F3F4F6] block leading-none">
                      18
                    </span>
                    <span className="text-[10px] text-[#9CA3AF]">Animated Demos</span>
                  </div>
                </div>
              </Card>
            </motion.div>
          </div>
        </section>

        {/* Interactive Self-Challenge & Intensity Live Playground */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-6">
          <div className="text-center max-w-2xl mx-auto">
            <Badge tone="lime">
              <Sparkles className="w-3.5 h-3.5" /> Try It Live
            </Badge>
            <h2 className="text-3xl sm:text-4xl font-bold uppercase tracking-wide text-[#F3F4F6] mt-3">
              Pick Your Challenge. Click Your Intensity.
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-2">
              Tap Easy, Moderate, Hard, or Max below to watch Workout A automatically adapt
              exercises, sets, reps, and rest timers in real time.
            </p>
          </div>

          <div className="grid lg:grid-cols-12 gap-5">
            {/* Left: 3/6/12 Month Challenge Cards */}
            <div className="lg:col-span-5 space-y-3">
              {CHALLENGE_TRACKS.map((track) => {
                const active = track.months === previewChallenge;
                return (
                  <button
                    key={track.months}
                    type="button"
                    onClick={() => setPreviewChallenge(track.months)}
                    className={`pressable w-full text-left rounded-2xl p-4 border ${
                      active
                        ? 'bg-[#161C17] border-[#A3E635]/55'
                        : 'bg-[#15181D] border-[#262B35] hover:border-[#373E4D]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-2xl font-bold uppercase tracking-wide text-[#F3F4F6]">
                        {track.months} Months · {track.days} Days
                      </span>
                      <Badge tone={active ? 'lime' : 'neutral'}>{track.includedPhases}</Badge>
                    </div>
                    <p className="text-xs font-semibold text-[#BEF264] mt-0.5">{track.title}</p>
                    <p className="text-xs text-[#9CA3AF] mt-1">{track.focusSummary}</p>
                  </button>
                );
              })}
            </div>

            {/* Right: Live Auto-Scaling Workout A Preview */}
            <Card className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-mono uppercase tracking-wider text-[#A3E635]">
                    {activeTrack.title} · Auto-Adapted Workout A
                  </p>
                  <p className="text-xs text-[#9CA3AF] mt-0.5">{activeIntensityMeta.shortDesc}</p>
                </div>
                <Badge tone={activeIntensityMeta.tone}>
                  ~{previewWorkoutA.estimatedDurationMin} min
                </Badge>
              </div>

              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#101216] border border-[#242934]">
                {INTENSITY_PRESETS.map((preset) => {
                  const selected = preset.id === previewIntensity;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setPreviewIntensity(preset.id)}
                      className={`pressable relative min-h-[42px] rounded-lg text-xs font-bold ${
                        selected ? 'text-[#0E1013]' : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                      }`}
                    >
                      {selected && (
                        <motion.span
                          layoutId="landing-intensity-pill"
                          transition={springs.snappy}
                          className={`absolute inset-0 rounded-lg ${
                            preset.id === 'easy'
                              ? 'bg-sky-400'
                              : preset.id === 'moderate'
                                ? 'bg-[#A3E635]'
                                : preset.id === 'hard'
                                  ? 'bg-amber-400'
                                  : 'bg-rose-400'
                          }`}
                        />
                      )}
                      <span className="relative z-10">{preset.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2">
                {previewWorkoutA.exercises.map((item, idx) => {
                  const ex = EXERCISE_MAP[item.exerciseId];
                  return (
                    <div
                      key={`${previewIntensity}-${item.exerciseId}-${idx}`}
                      className="surface-inset rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#F3F4F6] truncate">
                          {idx + 1}. {ex?.name ?? item.exerciseId}
                        </p>
                        <p className="text-[11px] text-[#9CA3AF] truncate">
                          Rest {item.restSeconds}s · {ex?.primaryMuscles.slice(0, 2).join(', ')}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-semibold text-[#BEF264]">
                        {item.setsMin}–{item.setsMax} × {item.targetMin}
                        {item.targetMax !== item.targetMin ? `–${item.targetMax}` : ''}
                        {item.trackingType.includes('seconds') ? 's' : ''}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 flex justify-end">
                <Link
                  to={`/auth?mode=signup&challenge=${previewChallenge}&intensity=${previewIntensity}`}
                  className="pressable min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#0E1013] font-semibold text-sm px-5"
                >
                  Start This {previewChallenge}-Month Track <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </Card>
          </div>
        </section>

        {/* Feature Grid */}
        <section className="border-t border-[#1B2029] bg-[#111419]/60">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8">
            <div className="max-w-xl">
              <h2 className="text-3xl sm:text-4xl font-bold uppercase tracking-wide text-[#F3F4F6]">
                Built Like a Dedicated Training Partner
              </h2>
              <p className="text-sm text-[#9CA3AF] mt-2">
                Every friend gets their own personalized profile, targets, workouts, and cloud
                backup—with zero bloated social feeds.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {FEATURES.map((f) => {
                const Icon = f.icon;
                return (
                  <Card key={f.title} className="hover-lift space-y-2.5 p-5">
                    <div className="w-10 h-10 rounded-xl bg-[#A3E635]/12 border border-[#A3E635]/25 flex items-center justify-center text-[#A3E635]">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-base font-bold text-[#F3F4F6]">{f.title}</h3>
                    <p className="text-xs text-[#9CA3AF] leading-relaxed">{f.desc}</p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#1B2029] py-6 px-4 text-center text-xs text-[#6B7280]">
        Calisthenics 365 · Personal Bodyweight Progression &amp; Voice Coaching PWA
      </footer>
    </div>
  );
};
