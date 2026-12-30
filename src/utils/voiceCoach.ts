import type { IllustrationKey } from '../types';

const VOICE_STORAGE_KEY = 'cali365_voice_coach_enabled';
const VOICE_PRESET_KEY = 'cali365_voice_coach_preset';
const VOICE_URI_KEY = 'cali365_voice_coach_system_uri';
const VOICE_SPEED_KEY = 'cali365_voice_coach_speed';

export type CoachVoicePresetId =
  | 'aria-coach'
  | 'marcus-pro'
  | 'sergeant-steel'
  | 'maya-calm'
  | 'oliver-uk'
  | 'pulse-fast';

export interface CoachVoicePreset {
  id: CoachVoicePresetId;
  name: string;
  role: string;
  description: string;
  rate: number;
  pitch: number;
  sampleLine: string;
  /** Ordered preference patterns to match the closest real browser/OS voice */
  voicePatterns: RegExp[];
}

export const COACH_VOICE_PRESETS: CoachVoicePreset[] = [
  {
    id: 'aria-coach',
    name: 'Coach Aria',
    role: 'Studio Crisp · Female',
    description: 'Clear, natural studio pacing for daily workouts and tempo reps.',
    rate: 1.02,
    pitch: 1.04,
    sampleLine: 'Coach Aria ready. Control the descent, pause cleanly, and press with power.',
    voicePatterns: [
      /Microsoft Aria/i,
      /Microsoft Jenny/i,
      /Google US English/i,
      /Samantha/i,
      /Microsoft Zira/i,
      /Karen/i,
      /Victoria/i,
      /en[-_]US/i,
    ],
  },
  {
    id: 'marcus-pro',
    name: 'Coach Marcus',
    role: 'Athletic Drive · Male',
    description: 'Confident, grounded male coach with sharp athletic delivery.',
    rate: 1.04,
    pitch: 0.92,
    sampleLine: 'Coach Marcus on deck. Lock your core, drive through every clean rep.',
    voicePatterns: [
      /Microsoft Guy/i,
      /Microsoft Christopher/i,
      /Microsoft Eric/i,
      /Microsoft Steffan/i,
      /Google UK English Male/i,
      /Microsoft David/i,
      /Microsoft Mark/i,
      /Alex/i,
      /Daniel/i,
    ],
  },
  {
    id: 'sergeant-steel',
    name: 'Sgt. Steel',
    role: 'High-Energy Drill',
    description: 'Commanding, punchy cadence built for Hard and Max intensity days.',
    rate: 1.12,
    pitch: 0.82,
    sampleLine: 'No shortcuts! Two seconds down, lock out hard, own every single rep!',
    voicePatterns: [
      /Microsoft David/i,
      /Microsoft Mark/i,
      /Microsoft Guy/i,
      /Google UK English Male/i,
      /Daniel/i,
      /Fred/i,
    ],
  },
  {
    id: 'maya-calm',
    name: 'Maya Zen',
    role: 'Calm Mobility & Focus',
    description: 'Measured, breath-led guidance ideal for mobility, holds, and recovery.',
    rate: 0.9,
    pitch: 0.98,
    sampleLine: 'Breathe in smoothly, hold your alignment, and move with steady control.',
    voicePatterns: [
      /Microsoft Jenny/i,
      /Microsoft Michelle/i,
      /Microsoft Hazel/i,
      /Samantha/i,
      /Microsoft Aria/i,
      /Google UK English Female/i,
      /Microsoft Zira/i,
    ],
  },
  {
    id: 'oliver-uk',
    name: 'Coach Oliver',
    role: 'British Precision',
    description: 'Clean British studio cadence with crisp countdown articulation.',
    rate: 1.0,
    pitch: 0.95,
    sampleLine: 'Right then — steady tempo, elbows tucked, three, two, one, press.',
    voicePatterns: [
      /Google UK English Male/i,
      /Microsoft George/i,
      /Microsoft Ryan/i,
      /Microsoft Libby/i,
      /Google UK English Female/i,
      /Daniel/i,
      /en[-_]GB/i,
    ],
  },
  {
    id: 'pulse-fast',
    name: 'Pulse Pro',
    role: 'Fast Tempo Pacer',
    description: 'Brisk, high-tempo cues for circuits, cardio cadence, and rest timers.',
    rate: 1.16,
    pitch: 1.08,
    sampleLine: 'Stay sharp! Ten seconds left — shake it out, get set, three, two, one, go!',
    voicePatterns: [
      /Google US English/i,
      /Microsoft Ana/i,
      /Microsoft Aria/i,
      /Microsoft Zira/i,
      /Samantha/i,
      /en[-_]US/i,
    ],
  },
];

export interface TempoVoiceProfile {
  label: string;
  phases: string[];
  /** Spoken short athletic cues synced 1:1 with `phases` */
  spokenPhases: string[];
  /** Spoken full intro cue when tapping "Speak Tempo" */
  spokenIntro: string;
  cycleSec: number;
  /** Optional relative duration weights per phase (must match `phases.length`) */
  phaseWeights?: number[];
}

export const EXERCISE_TEMPO_PROFILES: Record<IllustrationKey, TempoVoiceProfile> = {
  pushup: {
    label: '2s DOWN · 1s PAUSE · 1s PRESS',
    phases: ['Lowering chest', 'Hold above floor', 'Press to lockout'],
    spokenPhases: ['Lowering chest', 'Hold', 'Press up'],
    spokenIntro:
      'Two seconds down, one second pause, one second press. Lowering chest, hold above floor, press to lockout.',
    cycleSec: 4.4,
  },
  squat: {
    label: '2s DESCEND · 1s DEPTH · 1s DRIVE',
    phases: ['Hips back & down', 'Parallel depth', 'Drive through heels'],
    spokenPhases: ['Hips back', 'Hold depth', 'Drive up'],
    spokenIntro:
      'Two seconds down, one second pause at parallel, drive up through your heels.',
    cycleSec: 4.4,
  },
  snow_angel: {
    label: '2s SWEEP · 1s SQUEEZE · 2s RETURN',
    phases: ['Overhead reach', 'Wide arc sweep', 'Squeeze blades'],
    spokenPhases: ['Reach long', 'Sweep wide', 'Squeeze back'],
    spokenIntro:
      'Overhead reach, wide arc sweep, squeeze your shoulder blades together.',
    cycleSec: 4.8,
  },
  glute_bridge: {
    label: '1s DRIVE · 1s SQUEEZE · 2s LOWER',
    phases: ['Drive through heels', 'Glute squeeze', 'Controlled lower'],
    spokenPhases: ['Drive hips', 'Squeeze glutes', 'Lower slowly'],
    spokenIntro:
      'Drive through heels, one second glute squeeze, two seconds controlled lower.',
    cycleSec: 4.4,
  },
  dead_bug: {
    label: '2s EXTEND · 1s BRACE · 2s SWITCH',
    phases: ['Extend R leg + L arm', 'Return & brace', 'Extend L leg + R arm'],
    spokenPhases: ['Extend right', 'Brace core', 'Extend left'],
    spokenIntro:
      'Extend opposite leg and arm slowly, return and brace, then switch sides.',
    cycleSec: 5.0,
  },
  pike_pushup: {
    label: '2s LOWER · 1s CONTROL · 1s PRESS',
    phases: ['Lower crown forward', 'Bottom control', 'Press vertically'],
    spokenPhases: ['Lower forward', 'Control', 'Press tall'],
    spokenIntro:
      'Lower crown forward over two seconds, pause with control, press vertically.',
    cycleSec: 4.4,
  },
  lunge: {
    label: '2s STEP & DROP · 1s BALANCE · 1s DRIVE',
    phases: ['Step back & drop', '90° knee bend', 'Drive front heel'],
    spokenPhases: ['Step and drop', 'Hold balance', 'Drive heel'],
    spokenIntro:
      'Step back and drop to ninety degrees, pause, and drive through your front heel.',
    cycleSec: 4.4,
  },
  bicep_curl: {
    label: '2s CURL · 1s SQUEEZE · 2s LOWER',
    phases: ['Curl against pressure', 'Peak squeeze', 'Slow eccentric'],
    spokenPhases: ['Curl up', 'Squeeze peak', 'Lower slow'],
    spokenIntro:
      'Curl against smooth hand pressure, hold peak squeeze, lower slowly.',
    cycleSec: 4.6,
  },
  hip_hinge: {
    label: '2s HINGE · 1s BALANCE · 1s DRIVE',
    phases: ['Hinge hips back', 'Hamstring stretch', 'Drive hips tall'],
    spokenPhases: ['Hinge back', 'Feel stretch', 'Stand tall'],
    spokenIntro:
      'Hinge hips back with a flat back, pause at the stretch, drive hips tall.',
    cycleSec: 4.6,
  },
  side_plank: {
    label: 'ISOMETRIC BRACE · STEADY BREATH',
    phases: ['Pack shoulder', 'Hold straight line', 'Steady breathing'],
    spokenPhases: ['Pack shoulder', 'Hold line', 'Breathe steady'],
    spokenIntro:
      'Pack your supporting shoulder, hold a straight line, steady breathing.',
    cycleSec: 4.8,
  },
  ytw_raise: {
    label: 'Y → T → W SCAPULAR CYCLE',
    phases: ['Y Overhead Lift', 'T Lateral Squeeze', 'W External Rotation'],
    spokenPhases: ['Y lift', 'T squeeze', 'W rotate'],
    spokenIntro:
      'Move cleanly through Y overhead lift, T lateral squeeze, and W external rotation.',
    cycleSec: 4.8,
  },
  pullup: {
    label: '1s PULL · 1s CHIN OVER · 2s LOWER',
    phases: ['Depress blades & pull', 'Chin over bar', 'Controlled lower'],
    spokenPhases: ['Pull strong', 'Chin over', 'Lower slow'],
    spokenIntro:
      'Depress shoulder blades and pull, pause chin over bar, lower under control.',
    cycleSec: 4.4,
  },
  hollow_hold: {
    label: 'LUMBAR FLAT · ACTIVE BRACE',
    phases: ['Flatten lower back', 'Active hollow brace', 'Controlled breaths'],
    spokenPhases: ['Back flat', 'Hold hollow', 'Steady breath'],
    spokenIntro:
      'Flatten your lower back into the floor, hold active hollow brace, take controlled breaths.',
    cycleSec: 4.8,
  },
  l_sit: {
    label: 'DEPRESS SHOULDERS · LOCK ARMS',
    phases: ['Push down hard', 'Hold tucked lift', 'Locked elbows'],
    spokenPhases: ['Push down', 'Hold lift', 'Lock arms'],
    spokenIntro:
      'Push down hard through straight arms, hold tucked lift, keep elbows locked.',
    cycleSec: 4.6,
  },
  handstand: {
    label: 'STACK WRISTS · SHOULDERS · HIPS',
    phases: ['Push tall', 'Hollow core line', 'Controlled balance'],
    spokenPhases: ['Push tall', 'Hold line', 'Balance'],
    spokenIntro:
      'Push tall through shoulders, hold hollow core line, stay in controlled balance.',
    cycleSec: 4.8,
  },
  cardio: {
    label: 'BRISK CONVERSATIONAL PACE',
    phases: ['Purposeful stride', 'Arm swing cadence', 'Steady nasal breath'],
    spokenPhases: ['Strong stride', 'Swing arms', 'Steady breath'],
    spokenIntro:
      'Maintain a purposeful stride, natural arm swing, and steady conversational breathing.',
    cycleSec: 4.4,
  },
  mobility: {
    label: 'SLOW CONTROLLED FLOW',
    phases: ['Inhale open', 'Smooth transition', 'Exhale deepen'],
    spokenPhases: ['Inhale open', 'Flow smoothly', 'Exhale deep'],
    spokenIntro:
      'Inhale and open gently, transition smoothly, exhale to deepen without sharp pain.',
    cycleSec: 5.0,
  },
  calf_raise: {
    label: '1s RISE · 1s PEAK · 2s LOWER',
    phases: ['Rise onto toes', 'Peak contraction', 'Slow 2s lower'],
    spokenPhases: ['Rise high', 'Hold peak', 'Lower slow'],
    spokenIntro:
      'Rise onto toes, hold peak contraction one second, lower over two seconds.',
    cycleSec: 4.4,
  },
};

export const EXERCISE_TEMPO_BY_ID: Partial<Record<string, TempoVoiceProfile>> = {
  'standard-pushups': {
    label: '2s DOWN · 1s PAUSE · 1s PRESS',
    phases: ['Lowering chest', 'Hold above floor', 'Press to lockout'],
    spokenPhases: ['Lowering chest', 'Hold', 'Press up'],
    spokenIntro:
      'Two seconds down, one second pause, one second press. Lowering chest, hold above floor, press to lockout.',
    cycleSec: 4.0,
    phaseWeights: [0.5, 0.25, 0.25],
  },
  'incline-pushups': {
    label: '2s DOWN · 1s PAUSE · 1s PRESS',
    phases: ['Lower to edge', 'Hold steady', 'Press to lockout'],
    spokenPhases: ['Lower down', 'Hold', 'Press up'],
    spokenIntro:
      'Controlled descent to the edge, brief pause, press cleanly to lockout.',
    cycleSec: 3.8,
    phaseWeights: [0.5, 0.24, 0.26],
  },
  'slow-tempo-pushups': {
    label: '3s DOWN · 1s PAUSE · 1s PRESS',
    phases: ['3s slow lower', '1s hover pause', 'Explosive 1s press'],
    spokenPhases: ['Three seconds down', 'Hold hover', 'Press up'],
    spokenIntro:
      'Three seconds slow descent, one second hover pause above the floor, one second press to lockout.',
    cycleSec: 5.0,
    phaseWeights: [0.6, 0.2, 0.2],
  },
  'diamond-pushups': {
    label: '2s DOWN · 1s HOLD · 1.5s PRESS',
    phases: ['Tuck elbows & lower', 'Hover over hands', 'Lock out triceps'],
    spokenPhases: ['Tuck and lower', 'Hold', 'Press triceps'],
    spokenIntro:
      'Elbows tucked close, lower over hands, brief hold, press to full lockout.',
    cycleSec: 4.6,
    phaseWeights: [0.46, 0.22, 0.32],
  },
  'archer-pushups': {
    label: '2s SHIFT · 1s HOVER · 1.5s PRESS',
    phases: ['Shift & lower', 'Hold working side', 'Press to center'],
    spokenPhases: ['Shift and lower', 'Hold', 'Press center'],
    spokenIntro:
      'Shift over the working arm, keep the assisting arm straight, hover, and press back to center.',
    cycleSec: 4.8,
    phaseWeights: [0.46, 0.22, 0.32],
  },
  'bodyweight-squats': {
    label: '2s DESCEND · 1s DEPTH · 1s DRIVE',
    phases: ['Hips back & down', 'Parallel depth', 'Drive through heels'],
    spokenPhases: ['Hips back', 'Hold depth', 'Drive up'],
    spokenIntro:
      'Two seconds down, one second pause at parallel, drive up through your heels.',
    cycleSec: 4.0,
    phaseWeights: [0.5, 0.25, 0.25],
  },
  'slow-tempo-squats': {
    label: '3s DESCEND · 2s DEPTH · 1s DRIVE',
    phases: ['3s slow descent', 'Active bottom pause', 'Power 1s drive'],
    spokenPhases: ['Three seconds down', 'Hold bottom', 'Drive up'],
    spokenIntro:
      'Three seconds slow descent, active pause at the bottom without bouncing, stand up powerfully.',
    cycleSec: 5.2,
    phaseWeights: [0.58, 0.2, 0.22],
  },
  'split-squats': {
    label: '2s DROP · 1s PAUSE · 1.5s DRIVE',
    phases: ['Lower back knee', 'Hover & balance', 'Drive front heel'],
    spokenPhases: ['Drop straight', 'Hold', 'Drive heel'],
    spokenIntro:
      'Drop straight down under control, hover the rear knee, drive through the front heel.',
    cycleSec: 4.4,
    phaseWeights: [0.45, 0.23, 0.32],
  },
  'bulgarian-split-squats': {
    label: '2s LOWER · 1s PARALLEL · 1.5s DRIVE',
    phases: ['Hips down & back', 'Parallel pause', 'Drive front leg'],
    spokenPhases: ['Lower deep', 'Hold parallel', 'Drive up'],
    spokenIntro:
      'Lower hips down and slightly back, pause at parallel, drive smoothly through your front leg.',
    cycleSec: 4.6,
    phaseWeights: [0.46, 0.22, 0.32],
  },
  'pistol-squat-progression': {
    label: '3s LOWER · 1s CONTROL · 1s STAND',
    phases: ['Slow single-leg lower', 'Heel planted pause', 'Smooth stand up'],
    spokenPhases: ['Lower slow', 'Stay planted', 'Stand tall'],
    spokenIntro:
      'Three seconds controlled descent with heel planted, brief bottom control, drive smoothly to standing.',
    cycleSec: 5.0,
    phaseWeights: [0.56, 0.2, 0.24],
  },
  'pull-ups': {
    label: '1s PULL · 1s CHIN OVER · 2s LOWER',
    phases: ['Depress blades & pull', 'Chin over bar', 'Controlled lower'],
    spokenPhases: ['Pull strong', 'Chin over', 'Lower slow'],
    spokenIntro:
      'Depress shoulder blades and pull, pause chin over bar, lower smoothly to dead hang.',
    cycleSec: 4.4,
    phaseWeights: [0.28, 0.24, 0.48],
  },
  'chin-ups': {
    label: '1s PULL · 1s SQUEEZE · 2s LOWER',
    phases: ['Pull chest to bar', 'Top bicep squeeze', 'Controlled lower'],
    spokenPhases: ['Pull up', 'Squeeze top', 'Lower slow'],
    spokenIntro:
      'Pull chest toward the bar, brief top squeeze with chin clear, lower under full control.',
    cycleSec: 4.4,
    phaseWeights: [0.28, 0.24, 0.48],
  },
  'inverted-rows': {
    label: '1s ROW · 1s SQUEEZE · 2s LOWER',
    phases: ['Pull chest to handles', 'Squeeze blades', 'Controlled lower'],
    spokenPhases: ['Row strong', 'Squeeze back', 'Lower slow'],
    spokenIntro:
      'Row chest straight to the handles, squeeze shoulder blades, lower to full extension.',
    cycleSec: 4.2,
    phaseWeights: [0.28, 0.24, 0.48],
  },
  'pike-pushups': {
    label: '2s LOWER · 1s CONTROL · 1s PRESS',
    phases: ['Lower crown forward', 'Bottom control', 'Press vertically'],
    spokenPhases: ['Lower forward', 'Control', 'Press tall'],
    spokenIntro:
      'Lower crown forward over two seconds, pause with control, press vertically.',
    cycleSec: 4.4,
    phaseWeights: [0.46, 0.22, 0.32],
  },
  'elevated-pike-pushups': {
    label: '2s LOWER · 1s HOLD · 1.5s PRESS',
    phases: ['Lower head forward', 'Shoulder control', 'Press stacked'],
    spokenPhases: ['Lower slow', 'Hold strong', 'Press tall'],
    spokenIntro:
      'Lower head forward between hands, hold bottom tension, press tall over your shoulders.',
    cycleSec: 4.6,
    phaseWeights: [0.46, 0.22, 0.32],
  },
  'dead-bugs': {
    label: '2s EXTEND · 1s BRACE · 2s SWITCH',
    phases: ['Extend R leg + L arm', 'Return & brace', 'Extend L leg + R arm'],
    spokenPhases: ['Extend right', 'Brace core', 'Extend left'],
    spokenIntro:
      'Press lower back flat, extend opposite arm and leg slowly, brace at center, and switch.',
    cycleSec: 5.0,
    phaseWeights: [0.4, 0.2, 0.4],
  },
};

export function getExerciseTempoProfile(
  exerciseId: string,
  illustrationKey: IllustrationKey
): TempoVoiceProfile {
  return (
    EXERCISE_TEMPO_BY_ID[exerciseId] ??
    EXERCISE_TEMPO_PROFILES[illustrationKey] ??
    EXERCISE_TEMPO_PROFILES.pushup
  );
}

export function getTempoPhaseIndex(
  progress: number,
  profile: TempoVoiceProfile
): number {
  const phaseCount = profile.phases.length;
  if (phaseCount <= 1) return 0;

  if (!Number.isFinite(progress) || progress <= 0) return 0;
  if (progress >= 1) return phaseCount - 1;

  const weights = profile.phaseWeights;
  if (weights && weights.length === phaseCount) {
    const totalWeight = weights.reduce(
      (sum, w) => sum + (Number.isFinite(w) && w > 0 ? w : 0),
      0
    );
    if (totalWeight > 0) {
      let cumulative = 0;
      for (let i = 0; i < phaseCount - 1; i++) {
        const w = Number.isFinite(weights[i]) && weights[i] > 0 ? weights[i] : 0;
        cumulative += w / totalWeight;
        if (progress < cumulative) return i;
      }
      return phaseCount - 1;
    }
  }

  return Math.min(phaseCount - 1, Math.floor(progress * phaseCount));
}

export function getGuidedRepVoiceCue(
  phaseIdx: number,
  repNumber: number,
  targetReps: number,
  profile: TempoVoiceProfile
): { text: string; priority: 'rep' | 'phase' } | null {
  const phaseCount = profile.phases.length;
  if (phaseCount === 0 || phaseIdx < 0 || phaseIdx >= phaseCount || repNumber < 1) {
    return null;
  }

  const lastPhaseIdx = phaseCount - 1;
  if (phaseIdx < lastPhaseIdx) {
    const cue = (profile.spokenPhases[phaseIdx] ?? profile.phases[phaseIdx] ?? '').trim();
    return cue ? { text: cue, priority: 'phase' } : null;
  }

  if (targetReps > 0 && repNumber === targetReps) {
    return { text: `Last rep! ${repNumber}`, priority: 'rep' };
  }

  return { text: `Rep ${repNumber}`, priority: 'rep' };
}

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

export function getVoiceCoachEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const val = window.localStorage.getItem(VOICE_STORAGE_KEY);
    return val === null ? true : val === '1';
  } catch {
    return true;
  }
}

export function setVoiceCoachEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VOICE_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
  if (!enabled) stopVoiceCoach();
}

export function getCoachVoicePreset(): CoachVoicePresetId {
  if (typeof window === 'undefined') return 'aria-coach';
  try {
    const saved = window.localStorage.getItem(VOICE_PRESET_KEY) as CoachVoicePresetId | null;
    if (saved && COACH_VOICE_PRESETS.some((p) => p.id === saved)) {
      return saved;
    }
  } catch {
    // ignore
  }
  return 'aria-coach';
}

export function setCoachVoicePreset(presetId: CoachVoicePresetId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VOICE_PRESET_KEY, presetId);
  } catch {
    // ignore
  }
}

/** Empty string means "Auto-match by selected Coach Voice Preset" */
export function getSystemVoiceURI(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(VOICE_URI_KEY) ?? '';
  } catch {
    return '';
  }
}

export function setSystemVoiceURI(voiceURI: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VOICE_URI_KEY, voiceURI);
  } catch {
    // ignore
  }
}

export function getVoiceSpeedMultiplier(): number {
  if (typeof window === 'undefined') return 1;
  try {
    const raw = Number(window.localStorage.getItem(VOICE_SPEED_KEY));
    if (!Number.isNaN(raw) && raw >= 0.75 && raw <= 1.35) return raw;
  } catch {
    // ignore
  }
  return 1;
}

export function setVoiceSpeedMultiplier(multiplier: number): void {
  if (typeof window === 'undefined') return;
  const clamped = Math.max(0.75, Math.min(1.35, Math.round(multiplier * 100) / 100));
  try {
    window.localStorage.setItem(VOICE_SPEED_KEY, String(clamped));
  } catch {
    // ignore
  }
}

export function getCoachPresetMeta(presetId: CoachVoicePresetId): CoachVoicePreset {
  return (
    COACH_VOICE_PRESETS.find((p) => p.id === presetId) ?? COACH_VOICE_PRESETS[0]
  );
}

// ---------- Robust Chromium / Edge / Safari Web Speech Engine ----------

let cachedVoices: SpeechSynthesisVoice[] = [];
let voicesListenerBound = false;
const voiceSubscribers = new Set<(voices: SpeechSynthesisVoice[]) => void>();

// Module-level strong reference prevents V8 from garbage-collecting active utterances mid-speech!
let activeUtterance: SpeechSynthesisUtterance | null = null;
let pendingTimer: number | null = null;
let speakSeq = 0;

function refreshVoiceList(): SpeechSynthesisVoice[] {
  if (!isSpeechSupported()) return [];
  try {
    const raw = window.speechSynthesis.getVoices() ?? [];
    if (raw.length > 0) {
      // Sort English voices first, prioritizing natural/online neural voices (Aria/Guy/Google/Samantha)
      cachedVoices = raw.slice().sort((a, b) => {
        const aEn = /^en/i.test(a.lang) ? 0 : 1;
        const bEn = /^en/i.test(b.lang) ? 0 : 1;
        if (aEn !== bEn) return aEn - bEn;
        const aNat = /Natural|Google|Aria|Guy|Jenny|Samantha|Daniel/i.test(a.name) ? 0 : 1;
        const bNat = /Natural|Google|Aria|Guy|Jenny|Samantha|Daniel/i.test(b.name) ? 0 : 1;
        if (aNat !== bNat) return aNat - bNat;
        return a.name.localeCompare(b.name);
      });
    }
  } catch {
    // ignore
  }
  return cachedVoices;
}

function ensureVoicesListener(): void {
  if (voicesListenerBound || !isSpeechSupported()) return;
  voicesListenerBound = true;
  refreshVoiceList();
  try {
    const handler = () => {
      const list = refreshVoiceList();
      voiceSubscribers.forEach((cb) => cb(list));
    };
    window.speechSynthesis.addEventListener?.('voiceschanged', handler);
    // Safari / older Chromium fallback property
    if (!window.speechSynthesis.onvoiceschanged) {
      window.speechSynthesis.onvoiceschanged = handler;
    }
  } catch {
    // ignore
  }
}

export function getAvailableSystemVoices(): SpeechSynthesisVoice[] {
  ensureVoicesListener();
  return refreshVoiceList();
}

export function subscribeSystemVoices(
  cb: (voices: SpeechSynthesisVoice[]) => void
): () => void {
  ensureVoicesListener();
  voiceSubscribers.add(cb);
  const current = refreshVoiceList();
  if (current.length > 0) cb(current);
  return () => {
    voiceSubscribers.delete(cb);
  };
}

/**
 * Resolves the exact SpeechSynthesisVoice to use based on:
 * 1) Explicit user system voice override (if set & still installed), or
 * 2) Best matching browser/OS voice for the active Coach Voice Preset, or
 * 3) First English / default voice.
 */
export function resolveCoachVoice(
  voices: SpeechSynthesisVoice[],
  presetId: CoachVoicePresetId = getCoachVoicePreset(),
  explicitVoiceURI: string = getSystemVoiceURI()
): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0) return null;

  if (explicitVoiceURI) {
    const exact = voices.find(
      (v) => v.voiceURI === explicitVoiceURI || v.name === explicitVoiceURI
    );
    if (exact) return exact;
  }

  const preset = getCoachPresetMeta(presetId);
  for (const pattern of preset.voicePatterns) {
    const match = voices.find((v) => pattern.test(v.name) || pattern.test(v.lang));
    if (match) return match;
  }

  return (
    voices.find((v) => /^en[-_]US/i.test(v.lang)) ??
    voices.find((v) => /^en/i.test(v.lang)) ??
    voices[0] ??
    null
  );
}

export function isVoiceCoachSpeaking(): boolean {
  if (!isSpeechSupported()) return false;
  try {
    return Boolean(window.speechSynthesis.speaking || window.speechSynthesis.pending);
  } catch {
    return false;
  }
}

export function stopVoiceCoach(): void {
  speakSeq += 1;
  if (pendingTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(pendingTimer);
    pendingTimer = null;
  }
  activeUtterance = null;
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function speakCoach(
  text: string,
  options: {
    interrupt?: boolean;
    /** Skip if voice coach is currently mid-sentence (ideal for periodic tempo pacer) */
    skipIfBusy?: boolean;
    rate?: number;
    pitch?: number;
    volume?: number;
    force?: boolean;
    presetId?: CoachVoicePresetId;
    systemVoiceURI?: string;
  } = {}
): void {
  if (!isSpeechSupported()) return;
  if (!options.force && !getVoiceCoachEnabled()) return;
  const cleaned = text.trim();
  if (!cleaned) return;

  ensureVoicesListener();

  try {
    const synth = window.speechSynthesis;
    if (options.skipIfBusy && (synth.speaking || synth.pending)) {
      return;
    }

    const mySeq = ++speakSeq;
    if (pendingTimer !== null) {
      window.clearTimeout(pendingTimer);
      pendingTimer = null;
    }

    const presetId = options.presetId ?? getCoachVoicePreset();
    const preset = getCoachPresetMeta(presetId);
    const speedMult = getVoiceSpeedMultiplier();
    const explicitURI =
      options.systemVoiceURI !== undefined ? options.systemVoiceURI : getSystemVoiceURI();

    const enqueue = () => {
      if (mySeq !== speakSeq) return;
      try {
        if (synth.paused) {
          synth.resume();
        }
        const voices = refreshVoiceList();
        const voice = resolveCoachVoice(voices, presetId, explicitURI);
        const utterance = new window.SpeechSynthesisUtterance(cleaned);

        if (voice) {
          utterance.voice = voice;
          utterance.lang = voice.lang || 'en-US';
        } else {
          utterance.lang = 'en-US';
        }

        const baseRate = options.rate ?? preset.rate;
        utterance.rate = Math.max(0.6, Math.min(1.8, baseRate * speedMult));
        utterance.pitch = Math.max(0.5, Math.min(1.6, options.pitch ?? preset.pitch));
        utterance.volume = options.volume ?? 1.0;

        activeUtterance = utterance;
        utterance.onend = () => {
          if (activeUtterance === utterance) activeUtterance = null;
        };
        utterance.onerror = () => {
          if (activeUtterance === utterance) activeUtterance = null;
        };

        synth.speak(utterance);
      } catch {
        activeUtterance = null;
      }
    };

    const wasBusy = synth.speaking || synth.pending;
    if (options.interrupt !== false && wasBusy) {
      synth.cancel();
      // 40ms flush fixes the notorious Chromium/Edge Windows bug where cancel()+speak() on the same tick silently drops audio!
      pendingTimer = window.setTimeout(() => {
        pendingTimer = null;
        enqueue();
      }, 40);
    } else {
      enqueue();
    }
  } catch {
    // Graceful no-op if speech API is blocked or unavailable
  }
}

/**
 * Returns the spoken callout for a given rest countdown second (or null if silent).
 */
export function getRestCountdownVoiceCue(
  secondsLeft: number,
  totalRestSeconds: number
): string | null {
  if (secondsLeft === 30 && totalRestSeconds >= 45) return '30 seconds left';
  if (secondsLeft === 10 && totalRestSeconds >= 20) return '10 seconds. Get ready.';
  if (secondsLeft === 5) return '5';
  if (secondsLeft === 3) return '3';
  if (secondsLeft === 2) return '2';
  if (secondsLeft === 1) return '1';
  if (secondsLeft === 0) return 'Time! Next set.';
  return null;
}

/**
 * Returns the spoken callout for an isometric hold stopwatch second (or null if silent).
 */
export function getHoldStopwatchVoiceCue(
  secondsElapsed: number,
  targetSeconds: number
): string | null {
  if (secondsElapsed <= 0) return null;
  if (secondsElapsed === targetSeconds) {
    return `${secondsElapsed} seconds! Target reached.`;
  }
  if (secondsElapsed % 10 === 0) {
    return `${secondsElapsed} seconds`;
  }
  return null;
}
