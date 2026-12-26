import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, CheckCircle2, Flag, Mountain } from 'lucide-react';
import { CHALLENGE_TRACKS } from '../../data/program';
import { motionTokens, springs } from '../../lib/motionTokens';
import type { ChallengeDurationMonths } from '../../types';
import { NumberPop } from '../MicroInteractions';
import { CinematicVideoStage } from './CinematicVideoStage';

interface JourneyMilestone {
  day: number;
  label: string;
  tagline: string;
  phaseLabel: string;
  detail: string;
  highlights: string[];
  /** Clicking this milestone deterministically syncs the track selector to this duration */
  targetTrackMonths: ChallengeDurationMonths;
}

const MILESTONES: JourneyMilestone[] = [
  {
    day: 1,
    label: 'Day 1',
    tagline: 'Start the Habit',
    phaseLabel: 'Phase 1 · Foundation',
    detail:
      'Set your starting push-up range and training days in under two minutes. Build momentum with 2 controlled sets of alternating Workout A and B, live form demos, and spoken rep tempo.',
    highlights: ['3×/week alternating A/B rhythm', 'Zero equipment needed', '20–30 min brisk walking'],
    targetTrackMonths: 3,
  },
  {
    day: 90,
    label: 'Day 90',
    tagline: 'Feel the Change',
    phaseLabel: 'Phase 2 · Muscle & Strength',
    detail:
      'Complete your 90-day sprint (36 target strength sessions). Advance into 3 working sets, 3-second slow-tempo eccentrics, elevated pike push-ups, split squats, and hollow-body core stability.',
    highlights: ['36 strength sessions target', '3-second tempo & unilateral work', '1.6–2.0 g/kg daily protein'],
    targetTrackMonths: 3,
  },
  {
    day: 180,
    label: 'Day 180',
    tagline: 'Build Real Strength',
    phaseLabel: 'Phase 3 · Athletic Dev',
    detail:
      'Hit 180 days and 72 strength sessions. Develop unilateral Bulgarian split squats, diamond and archer push-ups, steady aerobic running stamina, and tucked L-sit compression strength.',
    highlights: ['72 strength sessions target', '35s+ Hollow-Body Hold', 'Assisted single-leg squats'],
    targetTrackMonths: 6,
  },
  {
    day: 365,
    label: 'Day 365',
    tagline: 'A Stronger You',
    phaseLabel: 'Phase 4 · Performance',
    detail:
      'Reach the summit of a full year of earned bodyweight control — 144 target strength sessions, wall-supported handstand balance, tucked L-sit holds, and a complete personal training record.',
    highlights: ['144 strength sessions target', '30s+ wall handstand balance', 'All 4 phases mastered'],
    targetTrackMonths: 12,
  },
];

interface JourneyTimelineSectionProps {
  selectedChallenge: ChallengeDurationMonths;
  onSelectChallenge: (months: ChallengeDurationMonths) => void;
}

/**
 * Section 2 — The 365-Day Journey
 * Integrates the Google Flow 3D mountain progression flythrough video (/videos/journey-mountain.mp4)
 * with real interactive 90/180/365-day CHALLENGE_TRACKS selectors and Day 1→365 milestone scrubber.
 */
export const JourneyTimelineSection: React.FC<JourneyTimelineSectionProps> = ({
  selectedChallenge,
  onSelectChallenge,
}) => {
  const reduced = useReducedMotion();
  const [activeIdx, setActiveIdx] = useState(3);

  const activeTrack =
    CHALLENGE_TRACKS.find((t) => t.months === selectedChallenge) ?? CHALLENGE_TRACKS[2];
  const activeMilestone = MILESTONES[activeIdx] ?? MILESTONES[3];
  const progressRatio = activeIdx / (MILESTONES.length - 1);

  const handleTrackSelect = (months: ChallengeDurationMonths) => {
    onSelectChallenge(months);
    if (months === 3) setActiveIdx(1);
    else if (months === 6) setActiveIdx(2);
    else setActiveIdx(3);
  };

  return (
    <section
      id="journey"
      className="relative scroll-mt-20 py-20 sm:py-28 lg:py-32 bg-[#090A0C] overflow-hidden border-t border-white/[0.06]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header + Real 3/6/12-Month Track Switcher */}
        <div className="grid lg:grid-cols-12 gap-6 items-end reveal-block">
          <div className="lg:col-span-7 space-y-3">
            <p className="font-ko-mono text-xs font-semibold tracking-[0.12em] uppercase text-[#9FE823]">
              The 365-Day Journey
            </p>
            <h2 className="font-ko-display text-3xl sm:text-5xl font-extrabold text-white leading-[1.06]">
              A <span className="text-[#9FE823]">365-Day</span> Transformation
            </h2>
            <p className="text-base text-[#A5A5AA] max-w-xl leading-relaxed">
              Commit to a 90-day foundation sprint, 180-day athletic build, or full 365-day
              calisthenics track. Every week builds cleanly without stacking missed workouts.
            </p>
          </div>

          <div className="lg:col-span-5 flex flex-wrap lg:justify-end gap-2">
            {CHALLENGE_TRACKS.map((track) => {
              const active = track.months === selectedChallenge;
              return (
                <button
                  key={track.months}
                  type="button"
                  onClick={() => handleTrackSelect(track.months)}
                  aria-pressed={active}
                  className={`pressable min-h-[44px] px-4 rounded-full font-ko-mono text-xs sm:text-sm font-semibold border transition-colors duration-150 ${
                    active
                      ? 'bg-[#9FE823] text-[#090A0C] border-[#9FE823] shadow-[0_8px_24px_-6px_rgba(159,232,35,0.55)]'
                      : 'bg-[#16191E] text-[#D1D5DB] border-[#262930] hover:border-[#4A4E57]'
                  }`}
                >
                  {track.days} Days · {track.months}M
                </button>
              );
            })}
          </div>
        </div>

        {/* Borderless 3D Mountain Flythrough Cinema Stage (zero box border, zero pause chrome) */}
        <div className="space-y-4 reveal-block">
          <div className="relative -mx-4 sm:mx-0 aspect-[16/9] sm:aspect-[16/8] w-[calc(100%+2rem)] sm:w-full bg-[#090A0C]">
            <CinematicVideoStage
              src="/videos/journey-mountain.mp4"
              poster="/videos/posters/journey-mountain.jpg"
              ariaLabel="3D drone flythrough over dark misty mountains following a glowing electric-lime progression trail to the Day 365 summit"
              fadeBgColor="#090A0C"
              featherEdges
              className="w-full h-full"
              videoClassName="w-full h-full object-cover object-center"
            />

            {/* Minimal Floating Track Status Chip */}
            <div className="absolute top-4 left-4 sm:left-6 z-10 inline-flex items-center gap-2 rounded-full bg-[#090A0C]/80 border border-[#9FE823]/35 backdrop-blur-md px-3.5 py-1.5">
              <Mountain className="w-3.5 h-3.5 text-[#9FE823]" />
              <span className="font-ko-mono text-[11px] font-semibold text-[#C6F087]">
                {activeTrack.title} · {activeTrack.includedPhases}
              </span>
            </div>
          </div>

          {/* Interactive Electric-Lime Milestone Scrubber Card */}
          <div className="ko-glass rounded-3xl p-5 sm:p-7 lg:p-8 space-y-6">
            <div className="relative pt-2 pb-1">
              <div
                aria-hidden="true"
                className="hidden sm:block absolute left-10 right-10 top-[23px] h-[2px] bg-[#262930]"
              />
              <motion.div
                aria-hidden="true"
                className="hidden sm:block absolute left-10 right-10 top-[23px] h-[2px] bg-[#9FE823] shadow-[0_0_16px_rgba(159,232,35,0.85)] origin-left"
                animate={{ scaleX: progressRatio }}
                transition={reduced ? { duration: 0.05 } : springs.snappy}
              />

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 relative z-10">
                {MILESTONES.map((m, idx) => {
                  const isActive = idx === activeIdx;
                  const isReached = idx <= activeIdx;
                  const isSummit = m.day === 365;
                  return (
                    <button
                      key={m.day}
                      type="button"
                      onClick={() => {
                        setActiveIdx(idx);
                        onSelectChallenge(m.targetTrackMonths);
                      }}
                      className={`pressable flex flex-col sm:items-center text-left sm:text-center rounded-2xl p-3 sm:p-2 border sm:border-transparent transition-colors ${
                        isActive
                          ? 'bg-[#1C2115] sm:bg-transparent border-[#9FE823]/55'
                          : 'bg-[#16191E] sm:bg-transparent border-[#262930] hover:border-[#4A4E57] sm:hover:border-transparent'
                      }`}
                    >
                      <span
                        className={`hidden sm:flex w-8 h-8 rounded-full items-center justify-center border-2 transition-all mb-2.5 ${
                          isActive
                            ? 'bg-[#9FE823] border-[#D4FF94] text-[#090A0C] shadow-[0_0_24px_rgba(159,232,35,0.9)] scale-110'
                            : isReached
                              ? 'bg-[#1C2115] border-[#9FE823] text-[#9FE823]'
                              : 'bg-[#16191E] border-[#4A4E57] text-[#A5A5AA]'
                        }`}
                      >
                        {isSummit ? (
                          <Flag className="w-3.5 h-3.5" />
                        ) : (
                          <span className="w-2 h-2 rounded-full bg-current" />
                        )}
                      </span>
                      <span
                        className={`font-ko-mono text-sm sm:text-base font-bold ${
                          isActive ? 'text-[#9FE823]' : 'text-white'
                        }`}
                      >
                        {m.label}
                      </span>
                      <span className="text-xs text-[#A5A5AA] mt-0.5">{m.tagline}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Milestone Story + Real Track Metrics */}
            <AnimatePresence mode="wait">
              <motion.div
                key={activeMilestone.day}
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: motionTokens.distance.xs }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -motionTokens.distance.xs }}
                transition={{ duration: motionTokens.duration.fast, ease: motionTokens.easing.smooth }}
                className="grid lg:grid-cols-12 gap-6 items-center pt-5 border-t border-white/[0.07]"
              >
                <div className="lg:col-span-7 space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-ko-mono text-xs font-semibold text-[#C6F087] bg-[#1C2115] border border-[#9FE823]/35 px-3 py-1 rounded-full">
                      {activeMilestone.phaseLabel}
                    </span>
                    <span className="font-ko-display font-bold text-lg text-white">
                      {activeMilestone.label} — {activeMilestone.tagline}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base text-[#A5A5AA] leading-relaxed">
                    {activeMilestone.detail}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {activeMilestone.highlights.map((h) => (
                      <span
                        key={h}
                        className="inline-flex items-center gap-1.5 text-xs text-white/90 bg-[#16191E] border border-[#262930] px-3 py-1.5 rounded-xl"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#9FE823]" />
                        {h}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Right Real Track Counters */}
                <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center justify-between gap-4 rounded-2xl bg-[#16191E] border border-[#262930] p-4">
                  <div className="grid grid-cols-3 gap-3 flex-1 text-center">
                    <div>
                      <span className="text-[11px] text-[#A5A5AA] block">Horizon</span>
                      <NumberPop
                        value={`${activeTrack.days}d`}
                        className="font-ko-mono text-xl sm:text-2xl font-bold text-[#9FE823] mt-0.5"
                      />
                    </div>
                    <div>
                      <span className="text-[11px] text-[#A5A5AA] block">Weeks</span>
                      <NumberPop
                        value={activeTrack.weeks}
                        className="font-ko-mono text-xl sm:text-2xl font-bold text-white mt-0.5"
                      />
                    </div>
                    <div>
                      <span className="text-[11px] text-[#A5A5AA] block">Sessions</span>
                      <NumberPop
                        value={activeTrack.targetStrengthSessions}
                        className="font-ko-mono text-xl sm:text-2xl font-bold text-white mt-0.5"
                      />
                    </div>
                  </div>
                  <Link
                    to={`/auth?mode=signup&challenge=${selectedChallenge}`}
                    className="pressable btn-electric-lime min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full font-bold text-xs sm:text-sm px-5 shrink-0"
                  >
                    Start {activeTrack.months}M Track
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
};
