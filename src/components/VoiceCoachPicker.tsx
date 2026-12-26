import React, { useEffect, useMemo, useState } from 'react';
import { Check, Mic, Play, Volume2 } from 'lucide-react';
import {
  COACH_VOICE_PRESETS,
  getAvailableSystemVoices,
  getCoachPresetMeta,
  getCoachVoicePreset,
  getSystemVoiceURI,
  getVoiceSpeedMultiplier,
  isSpeechSupported,
  resolveCoachVoice,
  setCoachVoicePreset,
  setSystemVoiceURI,
  setVoiceSpeedMultiplier,
  speakCoach,
  subscribeSystemVoices,
  type CoachVoicePresetId,
} from '../utils/voiceCoach';
import { OriginMenuSelect } from './MicroInteractions';

const SPEED_OPTIONS = [
  { value: 0.85, label: '0.85× Calm' },
  { value: 1.0, label: '1.0× Standard' },
  { value: 1.15, label: '1.15× Brisk' },
];

interface Props {
  onVoiceChange?: (presetId: CoachVoicePresetId) => void;
  compact?: boolean;
}

export const VoiceCoachPicker: React.FC<Props> = ({ onVoiceChange, compact = false }) => {
  const supported = isSpeechSupported();
  const [presetId, setPresetId] = useState<CoachVoicePresetId>(() => getCoachVoicePreset());
  const [systemURI, setSystemURI] = useState<string>(() => getSystemVoiceURI());
  const [speed, setSpeed] = useState<number>(() => getVoiceSpeedMultiplier());
  const [systemVoices, setSystemVoices] = useState<SpeechSynthesisVoice[]>(() =>
    getAvailableSystemVoices()
  );

  useEffect(() => {
    return subscribeSystemVoices((voices) => {
      setSystemVoices(voices);
    });
  }, []);

  const activePreset = getCoachPresetMeta(presetId);
  const resolvedVoice = useMemo(
    () => resolveCoachVoice(systemVoices, presetId, systemURI),
    [systemVoices, presetId, systemURI]
  );

  const systemVoiceOptions = useMemo(() => {
    const base = [{ value: '', label: 'Auto (Match Coach Style)' }];
    // Deduplicate by voiceURI and show up to 24 crisp system voices
    const seen = new Set<string>();
    const extras: { value: string; label: string }[] = [];
    for (const v of systemVoices) {
      if (!v.voiceURI || seen.has(v.voiceURI)) continue;
      seen.add(v.voiceURI);
      const cleanName = v.name
        .replace(/^Microsoft\s+/i, '')
        .replace(/\s+Online\s+\(Natural\)/i, ' · Natural')
        .replace(/\s+-\s+English.*$/i, '');
      extras.push({
        value: v.voiceURI,
        label: `${cleanName} (${v.lang})`,
      });
      if (extras.length >= 24) break;
    }
    return [...base, ...extras];
  }, [systemVoices]);

  const handleSelectPreset = (nextId: CoachVoicePresetId) => {
    setPresetId(nextId);
    setCoachVoicePreset(nextId);
    // Reset explicit override when picking a new persona so its signature voice shines
    if (systemURI !== '') {
      setSystemURI('');
      setSystemVoiceURI('');
    }
    onVoiceChange?.(nextId);
    const meta = getCoachPresetMeta(nextId);
    speakCoach(meta.sampleLine, {
      interrupt: true,
      force: true,
      presetId: nextId,
      systemVoiceURI: '',
    });
  };

  const handleSelectSystemVoice = (nextUri: string) => {
    setSystemURI(nextUri);
    setSystemVoiceURI(nextUri);
    speakCoach(activePreset.sampleLine, {
      interrupt: true,
      force: true,
      presetId,
      systemVoiceURI: nextUri,
    });
  };

  const handleSelectSpeed = (nextSpeed: number) => {
    setSpeed(nextSpeed);
    setVoiceSpeedMultiplier(nextSpeed);
    speakCoach('Tempo speed updated. Two seconds down, pause, press!', {
      interrupt: true,
      force: true,
      presetId,
      systemVoiceURI: systemURI,
    });
  };

  if (!supported) {
    return (
      <div className="rounded-xl bg-[#060709] border border-[#262930] p-4 text-xs text-[#A5A5AA]">
        Your current browser does not expose the Web Speech API. Rest countdown chimes and visual
        tempo bars still work normally.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* 6 Curated Coach Personas */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#A5A5AA] flex items-center gap-1.5">
            <Mic className="w-3.5 h-3.5 text-[#9FE823]" />
            Coach Voice Personas ({COACH_VOICE_PRESETS.length})
          </span>
          <span className="text-[11px] font-mono text-[#71717A]">
            Tap any voice to select &amp; preview
          </span>
        </div>

        <div className={`grid ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'} gap-2.5`}>
          {COACH_VOICE_PRESETS.map((preset) => {
            const active = preset.id === presetId;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset.id)}
                className={`pressable text-left rounded-2xl p-3.5 border transition-all ${
                  active
                    ? 'bg-[#121710] border-[#9FE823]/55 shadow-[0_0_24px_-12px_rgba(159,232,35,0.45)]'
                    : 'bg-[#060709] border-[#262930] hover:border-[#4A4E57]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-display font-bold text-white leading-tight">
                      {preset.name}
                    </p>
                    <p className="text-[10px] font-mono uppercase tracking-wider text-[#9FE823] mt-0.5">
                      {preset.role}
                    </p>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                      active
                        ? 'bg-[#9FE823] border-[#9FE823] text-[#090A0C]'
                        : 'bg-[#16191E] border-[#262930] text-[#A5A5AA]'
                    }`}
                  >
                    {active ? (
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    ) : (
                      <Play className="w-2.5 h-2.5 fill-current translate-x-[0.5px]" />
                    )}
                  </span>
                </div>
                <p className="text-[11px] text-[#A5A5AA] mt-2 leading-relaxed">
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* System / Browser Voice Override + Cadence Speed */}
      <div className="grid sm:grid-cols-2 gap-3 pt-1">
        <div className="surface-inset rounded-xl p-3.5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white">Device / Browser Voice</span>
            <span className="text-[10px] font-mono text-[#9FE823] tabular-nums">
              {systemVoices.length > 0 ? `${systemVoices.length} available` : 'Loading...'}
            </span>
          </div>
          <OriginMenuSelect
            ariaLabel="Select system voice"
            value={systemURI}
            options={systemVoiceOptions}
            onChange={handleSelectSystemVoice}
            menuWidthClass="w-64 max-h-60 overflow-y-auto"
          />
          <p className="text-[10px] text-[#71717A] truncate">
            Active engine: {resolvedVoice ? `${resolvedVoice.name} (${resolvedVoice.lang})` : 'Browser default'}
          </p>
        </div>

        <div className="surface-inset rounded-xl p-3.5 flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white">Speaking Speed</span>
            <span className="text-[10px] font-mono text-[#D4FF94] tabular-nums">
              {speed.toFixed(2)}×
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1 p-0.5 rounded-full bg-[#090A0C] border border-[#262930]">
            {SPEED_OPTIONS.map((opt) => {
              const selected = Math.abs(speed - opt.value) < 0.02;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleSelectSpeed(opt.value)}
                  className={`pressable min-h-[34px] rounded-full text-[11px] font-semibold ${
                    selected
                      ? 'bg-[#9FE823] text-[#090A0C] font-bold'
                      : 'text-[#A5A5AA] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() =>
              speakCoach(
                `${activePreset.name} live check. Standard push-ups: two seconds down, one second pause, press! Rest countdown: 3, 2, 1, Time!`,
                { interrupt: true, force: true, presetId, systemVoiceURI: systemURI }
              )
            }
            className="pressable min-h-[38px] w-full rounded-full bg-[#213600]/80 hover:bg-[#213600] border border-[#9FE823]/40 text-xs font-semibold text-[#D4FF94] inline-flex items-center justify-center gap-1.5"
          >
            <Volume2 className="w-3.5 h-3.5 text-[#9FE823]" />
            Test Selected Voice
          </button>
        </div>
      </div>
    </div>
  );
};
