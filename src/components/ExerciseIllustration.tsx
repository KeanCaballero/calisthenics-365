import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ExternalLink, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type { IllustrationKey } from '../types';
import {
  EXERCISE_TEMPO_PROFILES,
  speakCoach,
  stopVoiceCoach,
} from '../utils/voiceCoach';

interface Props {
  kind: IllustrationKey;
  exerciseName?: string;
  className?: string;
  interactive?: boolean;
  /** Allow external voice mute sync from ActiveWorkoutSession */
  voiceAllowed?: boolean;
}

/**
 * Live 60fps animated biomechanical SVG exercise demonstrator.
 * - Zero broken images, works 100% offline in PWA mode.
 * - Pauses automatically when tab is hidden (motion-advanced Rule 2) or user prefers reduced motion.
 * - Includes interactive Play/Pause, 0.5x slow-motion toggle, live tempo cue, and optional YouTube form video link.
 */
export const ExerciseIllustration: React.FC<Props> = ({
  kind,
  exerciseName,
  className = 'w-full h-44',
  interactive = false,
  voiceAllowed = true,
}) => {
  const reduced = useReducedMotion();
  const [playing, setPlaying] = useState(!reduced);
  const [slowMo, setSlowMo] = useState(false);
  const [voicePacerOn, setVoicePacerOn] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);

  const meta = EXERCISE_TEMPO_PROFILES[kind] ?? EXERCISE_TEMPO_PROFILES.pushup;
  const activeDuration = slowMo ? meta.cycleSec * 1.65 : meta.cycleSec;
  const isAnimating = playing && !tabHidden && !reduced;
  const shouldSpeakPacer = interactive && voicePacerOn && voiceAllowed && isAnimating;

  // Pause infinite animations & voice when tab is hidden (motion-advanced Rule 2)
  useEffect(() => {
    const onVisibility = () => {
      const hidden = document.visibilityState === 'hidden';
      setTabHidden(hidden);
      if (hidden) stopVoiceCoach();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stopVoiceCoach();
    };
  }, []);

  // Reset phase index when switching exercise
  useEffect(() => {
    setPhaseIdx(0);
  }, [kind]);

  // Sync live phase cue readout (and optional spoken tempo pacer) with animation loop
  useEffect(() => {
    if (!isAnimating) return;
    const stepMs = Math.round((activeDuration * 1000) / meta.phases.length);
    const id = window.setInterval(() => {
      setPhaseIdx((i) => (i + 1) % meta.phases.length);
    }, stepMs);
    return () => window.clearInterval(id);
  }, [isAnimating, activeDuration, meta.phases.length]);

  // Speak each tempo phase live when Voice Pacer is toggled ON
  useEffect(() => {
    if (!shouldSpeakPacer) return;
    const spokenCue = meta.spokenPhases[phaseIdx];
    if (spokenCue) {
      speakCoach(spokenCue, {
        interrupt: true,
        rate: slowMo ? 0.92 : 1.08,
        force: true,
      });
    }
  }, [shouldSpeakPacer, phaseIdx, meta.spokenPhases, slowMo]);

  const handleToggleVoicePacer = () => {
    setVoicePacerOn((prev) => {
      const next = !prev;
      if (next) {
        if (!playing) setPlaying(true);
        speakCoach(meta.spokenIntro, { interrupt: true, force: true });
      } else {
        stopVoiceCoach();
      }
      return next;
    });
  };

  const loopTransition = isAnimating
    ? {
        duration: activeDuration,
        repeat: Infinity,
        ease: [0.42, 0, 0.58, 1] as const,
      }
    : { duration: 0.2 };

  const videoUrl = exerciseName
    ? `https://www.youtube.com/results?search_query=${encodeURIComponent(
        `how to do ${exerciseName} proper form calisthenics`
      )}`
    : null;

  const renderAnimatedPose = () => {
    switch (kind) {
      case 'pushup':
        return (
          <>
            <line x1="16" y1="88" x2="184" y2="88" stroke="#262C38" strokeWidth="2" />
            {/* Rigid body pivots smoothly from toes (44,86) down toward floor and back up */}
            <motion.g
              style={{ transformOrigin: '44px 86px' }}
              animate={isAnimating ? { rotate: [0, 18, 18, 0] } : { rotate: 0 }}
              transition={loopTransition}
            >
              {/* Torso + legs line */}
              <line x1="44" y1="84" x2="132" y2="48" stroke="#E5E7EB" strokeWidth="4.8" strokeLinecap="round" />
              {/* Head */}
              <circle cx="144" cy="43" r="7.5" fill="#101216" stroke="#E5E7EB" strokeWidth="3" />
              {/* Shoulder joint cue */}
              <circle cx="128" cy="50" r="3" fill="#A3E635" />
            </motion.g>
            {/* Animated pressing arm bending elbow cleanly on descent */}
            <motion.path
              fill="none"
              stroke="#A3E635"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={
                isAnimating
                  ? {
                      d: [
                        'M128 50 L128 69 L132 87',
                        'M135 76 L118 76 L132 87',
                        'M135 76 L118 76 L132 87',
                        'M128 50 L128 69 L132 87',
                      ],
                    }
                  : { d: 'M128 50 L128 69 L132 87' }
              }
              transition={loopTransition}
            />
            {/* Motion cue arrow */}
            <motion.path
              d="M96 22 L96 36 M91 31 L96 37 L101 31"
              stroke="#A3E635"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={isAnimating ? { y: [0, 8, 8, 0], opacity: [0.4, 1, 1, 0.4] } : { y: 0, opacity: 0.7 }}
              transition={loopTransition}
            />
          </>
        );

      case 'squat':
        return (
          <>
            <line x1="24" y1="90" x2="176" y2="90" stroke="#262C38" strokeWidth="2" />
            {/* Animated hip/knee/torso squat cycle */}
            <motion.path
              fill="none"
              stroke="#A3E635"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={
                isAnimating
                  ? {
                      d: [
                        'M98 48 L100 69 L100 88',
                        'M76 66 L112 66 L100 88',
                        'M76 66 L112 66 L100 88',
                        'M98 48 L100 69 L100 88',
                      ],
                    }
                  : { d: 'M82 62 L110 64 L100 88' }
              }
              transition={loopTransition}
            />
            <motion.path
              fill="none"
              stroke="#E5E7EB"
              strokeWidth="4.8"
              strokeLinecap="round"
              animate={
                isAnimating
                  ? {
                      d: [
                        'M98 48 L98 24',
                        'M76 66 L94 40',
                        'M76 66 L94 40',
                        'M98 48 L98 24',
                      ],
                    }
                  : { d: 'M82 62 L95 36' }
              }
              transition={loopTransition}
            />
            {/* Counterbalance arms */}
            <motion.path
              fill="none"
              stroke="#9CA3AF"
              strokeWidth="3.5"
              strokeLinecap="round"
              animate={
                isAnimating
                  ? {
                      d: [
                        'M98 30 L106 48',
                        'M92 45 L126 45',
                        'M92 45 L126 45',
                        'M98 30 L106 48',
                      ],
                    }
                  : { d: 'M93 41 L122 43' }
              }
              transition={loopTransition}
            />
            <motion.circle
              r="7.5"
              fill="#101216"
              stroke="#E5E7EB"
              strokeWidth="3"
              animate={
                isAnimating
                  ? { cx: [98, 98, 98, 98], cy: [15, 31, 31, 15] }
                  : { cx: 96, cy: 27 }
              }
              transition={loopTransition}
            />
          </>
        );

      case 'snow_angel':
        return (
          <>
            <line x1="16" y1="86" x2="184" y2="86" stroke="#262C38" strokeWidth="2" />
            <line x1="44" y1="78" x2="132" y2="78" stroke="#E5E7EB" strokeWidth="4.8" strokeLinecap="round" />
            <circle cx="144" cy="76" r="7" fill="#101216" stroke="#E5E7EB" strokeWidth="3" />
            <path d="M164 62 Q118 22 66 64" fill="none" stroke="#2E3545" strokeWidth="2" strokeDasharray="4 4" />
            {/* Sweeping arm arc from overhead to hip */}
            <motion.path
              fill="none"
              stroke="#A3E635"
              strokeWidth="4"
              strokeLinecap="round"
              animate={
                isAnimating
                  ? {
                      d: [
                        'M126 74 L162 62',
                        'M126 74 L112 36',
                        'M126 74 L68 64',
                        'M126 74 L112 36',
                        'M126 74 L162 62',
                      ],
                    }
                  : { d: 'M126 74 L106 44' }
              }
              transition={loopTransition}
            />
          </>
        );

      case 'glute_bridge':
        return (
          <>
            <line x1="16" y1="88" x2="184" y2="88" stroke="#262C38" strokeWidth="2" />
            <circle cx="44" cy="80" r="7" fill="#101216" stroke="#E5E7EB" strokeWidth="3" />
            <motion.path
              fill="none"
              stroke="#E5E7EB"
              strokeWidth="4.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={
                isAnimating
                  ? {
                      d: [
                        'M52 84 L102 82 L134 56 L142 86',
                        'M52 84 L104 52 L134 52 L142 86',
                        'M52 84 L104 52 L134 52 L142 86',
                        'M52 84 L102 82 L134 56 L142 86',
                      ],
                    }
                  : { d: 'M52 84 L104 52 L134 52 L142 86' }
              }
              transition={loopTransition}
            />
            <motion.circle
              r="4.5"
              fill="#A3E635"
              animate={
                isAnimating
                  ? { cx: [102, 104, 104, 102], cy: [82, 52, 52, 82] }
                  : { cx: 104, cy: 52 }
              }
              transition={loopTransition}
            />
          </>
        );

      case 'dead_bug':
        return (
          <>
            <line x1="16" y1="88" x2="184" y2="88" stroke="#262C38" strokeWidth="2" />
            <circle cx="52" cy="79" r="7" fill="#101216" stroke="#E5E7EB" strokeWidth="3" />
            <line x1="60" y1="83" x2="112" y2="83" stroke="#E5E7EB" strokeWidth="4.8" strokeLinecap="round" />
            {/* Stationary arm & knee */}
            <line x1="70" y1="81" x2="70" y2="48" stroke="#6B7280" strokeWidth="3.5" strokeLinecap="round" />
            <polyline points="112,83 112,56 134,56" fill="none" stroke="#6B7280" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            {/* Animated opposite arm */}
            <motion.path
              fill="none"
              stroke="#A3E635"
              strokeWidth="4"
              strokeLinecap="round"
              animate={
                isAnimating
                  ? { d: ['M70 81 L70 46', 'M70 81 L34 68', 'M70 81 L34 68', 'M70 81 L70 46'] }
                  : { d: 'M70 81 L34 68' }
              }
              transition={loopTransition}
            />
            {/* Animated opposite leg */}
            <motion.path
              fill="none"
              stroke="#A3E635"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={
                isAnimating
                  ? {
                      d: [
                        'M112 83 L112 56 L134 56',
                        'M112 83 L136 78 L160 74',
                        'M112 83 L136 78 L160 74',
                        'M112 83 L112 56 L134 56',
                      ],
                    }
                  : { d: 'M112 83 L136 78 L160 74' }
              }
              transition={loopTransition}
            />
          </>
        );

      case 'pike_pushup':
        return (
          <>
            <line x1="16" y1="88" x2="184" y2="88" stroke="#262C38" strokeWidth="2" />
            <motion.path
              fill="none"
              stroke="#E5E7EB"
              strokeWidth="4.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={
                isAnimating
                  ? {
                      d: [
                        'M52 86 L94 28 L128 60',
                        'M52 86 L98 40 L138 74',
                        'M52 86 L98 40 L138 74',
                        'M52 86 L94 28 L128 60',
                      ],
                    }
                  : { d: 'M52 86 L94 28 L128 60' }
              }
              transition={loopTransition}
            />
            <motion.path
              fill="none"
              stroke="#A3E635"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={
                isAnimating
                  ? {
                      d: [
                        'M124 56 L130 72 L134 87',
                        'M134 70 L120 74 L134 87',
                        'M134 70 L120 74 L134 87',
                        'M124 56 L130 72 L134 87',
                      ],
                    }
                  : { d: 'M124 56 L130 72 L134 87' }
              }
              transition={loopTransition}
            />
            <motion.circle
              r="7"
              fill="#101216"
              stroke="#E5E7EB"
              strokeWidth="3"
              animate={
                isAnimating
                  ? { cx: [118, 146, 146, 118], cy: [64, 80, 80, 64] }
                  : { cx: 118, cy: 64 }
              }
              transition={loopTransition}
            />
          </>
        );

      case 'lunge':
        return (
          <>
            <line x1="20" y1="90" x2="180" y2="90" stroke="#262C38" strokeWidth="2" />
            <motion.path
              fill="none"
              stroke="#A3E635"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={
                isAnimating
                  ? {
                      d: [
                        'M98 48 L106 68 L112 88',
                        'M96 62 L128 62 L128 88',
                        'M96 62 L128 62 L128 88',
                        'M98 48 L106 68 L112 88',
                      ],
                    }
                  : { d: 'M96 60 L128 62 L128 88' }
              }
              transition={loopTransition}
            />
            <motion.path
              fill="none"
              stroke="#9CA3AF"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={
                isAnimating
                  ? {
                      d: [
                        'M98 48 L92 68 L88 88',
                        'M96 62 L74 82 L58 88',
                        'M96 62 L74 82 L58 88',
                        'M98 48 L92 68 L88 88',
                      ],
                    }
                  : { d: 'M96 60 L74 82 L58 88' }
              }
              transition={loopTransition}
            />
            <motion.line
              stroke="#E5E7EB"
              strokeWidth="4.8"
              strokeLinecap="round"
              animate={
                isAnimating
                  ? { x1: [98, 96, 96, 98], y1: [48, 62, 62, 48], x2: [98, 96, 96, 98], y2: [24, 36, 36, 24] }
                  : { x1: 96, y1: 60, x2: 96, y2: 34 }
              }
              transition={loopTransition}
            />
            <motion.circle
              r="7.5"
              fill="#101216"
              stroke="#E5E7EB"
              strokeWidth="3"
              animate={
                isAnimating
                  ? { cx: [98, 96, 96, 98], cy: [15, 27, 27, 15] }
                  : { cx: 96, cy: 25 }
              }
              transition={loopTransition}
            />
          </>
        );

      case 'bicep_curl':
        return (
          <>
            <circle cx="96" cy="22" r="7.5" fill="#101216" stroke="#E5E7EB" strokeWidth="3" />
            <line x1="96" y1="30" x2="96" y2="74" stroke="#E5E7EB" strokeWidth="4.8" strokeLinecap="round" />
            <motion.path
              fill="none"
              stroke="#A3E635"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={
                isAnimating
                  ? {
                      d: [
                        'M96 40 L96 62 L120 74',
                        'M96 40 L96 62 L124 44',
                        'M96 40 L96 62 L124 44',
                        'M96 40 L96 62 L120 74',
                      ],
                    }
                  : { d: 'M96 40 L96 62 L124 46' }
              }
              transition={loopTransition}
            />
            <motion.path
              fill="none"
              stroke="#9CA3AF"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={
                isAnimating
                  ? {
                      d: [
                        'M96 40 L114 58 L120 74',
                        'M96 40 L118 42 L124 44',
                        'M96 40 L118 42 L124 44',
                        'M96 40 L114 58 L120 74',
                      ],
                    }
                  : { d: 'M96 40 L118 44 L124 46' }
              }
              transition={loopTransition}
            />
          </>
        );

      case 'hip_hinge':
        return (
          <>
            <line x1="24" y1="90" x2="176" y2="90" stroke="#262C38" strokeWidth="2" />
            {/* Standing leg */}
            <line x1="100" y1="48" x2="100" y2="88" stroke="#A3E635" strokeWidth="4.2" strokeLinecap="round" />
            {/* Rotating torso + back leg T-balance */}
            <motion.g
              style={{ transformOrigin: '100px 48px' }}
              animate={isAnimating ? { rotate: [0, 82, 82, 0] } : { rotate: 82 }}
              transition={loopTransition}
            >
              <line x1="100" y1="18" x2="100" y2="82" stroke="#E5E7EB" strokeWidth="4.8" strokeLinecap="round" />
              <circle cx="100" cy="11" r="7" fill="#101216" stroke="#E5E7EB" strokeWidth="3" />
            </motion.g>
          </>
        );

      case 'side_plank':
        return (
          <>
            <line x1="16" y1="88" x2="184" y2="88" stroke="#262C38" strokeWidth="2" />
            <polyline points="128,50 128,86 148,86" fill="none" stroke="#E5E7EB" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="46" y1="86" x2="136" y2="46" stroke="#A3E635" strokeWidth="4.8" strokeLinecap="round" />
            <circle cx="146" cy="41" r="7" fill="#101216" stroke="#E5E7EB" strokeWidth="3" />
            {/* Isometric core tension pulse */}
            <motion.circle
              cx="94"
              cy="64"
              r="6"
              fill="none"
              stroke="#A3E635"
              strokeWidth="2"
              animate={isAnimating ? { scale: [0.8, 1.9], opacity: [0.8, 0] } : { scale: 1, opacity: 0.5 }}
              transition={loopTransition}
            />
          </>
        );

      case 'ytw_raise':
        return (
          <>
            <circle cx="100" cy="24" r="7.5" fill="#101216" stroke="#E5E7EB" strokeWidth="3" />
            <line x1="100" y1="32" x2="100" y2="84" stroke="#E5E7EB" strokeWidth="4.8" strokeLinecap="round" />
            {/* Morphs smoothly through Y -> T -> W */}
            <motion.path
              fill="none"
              stroke="#A3E635"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={
                isAnimating
                  ? {
                      d: [
                        'M64 18 L82 32 L100 46 L118 32 L136 18',
                        'M56 46 L78 46 L100 46 L122 46 L144 46',
                        'M68 32 L78 58 L100 46 L122 58 L132 32',
                        'M64 18 L82 32 L100 46 L118 32 L136 18',
                      ],
                    }
                  : { d: 'M64 18 L82 32 L100 46 L118 32 L136 18' }
              }
              transition={loopTransition}
            />
          </>
        );

      case 'pullup':
        return (
          <>
            <line x1="36" y1="16" x2="164" y2="16" stroke="#6B7280" strokeWidth="4.5" strokeLinecap="round" />
            <motion.path
              fill="none"
              stroke="#A3E635"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={
                isAnimating
                  ? {
                      d: [
                        'M76 16 L80 34 L100 48 L120 34 L124 16',
                        'M76 16 L66 36 L100 28 L134 36 L124 16',
                        'M76 16 L66 36 L100 28 L134 36 L124 16',
                        'M76 16 L80 34 L100 48 L120 34 L124 16',
                      ],
                    }
                  : { d: 'M76 16 L68 36 L100 32 L132 36 L124 16' }
              }
              transition={loopTransition}
            />
            <motion.g
              animate={isAnimating ? { y: [0, -20, -20, 0] } : { y: -12 }}
              transition={loopTransition}
            >
              <circle cx="100" cy="36" r="7" fill="#101216" stroke="#E5E7EB" strokeWidth="3" />
              <line x1="100" y1="44" x2="100" y2="88" stroke="#E5E7EB" strokeWidth="4.8" strokeLinecap="round" />
            </motion.g>
          </>
        );

      case 'hollow_hold':
        return (
          <>
            <line x1="16" y1="88" x2="184" y2="88" stroke="#262C38" strokeWidth="2" />
            <motion.g
              style={{ transformOrigin: '100px 84px' }}
              animate={isAnimating ? { rotate: [-2.5, 2.5, -2.5] } : { rotate: 0 }}
              transition={loopTransition}
            >
              <path d="M40 60 Q100 94 160 62" fill="none" stroke="#A3E635" strokeWidth="4.8" strokeLinecap="round" />
              <circle cx="56" cy="64" r="7" fill="#101216" stroke="#E5E7EB" strokeWidth="3" />
            </motion.g>
          </>
        );

      case 'l_sit':
        return (
          <>
            <line x1="16" y1="88" x2="184" y2="88" stroke="#262C38" strokeWidth="2" />
            <line x1="88" y1="44" x2="88" y2="87" stroke="#E5E7EB" strokeWidth="4" strokeLinecap="round" />
            <motion.g
              animate={isAnimating ? { y: [0, -3, 0] } : { y: 0 }}
              transition={loopTransition}
            >
              <circle cx="88" cy="26" r="7" fill="#101216" stroke="#E5E7EB" strokeWidth="3" />
              <polyline points="88,34 88,64 144,64" fill="none" stroke="#A3E635" strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round" />
            </motion.g>
          </>
        );

      case 'handstand':
        return (
          <>
            <line x1="142" y1="10" x2="142" y2="90" stroke="#262C38" strokeWidth="3" />
            <line x1="16" y1="90" x2="164" y2="90" stroke="#262C38" strokeWidth="2" />
            <motion.g
              style={{ transformOrigin: '124px 88px' }}
              animate={isAnimating ? { rotate: [0, 3, -1, 0] } : { rotate: 0 }}
              transition={loopTransition}
            >
              <line x1="124" y1="88" x2="135" y2="18" stroke="#A3E635" strokeWidth="4.8" strokeLinecap="round" />
              <circle cx="118" cy="70" r="6.5" fill="#101216" stroke="#E5E7EB" strokeWidth="3" />
            </motion.g>
          </>
        );

      case 'cardio':
        return (
          <>
            <line x1="16" y1="90" x2="184" y2="90" stroke="#262C38" strokeWidth="2" />
            <circle cx="104" cy="22" r="7.5" fill="#101216" stroke="#E5E7EB" strokeWidth="3" />
            <line x1="102" y1="30" x2="96" y2="56" stroke="#E5E7EB" strokeWidth="4.8" strokeLinecap="round" />
            <motion.path
              fill="none"
              stroke="#A3E635"
              strokeWidth="4.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={
                isAnimating
                  ? {
                      d: [
                        'M96 56 L116 70 L126 88',
                        'M96 56 L82 72 L70 86',
                        'M96 56 L116 70 L126 88',
                      ],
                    }
                  : { d: 'M96 56 L116 70 L126 88' }
              }
              transition={loopTransition}
            />
            <motion.path
              fill="none"
              stroke="#9CA3AF"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              animate={
                isAnimating
                  ? {
                      d: [
                        'M96 56 L82 72 L70 86',
                        'M96 56 L116 70 L126 88',
                        'M96 56 L82 72 L70 86',
                      ],
                    }
                  : { d: 'M96 56 L82 72 L70 86' }
              }
              transition={loopTransition}
            />
          </>
        );

      case 'mobility':
        return (
          <>
            <line x1="16" y1="88" x2="184" y2="88" stroke="#262C38" strokeWidth="2" />
            <motion.path
              fill="none"
              stroke="#A3E635"
              strokeWidth="4.5"
              strokeLinecap="round"
              animate={
                isAnimating
                  ? {
                      d: [
                        'M58 62 Q100 32 142 62',
                        'M58 62 Q100 84 142 62',
                        'M58 62 Q100 32 142 62',
                      ],
                    }
                  : { d: 'M58 62 Q100 36 142 62' }
              }
              transition={loopTransition}
            />
            <line x1="58" y1="62" x2="58" y2="86" stroke="#E5E7EB" strokeWidth="4" strokeLinecap="round" />
            <line x1="142" y1="62" x2="142" y2="86" stroke="#E5E7EB" strokeWidth="4" strokeLinecap="round" />
            <circle cx="152" cy="58" r="6.5" fill="#101216" stroke="#E5E7EB" strokeWidth="3" />
          </>
        );

      case 'calf_raise':
      default:
        return (
          <>
            <line x1="24" y1="90" x2="176" y2="90" stroke="#262C38" strokeWidth="2" />
            <motion.g
              animate={isAnimating ? { y: [0, -10, -10, 0] } : { y: -6 }}
              transition={loopTransition}
            >
              <circle cx="100" cy="26" r="7.5" fill="#101216" stroke="#E5E7EB" strokeWidth="3" />
              <line x1="100" y1="34" x2="100" y2="78" stroke="#E5E7EB" strokeWidth="4.8" strokeLinecap="round" />
              <line x1="100" y1="78" x2="110" y2="88" stroke="#A3E635" strokeWidth="4.2" strokeLinecap="round" />
            </motion.g>
          </>
        );
    }
  };

  return (
    <div
      className={`relative flex flex-col justify-between rounded-2xl bg-[#0F1216] border border-[#242A35] overflow-hidden ${className}`}
    >
      {/* Top live tempo cue pill */}
      {interactive && (
        <div className="flex items-center justify-between gap-2 px-3 pt-2.5 z-10">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#BEF264] bg-[#A3E635]/10 border border-[#A3E635]/25 px-2 py-0.5 rounded-full">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isAnimating ? 'bg-[#A3E635] animate-pulse' : 'bg-[#6B7280]'
              }`}
            />
            {meta.phases[phaseIdx]}
          </span>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleToggleVoicePacer}
              aria-label={voicePacerOn ? 'Stop voice tempo pacer' : 'Start voice tempo pacer'}
              title="Spoken tempo pacer (e.g. Down 2, Pause, Press)"
              className={`pressable px-2 py-1 rounded-lg text-[10px] font-mono font-semibold border inline-flex items-center gap-1 ${
                voicePacerOn
                  ? 'bg-[#A3E635] border-[#A3E635] text-[#0E1013]'
                  : 'bg-[#171B22] border-[#262C38] text-[#D1D5DB] hover:border-[#373E4D]'
              }`}
            >
              {voicePacerOn ? (
                <Volume2 className="w-3 h-3" />
              ) : (
                <VolumeX className="w-3 h-3 text-[#9CA3AF]" />
              )}
              <span>Voice</span>
            </button>
            <button
              type="button"
              onClick={() => setSlowMo((s) => !s)}
              className={`pressable px-2 py-1 rounded-lg text-[10px] font-mono font-semibold border ${
                slowMo
                  ? 'bg-[#A3E635]/15 border-[#A3E635]/40 text-[#BEF264]'
                  : 'bg-[#171B22] border-[#262C38] text-[#9CA3AF]'
              }`}
              title="Toggle slow-motion form speed"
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
              className="pressable w-7 h-7 rounded-lg bg-[#171B22] border border-[#262C38] flex items-center justify-center text-[#E5E7EB]"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            </button>
          </div>
        </div>
      )}

      {/* Animated SVG Canvas */}
      <div className="flex-1 flex items-center justify-center px-3 py-1">
        <svg viewBox="0 0 200 100" className="w-full h-full max-h-[120px] max-w-[240px]">
          {renderAnimatedPose()}
        </svg>
      </div>

      {/* Bottom tempo strip (tap to hear spoken tempo guide) & optional real video link */}
      {interactive && (
        <div className="flex items-center justify-between gap-2 px-3 pb-2.5 pt-1 border-t border-[#1D222C] bg-[#12151B]/80">
          <button
            type="button"
            onClick={() => speakCoach(meta.spokenIntro, { interrupt: true, force: true })}
            className="pressable text-[10px] font-mono text-[#9CA3AF] hover:text-[#BEF264] truncate text-left inline-flex items-center gap-1"
            title="Tap to hear tempo coaching cue"
          >
            <Volume2 className="w-3 h-3 shrink-0 text-[#A3E635]" />
            <span className="truncate">{meta.label}</span>
          </button>
          {videoUrl && (
            <a
              href={videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="pressable shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold text-[#A3E635] hover:text-[#BEF264]"
            >
              Form Video <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}
    </div>
  );
};
