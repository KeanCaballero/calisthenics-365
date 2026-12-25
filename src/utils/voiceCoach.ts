import type { IllustrationKey } from '../types';

const VOICE_STORAGE_KEY = 'cali365_voice_coach_enabled';

export interface TempoVoiceProfile {
  label: string;
  phases: string[];
  /** Spoken short athletic cues synced 1:1 with `phases` */
  spokenPhases: string[];
  /** Spoken full intro cue when tapping "Speak Tempo" */
  spokenIntro: string;
  cycleSec: number;
}

export const EXERCISE_TEMPO_PROFILES: Record<IllustrationKey, TempoVoiceProfile> = {
  pushup: {
    label: '2s DOWN · 1s PAUSE · 1s PRESS',
    phases: ['Lowering chest', 'Hold above floor', 'Press to lockout'],
    spokenPhases: ['Lowering chest, two seconds', 'Hold above floor', 'Press to lockout'],
    spokenIntro: 'Two seconds down, one second pause, one second press. Lowering chest, hold above floor, press to lockout.',
    cycleSec: 4.4,
  },
  squat: {
    label: '2s DESCEND · 1s DEPTH · 1s DRIVE',
    phases: ['Hips back & down', 'Parallel depth', 'Drive through heels'],
    spokenPhases: ['Hips back and down', 'Hold parallel depth', 'Drive through heels'],
    spokenIntro: 'Two seconds down, one second pause at parallel, drive up through your heels.',
    cycleSec: 4.4,
  },
  snow_angel: {
    label: '2s SWEEP · 1s SQUEEZE · 2s RETURN',
    phases: ['Overhead reach', 'Wide arc sweep', 'Squeeze blades'],
    spokenPhases: ['Overhead reach', 'Wide arc sweep', 'Squeeze shoulder blades'],
    spokenIntro: 'Overhead reach, wide arc sweep, squeeze your shoulder blades together.',
    cycleSec: 4.8,
  },
  glute_bridge: {
    label: '1s DRIVE · 1s SQUEEZE · 2s LOWER',
    phases: ['Drive through heels', 'Glute squeeze', 'Controlled lower'],
    spokenPhases: ['Drive through heels', 'Glute squeeze, hold', 'Controlled lower'],
    spokenIntro: 'Drive through heels, one second glute squeeze, two seconds controlled lower.',
    cycleSec: 4.4,
  },
  dead_bug: {
    label: '2s EXTEND · 1s BRACE · 2s SWITCH',
    phases: ['Extend R leg + L arm', 'Return & brace', 'Extend L leg + R arm'],
    spokenPhases: ['Extend right leg and left arm', 'Return and brace', 'Extend left leg and right arm'],
    spokenIntro: 'Extend opposite leg and arm slowly, return and brace, then switch sides.',
    cycleSec: 5.0,
  },
  pike_pushup: {
    label: '2s LOWER · 1s CONTROL · 1s PRESS',
    phases: ['Lower crown forward', 'Bottom control', 'Press vertically'],
    spokenPhases: ['Lower crown forward', 'Hold bottom control', 'Press vertically'],
    spokenIntro: 'Lower crown forward over two seconds, pause with control, press vertically.',
    cycleSec: 4.4,
  },
  lunge: {
    label: '2s STEP & DROP · 1s BALANCE · 1s DRIVE',
    phases: ['Step back & drop', '90° knee bend', 'Drive front heel'],
    spokenPhases: ['Step back and drop', 'Ninety degree hold', 'Drive through front heel'],
    spokenIntro: 'Step back and drop to ninety degrees, pause, and drive through your front heel.',
    cycleSec: 4.4,
  },
  bicep_curl: {
    label: '2s CURL · 1s SQUEEZE · 2s LOWER',
    phases: ['Curl against pressure', 'Peak squeeze', 'Slow eccentric'],
    spokenPhases: ['Curl against pressure', 'Peak bicep squeeze', 'Slow controlled lower'],
    spokenIntro: 'Curl against smooth hand pressure, hold peak squeeze, lower slowly.',
    cycleSec: 4.6,
  },
  hip_hinge: {
    label: '2s HINGE · 1s BALANCE · 1s DRIVE',
    phases: ['Hinge hips back', 'Hamstring stretch', 'Drive hips tall'],
    spokenPhases: ['Hinge hips back', 'Feel hamstring stretch', 'Drive hips tall'],
    spokenIntro: 'Hinge hips back with a flat back, pause at the stretch, drive hips tall.',
    cycleSec: 4.6,
  },
  side_plank: {
    label: 'ISOMETRIC BRACE · STEADY BREATH',
    phases: ['Pack shoulder', 'Hold straight line', 'Steady breathing'],
    spokenPhases: ['Pack your shoulder', 'Hold a straight line', 'Steady breathing'],
    spokenIntro: 'Pack your supporting shoulder, hold a straight line, steady breathing.',
    cycleSec: 4.8,
  },
  ytw_raise: {
    label: 'Y → T → W SCAPULAR CYCLE',
    phases: ['Y Overhead Lift', 'T Lateral Squeeze', 'W External Rotation'],
    spokenPhases: ['Y overhead lift', 'T lateral squeeze', 'W external rotation'],
    spokenIntro: 'Move cleanly through Y overhead lift, T lateral squeeze, and W external rotation.',
    cycleSec: 4.8,
  },
  pullup: {
    label: '1s PULL · 1s CHIN OVER · 2s LOWER',
    phases: ['Depress blades & pull', 'Chin over bar', 'Controlled lower'],
    spokenPhases: ['Depress blades and pull', 'Hold chin over bar', 'Controlled lower'],
    spokenIntro: 'Depress shoulder blades and pull, pause chin over bar, lower under control.',
    cycleSec: 4.4,
  },
  hollow_hold: {
    label: 'LUMBAR FLAT · ACTIVE BRACE',
    phases: ['Flatten lower back', 'Active hollow brace', 'Controlled breaths'],
    spokenPhases: ['Flatten lower back', 'Active hollow brace', 'Controlled breaths'],
    spokenIntro: 'Flatten your lower back into the floor, hold active hollow brace, take controlled breaths.',
    cycleSec: 4.8,
  },
  l_sit: {
    label: 'DEPRESS SHOULDERS · LOCK ARMS',
    phases: ['Push down hard', 'Hold tucked lift', 'Locked elbows'],
    spokenPhases: ['Push down hard', 'Hold tucked lift', 'Keep elbows locked'],
    spokenIntro: 'Push down hard through straight arms, hold tucked lift, keep elbows locked.',
    cycleSec: 4.6,
  },
  handstand: {
    label: 'STACK WRISTS · SHOULDERS · HIPS',
    phases: ['Push tall', 'Hollow core line', 'Controlled balance'],
    spokenPhases: ['Push tall', 'Hollow core line', 'Controlled balance'],
    spokenIntro: 'Push tall through shoulders, hold hollow core line, stay in controlled balance.',
    cycleSec: 4.8,
  },
  cardio: {
    label: 'BRISK CONVERSATIONAL PACE',
    phases: ['Purposeful stride', 'Arm swing cadence', 'Steady nasal breath'],
    spokenPhases: ['Purposeful stride', 'Arm swing cadence', 'Steady nasal breath'],
    spokenIntro: 'Maintain a purposeful stride, natural arm swing, and steady conversational breathing.',
    cycleSec: 4.4,
  },
  mobility: {
    label: 'SLOW CONTROLLED FLOW',
    phases: ['Inhale open', 'Smooth transition', 'Exhale deepen'],
    spokenPhases: ['Inhale and open', 'Smooth transition', 'Exhale and deepen'],
    spokenIntro: 'Inhale and open gently, transition smoothly, exhale to deepen without sharp pain.',
    cycleSec: 5.0,
  },
  calf_raise: {
    label: '1s RISE · 1s PEAK · 2s LOWER',
    phases: ['Rise onto toes', 'Peak contraction', 'Slow 2s lower'],
    spokenPhases: ['Rise onto toes', 'Hold peak contraction', 'Slow two second lower'],
    spokenIntro: 'Rise onto toes, hold peak contraction one second, lower over two seconds.',
    cycleSec: 4.4,
  },
};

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

let cachedVoice: SpeechSynthesisVoice | null = null;

function pickPreferredVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null;
  if (cachedVoice) return cachedVoice;
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const preferredPatterns = [
    /Google US English/i,
    /Microsoft Aria/i,
    /Microsoft Guy/i,
    /Samantha/i,
    /Daniel/i,
    /en-US/i,
    /en_US/i,
    /^en/i,
  ];

  for (const regex of preferredPatterns) {
    const match = voices.find((v) => regex.test(v.name) || regex.test(v.lang));
    if (match) {
      cachedVoice = match;
      return match;
    }
  }
  return voices[0] ?? null;
}

export function stopVoiceCoach(): void {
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
    rate?: number;
    pitch?: number;
    volume?: number;
    force?: boolean;
  } = {}
): void {
  if (!isSpeechSupported()) return;
  if (!options.force && !getVoiceCoachEnabled()) return;
  if (!text.trim()) return;

  try {
    if (options.interrupt !== false) {
      window.speechSynthesis.cancel();
    }
    const utterance = new window.SpeechSynthesisUtterance(text);
    const voice = pickPreferredVoice();
    if (voice) utterance.voice = voice;
    utterance.lang = 'en-US';
    utterance.rate = options.rate ?? 1.05;
    utterance.pitch = options.pitch ?? 1.0;
    utterance.volume = options.volume ?? 1.0;
    window.speechSynthesis.speak(utterance);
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
