import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Bot,
  CheckCircle2,
  Cloud,
  Flame,
  Minus,
  Plus,
  Smartphone,
  Timer,
  WifiOff,
} from 'lucide-react';
import { motionTokens, springs } from '../../lib/motionTokens';
import { NumberPop } from '../MicroInteractions';
import { ProgressRing } from '../UiPrimitives';
import { CinematicVideoStage } from './CinematicVideoStage';

type AppPreviewTab = 'focus' | 'mission' | 'progress';

/**
 * Section 7 — The App Showcase
 * Combines the Google Flow 3D floating smartphones video (/videos/app-showcase.mp4)
 * with a live interactive Calisthenics 365 obsidian phone mockup so visitors experience
 * both the cinematic 3D orbital UI and hands-on rep logging, mission view, and progress tracking.
 */
export const ProductShowcaseSection: React.FC = () => {
  const reduced = useReducedMotion();
  const [activeTab, setActiveTab] = useState<AppPreviewTab>('focus');
  const [demoReps, setDemoReps] = useState(8);
  const [demoSetLogged, setDemoSetLogged] = useState(false);

  return (
    <section
      id="showcase"
      className="relative scroll-mt-20 py-20 sm:py-28 lg:py-32 bg-[#060709] overflow-hidden border-t border-white/[0.06]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 bottom-10 -translate-x-1/2 w-[720px] h-[260px] rounded-full bg-[#9FE823]/12 blur-[125px]"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Header + Real Architecture Pills */}
        <div className="grid lg:grid-cols-12 gap-8 items-end reveal-block">
          <div className="lg:col-span-6 space-y-3">
            <p className="font-ko-mono text-xs font-semibold tracking-[0.12em] uppercase text-[#9FE823]">
              App Showcase
            </p>
            <h2 className="font-ko-display text-3xl sm:text-5xl font-extrabold text-white leading-[1.06]">
              Built for <span className="text-[#9FE823]">Daily Execution</span>
            </h2>
            <p className="text-base text-[#A5A5AA] leading-relaxed max-w-lg">
              A calm, mobile-first PWA built for sweaty hands between sets — with local-first
              IndexedDB storage, optional private Supabase RLS sync, and an AI Coach export bridge.
            </p>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { icon: WifiOff, label: 'Offline PWA' },
              { icon: Cloud, label: 'RLS Cloud Sync' },
              { icon: Smartphone, label: 'Installable' },
              { icon: Bot, label: 'AI Coach Bridge' },
            ].map((pill) => {
              const Icon = pill.icon;
              return (
                <div
                  key={pill.label}
                  className="rounded-2xl bg-[#121418] border border-[#262930] px-3 py-3 flex flex-col items-center text-center gap-1.5"
                >
                  <Icon className="w-4 h-4 text-[#9FE823]" />
                  <span className="text-xs font-semibold text-white/90">{pill.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Main Split: Google Flow 3D Floating Phones Cinema + Hands-On Interactive Phone */}
        <div className="grid lg:grid-cols-12 gap-8 items-center reveal-block">
          {/* LEFT 7 COLS: Borderless Google Flow 3D Floating Smartphones Stage */}
          <div className="lg:col-span-7 space-y-3">
            <div className="relative aspect-video w-full">
              <CinematicVideoStage
                src="/videos/app-showcase.mp4"
                poster="/videos/posters/app-showcase.jpg"
                ariaLabel="3D orbital animation of floating Calisthenics 365 smartphone and glowing lime-green UI analytics panes"
                fadeBgColor="#060709"
                featherEdges
                className="w-full h-full"
                videoClassName="w-full h-full object-cover object-center"
              />
            </div>

            <div className="px-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#A5A5AA]">
              <span className="font-ko-mono text-[#C4F970]">
                3D floating interface motion
              </span>
              <span>Test the live interactive Focus Mode phone on the right</span>
            </div>
          </div>

          {/* RIGHT 5 COLS: Interactive Obsidian Phone Mockup (Real Touch Controls!) */}
          <div className="lg:col-span-5 flex flex-col items-center space-y-5">
            {/* Screen Mode Switcher */}
            <div
              className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#121418] border border-[#262930] w-full max-w-[340px]"
              role="tablist"
              aria-label="Switch interactive phone screen"
            >
              {(
                [
                  { id: 'focus', label: 'Focus Mode' },
                  { id: 'mission', label: 'Mission' },
                  { id: 'progress', label: 'Progress' },
                ] as const
              ).map((t) => {
                const selected = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(t.id)}
                    className={`pressable relative min-h-[38px] rounded-full text-xs font-bold transition-colors ${
                      selected ? 'text-[#090A0C]' : 'text-[#A5A5AA] hover:text-white'
                    }`}
                  >
                    {selected && (
                      <motion.span
                        layoutId="phone-screen-pill"
                        transition={springs.snappy}
                        className="absolute inset-0 rounded-full bg-[#9FE823]"
                      />
                    )}
                    <span className="relative z-10">{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Obsidian Hardware Phone Frame */}
            <div className="w-full max-w-[330px] rounded-[42px] p-[9px] bg-gradient-to-b from-[#3A3E47] via-[#1C2026] to-[#111318] shadow-[0_38px_90px_-18px_rgba(0,0,0,0.98),0_0_48px_-18px_rgba(159,232,35,0.35)] border border-[#9FE823]/30">
              <div className="rounded-[34px] bg-[#090A0C] border border-white/[0.07] overflow-hidden min-h-[476px] flex flex-col justify-between">
                <AnimatePresence mode="wait">
                  {activeTab === 'focus' && (
                    <motion.div
                      key="phone-focus"
                      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={{ duration: motionTokens.duration.fast }}
                      className="flex flex-col flex-1 justify-between"
                    >
                      <div className="relative h-40 overflow-hidden">
                        <img
                          src="/images/landing/workout-pushup-lime.jpg"
                          alt="Active push-up demonstration inside Calisthenics 365 Focus Mode"
                          loading="lazy"
                          className="w-full h-full object-cover object-center"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#090A0C] via-[#090A0C]/35 to-[#090A0C]/70" />
                        <div className="absolute top-3 inset-x-0 flex flex-col items-center">
                          <div className="w-20 h-4 rounded-full bg-black/85 border border-white/[0.08]" />
                          <span className="mt-1.5 font-ko-display font-extrabold text-xs text-white">
                            CALISTHENICS <span className="text-[#9FE823]">365</span>
                          </span>
                        </div>
                        <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
                          <div>
                            <span className="font-ko-mono text-[10px] text-[#9FE823] uppercase">
                              Active Focus · Set 2/3
                            </span>
                            <h3 className="font-ko-display text-base font-extrabold text-white leading-tight">
                              Standard Push-ups
                            </h3>
                          </div>
                          <span className="inline-flex items-center gap-1 font-ko-mono text-[11px] text-white bg-black/70 px-2 py-1 rounded-full border border-white/[0.12]">
                            <Timer className="w-3 h-3 text-[#9FE823]" />
                            {demoSetLogged ? '1:10' : '1:30'}
                          </span>
                        </div>
                      </div>

                      <div className="p-5 space-y-4">
                        <div className="rounded-2xl bg-[#121418] border border-[#262930] p-3.5 space-y-2">
                          <div className="flex items-center justify-between text-[11px] text-[#A5A5AA]">
                            <span>Completed reps</span>
                            <span className="font-ko-mono text-[#9FE823]">~2 RIR target</span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              aria-label="Decrease sample reps"
                              onClick={() => {
                                setDemoReps((r) => Math.max(1, r - 1));
                                setDemoSetLogged(false);
                              }}
                              className="pressable w-11 h-11 rounded-xl bg-[#1E2229] border border-[#262930] flex items-center justify-center text-white"
                            >
                              <Minus className="w-4 h-4" />
                            </button>
                            <NumberPop
                              value={demoReps}
                              className="font-ko-mono text-3xl font-bold text-white"
                            />
                            <button
                              type="button"
                              aria-label="Increase sample reps"
                              onClick={() => {
                                setDemoReps((r) => Math.min(30, r + 1));
                                setDemoSetLogged(false);
                              }}
                              className="pressable w-11 h-11 rounded-xl bg-[#1E2229] border border-[#262930] flex items-center justify-center text-white"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs text-[#A5A5AA] px-1">
                          <span className="inline-flex items-center gap-1.5">
                            <Flame className="w-3.5 h-3.5 text-[#9FE823]" />
                            Spoken 30s / 10s / 3-2-1
                          </span>
                          <span className="font-ko-mono text-white">Offline ready</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setDemoSetLogged((v) => !v)}
                          className={`pressable w-full min-h-[46px] rounded-full font-bold text-sm flex items-center justify-center gap-2 transition-colors ${
                            demoSetLogged
                              ? 'bg-[#213600] border border-[#9FE823]/60 text-[#D4FF94]'
                              : 'btn-electric-lime'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          {demoSetLogged
                            ? `Logged ${demoReps} reps — Rest armed`
                            : 'Tap to Log Set'}
                        </button>
                      </div>
                    </motion.div>
                  )}

                  {activeTab === 'mission' && (
                    <motion.div
                      key="phone-mission"
                      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={{ duration: motionTokens.duration.fast }}
                      className="p-5 flex flex-col flex-1 justify-between space-y-4"
                    >
                      <div className="space-y-4">
                        <div className="w-20 h-4 rounded-full bg-black/85 mx-auto border border-white/[0.08]" />
                        <div>
                          <span className="font-ko-mono text-[11px] text-[#9FE823]">
                            Day 18 · Phase 1
                          </span>
                          <h3 className="font-ko-display text-lg font-extrabold text-white mt-0.5">
                            Today&apos;s Mission
                          </h3>
                          <p className="text-xs text-[#A5A5AA]">Workout A · Full Body</p>
                        </div>

                        <div className="space-y-2">
                          {[
                            { name: 'Standard Push-ups', spec: '3 × 6–10', done: true },
                            { name: 'Bodyweight Squats', spec: '3 × 12–15', done: true },
                            { name: 'Reverse Snow Angels', spec: '3 × 10–12', done: false },
                            { name: 'Glute Bridges', spec: '3 × 12–15', done: false },
                            { name: 'Dead Bugs', spec: '2 × 8/side', done: false },
                          ].map((ex) => (
                            <div
                              key={ex.name}
                              className={`rounded-xl px-3 py-2.5 border flex items-center justify-between gap-2 ${
                                ex.done
                                  ? 'bg-[#1C2115] border-[#9FE823]/40'
                                  : 'bg-[#121418] border-[#262930]'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-white truncate">
                                  {ex.name}
                                </p>
                                <p className="font-ko-mono text-[10px] text-[#A5A5AA]">{ex.spec}</p>
                              </div>
                              <CheckCircle2
                                className={`w-4 h-4 shrink-0 ${
                                  ex.done ? 'text-[#9FE823]' : 'text-[#4A4E57]'
                                }`}
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-white/[0.07] flex items-center justify-between text-[11px] text-[#A5A5AA]">
                        <span>2 / 5 complete</span>
                        <span className="font-ko-mono text-[#9FE823]">~30 min</span>
                      </div>
                    </motion.div>
                  )}

                  {activeTab === 'progress' && (
                    <motion.div
                      key="phone-progress"
                      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={{ duration: motionTokens.duration.fast }}
                      className="p-5 flex flex-col flex-1 justify-between space-y-4"
                    >
                      <div className="space-y-4">
                        <div className="w-20 h-4 rounded-full bg-black/85 mx-auto border border-white/[0.08]" />
                        <div>
                          <span className="font-ko-mono text-[11px] text-[#9FE823]">
                            Sample Telemetry
                          </span>
                          <h3 className="font-ko-display text-lg font-extrabold text-white mt-0.5">
                            Your Progress
                          </h3>
                        </div>

                        <div className="py-2 flex justify-center">
                          <ProgressRing
                            percent={78}
                            size={130}
                            strokeWidth={9}
                            color="#9FE823"
                            trackColor="#262930"
                            label="Weekly Plan"
                            valueText="78%"
                            subText="Sample view"
                          />
                        </div>

                        <div className="rounded-2xl bg-[#121418] border border-[#262930] p-3.5 space-y-2">
                          <span className="text-[11px] text-[#A5A5AA] block">
                            Strength progression
                          </span>
                          <div className="grid grid-cols-6 items-end gap-2 h-20 pt-2">
                            {[34, 48, 58, 70, 82, 96].map((h, i) => (
                              <div key={i} className="h-full flex items-end">
                                <div
                                  style={{ height: `${h}%` }}
                                  className={`w-full rounded-t-md ${
                                    i === 5
                                      ? 'bg-[#9FE823] shadow-[0_0_14px_rgba(159,232,35,0.7)]'
                                      : 'bg-[#9FE823]/48'
                                  }`}
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-white/[0.07] flex items-center justify-between text-[11px] text-[#A5A5AA]">
                        <span>14 Milestones</span>
                        <span className="font-ko-mono text-[#9FE823]">IndexedDB + Sync</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
