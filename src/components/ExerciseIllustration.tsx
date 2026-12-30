import React, { useEffect, useId, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { ExternalLink, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type { IllustrationKey } from '../types';
import {
  EXERCISE_TEMPO_PROFILES,
  speakCoach,
  stopVoiceCoach,
} from '../utils/voiceCoach';
import {
  ATHLETE_RIGS,
  buildTaperedLimbPath,
  buildTorsoPath,
  sampleAthletePose,
  type MuscleFocus,
  type Vec2,
} from './biomechanics/athleteRig';

interface Props {
  kind: IllustrationKey;
  exerciseName?: string;
  className?: string;
  interactive?: boolean;
  /** Allow external voice mute sync from ActiveWorkoutSession */
  voiceAllowed?: boolean;
  /** Optional callback to unmute parent Focus Mode when user explicitly taps Voice here */
  onEnableVoice?: () => void;
  /** Controlled 0..1 animation progress driven by the Guided Workout Engine */
  controlledProgress?: number;
  /** Overrides the displayed phase pill label in controlled mode */
  controlledPhaseLabel?: string;
  /** Overrides the displayed bottom tempo label in controlled mode */
  controlledTempoLabel?: string;
  /** Optional relative phase weights matching the guided tempo profile */
  controlledPhaseWeights?: number[];
  /** Optional Electric Lime HUD badge (e.g. 'REP 4 / 6' or 'LEFT SIDE · 12s') */
  guidedBadge?: string;
}

/**
 * AAA Sculpted 2.5D Anatomical Kinetic Athlete Demonstrator.
 * - Full-body articulated silhouette across all 18 movement patterns (tapered limbs,
 *   depth-shaded far side, sculpted torso & head, athletic shoes, soft floor shadow,
 *   and Electric Lime #9FE823 active-muscle highlight pulsing at peak contraction).
 * - 100% offline PWA, zero broken images, zero heavy WebGL bloat.
 * - Automatically pauses rAF when offscreen (IntersectionObserver), tab hidden
 *   (motion-advanced Rule 2), paused, or prefers-reduced-motion.
 */
export const ExerciseIllustration: React.FC<Props> = ({
  kind,
  exerciseName,
  className = 'w-full h-44',
  interactive = false,
  voiceAllowed = true,
  onEnableVoice,
  controlledProgress,
  controlledPhaseLabel,
  controlledTempoLabel,
  controlledPhaseWeights,
  guidedBadge,
}) => {
  const uid = useId().replace(/:/g, '');
  const reduced = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const skipNextPhaseSpeakRef = useRef(false);
  const lastSpokenPhaseRef = useRef<number>(-1);

  const [playing, setPlaying] = useState(!reduced);
  const [slowMo, setSlowMo] = useState(false);
  const [voicePacerOn, setVoicePacerOn] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [inView, setInView] = useState(true);
  const [progress, setProgress] = useState(0);

  const isControlled = controlledProgress !== undefined;
  const effectiveProgress = isControlled
    ? Math.max(0, Math.min(1, Number.isFinite(controlledProgress) ? controlledProgress : 0))
    : progress;

  const meta = EXERCISE_TEMPO_PROFILES[kind] ?? EXERCISE_TEMPO_PROFILES.pushup;
  const rig = ATHLETE_RIGS[kind] ?? ATHLETE_RIGS.pushup;
  const activeDuration = slowMo ? meta.cycleSec * 1.65 : meta.cycleSec;
  const isAnimating = !isControlled && playing && !tabHidden && inView && !reduced;
  const phaseIdx = Math.min(
    meta.phases.length - 1,
    Math.floor(effectiveProgress * meta.phases.length)
  );
  const phaseLabel =
    isControlled && controlledPhaseLabel ? controlledPhaseLabel : meta.phases[phaseIdx];
  const tempoLabel =
    isControlled && controlledTempoLabel ? controlledTempoLabel : meta.label;
  const isLiveDot = isControlled ? !reduced : isAnimating;
  const shouldSpeakPacer =
    !isControlled && interactive && voicePacerOn && voiceAllowed && isAnimating;

  // Pause infinite animations (and voice only on interactive stage) when tab is hidden
  useEffect(() => {
    const onVisibility = () => {
      const hidden = document.visibilityState === 'hidden';
      setTabHidden(hidden);
      if (hidden && interactive && !isControlled) stopVoiceCoach();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (interactive && !isControlled) stopVoiceCoach();
    };
  }, [interactive, isControlled]);

  // Pause offscreen cards (crucial when 25-31 cards render in Exercise Library)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        setInView(Boolean(entries[0]?.isIntersecting));
      },
      { rootMargin: '80px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Reset cycle cleanly when switching exercise
  useEffect(() => {
    setProgress(0);
    lastSpokenPhaseRef.current = -1;
  }, [kind]);

  // Smooth rAF kinematic clock (full 60fps in interactive Focus Mode, lightweight 30fps in library thumbnails)
  useEffect(() => {
    if (!isAnimating || isControlled) return;
    let rafId = 0;
    let lastTime = performance.now();
    let accMs = 0;
    const frameBudgetMs = interactive ? 16 : 33;

    const tick = (now: number) => {
      const dt = Math.min(80, now - lastTime);
      lastTime = now;
      accMs += dt;
      if (accMs >= frameBudgetMs) {
        const step = accMs / (activeDuration * 1000);
        accMs = 0;
        setProgress((prev) => (prev + step) % 1);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isAnimating, isControlled, activeDuration, interactive]);

  // Speak each tempo phase cleanly on phase change without cancelling intro or overlapping speech
  useEffect(() => {
    if (!shouldSpeakPacer) {
      lastSpokenPhaseRef.current = -1;
      return;
    }
    if (skipNextPhaseSpeakRef.current) {
      skipNextPhaseSpeakRef.current = false;
      lastSpokenPhaseRef.current = phaseIdx;
      return;
    }
    if (lastSpokenPhaseRef.current === phaseIdx) return;
    lastSpokenPhaseRef.current = phaseIdx;

    const spokenCue = meta.spokenPhases[phaseIdx];
    if (spokenCue) {
      speakCoach(spokenCue, {
        interrupt: false,
        skipIfBusy: true,
        rate: slowMo ? 0.9 : 1.05,
        force: true,
      });
    }
  }, [shouldSpeakPacer, phaseIdx, meta.spokenPhases, slowMo]);

  const handleToggleVoicePacer = () => {
    setVoicePacerOn((prev) => {
      const next = !prev;
      if (next) {
        if (!playing) setPlaying(true);
        if (!voiceAllowed) onEnableVoice?.();
        skipNextPhaseSpeakRef.current = true;
        speakCoach(meta.spokenIntro, { interrupt: true, force: true });
      } else {
        stopVoiceCoach();
      }
      return next;
    });
  };

  const videoUrl = exerciseName
    ? `https://www.youtube.com/results?search_query=${encodeURIComponent(
        `how to do ${exerciseName} proper form calisthenics`
      )}`
    : null;

  const pose = reduced
    ? rig.frames[rig.heroFrameIndex] ?? rig.frames[0]
    : sampleAthletePose(rig.frames, effectiveProgress);

  const effort = pose.effort;
  const focus: MuscleFocus = rig.muscleFocus;

  // Dynamic soft floor shadow anchored under center of mass
  const centerX =
    (pose.hipNear[0] + pose.shoulderNear[0] + pose.ankleNear[0] + pose.ankleFar[0]) / 4;
  const lowestY = Math.max(
    pose.ankleNear[1],
    pose.ankleFar[1],
    pose.wristNear[1],
    pose.hipNear[1]
  );
  const heightLift = Math.max(0, 113 - lowestY);
  const shadowRx = Math.max(22, (rig.prop === 'mat' ? 58 : 34) - heightLift * 0.35);
  const shadowOpacity = Math.max(0.22, 0.55 - heightLift * 0.01);

  // Prime-mover lime highlight flags
  const limeUpperArmNear =
    focus === 'chest_arms' ||
    focus === 'shoulders' ||
    focus === 'biceps' ||
    focus === 'back_lats' ||
    focus === 'cardio_stride';
  const limeForearmNear = focus === 'chest_arms' || focus === 'shoulders' || focus === 'biceps';
  const limeThighNear =
    focus === 'quads_glutes' || focus === 'glutes_hamstrings' || focus === 'cardio_stride';
  const limeCalfNear = focus === 'calves' || focus === 'cardio_stride';
  const limeTorso =
    focus === 'core' ||
    focus === 'chest_arms' ||
    focus === 'back_lats' ||
    focus === 'spine_flow' ||
    focus === 'glutes_hamstrings';

  const limeGlowAlpha = (0.38 + effort * 0.62).toFixed(2);
  const nearLimbFill = `url(#nearLimb-${uid})`;
  const farLimbFill = '#2D3440';
  const farLimbStroke = '#454E5E';
  const nearLimbStroke = '#E2E8F0';
  const limeFill = `url(#limeMuscle-${uid})`;

  const renderShoe = (ankle: Vec2, toe: Vec2, isNear: boolean, activeCalf = false) => (
    <path
      d={buildTaperedLimbPath(ankle, toe, isNear ? 3.1 : 2.7, isNear ? 2.1 : 1.8)}
      fill={activeCalf ? '#9FE823' : isNear ? '#181C24' : '#14171D'}
      stroke={activeCalf ? '#D4FF94' : isNear ? '#CBD5E1' : '#3E4654'}
      strokeWidth={isNear ? 1.1 : 0.8}
    />
  );

  // Active core/chest/back glow overlay inside torso
  const torsoCenter: Vec2 = pose.spineMid ?? [
    (pose.shoulderNear[0] + pose.hipNear[0]) / 2,
    (pose.shoulderNear[1] + pose.hipNear[1]) / 2,
  ];
  const gluteCenter: Vec2 = [
    (pose.hipNear[0] + pose.kneeNear[0]) * 0.25 + pose.hipNear[0] * 0.5,
    (pose.hipNear[1] + pose.kneeNear[1]) * 0.25 + pose.hipNear[1] * 0.5,
  ];

  return (
    <div
      ref={containerRef}
      className={`relative flex flex-col justify-between rounded-2xl bg-[#07090C] border border-[#262930] overflow-hidden select-none ${className}`}
    >
      {/* Ambient Radial Studio Spotlight Backdrop */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(62% 58% at 50% 48%, rgba(159,232,35,0.11) 0%, rgba(18,20,24,0.35) 56%, rgba(6,7,9,0.92) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Interactive Studio Top Bar (Clean Single-Line Phase Pill + Compact Unified Controls or Guided HUD) */}
      {interactive && (
        <div className="relative z-10 px-3 pt-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 min-w-0 max-w-[60%] text-[10px] font-mono font-semibold uppercase tracking-[0.11em] text-[#D4FF94] bg-[#213600]/80 border border-[#9FE823]/35 px-2.5 py-1 rounded-full">
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  isLiveDot
                    ? 'bg-[#9FE823] shadow-[0_0_8px_#9FE823] animate-pulse'
                    : 'bg-[#71717A]'
                }`}
              />
              <span className="truncate whitespace-nowrap">{phaseLabel}</span>
            </span>

            {isControlled ? (
              guidedBadge ? (
                <span className="inline-flex items-center shrink-0 text-[10px] font-mono font-bold uppercase tracking-[0.11em] text-[#090A0C] bg-[#9FE823] px-2.5 py-1 rounded-full shadow-[0_0_12px_rgba(159,232,35,0.28)] whitespace-nowrap">
                  {guidedBadge}
                </span>
              ) : null
            ) : (
              /* Unified Obsidian Segmented Controls */
              <div className="inline-flex items-center shrink-0 rounded-full bg-[#0C0E12]/95 border border-[#262930] p-0.5 gap-0.5">
                <button
                  type="button"
                  onClick={handleToggleVoicePacer}
                  aria-label={voicePacerOn ? 'Stop voice tempo pacer' : 'Start voice tempo pacer'}
                  title="Spoken tempo pacer"
                  className={`pressable h-6 px-2 rounded-full text-[10px] font-mono font-semibold inline-flex items-center gap-1 transition-colors ${
                    voicePacerOn
                      ? 'bg-[#9FE823] text-[#090A0C]'
                      : 'text-[#A5A5AA] hover:text-white'
                  }`}
                >
                  {voicePacerOn ? (
                    <Volume2 className="w-3 h-3" />
                  ) : (
                    <VolumeX className="w-3 h-3" />
                  )}
                  <span className="hidden xs:inline sm:inline">Voice</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSlowMo((s) => !s)}
                  title="Toggle 0.5x slow-motion form speed"
                  className={`pressable h-6 px-2 rounded-full text-[10px] font-mono font-semibold transition-colors ${
                    slowMo
                      ? 'bg-[#213600] text-[#9FE823]'
                      : 'text-[#A5A5AA] hover:text-white'
                  }`}
                >
                  {slowMo ? '0.5×' : '1×'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying((p) => {
                      if (p) stopVoiceCoach();
                      return !p;
                    });
                  }}
                  aria-label={playing ? 'Pause form animation' : 'Play form animation'}
                  className="pressable w-6 h-6 rounded-full flex items-center justify-center text-[#D1D5DB] hover:bg-[#1E2229] hover:text-white"
                >
                  {playing ? (
                    <Pause className="w-3 h-3" />
                  ) : (
                    <Play className="w-3 h-3 fill-current translate-x-[0.5px]" />
                  )}
                </button>
              </div>
            )}
          </div>

          {/* 3-Segment Hairline Live Tempo Phase Bar */}
          <div className="grid grid-cols-3 gap-1" aria-hidden="true">
            {(() => {
              const rawWeights =
                isControlled &&
                controlledPhaseWeights &&
                controlledPhaseWeights.length === meta.phases.length &&
                controlledPhaseWeights.every((w) => Number.isFinite(w) && w > 0)
                  ? controlledPhaseWeights
                  : meta.phases.map(() => 1);
              const totalW = rawWeights.reduce((acc, w) => acc + w, 0) || 1;
              let cursor = 0;
              return meta.phases.map((_, i) => {
                const segStart = cursor;
                const segSpan = rawWeights[i] / totalW;
                cursor += segSpan;
                const fillPct =
                  effectiveProgress >= segStart + segSpan
                    ? 100
                    : effectiveProgress <= segStart
                      ? 0
                      : Math.round(((effectiveProgress - segStart) / segSpan) * 100);
                return (
                  <div
                    key={i}
                    className="h-[2px] rounded-full bg-[#1E2229] overflow-hidden"
                  >
                    <div
                      className="h-full rounded-full bg-[#9FE823]"
                      style={{ width: `${reduced ? (i === 0 ? 100 : 0) : fillPct}%` }}
                    />
                  </div>
                );
              });
            })()}
          </div>
        </div>
      )}

      {/* Sculpted 2.5D Anatomical Athlete Studio SVG */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-2 py-0.5 min-h-0">
        <svg
          viewBox="0 0 240 136"
          className={`w-full h-full ${interactive ? 'max-h-[154px]' : 'max-h-[118px]'} max-w-[276px]`}
          role="img"
          aria-label={`${exerciseName ?? kind} animated biomechanical demonstration`}
        >
          <defs>
            <linearGradient id={`nearLimb-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F1F5F9" />
              <stop offset="55%" stopColor="#CBD5E1" />
              <stop offset="100%" stopColor="#7C8798" />
            </linearGradient>
            <linearGradient id={`torsoGrad-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#2A313D" />
              <stop offset="55%" stopColor="#171B22" />
              <stop offset="100%" stopColor="#0E1117" />
            </linearGradient>
            <linearGradient id={`limeMuscle-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#D4FF94" />
              <stop offset="50%" stopColor="#9FE823" />
              <stop offset="100%" stopColor="#65A30D" />
            </linearGradient>
            <radialGradient id={`floorGlow-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#9FE823" stopOpacity="0.28" />
              <stop offset="65%" stopColor="#9FE823" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#9FE823" stopOpacity="0" />
            </radialGradient>
            <filter id={`limeBloom-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="2.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Subtle Architectural Studio Telemetry Grid */}
          <g opacity="0.16" stroke="#4A4E57" strokeWidth="0.6">
            <line x1="20" y1="38" x2="220" y2="38" strokeDasharray="2 6" />
            <line x1="20" y1="76" x2="220" y2="76" strokeDasharray="2 6" />
            <line x1="120" y1="12" x2="120" y2="114" strokeDasharray="2 6" />
          </g>

          {/* Studio Floor / Mat / Bar / Wall Props */}
          <ellipse
            cx={centerX}
            cy="115"
            rx={shadowRx + 24}
            ry="8"
            fill={`url(#floorGlow-${uid})`}
          />
          <line
            x1="18"
            y1="115"
            x2="222"
            y2="115"
            stroke="#262930"
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          {rig.prop === 'mat' && (
            <rect
              x="34"
              y="112.5"
              width="172"
              height="4"
              rx="2"
              fill="#161A22"
              stroke="#333B4A"
              strokeWidth="0.9"
            />
          )}

          {rig.prop === 'wall' && (
            <g>
              <rect
                x="166"
                y="10"
                width="10"
                height="105"
                rx="2"
                fill="#16191E"
                stroke="#2F3542"
                strokeWidth="1"
              />
              <line x1="166" y1="10" x2="166" y2="115" stroke="#9FE823" strokeWidth="1" opacity="0.35" />
            </g>
          )}

          {rig.prop === 'bar' && (
            <g>
              <line x1="54" y1="22" x2="186" y2="22" stroke="#525B6B" strokeWidth="5.5" strokeLinecap="round" />
              <line x1="56" y1="20.5" x2="184" y2="20.5" stroke="#CBD5E1" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
              <line x1="82" y1="24" x2="158" y2="24" stroke="#9FE823" strokeWidth="1" opacity="0.45" />
            </g>
          )}

          {/* Dynamic Center-of-Mass Soft Ground Shadow */}
          {rig.prop !== 'bar' && (
            <ellipse
              cx={centerX}
              cy="115"
              rx={shadowRx}
              ry="3.6"
              fill="#000000"
              opacity={shadowOpacity}
            />
          )}

          {/* Subtle Biomechanical Motion Trajectory Cue */}
          {rig.motionArc && (
            <path
              d={rig.motionArc}
              fill="none"
              stroke="#9FE823"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="3 3"
              opacity={0.35 + effort * 0.45}
            />
          )}

          {/* LAYER 1: FAR-SIDE LIMBS (2.5D Depth Occlusion in Smoked Graphite) */}
          <g>
            {/* Far Leg: Thigh + Calf + Athletic Shoe */}
            <path
              d={buildTaperedLimbPath(pose.hipFar, pose.kneeFar, 5.4, 3.8)}
              fill={farLimbFill}
              stroke={farLimbStroke}
              strokeWidth="0.9"
            />
            <path
              d={buildTaperedLimbPath(pose.kneeFar, pose.ankleFar, 3.7, 2.3)}
              fill={farLimbFill}
              stroke={farLimbStroke}
              strokeWidth="0.9"
            />
            {renderShoe(pose.ankleFar, pose.toeFar, false)}

            {/* Far Arm: Upper Arm + Forearm + Hand */}
            <path
              d={buildTaperedLimbPath(pose.shoulderFar, pose.elbowFar, 4.0, 2.9)}
              fill={farLimbFill}
              stroke={farLimbStroke}
              strokeWidth="0.9"
            />
            <path
              d={buildTaperedLimbPath(pose.elbowFar, pose.wristFar, 2.9, 2.0)}
              fill={farLimbFill}
              stroke={farLimbStroke}
              strokeWidth="0.9"
            />
            <circle cx={pose.wristFar[0]} cy={pose.wristFar[1]} r="2.3" fill="#454E5E" />
          </g>

          {/* LAYER 2: SCULPTED ATHLETIC TORSO + NECK + HEAD */}
          <g>
            {/* Seamless Neck & Upper Trap Connector from shoulder midpoint to head */}
            <path
              d={buildTaperedLimbPath(
                [
                  (pose.shoulderNear[0] + pose.shoulderFar[0]) / 2,
                  (pose.shoulderNear[1] + pose.shoulderFar[1]) / 2,
                ],
                pose.head,
                4.2,
                3.2
              )}
              fill="#1F2530"
              stroke="#7A8699"
              strokeWidth="0.9"
            />

            {/* Sculpted Anatomical Torso */}
            <path
              d={buildTorsoPath(pose, rig.frontView)}
              fill={`url(#torsoGrad-${uid})`}
              stroke="#CBD5E1"
              strokeWidth="1.25"
              strokeLinejoin="round"
            />

            {/* Active Torso Muscle Bloom (Core / Chest / Back / Glutes / Spine) */}
            {limeTorso && (
              <g filter={`url(#limeBloom-${uid})`} opacity={limeGlowAlpha}>
                {focus === 'glutes_hamstrings' ? (
                  <ellipse
                    cx={gluteCenter[0]}
                    cy={gluteCenter[1]}
                    rx="7.5"
                    ry="5.5"
                    fill={limeFill}
                  />
                ) : focus === 'spine_flow' && pose.spineMid ? (
                  <path
                    d={`M ${pose.shoulderNear[0]} ${pose.shoulderNear[1]} Q ${pose.spineMid[0]} ${pose.spineMid[1]} ${pose.hipNear[0]} ${pose.hipNear[1]}`}
                    fill="none"
                    stroke="#9FE823"
                    strokeWidth="3.6"
                    strokeLinecap="round"
                  />
                ) : (
                  <ellipse
                    cx={torsoCenter[0]}
                    cy={torsoCenter[1]}
                    rx={rig.frontView ? 9.5 : 5.6}
                    ry={rig.frontView ? 11 : 9.5}
                    fill={limeFill}
                  />
                )}
              </g>
            )}

            {/* Isometric Core Tension Pulse Ring */}
            {rig.isometric && (
              <circle
                cx={torsoCenter[0]}
                cy={torsoCenter[1]}
                r={10 + effort * 7}
                fill="none"
                stroke="#9FE823"
                strokeWidth="1.2"
                opacity={Math.max(0.12, (1 - effort) * 0.65)}
              />
            )}

            {/* Sculpted Head with Studio Rim Highlight */}
            <circle
              cx={pose.head[0]}
              cy={pose.head[1]}
              r="8.2"
              fill="#151921"
              stroke="#E2E8F0"
              strokeWidth="1.6"
            />
            <path
              d={`M ${(pose.head[0] - 4.8).toFixed(1)} ${(pose.head[1] - 4.4).toFixed(1)} A 6.2 6.2 0 0 1 ${(pose.head[0] + 4.4).toFixed(1)} ${(pose.head[1] - 4.8).toFixed(1)}`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="1.2"
              strokeLinecap="round"
              opacity="0.7"
            />
          </g>

          {/* LAYER 3: NEAR-SIDE LIMBS (Brushed Platinum + Pulsing Electric Lime Prime Movers) */}
          <g>
            {/* Near Thigh (Quads / Hamstrings / Stride) */}
            <path
              d={buildTaperedLimbPath(pose.hipNear, pose.kneeNear, 6.0, 4.1)}
              fill={limeThighNear ? limeFill : nearLimbFill}
              stroke={limeThighNear ? '#D4FF94' : nearLimbStroke}
              strokeWidth="1.15"
              filter={limeThighNear ? `url(#limeBloom-${uid})` : undefined}
              opacity={limeThighNear ? 0.85 + effort * 0.15 : 1}
            />
            {/* Near Calf */}
            <path
              d={buildTaperedLimbPath(pose.kneeNear, pose.ankleNear, 4.1, 2.5)}
              fill={limeCalfNear ? limeFill : nearLimbFill}
              stroke={limeCalfNear ? '#D4FF94' : nearLimbStroke}
              strokeWidth="1.1"
              filter={limeCalfNear ? `url(#limeBloom-${uid})` : undefined}
            />
            {renderShoe(pose.ankleNear, pose.toeNear, true, limeCalfNear)}

            {/* Knee Joint Metallic Node */}
            <circle
              cx={pose.kneeNear[0]}
              cy={pose.kneeNear[1]}
              r="2.4"
              fill={limeThighNear || limeCalfNear ? '#9FE823' : '#F8FAFC'}
              stroke="#090A0C"
              strokeWidth="1"
            />

            {/* Near Upper Arm (Deltoid / Bicep / Tricep / Lat Pull) */}
            <path
              d={buildTaperedLimbPath(pose.shoulderNear, pose.elbowNear, 4.5, 3.2)}
              fill={limeUpperArmNear ? limeFill : nearLimbFill}
              stroke={limeUpperArmNear ? '#D4FF94' : nearLimbStroke}
              strokeWidth="1.15"
              filter={limeUpperArmNear ? `url(#limeBloom-${uid})` : undefined}
              opacity={limeUpperArmNear ? 0.85 + effort * 0.15 : 1}
            />
            {/* Near Forearm */}
            <path
              d={buildTaperedLimbPath(pose.elbowNear, pose.wristNear, 3.1, 2.1)}
              fill={limeForearmNear ? limeFill : nearLimbFill}
              stroke={limeForearmNear ? '#D4FF94' : nearLimbStroke}
              strokeWidth="1.05"
            />
            {/* Hand Grip */}
            <circle
              cx={pose.wristNear[0]}
              cy={pose.wristNear[1]}
              r="2.7"
              fill={limeForearmNear ? '#D4FF94' : '#E2E8F0'}
              stroke="#090A0C"
              strokeWidth="0.9"
            />

            {/* Shoulder Joint Anchor Glow */}
            <circle
              cx={pose.shoulderNear[0]}
              cy={pose.shoulderNear[1]}
              r={focus === 'shoulders' || focus === 'chest_arms' ? 3.5 : 2.6}
              fill={
                focus === 'shoulders' || focus === 'chest_arms' || focus === 'back_lats'
                  ? '#9FE823'
                  : '#E2E8F0'
              }
              stroke="#090A0C"
              strokeWidth="1"
            />
          </g>
        </svg>

        {/* Compact Muscle Focus Tag on Non-Interactive Exercise Library Cards */}
        {!interactive && (
          <span className="pointer-events-none absolute bottom-2 left-2.5 inline-flex items-center gap-1 rounded-full bg-[#090A0C]/85 border border-[#262930] px-2 py-0.5 text-[9px] font-mono font-semibold uppercase tracking-[0.12em] text-[#D4FF94]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#9FE823]" />
            {rig.muscleBadge}
          </span>
        )}
        {!interactive && guidedBadge && (
          <span className="pointer-events-none absolute top-2.5 right-2.5 inline-flex items-center text-[10px] font-mono font-bold uppercase tracking-[0.11em] text-[#090A0C] bg-[#9FE823] px-2.5 py-0.5 rounded-full shadow-[0_0_12px_rgba(159,232,35,0.28)] whitespace-nowrap">
            {guidedBadge}
          </span>
        )}
      </div>

      {/* Interactive Bottom Tempo Strip & Optional Form Video Link */}
      {interactive && (
        <div className="relative z-10 flex items-center justify-between gap-2 px-3 py-2 border-t border-[#262930]/80 bg-[#0B0D11]/90">
          {isControlled ? (
            <span className="min-w-0 text-[10px] font-mono text-[#A5A5AA] truncate text-left inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#9FE823] shrink-0" />
              <span className="truncate">{tempoLabel}</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => speakCoach(meta.spokenIntro, { interrupt: true, force: true })}
              className="pressable min-w-0 text-[10px] font-mono text-[#A5A5AA] hover:text-[#D4FF94] truncate text-left inline-flex items-center gap-1.5"
              title="Tap to hear tempo coaching cue"
            >
              <Volume2 className="w-3 h-3 shrink-0 text-[#9FE823]" />
              <span className="truncate">{meta.label}</span>
            </button>
          )}
          {videoUrl && (
            <a
              href={videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="pressable shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold text-[#9FE823] hover:text-[#D4FF94]"
            >
              Form Video <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}
    </div>
  );
};
