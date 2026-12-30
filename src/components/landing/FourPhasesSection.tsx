import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CheckCircle2, Info, LockOpen } from 'lucide-react';
import { PROGRAM_PHASES } from '../../data/program';
import { motionTokens, springs } from '../../lib/motionTokens';
import { PhaseEmblem } from '../PhaseEmblem';
import { CinematicVideoStage } from './CinematicVideoStage';
import { BorderBeam } from './MagicPrimitives';

const MONOLITH_SHAPES = [
  'polygon(7% 3%, 93% 0%, 100% 14%, 96% 95%, 85% 100%, 4% 96%, 0% 18%)',
  'polygon(5% 0%, 90% 4%, 98% 18%, 100% 93%, 88% 100%, 8% 97%, 0% 12%)',
  'polygon(9% 2%, 92% 0%, 100% 16%, 95% 96%, 86% 100%, 5% 95%, 1% 20%)',
  'polygon(6% 4%, 91% 0%, 99% 14%, 97% 95%, 85% 100%, 6% 96%, 0% 16%)',
] as const;

const PHASE_PILLAR_LABELS = ['Foundation', 'Strength', 'Skill', 'Mastery'] as const;

/**
 * Section 3 — The 4 Training Phases
 * Borderless Google Flow emerging stone monuments cinema stage (zero controls/box edges)
 * paired with 4 sculpted basalt monoliths featuring bold athletic PhaseEmblem icons
 * and verbatim PROGRAM_PHASES definitions.
 */
export const FourPhasesSection: React.FC = () => {
  const reduced = useReducedMotion();
  const [activeIdx, setActiveIdx] = useState(0);

  const activePhase = PROGRAM_PHASES[activeIdx] ?? PROGRAM_PHASES[0];

  return (
    <section
      id="phases"
      className="relative scroll-mt-20 py-20 sm:py-28 lg:py-32 bg-[#060709] overflow-hidden border-t border-white/[0.06]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Editorial Header */}
        <div className="grid lg:grid-cols-12 gap-6 items-end reveal-block">
          <div className="lg:col-span-7 space-y-3">
            <p className="font-ko-mono text-xs font-semibold tracking-[0.12em] uppercase text-[#9FE823]">
              A Structured Progression
            </p>
            <h2 className="font-ko-display text-3xl sm:text-5xl font-extrabold text-white leading-[1.06]">
              The <span className="text-[#9FE823]">4 Training Phases</span>
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="text-base text-[#A5A5AA] leading-relaxed">
              Four real progression chapters from clean push-ups and squats to wall handstands and
              tucked L-sits — each unlocked by earned form and consistency.
            </p>
          </div>
        </div>

        {/* Borderless Feathered Google Flow Emerging Stone Monuments Stage */}
        <div className="relative -mx-4 sm:mx-0 aspect-[16/9] sm:aspect-[16/6.2] sm:max-h-[400px] w-[calc(100%+2rem)] sm:w-full reveal-block">
          <CinematicVideoStage
            src="/videos/phases-monuments.mp4"
            poster="/videos/posters/phases-monuments.jpg"
            ariaLabel="Four dark obsidian stone monuments emerging from volcanic earth with electric-lime lightning for Phase 1 Foundation through Phase 4 Mastery"
            fadeBgColor="#060709"
            featherEdges
            className="w-full h-full"
            videoClassName="w-full h-full object-cover object-center"
          />
        </div>

        {/* Four Interactive Sculpted Volcanic Stone Monuments with Bold Athletic Emblems */}
        <div
          className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5 pt-1 reveal-block"
          role="tablist"
          aria-label="Inspect each training phase roadmap"
        >
          {PROGRAM_PHASES.map((phase, idx) => {
            const active = idx === activeIdx;
            const roleTag = PHASE_PILLAR_LABELS[idx] ?? phase.shortName;
            return (
              <motion.button
                key={phase.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveIdx(idx)}
                whileHover={reduced ? undefined : { y: -4 }}
                whileTap={reduced ? undefined : { scale: 0.98 }}
                transition={springs.snappy}
                className="group relative text-center focus-visible:rounded-3xl cursor-pointer"
              >
                {active && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-2 rounded-[30px] bg-[#9FE823]/22 blur-2xl"
                  />
                )}

                <div
                  style={{ clipPath: MONOLITH_SHAPES[idx % MONOLITH_SHAPES.length] }}
                  className={`relative p-[1.5px] transition-all duration-200 ${
                    active
                      ? 'bg-gradient-to-b from-[#D4FF94] via-[#9FE823] to-[#9FE823]/30'
                      : 'bg-gradient-to-b from-white/22 via-white/10 to-white/[0.03] group-hover:from-[#9FE823]/55 group-hover:via-white/15'
                  }`}
                >
                  <div
                    style={{ clipPath: MONOLITH_SHAPES[idx % MONOLITH_SHAPES.length] }}
                    className={`relative px-5 py-7 flex flex-col items-center justify-between min-h-[244px] ${
                      active ? 'ko-monolith-active' : 'ko-monolith'
                    }`}
                  >
                    <span
                      className={`font-ko-mono text-[11px] font-semibold tracking-[0.14em] uppercase ${
                        active ? 'text-[#C4F970]' : 'text-[#8C93A0]'
                      }`}
                    >
                      Phase 0{phase.order} · {roleTag}
                    </span>

                    <div className="my-3.5">
                      <PhaseEmblem order={phase.order} active={active} sizeClass="w-11 h-11" />
                    </div>

                    <div className="space-y-1">
                      <h3 className="font-ko-display text-xl font-extrabold text-white leading-tight">
                        {phase.shortName}
                      </h3>
                      <p
                        className={`font-ko-mono text-xs font-semibold ${
                          active ? 'text-[#9FE823]' : 'text-[#A5A5AA]'
                        }`}
                      >
                        {phase.durationLabel}
                      </p>
                    </div>

                    <span
                      className={`mt-4 inline-flex items-center text-[11px] font-semibold px-3 py-1 rounded-full border ${
                        active
                          ? 'bg-[#213600] border-[#9FE823]/55 text-[#D4FF94]'
                          : 'bg-white/[0.04] border-white/[0.09] text-[#A5A5AA] group-hover:text-white'
                      }`}
                    >
                      {active ? 'Inspecting Phase' : 'View Roadmap'}
                    </span>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Active Phase Blueprint Drawer */}
        <AnimatePresence mode="wait">
          <motion.article
            key={activePhase.id}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: motionTokens.distance.xs }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -motionTokens.distance.xs }}
            transition={{ duration: motionTokens.duration.normal, ease: motionTokens.easing.smooth }}
            className="relative ko-glass rounded-3xl p-6 sm:p-8 space-y-6 overflow-hidden"
          >
            <BorderBeam durationSec={8} />
            <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-white/[0.08]">
              <div className="flex items-center gap-3.5">
                <PhaseEmblem order={activePhase.order} active sizeClass="w-8 h-8" />
                <div className="space-y-0.5">
                  <span className="font-ko-mono text-xs font-semibold text-[#9FE823] uppercase tracking-wider">
                    {activePhase.durationLabel}
                  </span>
                  <h3 className="font-ko-display text-2xl sm:text-3xl font-extrabold text-white">
                    {activePhase.name}
                  </h3>
                </div>
              </div>
              <span className="font-ko-mono text-xs text-[#C6F087] bg-[#1C2115] border border-[#9FE823]/30 px-3.5 py-1.5 rounded-full">
                {activePhase.progressionTracks.length} progression tracks
              </span>
            </div>

            <p className="text-base text-[#D1D5DB] leading-relaxed max-w-3xl">{activePhase.goal}</p>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {activePhase.progressionTracks.map((track) => (
                <div
                  key={track.movement}
                  className="rounded-2xl bg-[#090A0C]/70 border border-[#262930] p-4 space-y-1.5"
                >
                  <p className="text-xs font-semibold text-[#9FE823]">{track.movement}</p>
                  <p className="text-xs text-white/90 leading-relaxed">
                    {track.path.join('  →  ')}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid md:grid-cols-2 gap-6 pt-5 border-t border-white/[0.08]">
              <div className="space-y-2.5">
                <p className="font-ko-mono text-xs font-semibold uppercase tracking-wider text-[#A5A5AA]">
                  Key Objectives
                </p>
                <ul className="space-y-2">
                  {activePhase.objectives.map((obj) => (
                    <li
                      key={obj}
                      className="flex items-start gap-2.5 text-sm text-[#D1D5DB] leading-relaxed"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#9FE823] shrink-0 mt-0.5" />
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2.5">
                <p className="font-ko-mono text-xs font-semibold uppercase tracking-wider text-[#A5A5AA] flex items-center gap-1.5">
                  <LockOpen className="w-3.5 h-3.5 text-[#9FE823]" />
                  Unlock Criteria
                </p>
                <ul className="space-y-2">
                  {activePhase.unlockRequirements.map((req) => (
                    <li
                      key={req}
                      className="text-sm text-[#A5A5AA] leading-relaxed pl-3.5 border-l-2 border-[#9FE823]/45"
                    >
                      {req}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {activePhase.equipmentNotice && (
              <div className="rounded-2xl bg-[#1C2115] border border-[#9FE823]/30 p-4 flex items-start gap-3">
                <Info className="w-4 h-4 text-[#C4F970] shrink-0 mt-0.5" />
                <p className="text-xs sm:text-sm text-[#D4FF94]/90 leading-relaxed">
                  {activePhase.equipmentNotice}
                </p>
              </div>
            )}
          </motion.article>
        </AnimatePresence>
      </div>
    </section>
  );
};
