import React from 'react';
import { motion } from 'motion/react';
import { Flame, Target } from 'lucide-react';
import { CHALLENGE_TRACKS, INTENSITY_PRESETS } from '../data/program';
import { db } from '../db/database';
import { useAuth } from '../context/AuthContext';
import { springs } from '../lib/motionTokens';
import type { ChallengeDurationMonths, IntensityLevel, UserProfile } from '../types';
import { speakCoach } from '../utils/voiceCoach';
import { useToast } from './ToastProvider';
import { Card } from './UiPrimitives';

interface Props {
  profile: UserProfile;
  compact?: boolean;
  onIntensityChange?: (level: IntensityLevel) => void;
}

export const ChallengeIntensityBar: React.FC<Props> = ({
  profile,
  compact = false,
  onIntensityChange,
}) => {
  const { showToast } = useToast();
  const { user, syncNow } = useAuth();

  const activeMonths: ChallengeDurationMonths = profile.challengeDurationMonths ?? 12;
  const activeIntensity: IntensityLevel = profile.intensityLevel ?? 'moderate';

  const handleSelectChallenge = async (months: ChallengeDurationMonths) => {
    if (months === activeMonths) return;
    await db.profile.update('default', {
      challengeDurationMonths: months,
      updatedAt: new Date().toISOString(),
    });
    const track = CHALLENGE_TRACKS.find((t) => t.months === months);
    showToast({
      message: `Challenge updated: ${track?.title ?? `${months} Months`}`,
      tone: 'lime',
    });
    if (user) void syncNow();
  };

  const handleSelectIntensity = async (level: IntensityLevel) => {
    if (level === activeIntensity) return;
    await db.profile.update('default', {
      intensityLevel: level,
      updatedAt: new Date().toISOString(),
    });
    onIntensityChange?.(level);
    const meta = INTENSITY_PRESETS.find((p) => p.id === level);
    showToast({
      message: `Intensity set to ${meta?.label ?? level} — workouts auto-adapted!`,
      tone: 'lime',
    });
    speakCoach(`${meta?.label ?? level} intensity selected. Workouts automatically adapted.`, {
      interrupt: true,
    });
    if (user) void syncNow();
  };

  const activeMeta =
    INTENSITY_PRESETS.find((p) => p.id === activeIntensity) ?? INTENSITY_PRESETS[1];
  const activeTrack =
    CHALLENGE_TRACKS.find((t) => t.months === activeMonths) ?? CHALLENGE_TRACKS[2];

  return (
    <Card className={compact ? 'p-4' : 'p-5'}>
      <div className="grid lg:grid-cols-2 gap-4">
        {/* Self-Challenge Duration Selector (3m / 6m / 12m) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#A5A5AA] flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-[#9FE823]" />
              Self-Challenge Track
            </span>
            <span className="text-[11px] font-mono text-[#D4FF94] tabular-nums">
              {activeTrack.days} days · {activeTrack.includedPhases}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#060709] border border-[#262930]">
            {CHALLENGE_TRACKS.map((track) => {
              const selected = track.months === activeMonths;
              return (
                <button
                  key={track.months}
                  type="button"
                  onClick={() => handleSelectChallenge(track.months)}
                  className={`pressable relative min-h-[42px] rounded-lg px-2 py-1.5 text-center ${
                    selected ? 'text-[#090A0C]' : 'text-[#A5A5AA] hover:text-white'
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="challenge-track-pill"
                      transition={springs.snappy}
                      className="absolute inset-0 rounded-lg bg-[#9FE823]"
                    />
                  )}
                  <span className="relative z-10 block text-xs font-bold leading-tight">
                    {track.months} Months
                  </span>
                  <span className="relative z-10 block text-[10px] font-mono tabular-nums opacity-80 leading-tight">
                    {track.days}d
                  </span>
                </button>
              );
            })}
          </div>
          {!compact && (
            <p className="text-[11px] text-[#A5A5AA]">{activeTrack.focusSummary}</p>
          )}
        </div>

        {/* Auto-Adaptive Intensity Switcher (Easy / Moderate / Hard / Max) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-[#A5A5AA] flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-[#9FE823]" />
              Auto-Intensity Mode
            </span>
            <span className="text-[11px] font-mono text-[#D4FF94]">
              {activeMeta.volumeNote}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#060709] border border-[#262930]">
            {INTENSITY_PRESETS.map((preset) => {
              const selected = preset.id === activeIntensity;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectIntensity(preset.id)}
                  className={`pressable relative min-h-[42px] rounded-lg px-2 py-1.5 text-xs font-bold ${
                    selected ? 'text-[#090A0C]' : 'text-[#A5A5AA] hover:text-white'
                  }`}
                >
                  {selected && (
                    <motion.span
                      layoutId="intensity-mode-pill"
                      transition={springs.snappy}
                      className={`absolute inset-0 rounded-lg ${
                        preset.id === 'easy'
                          ? 'bg-[#C4F970]'
                          : preset.id === 'moderate'
                            ? 'bg-[#9FE823]'
                            : preset.id === 'hard'
                              ? 'bg-[#F59E0B]'
                              : 'bg-[#EF4444] text-white'
                      }`}
                    />
                  )}
                  <span
                    className={`relative z-10 ${
                      selected && preset.id === 'max' ? 'text-white' : ''
                    }`}
                  >
                    {preset.label}
                  </span>
                </button>
              );
            })}
          </div>
          {!compact && (
            <p className="text-[11px] text-[#A5A5AA]">{activeMeta.shortDesc}</p>
          )}
        </div>
      </div>
    </Card>
  );
};
