import React from 'react';

interface PhaseEmblemProps {
  order: number;
  active?: boolean;
  sizeClass?: string;
}

/**
 * Bold sculpted duotone athletic emblems for the 4 Calisthenics 365 phases.
 * Shared across the landing page stone monuments and the real app's ProgramPage.
 * - Phase 1: Heavy Sculpted Dumbbell (Foundation)
 * - Phase 2: Flexed Athletic Bicep (Muscle & Strength)
 * - Phase 3: Suspended Gymnastic Rings (Athletic Dev / Skill)
 * - Phase 4: Sculpted Athletic Crown (Performance / Mastery)
 */
export const PhaseEmblem: React.FC<PhaseEmblemProps> = ({
  order,
  active = false,
  sizeClass = 'w-12 h-12',
}) => {
  const primary = active ? '#9FE823' : '#CBD5E1';
  const highlight = active ? '#D4FF94' : '#F8FAFC';
  const shadow = active ? '#365314' : '#334155';

  return (
    <div
      className={`inline-flex items-center justify-center rounded-2xl p-2.5 border transition-all duration-200 ${
        active
          ? 'bg-[#213600]/80 border-[#9FE823]/55 shadow-[0_0_24px_-4px_rgba(159,232,35,0.55)]'
          : 'bg-[#16191E]/90 border-[#262930]'
      }`}
    >
      {order === 1 && (
        <svg viewBox="0 0 48 48" className={sizeClass} fill="none" aria-hidden="true">
          {/* Outer heavy bumper plates */}
          <rect x="4" y="15" width="6" height="18" rx="2.5" fill={shadow} stroke={primary} strokeWidth="2" />
          <rect x="38" y="15" width="6" height="18" rx="2.5" fill={shadow} stroke={primary} strokeWidth="2" />
          {/* Inner heavy steel plates */}
          <rect x="10.5" y="11" width="6.5" height="26" rx="2.5" fill={primary} />
          <rect x="31" y="11" width="6.5" height="26" rx="2.5" fill={primary} />
          {/* Knurled center bar + top metallic highlight */}
          <rect x="17" y="21" width="14" height="6" rx="1.5" fill={highlight} />
          <line x1="12.5" y1="14" x2="12.5" y2="34" stroke={highlight} strokeWidth="1.4" strokeLinecap="round" opacity="0.65" />
          <line x1="33" y1="14" x2="33" y2="34" stroke={highlight} strokeWidth="1.4" strokeLinecap="round" opacity="0.65" />
        </svg>
      )}

      {order === 2 && (
        <svg viewBox="0 0 48 48" className={sizeClass} fill="none" aria-hidden="true">
          {/* Sculpted flexed athletic arm & bicep peak */}
          <path
            d="M11 36C11 36 10.5 23.5 14.5 17C16.8 13.2 21 11.5 24 13.5C25.5 14.5 25.5 17 23.8 18.2L20.5 20.5C21.2 22.8 23.2 24 25.8 23.2C28.5 22.3 31.8 20.8 35.5 22.6C39 24.3 40.5 28.4 39.2 32.5C37.8 36.8 33.4 38.5 27.5 38.5H15.5C12.8 38.5 11 37.4 11 36Z"
            fill={shadow}
            stroke={primary}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Bicep peak contour highlight */}
          <path
            d="M25.5 26.5C28.2 24.8 32.2 24.8 34.4 27.2"
            stroke={highlight}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Wrist cuff accent */}
          <path d="M15.5 15.8L20.5 18.4" stroke={highlight} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      )}

      {order === 3 && (
        <svg viewBox="0 0 48 48" className={sizeClass} fill="none" aria-hidden="true">
          {/* Twin vertical calisthenics ring straps */}
          <path d="M15 5V21" stroke={highlight} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M33 5V18" stroke={highlight} strokeWidth="2.6" strokeLinecap="round" />
          {/* Clasp buckles */}
          <rect x="12.5" y="18.5" width="5" height="3.5" rx="1" fill={primary} />
          <rect x="30.5" y="15.5" width="5" height="3.5" rx="1" fill={primary} />
          {/* Sculpted gymnastic rings */}
          <circle cx="15" cy="30" r="8.5" fill={shadow} stroke={primary} strokeWidth="3.4" />
          <circle cx="15" cy="30" r="4.8" fill="#090A0C" />
          <circle cx="33" cy="27" r="8.5" fill={shadow} stroke={primary} strokeWidth="3.4" />
          <circle cx="33" cy="27" r="4.8" fill="#090A0C" />
          {/* Specular ring highlights */}
          <path d="M11 26.2A5.5 5.5 0 0 1 15 24.5" stroke={highlight} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M29 23.2A5.5 5.5 0 0 1 33 21.5" stroke={highlight} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )}

      {order >= 4 && (
        <svg viewBox="0 0 48 48" className={sizeClass} fill="none" aria-hidden="true">
          {/* Sculpted 3-point athletic crown */}
          <path
            d="M8 34L6 15L16.5 23L24 10L31.5 23L42 15L40 34H8Z"
            fill={shadow}
            stroke={primary}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Solid lower crown band */}
          <rect x="8" y="34" width="32" height="5" rx="2" fill={primary} />
          {/* Center diamond crest & crown tips */}
          <path d="M24 22L27 26L24 30L21 26L24 22Z" fill={highlight} />
          <circle cx="24" cy="9" r="2.2" fill={highlight} />
          <circle cx="6" cy="14" r="2" fill={primary} />
          <circle cx="42" cy="14" r="2" fill={primary} />
        </svg>
      )}
    </div>
  );
};
