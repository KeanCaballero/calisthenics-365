import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import {
  ArrowRight,
  BarChart3,
  CalendarCheck,
  Dumbbell,
  Play,
  ShieldCheck,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLenisScroll } from '../hooks/useLenisScroll';
import type { ChallengeDurationMonths, IntensityLevel } from '../types';
import { AmbientLimeParticles } from '../components/landing/AmbientLimeParticles';
import { CinematicVideoStage } from '../components/landing/CinematicVideoStage';
import { FinalCtaSection } from '../components/landing/FinalCtaSection';
import { FourPhasesSection } from '../components/landing/FourPhasesSection';
import { JourneyTimelineSection } from '../components/landing/JourneyTimelineSection';
import { KineticHeroUnderline, Tilt3DCard } from '../components/landing/Kinetic3DPrimitives';
import { LandingNav } from '../components/landing/LandingNav';
import { BorderBeam, KineticMarquee, NumberTicker } from '../components/landing/MagicPrimitives';
import { MagneticAction } from '../components/landing/MagneticAction';
import { NutritionRecoverySection } from '../components/landing/NutritionRecoverySection';
import { OglKineticAura } from '../components/landing/OglKineticAura';
import { PersonalizedTrainingSection } from '../components/landing/PersonalizedTrainingSection';
import { ProductShowcaseSection } from '../components/landing/ProductShowcaseSection';
import { ProgressTelemetrySection } from '../components/landing/ProgressTelemetrySection';

gsap.registerPlugin(ScrollTrigger, useGSAP);

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, enterGuestMode } = useAuth();
  const pageRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);

  useLenisScroll(progressBarRef);

  const [selectedChallenge, setSelectedChallenge] = useState<ChallengeDurationMonths>(12);
  const [selectedIntensity, setSelectedIntensity] = useState<IntensityLevel>('moderate');

  const handleTryGuest = () => {
    enterGuestMode();
    navigate('/');
  };

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        // 1. Orchestrated Hero Entrance (320ms kinetic deceleration)
        gsap.from('.hero-stagger', {
          y: 22,
          opacity: 0,
          duration: 0.65,
          stagger: 0.075,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });

        // 2. Subtle Scroll Parallax on Hero Cinema Stage & Floating Preview Card
        gsap.to('.hero-video-parallax', {
          yPercent: 10,
          ease: 'none',
          scrollTrigger: {
            trigger: '#hero',
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });

        gsap.to('.hero-float-card', {
          y: -24,
          ease: 'none',
          scrollTrigger: {
            trigger: '#hero',
            start: 'top top',
            end: 'bottom top',
            scrub: 0.7,
          },
        });

        // 3. Final CTA Mountain Backdrop Parallax
        gsap.to('.cta-bg-parallax', {
          yPercent: 8,
          ease: 'none',
          scrollTrigger: {
            trigger: '#start',
            start: 'top bottom',
            end: 'bottom top',
            scrub: true,
          },
        });

        // 4. Batched Section Block Reveals (once: true, GPU transform+opacity only)
        ScrollTrigger.batch('.reveal-block', {
          start: 'top 88%',
          once: true,
          onEnter: (elements) => {
            gsap.fromTo(
              elements,
              { opacity: 0, y: 20 },
              {
                opacity: 1,
                y: 0,
                duration: 0.55,
                stagger: 0.065,
                ease: 'power2.out',
                clearProps: 'transform,opacity',
              }
            );
          },
        });
      });

      if (document.fonts?.ready) {
        void document.fonts.ready.then(() => {
          ScrollTrigger.refresh();
        });
      }
    },
    { scope: pageRef }
  );

  return (
    <div ref={pageRef} className="landing-kinetic min-h-screen flex flex-col">
      {/* Lenis + GSAP GPU Scroll-Progress Telemetry Bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] bg-white/[0.04]"
      >
        <div
          ref={progressBarRef}
          style={{ transform: 'scaleX(0)' }}
          className="h-full w-full origin-left bg-gradient-to-r from-[#84CC16] via-[#9FE823] to-[#D4FF94] shadow-[0_0_12px_rgba(159,232,35,0.75)] will-change-transform"
        />
      </div>

      <LandingNav isSignedIn={Boolean(user)} />

      <main className="flex-1">
        {/* ================= SECTION 1: CINEMATIC 3D GOOGLE FLOW HERO ================= */}
        <section
          id="hero"
          className="relative min-h-[100svh] lg:min-h-[min(100svh,800px)] pt-20 pb-8 flex flex-col justify-between overflow-hidden bg-[#090A0C]"
        >
          {/* Layer 0: Borderless Google Flow 3D Athlete + Glowing Electric-Lime Energy Ring */}
          <div className="hero-video-parallax absolute inset-0 lg:left-[24%] z-0 overflow-hidden will-change-transform">
            <CinematicVideoStage
              src="/videos/hero-athlete.mp4"
              poster="/videos/posters/hero-athlete.jpg"
              ariaLabel="Cinematic 3D calisthenics athlete performing push-ups framed by a glowing electric lime-green energy ring and floating volcanic rocks"
              priority
              fadeBgColor="#090A0C"
              featherEdges
              className="w-full h-full"
              videoClassName="w-full h-full object-cover object-center scale-[1.04]"
            />
          </div>

          {/* Layer 1: GPU-Accelerated OGL WebGL2 Volumetric Plasma Aura */}
          <OglKineticAura className="z-[1] opacity-85" />

          {/* Layer 1b: Whisper-light Ambient Floating Electric-Lime Embers */}
          <AmbientLimeParticles className="z-[2] opacity-80" />

          {/* Layer 2: Seamless Obsidian Directional Scrims (protects left editorial contrast) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[3] bg-gradient-to-b from-[#090A0C]/82 via-[#090A0C]/58 to-[#090A0C]/92 lg:bg-gradient-to-r lg:from-[#090A0C] lg:via-[#090A0C]/82 lg:to-transparent"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 z-[3] bg-gradient-to-t from-[#090A0C] to-transparent"
          />

          {/* Layer 3: Two-Column Above-the-Fold Composition */}
          <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 my-auto py-6 sm:py-10">
            <div className="grid lg:grid-cols-12 gap-8 items-center">
              {/* LEFT: Editorial Typography + Magnetic CTAs */}
              <div className="lg:col-span-7 max-w-[610px] space-y-5">
                {/* Design System Eyebrow Pill Badge */}
                <div className="hero-stagger inline-flex items-center gap-2 rounded-full bg-[#1C2115]/90 border border-[#9FE823]/35 px-3.5 py-1.5 backdrop-blur-md">
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full bg-[#9FE823] shadow-[0_0_10px_#9FE823]"
                  />
                  <span className="font-ko-mono text-[11px] sm:text-xs font-semibold tracking-[0.08em] uppercase text-[#C6F087]">
                    Your 365-Day Transformation
                  </span>
                </div>

                {/* Primary Brand Headline */}
                <h1 className="hero-stagger font-ko-display font-extrabold text-[clamp(2.65rem,5.4vw,4.25rem)] leading-[1.03] tracking-[-0.03em] text-white">
                  Your Body.
                  <br />
                  Your Progress.
                  <br />
                  <span className="inline-block text-[#9FE823]">
                    Your 365-Day Journey.
                    <KineticHeroUnderline />
                  </span>
                </h1>

                <p className="hero-stagger text-base sm:text-lg text-[#B5B8C0] max-w-xl leading-relaxed">
                  Build strength, discipline, and lasting bodyweight mastery with live animated
                  form demos, offline voice coaching, and workouts that scale from Easy to Max —
                  no gym or pull-up bar required.
                </p>

                {/* Primary + Secondary CTAs */}
                <div className="hero-stagger flex flex-wrap items-center gap-3.5 pt-1">
                  <MagneticAction
                    to={user ? '/' : '/auth?mode=signup'}
                    className="btn-electric-lime min-h-[52px] rounded-full font-bold text-sm sm:text-base px-7"
                  >
                    {user ? 'Open Your Dashboard' : 'Start Your 365-Day Journey'}
                    <ArrowRight className="w-4 h-4" />
                  </MagneticAction>

                  <MagneticAction
                    href="#journey"
                    strength={0.16}
                    className="min-h-[52px] rounded-full bg-[#121418]/85 hover:bg-[#1E2229] border border-[#262930] hover:border-[#4A4E57] backdrop-blur-md text-white font-semibold text-sm sm:text-base px-6 transition-colors duration-150"
                  >
                    <Play className="w-3.5 h-3.5 fill-current text-[#9FE823]" />
                    Explore the Experience
                  </MagneticAction>
                </div>

                {/* Grounded Product Benefits + Offline Mode Entry */}
                <div className="hero-stagger flex flex-wrap items-center gap-x-5 gap-y-2.5 pt-2 text-xs sm:text-sm text-[#D1D5DB]">
                  <span className="inline-flex items-center gap-1.5">
                    <Dumbbell className="w-4 h-4 text-[#9FE823]" />
                    No Equipment Needed
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Volume2 className="w-4 h-4 text-[#9FE823]" />
                    Spoken Voice Coach
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <WifiOff className="w-4 h-4 text-[#9FE823]" />
                    100% Offline PWA
                  </span>
                  {!user && (
                    <button
                      type="button"
                      onClick={handleTryGuest}
                      className="pressable text-xs sm:text-sm font-semibold text-[#C4F970] hover:text-[#9FE823] underline underline-offset-4 transition-colors"
                    >
                      Preview Offline Mode
                    </button>
                  )}
                </div>
              </div>

              {/* RIGHT: Subtle Floating Interactive 3D App Card with Magic UI Border Beam */}
              <div className="hidden xl:flex lg:col-span-5 justify-end items-end self-end pt-36">
                <Tilt3DCard maxTilt={8} className="hero-float-card rounded-3xl">
                  <div className="relative ko-glass rounded-3xl p-4 w-[248px] border-white/[0.12] shadow-[0_32px_70px_-18px_rgba(0,0,0,0.95)] space-y-3 overflow-hidden">
                    <BorderBeam durationSec={6.5} />
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-ko-mono font-semibold text-[#9FE823]">TODAY&apos;S PLAN</span>
                      <span className="font-ko-mono font-semibold text-[#C4F970] bg-[#213600] border border-[#9FE823]/40 px-2 py-0.5 rounded-full">
                        +50 XP
                      </span>
                    </div>
                    <div>
                      <p className="font-ko-display font-bold text-base text-white leading-tight">
                        Workout A · Full Body
                      </p>
                      <p className="text-xs text-[#A5A5AA] mt-0.5">
                        5 guided bodyweight movements
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[11px] font-ko-mono">
                      <div className="rounded-xl bg-black/45 border border-white/[0.06] px-2.5 py-2">
                        <span className="text-[#A5A5AA] block text-[10px]">Tracks</span>
                        <span className="text-white font-bold">90–365d</span>
                      </div>
                      <div className="rounded-xl bg-black/45 border border-white/[0.06] px-2.5 py-2">
                        <span className="text-[#A5A5AA] block text-[10px]">Scaling</span>
                        <span className="text-[#9FE823] font-bold">Easy → Max</span>
                      </div>
                    </div>
                    <Link
                      to={user ? '/' : '/auth?mode=signup'}
                      className="pressable btn-electric-lime w-full min-h-[40px] rounded-full font-bold text-xs inline-flex items-center justify-center gap-1.5"
                    >
                      Start Workout
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </Tilt3DCard>
              </div>
            </div>
          </div>

          {/* Bottom-Center Scroll Cue + Quick Credibility Strip */}
          <div className="relative z-10 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-2 flex items-center justify-between gap-4">
            <div className="hidden sm:flex items-center gap-5 text-xs text-[#A5A5AA]">
              <span className="inline-flex items-center gap-1.5">
                <CalendarCheck className="w-3.5 h-3.5 text-[#9FE823]" />
                <NumberTicker value={31} className="text-white font-semibold" /> Bodyweight Exercises
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BarChart3 className="w-3.5 h-3.5 text-[#9FE823]" />
                <NumberTicker value={4} className="text-white font-semibold" /> Structured Training Phases
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#9FE823]" />
                Zero Ads · Private Cloud Sync
              </span>
            </div>

            <a
              href="#journey"
              className="mx-auto sm:mx-0 inline-flex items-center gap-2 text-xs text-[#A5A5AA] hover:text-white transition-colors focus-visible:rounded-lg"
            >
              <span
                aria-hidden="true"
                className="w-4 h-7 rounded-full border border-white/25 flex justify-center pt-1.5"
              >
                <span className="w-1 h-1.5 rounded-full bg-[#9FE823] animate-bounce motion-reduce:animate-none" />
              </span>
              <span className="font-ko-mono text-[11px]">Scroll to Discover</span>
            </a>
          </div>
        </section>

        {/* ================= KINETIC CAPABILITY MARQUEE STRIP ================= */}
        <KineticMarquee />

        {/* ================= SECTION 2: 365-DAY MOUNTAIN JOURNEY (VIDEO) ================= */}
        <JourneyTimelineSection
          selectedChallenge={selectedChallenge}
          onSelectChallenge={setSelectedChallenge}
        />

        {/* ================= SECTION 3: FOUR TRAINING PHASES (MONUMENTS VIDEO) ================= */}
        <FourPhasesSection />

        {/* ================= SECTION 4: PERSONALIZED TRAINING & VOICE STUDIO ================= */}
        <PersonalizedTrainingSection
          selectedChallenge={selectedChallenge}
          selectedIntensity={selectedIntensity}
          onSelectIntensity={setSelectedIntensity}
        />

        {/* ================= SECTION 5: TRACK YOUR PROGRESS & ACHIEVEMENTS ================= */}
        <ProgressTelemetrySection />

        {/* ================= SECTION 6: NUTRITION & RECOVERY LAB ================= */}
        <NutritionRecoverySection />

        {/* ================= SECTION 7: APP SHOWCASE (FLOATING PHONES VIDEO + LIVE UI) ================= */}
        <ProductShowcaseSection />

        {/* ================= SECTION 8: FINAL MOUNTAIN SUMMIT CTA ================= */}
        <FinalCtaSection isSignedIn={Boolean(user)} onTryGuest={handleTryGuest} />
      </main>
    </div>
  );
};
