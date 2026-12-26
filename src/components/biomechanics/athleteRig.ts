import type { IllustrationKey } from '../../types';

export type Vec2 = [number, number];

export type MuscleFocus =
  | 'chest_arms'
  | 'shoulders'
  | 'back_lats'
  | 'biceps'
  | 'quads_glutes'
  | 'glutes_hamstrings'
  | 'core'
  | 'calves'
  | 'cardio_stride'
  | 'spine_flow';

export type StudioProp = 'floor' | 'mat' | 'bar' | 'wall';

export interface AthletePose {
  head: Vec2;
  neck: Vec2;
  shoulderNear: Vec2;
  shoulderFar: Vec2;
  elbowNear: Vec2;
  wristNear: Vec2;
  elbowFar: Vec2;
  wristFar: Vec2;
  hipNear: Vec2;
  hipFar: Vec2;
  kneeNear: Vec2;
  ankleNear: Vec2;
  toeNear: Vec2;
  kneeFar: Vec2;
  ankleFar: Vec2;
  toeFar: Vec2;
  /** Optional curved spine midpoint for hollow_hold / mobility cat-cow */
  spineMid?: Vec2;
  /** 0..1 contraction intensity for dynamic Electric Lime active-muscle bloom */
  effort: number;
}

export interface MovementRigSpec {
  muscleFocus: MuscleFocus;
  muscleBadge: string;
  prop: StudioProp;
  /** Whether the camera view is front/rear symmetric vs side/3-4 profile */
  frontView?: boolean;
  /** Whether the movement is isometric (renders subtle core tension rings) */
  isometric?: boolean;
  /** Optional SVG path for subtle directional lime motion trajectory arc */
  motionArc?: string;
  /** Keyframe index to display as iconic still frame when reduced motion is active */
  heroFrameIndex: number;
  frames: AthletePose[];
}

/**
 * Complete 240x136 studio coordinate rigs for all 18 Calisthenics 365 movement patterns.
 * Every pose includes full articulated anatomy: sculpted head/neck, athletic torso,
 * depth-shaded far limbs, platinum near limbs, hands/shoes, and dynamic effort glow.
 */
export const ATHLETE_RIGS: Record<IllustrationKey, MovementRigSpec> = {
  pushup: {
    muscleFocus: 'chest_arms',
    muscleBadge: 'CHEST · TRICEPS',
    prop: 'mat',
    motionArc: 'M144 36 L144 58 M139 53 L144 59 L149 53',
    heroFrameIndex: 1,
    frames: [
      // Top lockout plank
      {
        head: [182, 48],
        neck: [170, 55],
        shoulderNear: [161, 61],
        shoulderFar: [156, 59],
        elbowNear: [161, 86],
        wristNear: [164, 111],
        elbowFar: [155, 84],
        wristFar: [158, 108],
        hipNear: [108, 83],
        hipFar: [104, 81],
        kneeNear: [78, 97],
        ankleNear: [52, 109],
        toeNear: [49, 113],
        kneeFar: [75, 95],
        ankleFar: [50, 107],
        toeFar: [47, 111],
        effort: 0.35,
      },
      // Bottom chest-above-floor pause
      {
        head: [188, 86],
        neck: [176, 90],
        shoulderNear: [166, 93],
        shoulderFar: [161, 91],
        elbowNear: [146, 91],
        wristNear: [164, 111],
        elbowFar: [142, 89],
        wristFar: [158, 108],
        hipNear: [108, 101],
        hipFar: [104, 99],
        kneeNear: [79, 106],
        ankleNear: [52, 110],
        toeNear: [49, 113],
        kneeFar: [76, 104],
        ankleFar: [50, 108],
        toeFar: [47, 111],
        effort: 1,
      },
      // Hold bottom pause cleanly
      {
        head: [188, 87],
        neck: [176, 91],
        shoulderNear: [166, 94],
        shoulderFar: [161, 92],
        elbowNear: [146, 91],
        wristNear: [164, 111],
        elbowFar: [142, 89],
        wristFar: [158, 108],
        hipNear: [108, 101],
        hipFar: [104, 99],
        kneeNear: [79, 106],
        ankleNear: [52, 110],
        toeNear: [49, 113],
        kneeFar: [76, 104],
        ankleFar: [50, 108],
        toeFar: [47, 111],
        effort: 0.95,
      },
      // Press back to crisp lockout
      {
        head: [182, 48],
        neck: [170, 55],
        shoulderNear: [161, 61],
        shoulderFar: [156, 59],
        elbowNear: [161, 86],
        wristNear: [164, 111],
        elbowFar: [155, 84],
        wristFar: [158, 108],
        hipNear: [108, 83],
        hipFar: [104, 81],
        kneeNear: [78, 97],
        ankleNear: [52, 109],
        toeNear: [49, 113],
        kneeFar: [75, 95],
        ankleFar: [50, 107],
        toeFar: [47, 111],
        effort: 0.4,
      },
    ],
  },

  squat: {
    muscleFocus: 'quads_glutes',
    muscleBadge: 'QUADS · GLUTES',
    prop: 'floor',
    motionArc: 'M74 48 Q66 64 74 82',
    heroFrameIndex: 1,
    frames: [
      // Tall athletic stance
      {
        head: [120, 24],
        neck: [119, 34],
        shoulderNear: [118, 42],
        shoulderFar: [114, 42],
        elbowNear: [117, 60],
        wristNear: [123, 74],
        elbowFar: [112, 60],
        wristFar: [118, 74],
        hipNear: [116, 72],
        hipFar: [112, 72],
        kneeNear: [119, 93],
        ankleNear: [116, 112],
        toeNear: [127, 113],
        kneeFar: [114, 93],
        ankleFar: [111, 111],
        toeFar: [121, 112],
        effort: 0.25,
      },
      // Parallel athletic squat depth with counterbalance arms
      {
        head: [124, 44],
        neck: [118, 53],
        shoulderNear: [113, 59],
        shoulderFar: [108, 59],
        elbowNear: [134, 62],
        wristNear: [156, 58],
        elbowFar: [129, 61],
        wristFar: [151, 57],
        hipNear: [86, 86],
        hipFar: [82, 85],
        kneeNear: [127, 87],
        ankleNear: [116, 112],
        toeNear: [127, 113],
        kneeFar: [122, 86],
        ankleFar: [111, 111],
        toeFar: [121, 112],
        effort: 1,
      },
      // Pause at depth
      {
        head: [124, 45],
        neck: [118, 54],
        shoulderNear: [113, 60],
        shoulderFar: [108, 60],
        elbowNear: [135, 62],
        wristNear: [157, 58],
        elbowFar: [130, 61],
        wristFar: [152, 57],
        hipNear: [85, 87],
        hipFar: [81, 86],
        kneeNear: [128, 87],
        ankleNear: [116, 112],
        toeNear: [127, 113],
        kneeFar: [123, 86],
        ankleFar: [111, 111],
        toeFar: [121, 112],
        effort: 0.95,
      },
      // Drive back to tall stand
      {
        head: [120, 24],
        neck: [119, 34],
        shoulderNear: [118, 42],
        shoulderFar: [114, 42],
        elbowNear: [117, 60],
        wristNear: [123, 74],
        elbowFar: [112, 60],
        wristFar: [118, 74],
        hipNear: [116, 72],
        hipFar: [112, 72],
        kneeNear: [119, 93],
        ankleNear: [116, 112],
        toeNear: [127, 113],
        kneeFar: [114, 93],
        ankleFar: [111, 111],
        toeFar: [121, 112],
        effort: 0.3,
      },
    ],
  },

  snow_angel: {
    muscleFocus: 'back_lats',
    muscleBadge: 'UPPER BACK · REAR DELTS',
    prop: 'mat',
    motionArc: 'M182 76 Q132 42 82 82',
    heroFrameIndex: 1,
    frames: [
      // Prone overhead reach
      {
        head: [176, 94],
        neck: [165, 97],
        shoulderNear: [154, 99],
        shoulderFar: [150, 96],
        elbowNear: [176, 86],
        wristNear: [198, 78],
        elbowFar: [172, 82],
        wristFar: [193, 74],
        hipNear: [108, 105],
        hipFar: [104, 103],
        kneeNear: [78, 108],
        ankleNear: [50, 110],
        toeNear: [44, 113],
        kneeFar: [75, 106],
        ankleFar: [48, 108],
        toeFar: [42, 111],
        effort: 0.45,
      },
      // Wide mid-arc sweep
      {
        head: [177, 90],
        neck: [166, 94],
        shoulderNear: [154, 97],
        shoulderFar: [150, 94],
        elbowNear: [142, 74],
        wristNear: [128, 56],
        elbowFar: [138, 70],
        wristFar: [124, 52],
        hipNear: [108, 105],
        hipFar: [104, 103],
        kneeNear: [78, 108],
        ankleNear: [50, 110],
        toeNear: [44, 113],
        kneeFar: [75, 106],
        ankleFar: [48, 108],
        toeFar: [42, 111],
        effort: 0.85,
      },
      // Rear squeeze beside hips
      {
        head: [177, 89],
        neck: [166, 93],
        shoulderNear: [154, 96],
        shoulderFar: [150, 93],
        elbowNear: [126, 86],
        wristNear: [94, 88],
        elbowFar: [122, 82],
        wristFar: [90, 84],
        hipNear: [108, 105],
        hipFar: [104, 103],
        kneeNear: [78, 108],
        ankleNear: [50, 110],
        toeNear: [44, 113],
        kneeFar: [75, 106],
        ankleFar: [48, 108],
        toeFar: [42, 111],
        effort: 1,
      },
      // Return arc
      {
        head: [177, 90],
        neck: [166, 94],
        shoulderNear: [154, 97],
        shoulderFar: [150, 94],
        elbowNear: [142, 74],
        wristNear: [128, 56],
        elbowFar: [138, 70],
        wristFar: [124, 52],
        hipNear: [108, 105],
        hipFar: [104, 103],
        kneeNear: [78, 108],
        ankleNear: [50, 110],
        toeNear: [44, 113],
        kneeFar: [75, 106],
        ankleFar: [48, 108],
        toeFar: [42, 111],
        effort: 0.7,
      },
    ],
  },

  glute_bridge: {
    muscleFocus: 'glutes_hamstrings',
    muscleBadge: 'GLUTES · HAMSTRINGS',
    prop: 'mat',
    motionArc: 'M122 92 L122 60 M117 65 L122 59 L127 65',
    heroFrameIndex: 1,
    frames: [
      // Rested supine start
      {
        head: [54, 100],
        neck: [65, 105],
        shoulderNear: [74, 107],
        shoulderFar: [72, 105],
        elbowNear: [98, 109],
        wristNear: [126, 111],
        elbowFar: [96, 107],
        wristFar: [124, 109],
        hipNear: [122, 107],
        hipFar: [119, 105],
        kneeNear: [154, 76],
        ankleNear: [166, 111],
        toeNear: [177, 112],
        kneeFar: [150, 75],
        ankleFar: [162, 110],
        toeFar: [173, 111],
        effort: 0.25,
      },
      // Peak glute lockout bridge
      {
        head: [54, 100],
        neck: [65, 105],
        shoulderNear: [74, 107],
        shoulderFar: [72, 105],
        elbowNear: [99, 109],
        wristNear: [127, 111],
        elbowFar: [97, 107],
        wristFar: [125, 109],
        hipNear: [119, 75],
        hipFar: [116, 74],
        kneeNear: [156, 70],
        ankleNear: [166, 111],
        toeNear: [177, 112],
        kneeFar: [152, 69],
        ankleFar: [162, 110],
        toeFar: [173, 111],
        effort: 1,
      },
      // Hold 1s glute squeeze
      {
        head: [54, 100],
        neck: [65, 105],
        shoulderNear: [74, 107],
        shoulderFar: [72, 105],
        elbowNear: [99, 109],
        wristNear: [127, 111],
        elbowFar: [97, 107],
        wristFar: [125, 109],
        hipNear: [119, 74],
        hipFar: [116, 73],
        kneeNear: [156, 69],
        ankleNear: [166, 111],
        toeNear: [177, 112],
        kneeFar: [152, 68],
        ankleFar: [162, 110],
        toeFar: [173, 111],
        effort: 0.95,
      },
      // Controlled lower
      {
        head: [54, 100],
        neck: [65, 105],
        shoulderNear: [74, 107],
        shoulderFar: [72, 105],
        elbowNear: [98, 109],
        wristNear: [126, 111],
        elbowFar: [96, 107],
        wristFar: [124, 109],
        hipNear: [122, 107],
        hipFar: [119, 105],
        kneeNear: [154, 76],
        ankleNear: [166, 111],
        toeNear: [177, 112],
        kneeFar: [150, 75],
        ankleFar: [162, 110],
        toeFar: [173, 111],
        effort: 0.3,
      },
    ],
  },

  dead_bug: {
    muscleFocus: 'core',
    muscleBadge: 'DEEP CORE · ANTI-EXTENSION',
    prop: 'mat',
    heroFrameIndex: 1,
    frames: [
      // Tabletop brace
      {
        head: [68, 100],
        neck: [78, 104],
        shoulderNear: [86, 106],
        shoulderFar: [84, 104],
        elbowNear: [86, 84],
        wristNear: [86, 62],
        elbowFar: [84, 82],
        wristFar: [84, 60],
        hipNear: [130, 106],
        hipFar: [128, 104],
        kneeNear: [132, 76],
        ankleNear: [158, 76],
        toeNear: [160, 68],
        kneeFar: [128, 74],
        ankleFar: [154, 74],
        toeFar: [156, 66],
        effort: 0.45,
      },
      // Extend near arm overhead + far leg long
      {
        head: [68, 100],
        neck: [78, 104],
        shoulderNear: [86, 106],
        shoulderFar: [84, 104],
        elbowNear: [66, 98],
        wristNear: [44, 92],
        elbowFar: [84, 82],
        wristFar: [84, 60],
        hipNear: [130, 106],
        hipFar: [128, 104],
        kneeNear: [132, 76],
        ankleNear: [158, 76],
        toeNear: [160, 68],
        kneeFar: [158, 99],
        ankleFar: [188, 95],
        toeFar: [193, 88],
        effort: 1,
      },
      // Return tabletop
      {
        head: [68, 100],
        neck: [78, 104],
        shoulderNear: [86, 106],
        shoulderFar: [84, 104],
        elbowNear: [86, 84],
        wristNear: [86, 62],
        elbowFar: [84, 82],
        wristFar: [84, 60],
        hipNear: [130, 106],
        hipFar: [128, 104],
        kneeNear: [132, 76],
        ankleNear: [158, 76],
        toeNear: [160, 68],
        kneeFar: [128, 74],
        ankleFar: [154, 74],
        toeFar: [156, 66],
        effort: 0.5,
      },
      // Switch: extend far arm overhead + near leg long
      {
        head: [68, 100],
        neck: [78, 104],
        shoulderNear: [86, 106],
        shoulderFar: [84, 104],
        elbowNear: [86, 84],
        wristNear: [86, 62],
        elbowFar: [64, 96],
        wristFar: [42, 90],
        hipNear: [130, 106],
        hipFar: [128, 104],
        kneeNear: [160, 99],
        ankleNear: [190, 96],
        toeNear: [195, 89],
        kneeFar: [128, 74],
        ankleFar: [154, 74],
        toeFar: [156, 66],
        effort: 1,
      },
    ],
  },

  pike_pushup: {
    muscleFocus: 'shoulders',
    muscleBadge: 'DELTOIDS · TRICEPS',
    prop: 'mat',
    motionArc: 'M158 58 L174 86',
    heroFrameIndex: 1,
    frames: [
      // High inverted-V pike lockout
      {
        head: [148, 74],
        neck: [142, 65],
        shoulderNear: [140, 62],
        shoulderFar: [136, 60],
        elbowNear: [148, 86],
        wristNear: [156, 111],
        elbowFar: [143, 84],
        wristFar: [151, 109],
        hipNear: [104, 34],
        hipFar: [100, 33],
        kneeNear: [80, 72],
        ankleNear: [58, 110],
        toeNear: [55, 113],
        kneeFar: [76, 70],
        ankleFar: [54, 108],
        toeFar: [51, 111],
        effort: 0.35,
      },
      // Lower crown forward of hands
      {
        head: [176, 98],
        neck: [164, 91],
        shoulderNear: [158, 86],
        shoulderFar: [153, 84],
        elbowNear: [143, 94],
        wristNear: [156, 111],
        elbowFar: [139, 92],
        wristFar: [151, 109],
        hipNear: [110, 48],
        hipFar: [106, 47],
        kneeNear: [83, 80],
        ankleNear: [58, 110],
        toeNear: [55, 113],
        kneeFar: [79, 78],
        ankleFar: [54, 108],
        toeFar: [51, 111],
        effort: 1,
      },
      // Bottom control pause
      {
        head: [176, 99],
        neck: [164, 92],
        shoulderNear: [158, 87],
        shoulderFar: [153, 85],
        elbowNear: [143, 94],
        wristNear: [156, 111],
        elbowFar: [139, 92],
        wristFar: [151, 109],
        hipNear: [110, 49],
        hipFar: [106, 48],
        kneeNear: [83, 80],
        ankleNear: [58, 110],
        toeNear: [55, 113],
        kneeFar: [79, 78],
        ankleFar: [54, 108],
        toeFar: [51, 111],
        effort: 0.95,
      },
      // Press vertically back
      {
        head: [148, 74],
        neck: [142, 65],
        shoulderNear: [140, 62],
        shoulderFar: [136, 60],
        elbowNear: [148, 86],
        wristNear: [156, 111],
        elbowFar: [143, 84],
        wristFar: [151, 109],
        hipNear: [104, 34],
        hipFar: [100, 33],
        kneeNear: [80, 72],
        ankleNear: [58, 110],
        toeNear: [55, 113],
        kneeFar: [76, 70],
        ankleFar: [54, 108],
        toeFar: [51, 111],
        effort: 0.4,
      },
    ],
  },

  lunge: {
    muscleFocus: 'quads_glutes',
    muscleBadge: 'QUADS · GLUTES · BALANCE',
    prop: 'floor',
    heroFrameIndex: 1,
    frames: [
      // Tall starting stance
      {
        head: [122, 24],
        neck: [122, 34],
        shoulderNear: [121, 42],
        shoulderFar: [117, 42],
        elbowNear: [120, 60],
        wristNear: [126, 73],
        elbowFar: [115, 60],
        wristFar: [121, 73],
        hipNear: [120, 71],
        hipFar: [116, 71],
        kneeNear: [124, 92],
        ankleNear: [124, 112],
        toeNear: [134, 113],
        kneeFar: [115, 92],
        ankleFar: [112, 111],
        toeFar: [122, 112],
        effort: 0.25,
      },
      // Deep 90/90 reverse lunge
      {
        head: [118, 42],
        neck: [117, 52],
        shoulderNear: [116, 59],
        shoulderFar: [112, 59],
        elbowNear: [118, 76],
        wristNear: [136, 72],
        elbowFar: [114, 75],
        wristFar: [131, 71],
        hipNear: [114, 86],
        hipFar: [110, 86],
        kneeNear: [144, 86],
        ankleNear: [144, 112],
        toeNear: [155, 113],
        kneeFar: [95, 107],
        ankleFar: [70, 109],
        toeFar: [66, 113],
        effort: 1,
      },
      // Balance pause
      {
        head: [118, 43],
        neck: [117, 53],
        shoulderNear: [116, 60],
        shoulderFar: [112, 60],
        elbowNear: [118, 77],
        wristNear: [136, 73],
        elbowFar: [114, 76],
        wristFar: [131, 72],
        hipNear: [114, 87],
        hipFar: [110, 87],
        kneeNear: [144, 86],
        ankleNear: [144, 112],
        toeNear: [155, 113],
        kneeFar: [95, 108],
        ankleFar: [70, 109],
        toeFar: [66, 113],
        effort: 0.95,
      },
      // Drive through front heel to stand
      {
        head: [122, 24],
        neck: [122, 34],
        shoulderNear: [121, 42],
        shoulderFar: [117, 42],
        elbowNear: [120, 60],
        wristNear: [126, 73],
        elbowFar: [115, 60],
        wristFar: [121, 73],
        hipNear: [120, 71],
        hipFar: [116, 71],
        kneeNear: [124, 92],
        ankleNear: [124, 112],
        toeNear: [134, 113],
        kneeFar: [115, 92],
        ankleFar: [112, 111],
        toeFar: [122, 112],
        effort: 0.3,
      },
    ],
  },

  bicep_curl: {
    muscleFocus: 'biceps',
    muscleBadge: 'BICEPS · BRACHIALIS',
    prop: 'floor',
    motionArc: 'M148 80 Q158 64 146 50',
    heroFrameIndex: 1,
    frames: [
      // Bottom self-resisted curl extension
      {
        head: [114, 24],
        neck: [114, 34],
        shoulderNear: [113, 42],
        shoulderFar: [108, 42],
        elbowNear: [116, 65],
        wristNear: [142, 78],
        elbowFar: [126, 62],
        wristFar: [143, 76],
        hipNear: [114, 74],
        hipFar: [109, 74],
        kneeNear: [116, 94],
        ankleNear: [115, 112],
        toeNear: [126, 113],
        kneeFar: [110, 94],
        ankleFar: [108, 111],
        toeFar: [118, 112],
        effort: 0.3,
      },
      // Peak bicep squeeze
      {
        head: [114, 24],
        neck: [114, 34],
        shoulderNear: [113, 42],
        shoulderFar: [108, 42],
        elbowNear: [117, 65],
        wristNear: [138, 47],
        elbowFar: [129, 54],
        wristFar: [140, 46],
        hipNear: [114, 74],
        hipFar: [109, 74],
        kneeNear: [116, 94],
        ankleNear: [115, 112],
        toeNear: [126, 113],
        kneeFar: [110, 94],
        ankleFar: [108, 111],
        toeFar: [118, 112],
        effort: 1,
      },
      // Isometric peak hold
      {
        head: [114, 24],
        neck: [114, 34],
        shoulderNear: [113, 42],
        shoulderFar: [108, 42],
        elbowNear: [117, 65],
        wristNear: [137, 46],
        elbowFar: [129, 53],
        wristFar: [139, 45],
        hipNear: [114, 74],
        hipFar: [109, 74],
        kneeNear: [116, 94],
        ankleNear: [115, 112],
        toeNear: [126, 113],
        kneeFar: [110, 94],
        ankleFar: [108, 111],
        toeFar: [118, 112],
        effort: 0.95,
      },
      // Slow eccentric lower
      {
        head: [114, 24],
        neck: [114, 34],
        shoulderNear: [113, 42],
        shoulderFar: [108, 42],
        elbowNear: [116, 65],
        wristNear: [142, 78],
        elbowFar: [126, 62],
        wristFar: [143, 76],
        hipNear: [114, 74],
        hipFar: [109, 74],
        kneeNear: [116, 94],
        ankleNear: [115, 112],
        toeNear: [126, 113],
        kneeFar: [110, 94],
        ankleFar: [108, 111],
        toeFar: [118, 112],
        effort: 0.35,
      },
    ],
  },

  hip_hinge: {
    muscleFocus: 'glutes_hamstrings',
    muscleBadge: 'HAMSTRINGS · GLUTES',
    prop: 'floor',
    motionArc: 'M144 34 Q166 44 170 62',
    heroFrameIndex: 1,
    frames: [
      // Upright single-leg balance
      {
        head: [120, 24],
        neck: [120, 34],
        shoulderNear: [119, 42],
        shoulderFar: [115, 42],
        elbowNear: [119, 60],
        wristNear: [121, 76],
        elbowFar: [114, 60],
        wristFar: [116, 76],
        hipNear: [118, 71],
        hipFar: [114, 71],
        kneeNear: [120, 92],
        ankleNear: [118, 112],
        toeNear: [129, 113],
        kneeFar: [111, 91],
        ankleFar: [104, 107],
        toeFar: [110, 111],
        effort: 0.25,
      },
      // Full horizontal T-balance hinge
      {
        head: [177, 63],
        neck: [165, 64],
        shoulderNear: [155, 66],
        shoulderFar: [152, 64],
        elbowNear: [154, 84],
        wristNear: [154, 100],
        elbowFar: [150, 82],
        wristFar: [150, 98],
        hipNear: [118, 69],
        hipFar: [115, 68],
        kneeNear: [122, 91],
        ankleNear: [118, 112],
        toeNear: [129, 113],
        kneeFar: [86, 67],
        ankleFar: [56, 65],
        toeFar: [50, 71],
        effort: 1,
      },
      // Hold hamstring tension
      {
        head: [178, 64],
        neck: [166, 65],
        shoulderNear: [156, 67],
        shoulderFar: [153, 65],
        elbowNear: [154, 85],
        wristNear: [154, 101],
        elbowFar: [150, 83],
        wristFar: [150, 99],
        hipNear: [118, 69],
        hipFar: [115, 68],
        kneeNear: [122, 91],
        ankleNear: [118, 112],
        toeNear: [129, 113],
        kneeFar: [86, 67],
        ankleFar: [56, 65],
        toeFar: [50, 71],
        effort: 0.95,
      },
      // Drive hips tall
      {
        head: [120, 24],
        neck: [120, 34],
        shoulderNear: [119, 42],
        shoulderFar: [115, 42],
        elbowNear: [119, 60],
        wristNear: [121, 76],
        elbowFar: [114, 60],
        wristFar: [116, 76],
        hipNear: [118, 71],
        hipFar: [114, 71],
        kneeNear: [120, 92],
        ankleNear: [118, 112],
        toeNear: [129, 113],
        kneeFar: [111, 91],
        ankleFar: [104, 107],
        toeFar: [110, 111],
        effort: 0.3,
      },
    ],
  },

  side_plank: {
    muscleFocus: 'core',
    muscleBadge: 'OBLIQUES · LATERAL CORE',
    prop: 'mat',
    isometric: true,
    heroFrameIndex: 0,
    frames: [
      {
        head: [174, 52],
        neck: [163, 58],
        shoulderNear: [153, 62],
        shoulderFar: [154, 72],
        elbowNear: [153, 42],
        wristNear: [153, 24],
        elbowFar: [154, 109],
        wristFar: [178, 111],
        hipNear: [112, 81],
        hipFar: [113, 88],
        kneeNear: [84, 96],
        ankleNear: [56, 108],
        toeNear: [53, 102],
        kneeFar: [84, 99],
        ankleFar: [56, 111],
        toeFar: [53, 106],
        effort: 0.85,
      },
      // Subtle isometric steady-breath brace lift
      {
        head: [174, 50],
        neck: [163, 56],
        shoulderNear: [153, 60],
        shoulderFar: [154, 70],
        elbowNear: [153, 40],
        wristNear: [153, 22],
        elbowFar: [154, 109],
        wristFar: [178, 111],
        hipNear: [112, 79],
        hipFar: [113, 86],
        kneeNear: [84, 95],
        ankleNear: [56, 108],
        toeNear: [53, 102],
        kneeFar: [84, 98],
        ankleFar: [56, 111],
        toeFar: [53, 106],
        effort: 1,
      },
    ],
  },

  ytw_raise: {
    muscleFocus: 'back_lats',
    muscleBadge: 'SCAPULAR · REAR DELTS',
    prop: 'floor',
    frontView: true,
    heroFrameIndex: 0,
    frames: [
      // Y Overhead Lift
      {
        head: [120, 24],
        neck: [120, 34],
        shoulderNear: [137, 42],
        shoulderFar: [103, 42],
        elbowNear: [154, 30],
        wristNear: [172, 18],
        elbowFar: [86, 30],
        wristFar: [68, 18],
        hipNear: [131, 75],
        hipFar: [109, 75],
        kneeNear: [133, 94],
        ankleNear: [135, 112],
        toeNear: [142, 113],
        kneeFar: [107, 94],
        ankleFar: [105, 112],
        toeFar: [98, 113],
        effort: 0.9,
      },
      // T Lateral Squeeze
      {
        head: [120, 24],
        neck: [120, 34],
        shoulderNear: [137, 42],
        shoulderFar: [103, 42],
        elbowNear: [160, 44],
        wristNear: [184, 44],
        elbowFar: [80, 44],
        wristFar: [56, 44],
        hipNear: [131, 75],
        hipFar: [109, 75],
        kneeNear: [133, 94],
        ankleNear: [135, 112],
        toeNear: [142, 113],
        kneeFar: [107, 94],
        ankleFar: [105, 112],
        toeFar: [98, 113],
        effort: 1,
      },
      // W External Rotation Squeeze
      {
        head: [120, 24],
        neck: [120, 34],
        shoulderNear: [137, 42],
        shoulderFar: [103, 42],
        elbowNear: [155, 58],
        wristNear: [171, 37],
        elbowFar: [85, 58],
        wristFar: [69, 37],
        hipNear: [131, 75],
        hipFar: [109, 75],
        kneeNear: [133, 94],
        ankleNear: [135, 112],
        toeNear: [142, 113],
        kneeFar: [107, 94],
        ankleFar: [105, 112],
        toeFar: [98, 113],
        effort: 0.95,
      },
      // Return to Y
      {
        head: [120, 24],
        neck: [120, 34],
        shoulderNear: [137, 42],
        shoulderFar: [103, 42],
        elbowNear: [154, 30],
        wristNear: [172, 18],
        elbowFar: [86, 30],
        wristFar: [68, 18],
        hipNear: [131, 75],
        hipFar: [109, 75],
        kneeNear: [133, 94],
        ankleNear: [135, 112],
        toeNear: [142, 113],
        kneeFar: [107, 94],
        ankleFar: [105, 112],
        toeFar: [98, 113],
        effort: 0.85,
      },
    ],
  },

  pullup: {
    muscleFocus: 'back_lats',
    muscleBadge: 'LATS · BICEPS · UPPER BACK',
    prop: 'bar',
    frontView: true,
    heroFrameIndex: 1,
    frames: [
      // Active dead hang gripping bar at y=22
      {
        head: [120, 52],
        neck: [120, 61],
        shoulderNear: [137, 65],
        shoulderFar: [103, 65],
        elbowNear: [147, 44],
        wristNear: [154, 22],
        elbowFar: [93, 44],
        wristFar: [86, 22],
        hipNear: [129, 96],
        hipFar: [111, 96],
        kneeNear: [127, 114],
        ankleNear: [118, 126],
        toeNear: [122, 129],
        kneeFar: [113, 114],
        ankleFar: [122, 126],
        toeFar: [118, 129],
        effort: 0.35,
      },
      // Chin cleanly over bar
      {
        head: [120, 17],
        neck: [120, 26],
        shoulderNear: [139, 32],
        shoulderFar: [101, 32],
        elbowNear: [159, 48],
        wristNear: [154, 22],
        elbowFar: [81, 48],
        wristFar: [86, 22],
        hipNear: [129, 66],
        hipFar: [111, 66],
        kneeNear: [128, 86],
        ankleNear: [118, 102],
        toeNear: [122, 105],
        kneeFar: [112, 86],
        ankleFar: [122, 102],
        toeFar: [118, 105],
        effort: 1,
      },
      // Top hold pause
      {
        head: [120, 16],
        neck: [120, 25],
        shoulderNear: [139, 31],
        shoulderFar: [101, 31],
        elbowNear: [159, 48],
        wristNear: [154, 22],
        elbowFar: [81, 48],
        wristFar: [86, 22],
        hipNear: [129, 65],
        hipFar: [111, 65],
        kneeNear: [128, 85],
        ankleNear: [118, 101],
        toeNear: [122, 104],
        kneeFar: [112, 85],
        ankleFar: [122, 101],
        toeFar: [118, 104],
        effort: 0.95,
      },
      // Controlled eccentric
      {
        head: [120, 52],
        neck: [120, 61],
        shoulderNear: [137, 65],
        shoulderFar: [103, 65],
        elbowNear: [147, 44],
        wristNear: [154, 22],
        elbowFar: [93, 44],
        wristFar: [86, 22],
        hipNear: [129, 96],
        hipFar: [111, 96],
        kneeNear: [127, 114],
        ankleNear: [118, 126],
        toeNear: [122, 129],
        kneeFar: [113, 114],
        ankleFar: [122, 126],
        toeFar: [118, 129],
        effort: 0.4,
      },
    ],
  },

  hollow_hold: {
    muscleFocus: 'core',
    muscleBadge: 'ABS · HIP FLEXORS',
    prop: 'mat',
    isometric: true,
    heroFrameIndex: 0,
    frames: [
      {
        head: [76, 86],
        neck: [86, 93],
        shoulderNear: [95, 98],
        shoulderFar: [93, 96],
        elbowNear: [70, 82],
        wristNear: [44, 68],
        elbowFar: [68, 79],
        wristFar: [42, 65],
        hipNear: [134, 107],
        hipFar: [132, 105],
        kneeNear: [164, 96],
        ankleNear: [194, 83],
        toeNear: [202, 79],
        kneeFar: [162, 94],
        ankleFar: [192, 81],
        toeFar: [200, 77],
        spineMid: [115, 107],
        effort: 0.9,
      },
      // Subtle hollow tension rock
      {
        head: [74, 83],
        neck: [84, 91],
        shoulderNear: [94, 96],
        shoulderFar: [92, 94],
        elbowNear: [68, 79],
        wristNear: [42, 65],
        elbowFar: [66, 76],
        wristFar: [40, 62],
        hipNear: [134, 107],
        hipFar: [132, 105],
        kneeNear: [164, 98],
        ankleNear: [195, 87],
        toeNear: [203, 83],
        kneeFar: [162, 96],
        ankleFar: [193, 85],
        toeFar: [201, 81],
        spineMid: [115, 108],
        effort: 1,
      },
    ],
  },

  l_sit: {
    muscleFocus: 'core',
    muscleBadge: 'CORE · TRICEPS · HIP FLEXORS',
    prop: 'mat',
    isometric: true,
    heroFrameIndex: 0,
    frames: [
      {
        head: [96, 36],
        neck: [96, 46],
        shoulderNear: [98, 54],
        shoulderFar: [93, 54],
        elbowNear: [101, 83],
        wristNear: [102, 111],
        elbowFar: [95, 83],
        wristFar: [96, 109],
        hipNear: [98, 88],
        hipFar: [94, 88],
        kneeNear: [136, 89],
        ankleNear: [172, 87],
        toeNear: [179, 81],
        kneeFar: [132, 87],
        ankleFar: [168, 85],
        toeFar: [175, 79],
        effort: 0.9,
      },
      // Subtle isometric shoulder depression lift
      {
        head: [96, 33],
        neck: [96, 43],
        shoulderNear: [98, 51],
        shoulderFar: [93, 51],
        elbowNear: [101, 81],
        wristNear: [102, 111],
        elbowFar: [95, 81],
        wristFar: [96, 109],
        hipNear: [98, 85],
        hipFar: [94, 85],
        kneeNear: [136, 86],
        ankleNear: [172, 84],
        toeNear: [179, 78],
        kneeFar: [132, 84],
        ankleFar: [168, 82],
        toeFar: [175, 76],
        effort: 1,
      },
    ],
  },

  handstand: {
    muscleFocus: 'shoulders',
    muscleBadge: 'SHOULDERS · CORE BALANCE',
    prop: 'wall',
    isometric: true,
    heroFrameIndex: 0,
    frames: [
      {
        head: [122, 90],
        neck: [129, 84],
        shoulderNear: [133, 81],
        shoulderFar: [129, 81],
        elbowNear: [132, 96],
        wristNear: [131, 112],
        elbowFar: [128, 96],
        wristFar: [127, 111],
        hipNear: [141, 52],
        hipFar: [137, 52],
        kneeNear: [148, 34],
        ankleNear: [154, 17],
        toeNear: [158, 12],
        kneeFar: [144, 34],
        ankleFar: [150, 17],
        toeFar: [154, 12],
        effort: 0.85,
      },
      // Controlled balance micro-stack
      {
        head: [123, 89],
        neck: [130, 83],
        shoulderNear: [134, 80],
        shoulderFar: [130, 80],
        elbowNear: [132, 96],
        wristNear: [131, 112],
        elbowFar: [128, 96],
        wristFar: [127, 111],
        hipNear: [143, 51],
        hipFar: [139, 51],
        kneeNear: [150, 33],
        ankleNear: [156, 17],
        toeNear: [160, 12],
        kneeFar: [146, 33],
        ankleFar: [152, 17],
        toeFar: [156, 12],
        effort: 1,
      },
    ],
  },

  cardio: {
    muscleFocus: 'cardio_stride',
    muscleBadge: 'AEROBIC BASE · FULL STRIDE',
    prop: 'floor',
    motionArc: 'M56 58 L82 58 M62 72 L86 72',
    heroFrameIndex: 0,
    frames: [
      // Stride A: Near leg forward heel-strike, Far leg driving back, Far arm forward, Near arm back
      {
        head: [127, 25],
        neck: [123, 35],
        shoulderNear: [121, 42],
        shoulderFar: [117, 42],
        elbowNear: [106, 59],
        wristNear: [116, 72],
        elbowFar: [131, 59],
        wristFar: [148, 53],
        hipNear: [116, 72],
        hipFar: [112, 72],
        kneeNear: [132, 92],
        ankleNear: [144, 110],
        toeNear: [154, 111],
        kneeFar: [101, 92],
        ankleFar: [86, 108],
        toeFar: [80, 113],
        effort: 0.95,
      },
      // Mid-stance pass 1 (slight vertical lift)
      {
        head: [126, 23],
        neck: [122, 33],
        shoulderNear: [120, 40],
        shoulderFar: [116, 40],
        elbowNear: [119, 59],
        wristNear: [133, 64],
        elbowFar: [116, 59],
        wristFar: [129, 65],
        hipNear: [116, 70],
        hipFar: [112, 70],
        kneeNear: [121, 91],
        ankleNear: [118, 112],
        toeNear: [128, 113],
        kneeFar: [114, 90],
        ankleFar: [107, 108],
        toeFar: [115, 112],
        effort: 0.55,
      },
      // Stride B: Far leg forward, Near leg driving back, Near arm pumping forward, Far arm back
      {
        head: [127, 25],
        neck: [123, 35],
        shoulderNear: [121, 42],
        shoulderFar: [117, 42],
        elbowNear: [134, 60],
        wristNear: [150, 53],
        elbowFar: [103, 59],
        wristFar: [112, 72],
        hipNear: [116, 72],
        hipFar: [112, 72],
        kneeNear: [103, 92],
        ankleNear: [88, 108],
        toeNear: [82, 113],
        kneeFar: [130, 92],
        ankleFar: [142, 110],
        toeFar: [152, 111],
        effort: 0.95,
      },
      // Mid-stance pass 2
      {
        head: [126, 23],
        neck: [122, 33],
        shoulderNear: [120, 40],
        shoulderFar: [116, 40],
        elbowNear: [118, 59],
        wristNear: [131, 64],
        elbowFar: [117, 59],
        wristFar: [130, 65],
        hipNear: [116, 70],
        hipFar: [112, 70],
        kneeNear: [115, 90],
        ankleNear: [108, 108],
        toeNear: [116, 112],
        kneeFar: [120, 91],
        ankleFar: [117, 112],
        toeFar: [127, 113],
        effort: 0.55,
      },
    ],
  },

  mobility: {
    muscleFocus: 'spine_flow',
    muscleBadge: 'THORACIC · SPINE FLOW',
    prop: 'mat',
    heroFrameIndex: 0,
    frames: [
      // Cat: domed thoracic arch
      {
        head: [164, 83],
        neck: [154, 74],
        shoulderNear: [146, 68],
        shoulderFar: [142, 66],
        elbowNear: [149, 90],
        wristNear: [152, 111],
        elbowFar: [145, 88],
        wristFar: [148, 109],
        hipNear: [90, 74],
        hipFar: [86, 72],
        kneeNear: [86, 110],
        ankleNear: [58, 110],
        toeNear: [52, 112],
        kneeFar: [82, 108],
        ankleFar: [55, 108],
        toeFar: [49, 110],
        spineMid: [118, 54],
        effort: 0.9,
      },
      // Cow: lifted chest & open lumbar curve
      {
        head: [174, 62],
        neck: [161, 69],
        shoulderNear: [150, 75],
        shoulderFar: [146, 73],
        elbowNear: [151, 93],
        wristNear: [152, 111],
        elbowFar: [147, 91],
        wristFar: [148, 109],
        hipNear: [88, 72],
        hipFar: [84, 70],
        kneeNear: [86, 110],
        ankleNear: [58, 110],
        toeNear: [52, 112],
        kneeFar: [82, 108],
        ankleFar: [55, 108],
        toeFar: [49, 110],
        spineMid: [118, 86],
        effort: 0.95,
      },
    ],
  },

  calf_raise: {
    muscleFocus: 'calves',
    muscleBadge: 'CALVES · ANKLE POWER',
    prop: 'floor',
    motionArc: 'M146 98 L146 74 M141 79 L146 73 L151 79',
    heroFrameIndex: 1,
    frames: [
      // Heels grounded
      {
        head: [118, 28],
        neck: [118, 38],
        shoulderNear: [117, 46],
        shoulderFar: [113, 46],
        elbowNear: [114, 63],
        wristNear: [120, 76],
        elbowFar: [110, 63],
        wristFar: [116, 76],
        hipNear: [116, 75],
        hipFar: [112, 75],
        kneeNear: [118, 95],
        ankleNear: [116, 112],
        toeNear: [128, 113],
        kneeFar: [114, 95],
        ankleFar: [112, 111],
        toeFar: [123, 112],
        effort: 0.25,
      },
      // Peak rise onto balls of feet
      {
        head: [118, 16],
        neck: [118, 26],
        shoulderNear: [117, 34],
        shoulderFar: [113, 34],
        elbowNear: [114, 51],
        wristNear: [120, 64],
        elbowFar: [110, 51],
        wristFar: [116, 64],
        hipNear: [116, 63],
        hipFar: [112, 63],
        kneeNear: [118, 83],
        ankleNear: [117, 101],
        toeNear: [128, 113],
        kneeFar: [114, 83],
        ankleFar: [113, 100],
        toeFar: [123, 112],
        effort: 1,
      },
      // Hold peak contraction
      {
        head: [118, 16],
        neck: [118, 26],
        shoulderNear: [117, 34],
        shoulderFar: [113, 34],
        elbowNear: [114, 51],
        wristNear: [120, 64],
        elbowFar: [110, 51],
        wristFar: [116, 64],
        hipNear: [116, 63],
        hipFar: [112, 63],
        kneeNear: [118, 83],
        ankleNear: [117, 101],
        toeNear: [128, 113],
        kneeFar: [114, 83],
        ankleFar: [113, 100],
        toeFar: [123, 112],
        effort: 0.95,
      },
      // Slow eccentric lower
      {
        head: [118, 28],
        neck: [118, 38],
        shoulderNear: [117, 46],
        shoulderFar: [113, 46],
        elbowNear: [114, 63],
        wristNear: [120, 76],
        elbowFar: [110, 63],
        wristFar: [116, 76],
        hipNear: [116, 75],
        hipFar: [112, 75],
        kneeNear: [118, 95],
        ankleNear: [116, 112],
        toeNear: [128, 113],
        kneeFar: [114, 95],
        ankleFar: [112, 111],
        toeFar: [123, 112],
        effort: 0.3,
      },
    ],
  },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec(a: Vec2, b: Vec2, t: number): Vec2 {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
}

/** Smooth cosine-eased interpolation between looping keyframes */
export function sampleAthletePose(frames: AthletePose[], progress01: number): AthletePose {
  const n = frames.length;
  if (n === 1) return frames[0];
  const wrapped = ((progress01 % 1) + 1) % 1;
  const scaled = wrapped * n;
  const i0 = Math.floor(scaled) % n;
  const i1 = (i0 + 1) % n;
  const rawT = scaled - Math.floor(scaled);
  // Smooth easeInOutSine for natural biomechanical acceleration/deceleration
  const t = 0.5 - 0.5 * Math.cos(Math.PI * rawT);

  const f0 = frames[i0];
  const f1 = frames[i1];

  return {
    head: lerpVec(f0.head, f1.head, t),
    neck: lerpVec(f0.neck, f1.neck, t),
    shoulderNear: lerpVec(f0.shoulderNear, f1.shoulderNear, t),
    shoulderFar: lerpVec(f0.shoulderFar, f1.shoulderFar, t),
    elbowNear: lerpVec(f0.elbowNear, f1.elbowNear, t),
    wristNear: lerpVec(f0.wristNear, f1.wristNear, t),
    elbowFar: lerpVec(f0.elbowFar, f1.elbowFar, t),
    wristFar: lerpVec(f0.wristFar, f1.wristFar, t),
    hipNear: lerpVec(f0.hipNear, f1.hipNear, t),
    hipFar: lerpVec(f0.hipFar, f1.hipFar, t),
    kneeNear: lerpVec(f0.kneeNear, f1.kneeNear, t),
    ankleNear: lerpVec(f0.ankleNear, f1.ankleNear, t),
    toeNear: lerpVec(f0.toeNear, f1.toeNear, t),
    kneeFar: lerpVec(f0.kneeFar, f1.kneeFar, t),
    ankleFar: lerpVec(f0.ankleFar, f1.ankleFar, t),
    toeFar: lerpVec(f0.toeFar, f1.toeFar, t),
    spineMid:
      f0.spineMid && f1.spineMid ? lerpVec(f0.spineMid, f1.spineMid, t) : undefined,
    effort: lerp(f0.effort, f1.effort, t),
  };
}

/**
 * Builds a sculpted tapered muscular capsule SVG path between two joints.
 * Avoids flat uniform stick lines by giving proximal/distal anatomical taper.
 */
export function buildTaperedLimbPath(a: Vec2, b: Vec2, rStart: number, rEnd: number): string {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dist = Math.hypot(dx, dy);
  if (dist < 0.5) {
    return `M ${a[0] - rStart} ${a[1]} A ${rStart} ${rStart} 0 1 0 ${a[0] + rStart} ${a[1]} A ${rStart} ${rStart} 0 1 0 ${a[0] - rStart} ${a[1]} Z`;
  }
  const nx = -dy / dist;
  const ny = dx / dist;

  const p1x = a[0] + nx * rStart;
  const p1y = a[1] + ny * rStart;
  const p2x = b[0] + nx * rEnd;
  const p2y = b[1] + ny * rEnd;
  const p3x = b[0] - nx * rEnd;
  const p3y = b[1] - ny * rEnd;
  const p4x = a[0] - nx * rStart;
  const p4y = a[1] - ny * rStart;

  return [
    `M ${p1x.toFixed(1)} ${p1y.toFixed(1)}`,
    `L ${p2x.toFixed(1)} ${p2y.toFixed(1)}`,
    `A ${rEnd.toFixed(1)} ${rEnd.toFixed(1)} 0 0 1 ${p3x.toFixed(1)} ${p3y.toFixed(1)}`,
    `L ${p4x.toFixed(1)} ${p4y.toFixed(1)}`,
    `A ${rStart.toFixed(1)} ${rStart.toFixed(1)} 0 0 1 ${p1x.toFixed(1)} ${p1y.toFixed(1)}`,
    'Z',
  ].join(' ');
}

/**
 * Builds an athletic sculpted torso silhouette connecting shoulders to pelvis.
 * Supports both front-symmetric and side/3-4 profile postures cleanly.
 */
export function buildTorsoPath(pose: AthletePose, frontView = false): string {
  if (frontView) {
    const [srx, sry] = pose.shoulderNear;
    const [slx, sly] = pose.shoulderFar;
    const [hrx, hry] = pose.hipNear;
    const [hlx, hly] = pose.hipFar;
    const waistRx = lerp(srx, hrx, 0.65) - 2.2;
    const waistRy = lerp(sry, hry, 0.65);
    const waistLx = lerp(slx, hlx, 0.65) + 2.2;
    const waistLy = lerp(sly, hly, 0.65);

    return [
      `M ${(slx - 2).toFixed(1)} ${(sly - 2).toFixed(1)}`,
      `Q ${((slx + srx) / 2).toFixed(1)} ${(Math.min(sly, sry) - 4).toFixed(1)} ${(srx + 2).toFixed(1)} ${(sry - 2).toFixed(1)}`,
      `Q ${waistRx.toFixed(1)} ${waistRy.toFixed(1)} ${(hrx + 1).toFixed(1)} ${(hry + 2).toFixed(1)}`,
      `Q ${((hlx + hrx) / 2).toFixed(1)} ${(Math.max(hly, hry) + 4).toFixed(1)} ${(hlx - 1).toFixed(1)} ${(hly + 2).toFixed(1)}`,
      `Q ${waistLx.toFixed(1)} ${waistLy.toFixed(1)} ${(slx - 2).toFixed(1)} ${(sly - 2).toFixed(1)}`,
      'Z',
    ].join(' ');
  }

  // Side / 3-4 athletic torso capsule with sculpted chest fullness & hip pelvis
  const sMid: Vec2 = [
    (pose.shoulderNear[0] + pose.shoulderFar[0]) / 2,
    (pose.shoulderNear[1] + pose.shoulderFar[1]) / 2,
  ];
  const hMid: Vec2 = [
    (pose.hipNear[0] + pose.hipFar[0]) / 2,
    (pose.hipNear[1] + pose.hipFar[1]) / 2,
  ];

  if (pose.spineMid) {
    const [mx, my] = pose.spineMid;
    const dx = hMid[0] - sMid[0];
    const dy = hMid[1] - sMid[1];
    const dist = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / dist;
    const ny = dx / dist;
    const r = 6.2;
    return [
      `M ${(sMid[0] + nx * r).toFixed(1)} ${(sMid[1] + ny * r).toFixed(1)}`,
      `Q ${(mx + nx * r).toFixed(1)} ${(my + ny * r).toFixed(1)} ${(hMid[0] + nx * 5.2).toFixed(1)} ${(hMid[1] + ny * 5.2).toFixed(1)}`,
      `A 5.2 5.2 0 0 1 ${(hMid[0] - nx * 5.2).toFixed(1)} ${(hMid[1] - ny * 5.2).toFixed(1)}`,
      `Q ${(mx - nx * r).toFixed(1)} ${(my - ny * r).toFixed(1)} ${(sMid[0] - nx * r).toFixed(1)} ${(sMid[1] - ny * r).toFixed(1)}`,
      `A ${r} ${r} 0 0 1 ${(sMid[0] + nx * r).toFixed(1)} ${(sMid[1] + ny * r).toFixed(1)}`,
      'Z',
    ].join(' ');
  }

  return buildTaperedLimbPath(sMid, hMid, 7.6, 5.8);
}
