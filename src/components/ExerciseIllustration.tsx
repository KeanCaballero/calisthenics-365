import React from 'react';
import type { IllustrationKey } from '../types';

interface Props {
  kind: IllustrationKey;
  className?: string;
}

/**
 * Local vector biomechanical form illustrations.
 * Zero external dependencies, zero broken URLs, crisp on dark charcoal surfaces.
 */
export const ExerciseIllustration: React.FC<Props> = ({ kind, className = 'w-full h-36' }) => {
  const renderPose = () => {
    switch (kind) {
      case 'pushup':
        return (
          <>
            <line x1="20" y1="86" x2="180" y2="86" stroke="#2F3541" strokeWidth="2" />
            {/* Body line */}
            <line x1="56" y1="68" x2="132" y2="48" stroke="#E5E7EB" strokeWidth="4.5" strokeLinecap="round" />
            {/* Head */}
            <circle cx="144" cy="44" r="7" fill="#181A1E" stroke="#E5E7EB" strokeWidth="3" />
            {/* Arms */}
            <polyline points="126,52 126,72 130,85" fill="none" stroke="#A3E635" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            {/* Feet */}
            <line x1="56" y1="68" x2="48" y2="85" stroke="#9CA3AF" strokeWidth="3.5" strokeLinecap="round" />
            {/* Motion cue */}
            <path d="M102 32 L102 44 M97 40 L102 45 L107 40" stroke="#A3E635" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.8" />
          </>
        );
      case 'squat':
        return (
          <>
            <line x1="30" y1="88" x2="170" y2="88" stroke="#2F3541" strokeWidth="2" />
            {/* Head */}
            <circle cx="96" cy="24" r="7" fill="#181A1E" stroke="#E5E7EB" strokeWidth="3" />
            {/* Torso */}
            <line x1="94" y1="32" x2="82" y2="58" stroke="#E5E7EB" strokeWidth="4.5" strokeLinecap="round" />
            {/* Arms forward for balance */}
            <line x1="92" y1="38" x2="122" y2="42" stroke="#9CA3AF" strokeWidth="3.5" strokeLinecap="round" />
            {/* Legs */}
            <polyline points="82,58 112,62 104,87" fill="none" stroke="#A3E635" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M62 46 L62 60 M57 55 L62 61 L67 55" stroke="#A3E635" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.8" />
          </>
        );
      case 'snow_angel':
        return (
          <>
            <line x1="20" y1="86" x2="180" y2="86" stroke="#2F3541" strokeWidth="2" />
            {/* Prone body */}
            <line x1="48" y1="78" x2="132" y2="78" stroke="#E5E7EB" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="144" cy="76" r="6.5" fill="#181A1E" stroke="#E5E7EB" strokeWidth="3" />
            {/* Sweeping arc */}
            <path d="M124 72 Q100 32 76 66" fill="none" stroke="#A3E635" strokeWidth="2.5" strokeDasharray="4 4" />
            <line x1="124" y1="74" x2="104" y2="46" stroke="#A3E635" strokeWidth="3.5" strokeLinecap="round" />
          </>
        );
      case 'glute_bridge':
        return (
          <>
            <line x1="20" y1="86" x2="180" y2="86" stroke="#2F3541" strokeWidth="2" />
            <circle cx="48" cy="79" r="6.5" fill="#181A1E" stroke="#E5E7EB" strokeWidth="3" />
            {/* Bridge line */}
            <polyline points="56,82 104,52 132,52 140,85" fill="none" stroke="#E5E7EB" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="104" y1="52" x2="132" y2="52" stroke="#A3E635" strokeWidth="4.5" strokeLinecap="round" />
            {/* Upward arrow */}
            <path d="M104 72 L104 60 M99 64 L104 59 L109 64" stroke="#A3E635" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </>
        );
      case 'dead_bug':
        return (
          <>
            <line x1="20" y1="86" x2="180" y2="86" stroke="#2F3541" strokeWidth="2" />
            <circle cx="52" cy="78" r="6.5" fill="#181A1E" stroke="#E5E7EB" strokeWidth="3" />
            {/* Flat back */}
            <line x1="60" y1="82" x2="112" y2="82" stroke="#E5E7EB" strokeWidth="4.5" strokeLinecap="round" />
            {/* Up arm & bent leg */}
            <line x1="70" y1="80" x2="70" y2="46" stroke="#9CA3AF" strokeWidth="3.5" strokeLinecap="round" />
            <polyline points="112,82 112,56 134,56" fill="none" stroke="#9CA3AF" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            {/* Extended opposite arm & leg */}
            <line x1="68" y1="80" x2="36" y2="66" stroke="#A3E635" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="112" y1="82" x2="156" y2="74" stroke="#A3E635" strokeWidth="3.5" strokeLinecap="round" />
          </>
        );
      case 'pike_pushup':
        return (
          <>
            <line x1="20" y1="86" x2="180" y2="86" stroke="#2F3541" strokeWidth="2" />
            {/* Inverted V */}
            <polyline points="56,85 96,32 130,66 136,85" fill="none" stroke="#E5E7EB" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="122" y1="58" x2="136" y2="85" stroke="#A3E635" strokeWidth="4" strokeLinecap="round" />
            <circle cx="116" cy="64" r="6.5" fill="#181A1E" stroke="#E5E7EB" strokeWidth="3" />
            <path d="M116 74 L116 82" stroke="#A3E635" strokeWidth="2" strokeDasharray="2 3" />
          </>
        );
      case 'lunge':
        return (
          <>
            <line x1="24" y1="88" x2="176" y2="88" stroke="#2F3541" strokeWidth="2" />
            <circle cx="96" cy="22" r="7" fill="#181A1E" stroke="#E5E7EB" strokeWidth="3" />
            <line x1="96" y1="30" x2="96" y2="56" stroke="#E5E7EB" strokeWidth="4.5" strokeLinecap="round" />
            {/* Front leg */}
            <polyline points="96,56 128,58 128,87" fill="none" stroke="#A3E635" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            {/* Back leg */}
            <polyline points="96,56 72,78 58,87" fill="none" stroke="#9CA3AF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </>
        );
      case 'bicep_curl':
        return (
          <>
            <circle cx="100" cy="22" r="7" fill="#181A1E" stroke="#E5E7EB" strokeWidth="3" />
            <line x1="100" y1="30" x2="100" y2="68" stroke="#E5E7EB" strokeWidth="4.5" strokeLinecap="round" />
            {/* Working arm */}
            <polyline points="100,40 100,60 124,48" fill="none" stroke="#A3E635" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            {/* Resisting opposite hand */}
            <polyline points="100,40 122,42 124,48" fill="none" stroke="#9CA3AF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M132 54 Q136 44 128 38" fill="none" stroke="#A3E635" strokeWidth="2" strokeLinecap="round" />
          </>
        );
      case 'hip_hinge':
        return (
          <>
            <line x1="24" y1="88" x2="176" y2="88" stroke="#2F3541" strokeWidth="2" />
            {/* T-shape single leg hinge */}
            <line x1="50" y1="42" x2="146" y2="42" stroke="#E5E7EB" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="156" cy="42" r="6.5" fill="#181A1E" stroke="#E5E7EB" strokeWidth="3" />
            {/* Standing leg */}
            <line x1="100" y1="42" x2="100" y2="87" stroke="#A3E635" strokeWidth="4" strokeLinecap="round" />
          </>
        );
      case 'side_plank':
        return (
          <>
            <line x1="20" y1="86" x2="180" y2="86" stroke="#2F3541" strokeWidth="2" />
            {/* Diagonal rigid line */}
            <line x1="48" y1="84" x2="136" y2="46" stroke="#A3E635" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="146" cy="41" r="6.5" fill="#181A1E" stroke="#E5E7EB" strokeWidth="3" />
            {/* Supporting forearm */}
            <polyline points="128,50 128,84 146,84" fill="none" stroke="#E5E7EB" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          </>
        );
      case 'ytw_raise':
        return (
          <>
            <circle cx="100" cy="24" r="7" fill="#181A1E" stroke="#E5E7EB" strokeWidth="3" />
            <line x1="100" y1="32" x2="100" y2="82" stroke="#E5E7EB" strokeWidth="4.5" strokeLinecap="round" />
            {/* Y arms */}
            <line x1="100" y1="44" x2="66" y2="20" stroke="#A3E635" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="100" y1="44" x2="134" y2="20" stroke="#A3E635" strokeWidth="3.5" strokeLinecap="round" />
            {/* T reference */}
            <line x1="62" y1="44" x2="138" y2="44" stroke="#9CA3AF" strokeWidth="2" strokeDasharray="4 4" />
          </>
        );
      case 'pullup':
        return (
          <>
            <line x1="40" y1="18" x2="160" y2="18" stroke="#6B7280" strokeWidth="4" strokeLinecap="round" />
            <polyline points="74,18 82,42 100,44 118,42 126,18" fill="none" stroke="#A3E635" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="100" cy="30" r="6.5" fill="#181A1E" stroke="#E5E7EB" strokeWidth="3" />
            <line x1="100" y1="44" x2="100" y2="86" stroke="#E5E7EB" strokeWidth="4.5" strokeLinecap="round" />
          </>
        );
      case 'hollow_hold':
        return (
          <>
            <line x1="20" y1="86" x2="180" y2="86" stroke="#2F3541" strokeWidth="2" />
            <path d="M44 62 Q100 92 158 64" fill="none" stroke="#A3E635" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="58" cy="64" r="6.5" fill="#181A1E" stroke="#E5E7EB" strokeWidth="3" />
          </>
        );
      case 'l_sit':
        return (
          <>
            <line x1="20" y1="86" x2="180" y2="86" stroke="#2F3541" strokeWidth="2" />
            <circle cx="88" cy="28" r="6.5" fill="#181A1E" stroke="#E5E7EB" strokeWidth="3" />
            <polyline points="88,36 88,64 142,64" fill="none" stroke="#A3E635" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="88" y1="44" x2="88" y2="85" stroke="#E5E7EB" strokeWidth="3.5" strokeLinecap="round" />
          </>
        );
      case 'handstand':
        return (
          <>
            <line x1="140" y1="12" x2="140" y2="88" stroke="#2F3541" strokeWidth="3" />
            <line x1="20" y1="88" x2="160" y2="88" stroke="#2F3541" strokeWidth="2" />
            <line x1="122" y1="87" x2="134" y2="20" stroke="#A3E635" strokeWidth="4.5" strokeLinecap="round" />
            <circle cx="116" cy="70" r="6" fill="#181A1E" stroke="#E5E7EB" strokeWidth="3" />
          </>
        );
      case 'cardio':
        return (
          <>
            <line x1="20" y1="88" x2="180" y2="88" stroke="#2F3541" strokeWidth="2" />
            <circle cx="104" cy="22" r="7" fill="#181A1E" stroke="#E5E7EB" strokeWidth="3" />
            <line x1="102" y1="30" x2="96" y2="56" stroke="#E5E7EB" strokeWidth="4.5" strokeLinecap="round" />
            <polyline points="96,56 116,70 124,86" fill="none" stroke="#A3E635" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="96,56 80,72 68,84" fill="none" stroke="#9CA3AF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M40 42 H64 M34 52 H58" stroke="#A3E635" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
          </>
        );
      case 'mobility':
        return (
          <>
            <line x1="20" y1="86" x2="180" y2="86" stroke="#2F3541" strokeWidth="2" />
            <path d="M56 84 Q100 32 144 84" fill="none" stroke="#A3E635" strokeWidth="3" strokeDasharray="5 4" />
            <circle cx="100" cy="44" r="7" fill="#181A1E" stroke="#E5E7EB" strokeWidth="3" />
            <polyline points="72,84 100,56 128,84" fill="none" stroke="#E5E7EB" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </>
        );
      case 'calf_raise':
      default:
        return (
          <>
            <line x1="24" y1="88" x2="176" y2="88" stroke="#2F3541" strokeWidth="2" />
            <circle cx="100" cy="20" r="7" fill="#181A1E" stroke="#E5E7EB" strokeWidth="3" />
            <line x1="100" y1="28" x2="100" y2="76" stroke="#E5E7EB" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="100" y1="76" x2="108" y2="87" stroke="#A3E635" strokeWidth="4" strokeLinecap="round" />
            <path d="M124 78 L124 62 M119 67 L124 61 L129 67" stroke="#A3E635" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </>
        );
    }
  };

  return (
    <div
      className={`relative flex items-center justify-center rounded-xl bg-[#14161A] border border-[#272B33] overflow-hidden ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 200 104" className="w-full h-full max-w-[240px]">
        {renderPose()}
      </svg>
    </div>
  );
};
