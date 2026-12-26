import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Dumbbell,
  Flame,
  Play,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import { EXERCISE_MAP } from '../../data/exercises';
import { INTENSITY_PRESETS, getAdaptedTemplates } from '../../data/program';
import { motionTokens, springs } from '../../lib/motionTokens';
import type { ChallengeDurationMonths, IllustrationKey, IntensityLevel } from '../../types';
import { ExerciseIllustration } from '../ExerciseIllustration';
import { SquashToggle } from '../MicroInteractions';

interface DemoMovement {
  exerciseId: string;
  label: string;
  illustrationKey: IllustrationKey;
}

const DEMO_MOVEMENTS: DemoMovement[] = [
  { exerciseId: 'standard-pushups', label: 'Push-ups', illustrationKey: 'pushup' },
  { exerciseId: 'bodyweight-squats', label: 'Squats', illustrationKey: 'squat' },
  { exerciseId: 'pike-pushups', label: 'Pike Press', illustrationKey: 'pike_pushup' },
  { exerciseId: 'hollow-body-hold', label: 'Hollow Hold', illustrationKey: 'hollow_hold' },
  { exerciseId: 'wall-handstand-hold', label: 'Handstand', illustrationKey: 'handstand' },
];

type DeckCardId = 'workout-a' | 'workout-b' | 'voice-demo';

interface PersonalizedTrainingSectionProps {
  selectedChallenge: ChallengeDurationMonths;
  selectedIntensity: IntensityLevel;
  onSelectIntensity: (level: IntensityLevel) => void;
}

/**
 * Section 4 — Personalized Training Built Around You
 * Stacks 3D floating obsidian glass workout cards featuring /images/landing/workout-pushup-lime.jpg,
 * morphing directly into the real interactive 60fps <ExerciseIllustration interactive /> + Voice Coach,
 * paired with live Easy → Max + Pull-Up Bar auto-scaling from getAdaptedTemplates().
 */
export const PersonalizedTrainingSection: React.FC<PersonalizedTrainingSectionProps> = ({
  selectedChallenge,
  selectedIntensity,
  onSelectIntensity,
}) => {
  const reduced = useReducedMotion();
  const [activeCard, setActiveCard] = useState<DeckCardId>('workout-a');
  const [activeMovement, setActiveMovement] = useState<DemoMovement>(DEMO_MOVEMENTS[0]);
  const [hasPullUpBar, setHasPullUpBar] = useState(false);

  const workoutSlot = activeCard === 'workout-b' ? 'workout-b' : 'workout-a';
  const exerciseDetails = EXERCISE_MAP[activeMovement.exerciseId];

  const adaptedTemplate = useMemo(() => {
    const equipment = hasPullUpBar ? (['pull_up_bar'] as const) : [];
    const templates = getAdaptedTemplates([...equipment], selectedIntensity);
    return templates.find((t) => t.id === workoutSlot) ?? templates[0];
  }, [hasPullUpBar, selectedIntensity, workoutSlot]);

  const activeIntensityMeta =
    INTENSITY_PRESETS.find((i) => i.id === selectedIntensity) ?? INTENSITY_PRESETS[1];

  return (
    <section
      id="training"
      className="relative scroll-mt-20 py-20 sm:py-28 lg:py-32 bg-[#090A0C] overflow-hidden border-t border-white/[0.06]"
    >
      {/* Subtle electric-lime atmospheric rim glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[-8%] top-24 w-[480px] h-[480px] rounded-full bg-[#9FE823]/10 blur-[130px]"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* LEFT: Editorial Story & Pillars */}
          <div className="lg:col-span-5 space-y-6 reveal-block">
            <div className="space-y-3">
              <p className="font-ko-mono text-xs font-semibold tracking-[0.12em] uppercase text-[#9FE823]">
                Personalized Training
              </p>
              <h2 className="font-ko-display text-3xl sm:text-5xl font-extrabold text-white leading-[1.06]">
                Training Built <span className="text-[#9FE823]">Around You</span>
              </h2>
              <p className="text-base text-[#A5A5AA] leading-relaxed">
                Structured workouts that adapt to your strength, schedule, and equipment — with
                live animated form guides and spoken rep tempo coaching built right in.
              </p>
            </div>

            <div className="space-y-3 pt-1">
              {[
                {
                  icon: ShieldCheck,
                  title: 'Beginner Friendly to Peak Skills',
                  desc: 'Joint-friendly Easy regressions scale smoothly up to Diamond Push-ups, L-Sits, and Handstands.',
                },
                {
                  icon: Flame,
                  title: 'One-Tap Intensity Auto-Scaling',
                  desc: 'Switch between Easy, Moderate, Hard, and Max anytime. Exercises, sets, reps, and rest adapt live.',
                },
                {
                  icon: Dumbbell,
                  title: 'No Equipment Required',
                  desc: 'Complete 365-day floor progression by default — or unlock Pull-ups and Chin-ups if you add a bar.',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex items-start gap-3.5">
                    <span className="w-9 h-9 shrink-0 rounded-xl bg-[#1C2115] border border-[#9FE823]/35 flex items-center justify-center text-[#9FE823] mt-0.5">
                      <Icon className="w-4 h-4" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-white">{item.title}</p>
                      <p className="text-xs text-[#A5A5AA] mt-0.5 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Interactive Deck Card Switcher */}
            <div
              className="flex flex-wrap gap-2 pt-2"
              role="tablist"
              aria-label="Switch workout preview card"
            >
              {(
                [
                  { id: 'workout-a', label: 'Workout A · Full Body' },
                  { id: 'workout-b', label: 'Workout B · Athletic' },
                  { id: 'voice-demo', label: 'Live Form & Voice' },
                ] as const
              ).map((tab) => {
                const selected = activeCard === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveCard(tab.id)}
                    className={`pressable min-h-[42px] px-4 rounded-full text-xs font-semibold border transition-colors duration-150 ${
                      selected
                        ? 'bg-[#9FE823] text-[#090A0C] border-[#9FE823]'
                        : 'bg-[#16191E] text-[#D1D5DB] border-[#262930] hover:border-[#4A4E57]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT: 3D Stacked Floating Obsidian Glass Deck */}
          <div className="lg:col-span-7 relative py-4 reveal-block">
            <div className="relative mx-auto max-w-xl" style={{ perspective: 1200 }}>
              {/* Layered Back Cards (clickable to swap) */}
              <button
                type="button"
                aria-label="Switch to Live Form and Voice Coach card"
                onClick={() => setActiveCard('voice-demo')}
                className="hidden sm:block absolute -right-6 top-8 w-[84%] h-[86%] rounded-3xl ko-glass opacity-50 hover:opacity-80 transition-all duration-300 text-right p-5 cursor-pointer"
                style={{ transform: 'translateZ(-60px) rotateY(-10deg) translateX(22px)' }}
              >
                <span className="font-ko-mono text-xs font-semibold text-[#A5A5AA]">
                  Live Voice Coach
                </span>
              </button>

              <button
                type="button"
                aria-label="Switch between Workout A and Workout B"
                onClick={() => setActiveCard(activeCard === 'workout-b' ? 'workout-a' : 'workout-b')}
                className="hidden sm:block absolute -right-2 top-4 w-[92%] h-[92%] rounded-3xl ko-glass opacity-75 hover:opacity-95 transition-all duration-300 text-right p-5 cursor-pointer"
                style={{ transform: 'translateZ(-30px) rotateY(-6deg) translateX(10px)' }}
              >
                <span className="font-ko-mono text-xs font-semibold text-[#C6F087]">
                  {activeCard === 'workout-b' ? 'Workout A · Full Body' : 'Workout B · Athletic'}
                </span>
              </button>

              {/* Front Interactive Glass Card */}
              <motion.div
                layout={!reduced}
                transition={springs.gentle}
                className="relative z-10 rounded-3xl ko-glass overflow-hidden border-white/[0.12]"
              >
                <AnimatePresence mode="wait">
                  {activeCard === 'voice-demo' ? (
                    <motion.div
                      key="card-voice-demo"
                      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={{ duration: motionTokens.duration.fast }}
                      className="p-5 sm:p-6 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-ko-mono text-xs font-semibold text-[#9FE823]">
                            Live Form &amp; Spoken Tempo Pacer
                          </span>
                          <h3 className="font-ko-display text-xl font-extrabold text-white">
                            {exerciseDetails?.name ?? activeMovement.label}
                          </h3>
                        </div>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C6F087] bg-[#1C2115] border border-[#9FE823]/35 px-3 py-1 rounded-full">
                          <Volume2 className="w-3.5 h-3.5 text-[#9FE823]" />
                          Voice ready
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Select exercise demo">
                        {DEMO_MOVEMENTS.map((m) => (
                          <button
                            key={m.exerciseId}
                            type="button"
                            role="tab"
                            aria-selected={m.exerciseId === activeMovement.exerciseId}
                            onClick={() => setActiveMovement(m)}
                            className={`pressable min-h-[36px] px-3 rounded-full text-xs font-semibold border transition-colors ${
                              m.exerciseId === activeMovement.exerciseId
                                ? 'bg-[#9FE823] text-[#090A0C] border-[#9FE823]'
                                : 'bg-[#16191E] text-[#D1D5DB] border-[#262930] hover:border-[#4A4E57]'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>

                      <ExerciseIllustration
                        kind={activeMovement.illustrationKey}
                        exerciseName={exerciseDetails?.name ?? activeMovement.label}
                        interactive
                        className="w-full h-56"
                      />

                      {exerciseDetails && (
                        <p className="text-xs text-[#A5A5AA] leading-relaxed">
                          {exerciseDetails.breathingGuidance}
                        </p>
                      )}
                    </motion.div>
                  ) : (
                    <motion.div
                      key={`card-${workoutSlot}`}
                      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={{ duration: motionTokens.duration.fast }}
                    >
                      {/* Top Electric-Lime Rim-Lit Studio Athletic Photo */}
                      <div className="relative h-56 sm:h-64 overflow-hidden">
                        <img
                          src="/images/landing/workout-pushup-lime.jpg"
                          alt="Calisthenics athlete performing a controlled floor push-up with electric-lime rim lighting"
                          loading="lazy"
                          className="w-full h-full object-cover object-center"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0F1116] via-[#0F1116]/35 to-[#090A0C]/55" />

                        <div className="absolute top-4 left-5 right-5 flex items-start justify-between gap-3">
                          <div>
                            <span className="font-ko-mono text-xs font-semibold text-[#9FE823] block">
                              TODAY&apos;S WORKOUT
                            </span>
                            <h3 className="font-ko-display text-2xl font-extrabold text-white leading-tight">
                              {workoutSlot === 'workout-a' ? 'Workout A · Full Body' : 'Workout B · Athletic'}
                            </h3>
                          </div>
                          <span className="inline-flex items-center gap-1 font-ko-mono text-xs text-white bg-[#090A0C]/75 backdrop-blur-md border border-white/[0.12] px-3 py-1.5 rounded-full">
                            <Clock className="w-3.5 h-3.5 text-[#9FE823]" />
                            ~{adaptedTemplate.estimatedDurationMin} min
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveCard('voice-demo')}
                          aria-label="Open interactive 60fps form and voice demo"
                          className="pressable btn-electric-lime absolute bottom-4 right-5 inline-flex items-center gap-2 rounded-full font-bold text-xs pl-3.5 pr-4 py-2.5"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          Live Form Demo
                        </button>

                        <div className="absolute bottom-4 left-5 flex items-center gap-2 text-xs text-[#D1D5DB]">
                          <CheckCircle2 className="w-4 h-4 text-[#9FE823]" />
                          <span>{adaptedTemplate.exercises.length} adapted movements</span>
                        </div>
                      </div>

                      {/* Adapted Exercise List */}
                      <div className="p-5 sm:p-6 space-y-3 bg-[#0F1116]/95">
                        <div className="flex items-center justify-between text-xs text-[#A5A5AA]">
                          <span>{adaptedTemplate.subtitle}</span>
                          <span className="font-ko-mono font-semibold text-[#9FE823]">
                            {activeIntensityMeta.label} Mode
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {adaptedTemplate.exercises.slice(0, 4).map((item, idx) => {
                            const ex = EXERCISE_MAP[item.exerciseId];
                            const unit =
                              item.trackingType.includes('seconds')
                                ? 's'
                                : item.trackingType === 'minutes'
                                  ? 'm'
                                  : '';
                            return (
                              <div
                                key={`${item.exerciseId}-${idx}`}
                                className="flex items-center justify-between gap-3 rounded-xl bg-[#16191E] border border-[#262930] px-3.5 py-2.5"
                              >
                                <span className="text-xs sm:text-sm font-semibold text-white truncate">
                                  {ex?.name ?? item.exerciseId}
                                </span>
                                <span className="shrink-0 font-ko-mono text-xs font-semibold text-[#C4F970]">
                                  {item.setsMin}–{item.setsMax} × {item.targetMin}
                                  {item.targetMax !== item.targetMin ? `–${item.targetMax}` : ''}
                                  {unit}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </div>
          </div>
        </div>

        {/* Full Live Intensity Auto-Scaling Studio Bar */}
        <div className="ko-glass rounded-3xl p-5 sm:p-7 space-y-5 reveal-block">
          <div className="grid lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-5 space-y-1">
              <p className="font-ko-mono text-xs font-semibold uppercase tracking-wider text-[#9FE823]">
                Live Auto-Scaling Engine
              </p>
              <h3 className="font-ko-display text-xl sm:text-2xl font-extrabold text-white">
                Dial intensity from Easy to Max
              </h3>
              <p className="text-xs sm:text-sm text-[#A5A5AA]">{activeIntensityMeta.shortDesc}</p>
            </div>

            <div className="lg:col-span-7 space-y-3">
              <div
                className="grid grid-cols-4 gap-1 p-1 rounded-full bg-[#090A0C] border border-[#262930]"
                role="radiogroup"
                aria-label="Workout intensity preset"
              >
                {INTENSITY_PRESETS.map((preset) => {
                  const selected = preset.id === selectedIntensity;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => onSelectIntensity(preset.id)}
                      className={`pressable relative min-h-[42px] rounded-full text-xs sm:text-sm font-bold transition-colors ${
                        selected ? 'text-[#090A0C]' : 'text-[#A5A5AA] hover:text-white'
                      }`}
                    >
                      {selected && (
                        <motion.span
                          layoutId="kinetic-intensity-pill"
                          transition={springs.snappy}
                          className="absolute inset-0 rounded-full bg-[#9FE823] shadow-[0_6px_20px_-4px_rgba(159,232,35,0.65)]"
                        />
                      )}
                      <span className="relative z-10">{preset.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex-1">
                  <SquashToggle
                    checked={hasPullUpBar}
                    onChange={setHasPullUpBar}
                    label="Unlock pull-up bar progressions"
                    description="Toggle on to see floor pulls upgrade into Pull-ups and Chin-ups live."
                  />
                </div>
                <Link
                  to={`/auth?mode=signup&challenge=${selectedChallenge}&intensity=${selectedIntensity}`}
                  className="pressable btn-electric-lime min-h-[46px] inline-flex items-center justify-center gap-2 rounded-full font-bold text-sm px-6 shrink-0"
                >
                  Start {activeIntensityMeta.label} Track
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
