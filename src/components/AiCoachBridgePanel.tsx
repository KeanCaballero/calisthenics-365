import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Play,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { db } from '../db/database';
import { useAuth } from '../context/AuthContext';
import {
  AI_PROMPT_PRESETS,
  generateChatGptExportPacket,
  parseChatGptWorkoutImport,
  SAMPLE_CHATGPT_REPLY,
  saveImportedWorkoutToDb,
  type ParsedExercisePreview,
} from '../services/aiBridge';
import type {
  AiPromptPreset,
  BodyMeasurement,
  Exercise,
  NutritionLog,
  RecoveryLog,
  SetLog,
  UserProfile,
  WorkoutSession,
  WorkoutTemplate,
} from '../types';
import { formatShortDate, getLocalDateString } from '../utils/dates';
import {
  BlurIconSwap,
  ErrorShake,
  HoldToConfirmButton,
  SquashToggle,
} from './MicroInteractions';
import { useToast } from './ToastProvider';
import { Badge, Card } from './UiPrimitives';

interface Props {
  profile: UserProfile;
  sessions: WorkoutSession[];
  setLogs: SetLog[];
  bodyMeasurements: BodyMeasurement[];
  nutritionLogs: NutritionLog[];
  recoveryLogs: RecoveryLog[];
  customExercises: Exercise[];
  customWorkouts: WorkoutTemplate[];
  onStartWorkout: (template: WorkoutTemplate) => void;
}

export const AiCoachBridgePanel: React.FC<Props> = ({
  profile,
  sessions,
  setLogs,
  bodyMeasurements,
  nutritionLogs,
  recoveryLogs,
  customExercises,
  customWorkouts,
  onStartWorkout,
}) => {
  const { showToast } = useToast();
  const { user, syncNow } = useAuth();

  // Step 1: Export state
  const [preset, setPreset] = useState<AiPromptPreset>('build_workout');
  const [includeNutrition, setIncludeNutrition] = useState(true);
  const [includeRecovery, setIncludeRecovery] = useState(true);
  const [extraGoal, setExtraGoal] = useState('');
  const [showPacketPreview, setShowPacketPreview] = useState(false);
  const [copied, setCopied] = useState(false);

  // Step 2: Import state
  const [pasteText, setPasteText] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [previewWorkout, setPreviewWorkout] = useState<WorkoutTemplate | null>(null);
  const [previewItems, setPreviewItems] = useState<ParsedExercisePreview[]>([]);
  const [previewNewExercises, setPreviewNewExercises] = useState<Exercise[]>([]);
  const [previewWarnings, setPreviewWarnings] = useState<string[]>([]);
  const [scheduleDate, setScheduleDate] = useState<string>(() => getLocalDateString());
  const [saving, setSaving] = useState(false);

  const exportPacket = useMemo(
    () =>
      generateChatGptExportPacket(
        {
          profile,
          sessions,
          setLogs,
          bodyMeasurements,
          nutritionLogs,
          recoveryLogs,
          customExercises,
        },
        {
          preset,
          includeNutrition,
          includeRecovery,
          daysWindow: 30,
          extraUserGoal: extraGoal,
        }
      ),
    [
      profile,
      sessions,
      setLogs,
      bodyMeasurements,
      nutritionLogs,
      recoveryLogs,
      customExercises,
      preset,
      includeNutrition,
      includeRecovery,
      extraGoal,
    ]
  );

  const handleCopyPacket = async () => {
    try {
      await navigator.clipboard.writeText(exportPacket);
      setCopied(true);
      showToast({
        message: 'Copied 30-day packet — paste it into ChatGPT!',
        tone: 'lime',
      });
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      showToast({
        message: 'Clipboard blocked — expand preview below to copy manually.',
        tone: 'neutral',
      });
      setShowPacketPreview(true);
    }
  };

  const runParse = (raw: string) => {
    setParseError(null);
    const result = parseChatGptWorkoutImport(raw, customExercises);
    if (!result.ok) {
      setPreviewWorkout(null);
      setPreviewItems([]);
      setPreviewNewExercises([]);
      setPreviewWarnings([]);
      setParseError(result.error);
      return;
    }
    setPreviewWorkout(result.workout);
    setPreviewItems(result.items);
    setPreviewNewExercises(result.newExercises);
    setPreviewWarnings(result.warnings);
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        showToast({ message: 'Clipboard is empty.', tone: 'neutral' });
        return;
      }
      setPasteText(text);
      runParse(text);
    } catch {
      showToast({
        message: 'Tap the text box and paste manually (Ctrl+V / Long-press Paste).',
        tone: 'neutral',
      });
    }
  };

  const handleLoadSample = () => {
    setPasteText(SAMPLE_CHATGPT_REPLY);
    runParse(SAMPLE_CHATGPT_REPLY);
  };

  const updatePreviewItem = (
    idx: number,
    patch: Partial<{ setsMin: number; setsMax: number; targetMin: number; targetMax: number }>
  ) => {
    setPreviewItems((prev) =>
      prev.map((item, i) =>
        i === idx
          ? {
              ...item,
              templateExercise: {
                ...item.templateExercise,
                ...patch,
              },
            }
          : item
      )
    );
  };

  const removePreviewItem = (idx: number) => {
    setPreviewItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const persistImportedWorkout = async (
    action: 'save' | 'start' | 'schedule'
  ) => {
    if (!previewWorkout || previewItems.length === 0) return;
    setSaving(true);
    try {
      const finalWorkout = await saveImportedWorkoutToDb({
        workout: previewWorkout,
        items: previewItems,
        newExercises: previewNewExercises,
        scheduleDate: action === 'schedule' ? scheduleDate : undefined,
      });

      if (user) {
        void syncNow();
      }

      setPasteText('');
      setPreviewWorkout(null);
      setPreviewItems([]);
      setPreviewNewExercises([]);
      setPreviewWarnings([]);

      if (action === 'start') {
        showToast({ message: `Starting ${finalWorkout.name}!`, tone: 'lime' });
        onStartWorkout(finalWorkout);
      } else if (action === 'schedule') {
        showToast({
          message: `Saved & scheduled "${finalWorkout.name}" on ${formatShortDate(scheduleDate)}`,
          tone: 'lime',
        });
      } else {
        showToast({
          message: `Saved "${finalWorkout.name}" to Custom Workouts`,
          tone: 'lime',
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCustomWorkout = async (workout: WorkoutTemplate) => {
    await db.customWorkouts.delete(workout.id);
    if (user) {
      void syncNow();
    }
    showToast({ message: `Removed "${workout.name}"`, tone: 'neutral' });
  };

  const handleScheduleExisting = async (workout: WorkoutTemplate) => {
    const today = getLocalDateString();
    await db.scheduleOverrides.put({
      id: `ovr-${today}`,
      date: today,
      templateId: workout.id,
      reason: 'Scheduled from AI Coach Bridge',
      createdAt: new Date().toISOString(),
    });
    if (user) {
      void syncNow();
    }
    showToast({
      message: `Scheduled "${workout.name}" for today!`,
      tone: 'lime',
    });
  };

  return (
    <div className="space-y-6">
      {/* Intro Banner */}
      <div className="rounded-2xl bg-[#11150F] border border-[#9FE823]/30 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 overflow-hidden">
        <div className="space-y-1.5 min-w-0 flex-1 max-w-2xl">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="lime">
              <Sparkles className="w-3 h-3" /> 2-Way ChatGPT Bridge
            </Badge>
            <Badge tone="neutral">
              <ShieldCheck className="w-3 h-3" /> Zero API Keys · Privacy-Safe
            </Badge>
          </div>
          <h2 className="text-lg sm:text-xl font-display font-extrabold tracking-tight text-white break-words">
            Coach with ChatGPT, Train in Calisthenics 365
          </h2>
          <p className="text-xs sm:text-sm text-[#A5A5AA] leading-relaxed break-words">
            Copy your last 30 days of stats into ChatGPT, then paste ChatGPT&apos;s reply right back
            here to auto-import the workout (matching your library and auto-creating any new
            exercises).
          </p>
        </div>
        <a
          href="https://chatgpt.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="pressable min-h-[42px] inline-flex items-center gap-1.5 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] px-4 py-2 text-xs font-semibold text-white"
        >
          Open ChatGPT <ExternalLink className="w-3.5 h-3.5 text-[#9FE823]" />
        </a>
      </div>

      {/* Main 2-Step Grid */}
      <div className="grid lg:grid-cols-12 gap-5">
        {/* STEP 1: EXPORT TO CHATGPT */}
        <Card className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#9FE823]">
                Step 1 · Export
              </p>
              <h3 className="text-xl font-display font-bold tracking-tight text-white">
                Copy Coaching Packet
              </h3>
            </div>
            <span className="text-[11px] font-mono text-[#A5A5AA] bg-[#060709] border border-[#262930] px-2.5 py-1 rounded-full">
              Last 30 days
            </span>
          </div>

          {/* 4 Prompt Presets */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#D1D5DB]">Choose Coaching Mode</p>
            <div className="grid grid-cols-2 gap-2">
              {AI_PROMPT_PRESETS.map((item) => {
                const active = preset === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPreset(item.id)}
                    className={`pressable text-left rounded-xl p-3 border transition-colors ${
                      active
                        ? 'bg-[#121710] border-[#9FE823]/60 text-white'
                        : 'bg-[#060709] border-[#262930] text-[#A5A5AA] hover:border-[#4A4E57] hover:text-white'
                    }`}
                  >
                    <p
                      className={`text-xs font-bold ${
                        active ? 'text-[#D4FF94]' : 'text-white'
                      }`}
                    >
                      {item.label}
                    </p>
                    <p className="text-[11px] text-[#A5A5AA] mt-0.5 leading-snug">
                      {item.shortDesc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Specific Request */}
          <div>
            <label
              htmlFor="ai-extra-goal"
              className="block text-xs font-semibold text-[#D1D5DB] mb-1.5"
            >
              Optional Note for ChatGPT
            </label>
            <input
              id="ai-extra-goal"
              type="text"
              value={extraGoal}
              onChange={(e) => setExtraGoal(e.target.value)}
              placeholder="e.g., Focus on core & push-ups, 25 mins max, wrists are slightly tight"
              className="w-full min-h-[44px] rounded-xl bg-[#060709] border border-[#262930] px-3.5 py-2.5 text-sm text-white placeholder:text-[#71717A]"
            />
          </div>

          {/* Privacy-safe Toggles */}
          <div className="grid sm:grid-cols-2 gap-2.5">
            <SquashToggle
              checked={includeNutrition}
              onChange={setIncludeNutrition}
              label="Include Nutrition (30d)"
              description="Protein avg & recent foods"
            />
            <SquashToggle
              checked={includeRecovery}
              onChange={setIncludeRecovery}
              label="Include Recovery (30d)"
              description="Sleep, readiness & soreness"
            />
          </div>

          {/* Primary Copy CTA */}
          <button
            type="button"
            onClick={handleCopyPacket}
            className="pressable btn-electric-lime w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full text-sm py-3"
          >
            <BlurIconSwap stateKey={copied ? 'copied' : 'copy'}>
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </BlurIconSwap>
            {copied ? 'Copied! Now Paste in ChatGPT' : 'Copy Packet for ChatGPT'}
          </button>

          {/* Collapsible Live Preview */}
          <div className="border-t border-[#222731] pt-3">
            <button
              type="button"
              onClick={() => setShowPacketPreview((v) => !v)}
              className="w-full flex items-center justify-between text-xs font-semibold text-[#9CA3AF] hover:text-[#F3F4F6] py-1"
            >
              <span>Inspect Privacy-Safe Export Packet ({exportPacket.length} chars)</span>
              {showPacketPreview ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
            {showPacketPreview && (
              <pre className="mt-2 max-h-60 overflow-y-auto rounded-xl bg-[#0B0D10] border border-[#222731] p-3 text-[11px] font-mono text-[#D1D5DB] whitespace-pre-wrap leading-relaxed">
                {exportPacket}
              </pre>
            )}
          </div>
        </Card>

        {/* STEP 2: PASTE FROM CHATGPT & AUTO-IMPORT */}
        <Card className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-[#A3E635]">
                Step 2 · Import
              </p>
              <h3 className="text-xl font-bold uppercase tracking-wide text-[#F3F4F6]">
                Paste ChatGPT Reply
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePasteFromClipboard}
                className="pressable min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-[#1F242D] hover:bg-[#29303C] px-3 py-1.5 text-xs font-semibold text-[#E5E7EB]"
              >
                <ClipboardPaste className="w-3.5 h-3.5 text-[#A3E635]" /> Paste
              </button>
              <button
                type="button"
                onClick={handleLoadSample}
                className="pressable min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-[#101216] hover:bg-[#1B2028] border border-[#262B35] px-3 py-1.5 text-xs font-semibold text-[#9CA3AF] hover:text-[#F3F4F6]"
              >
                <Wand2 className="w-3.5 h-3.5 text-sky-400" /> Sample
              </button>
            </div>
          </div>

          <textarea
            value={pasteText}
            onChange={(e) => {
              const next = e.target.value;
              setPasteText(next);
              if (parseError) setParseError(null);
              if (!next.trim() && previewWorkout) {
                setPreviewWorkout(null);
                setPreviewItems([]);
                setPreviewNewExercises([]);
                setPreviewWarnings([]);
              }
            }}
            rows={6}
            placeholder="Paste ChatGPT's entire message here (intro text + ```json ... ``` block). Calisthenics 365 will automatically extract the workout!"
            className="w-full rounded-xl bg-[#101216] border border-[#262B35] p-3.5 text-xs font-mono text-[#E5E7EB] placeholder:text-[#6B7280] leading-relaxed"
          />

          <ErrorShake error={parseError} />

          <button
            type="button"
            disabled={!pasteText.trim()}
            onClick={() => runParse(pasteText)}
            className="pressable w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F242D] hover:bg-[#29303C] disabled:opacity-45 text-[#F3F4F6] border border-[#2F3645] font-semibold text-sm py-2.5"
          >
            <Sparkles className="w-4 h-4 text-[#A3E635]" /> Parse &amp; Preview Workout
          </button>

          {/* Visual Preview Card */}
          {previewWorkout && previewItems.length > 0 && (
            <div className="rounded-2xl bg-[#101216] border border-[#A3E635]/40 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#222731]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="neutral">Preview Only · Not Saved Yet</Badge>
                  <Badge tone="lime">
                    {previewItems.length} {previewItems.length === 1 ? 'Exercise' : 'Exercises'}
                  </Badge>
                  <span className="text-[11px] font-mono text-[#9CA3AF]">
                    {previewItems.reduce((sum, item) => sum + item.templateExercise.setsMax, 0)}{' '}
                    sets · ~{previewWorkout.estimatedDurationMin} min
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge tone="lime">
                    {previewItems.filter((i) => !i.isNewCustom).length} Matched
                  </Badge>
                  {previewItems.some((i) => i.isNewCustom) && (
                    <Badge tone="sky">
                      +{previewItems.filter((i) => i.isNewCustom).length} New Custom
                    </Badge>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#A3E635] mb-1">
                    Planned Workout Name (Confirm Below to Save)
                  </label>
                  <input
                    type="text"
                    value={previewWorkout.name}
                    onChange={(e) =>
                      setPreviewWorkout({ ...previewWorkout, name: e.target.value })
                    }
                    className="w-full min-h-[40px] rounded-xl bg-[#15181D] border border-[#262B35] px-3 py-1.5 text-sm font-bold text-[#F3F4F6]"
                  />
                </div>
              </div>

              {previewWorkout.coachNotes && (
                <p className="text-xs text-[#9CA3AF] bg-[#15181D] border border-[#222731] rounded-xl px-3 py-2 leading-relaxed">
                  {previewWorkout.coachNotes}
                </p>
              )}

              {previewWarnings.length > 0 && (
                <p className="text-[11px] text-amber-300">{previewWarnings.join(' ')}</p>
              )}

              <ul className="space-y-2">
                {previewItems.map((item, idx) => {
                  const te = item.templateExercise;
                  const unitLabel = te.trackingType.includes('seconds')
                    ? 'sec'
                    : te.trackingType === 'minutes'
                      ? 'min'
                      : 'reps';
                  const perSideSuffix = te.trackingType.includes('per_side') ? '/side' : '';
                  const setsDisplay =
                    te.setsMin === te.setsMax ? `${te.setsMax}` : `${te.setsMin}–${te.setsMax}`;
                  const targetDisplay =
                    te.targetMin === te.targetMax
                      ? `${te.targetMax}`
                      : `${te.targetMin}–${te.targetMax}`;

                  return (
                    <li
                      key={`${item.exercise.id}-${idx}`}
                      className="rounded-xl bg-[#15181D] border border-[#222731] p-3 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-[#F3F4F6]">
                              {idx + 1}. {item.exercise.name}
                            </span>
                            <Badge tone={item.isNewCustom ? 'sky' : 'lime'}>
                              {item.isNewCustom ? 'New Custom' : 'Matched Library'}
                            </Badge>
                          </div>
                          <p className="text-[11px] font-mono text-[#D4FF94] mt-1">
                            {setsDisplay} sets × {targetDisplay} {unitLabel}
                            {perSideSuffix}
                            {te.restSeconds > 0 ? ` · ${te.restSeconds}s rest` : ''}
                          </p>
                          {te.notes && (
                            <p className="text-[11px] text-[#9CA3AF] mt-1 leading-snug">
                              {te.notes}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removePreviewItem(idx)}
                          aria-label={`Remove ${item.exercise.name}`}
                          className="pressable shrink-0 w-8 h-8 flex items-center justify-center rounded-lg bg-[#1F242D] text-[#9CA3AF] hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#222731]/70">
                        <span className="text-[10px] uppercase tracking-wider text-[#6B7280] mr-1">
                          Adjust
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={8}
                          aria-label={`Sets for ${item.exercise.name}`}
                          value={te.setsMax}
                          onChange={(e) => {
                            const v = Math.max(1, Math.min(8, Number(e.target.value) || 1));
                            updatePreviewItem(idx, { setsMin: v, setsMax: v });
                          }}
                          className="w-12 h-8 rounded-lg bg-[#0E1013] border border-[#262B35] text-center text-xs font-mono text-[#F3F4F6]"
                        />
                        <span className="text-[11px] text-[#6B7280]">sets ×</span>
                        <input
                          type="number"
                          min={1}
                          max={300}
                          aria-label={`Target for ${item.exercise.name}`}
                          value={te.targetMax}
                          onChange={(e) => {
                            const v = Math.max(1, Number(e.target.value) || 1);
                            updatePreviewItem(idx, {
                              targetMin: Math.min(te.targetMin, v),
                              targetMax: v,
                            });
                          }}
                          className="w-14 h-8 rounded-lg bg-[#0E1013] border border-[#262B35] text-center text-xs font-mono text-[#F3F4F6]"
                        />
                        <span className="text-[11px] text-[#9CA3AF]">
                          {unitLabel}
                          {perSideSuffix}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => persistImportedWorkout('start')}
                  className="pressable flex-1 min-w-[140px] min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#0E1013] font-bold text-xs px-4 py-2.5"
                >
                  <Play className="w-3.5 h-3.5 fill-current" /> Save &amp; Start Now
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => persistImportedWorkout('save')}
                  className="pressable min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1F242D] hover:bg-[#29303C] text-[#F3F4F6] font-semibold text-xs px-4 py-2.5"
                >
                  Save Workout
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-[#222731] pt-3">
                <input
                  type="date"
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  aria-label="Schedule date"
                  className="min-h-[40px] rounded-xl bg-[#15181D] border border-[#262B35] px-3 py-1.5 text-xs text-[#F3F4F6]"
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => persistImportedWorkout('schedule')}
                  className="pressable min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#15181D] hover:bg-[#1F242D] border border-[#2F3645] px-3.5 py-1.5 text-xs font-semibold text-[#BEF264]"
                >
                  <CalendarPlus className="w-3.5 h-3.5" /> Save &amp; Schedule on Date
                </button>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Saved AI & Custom Workouts */}
      {customWorkouts.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold uppercase tracking-wide text-[#F3F4F6]">
              Saved AI &amp; Custom Workouts ({customWorkouts.length})
            </h3>
            <span className="text-xs text-[#9CA3AF]">
              Non-destructive · Workout A &amp; B stay untouched
            </span>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            {customWorkouts.map((cw) => (
              <Card key={cw.id} className="flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <Badge tone="sky">AI Coach Custom</Badge>
                    <span className="text-xs text-[#9CA3AF]">
                      ~{cw.estimatedDurationMin} min · {cw.exercises.length} exercises
                    </span>
                  </div>
                  <h4 className="text-lg font-bold text-[#F3F4F6]">{cw.name}</h4>
                  <p className="text-xs text-[#9CA3AF] mt-0.5">{cw.subtitle}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#222731]">
                  <button
                    type="button"
                    onClick={() => onStartWorkout(cw)}
                    className="pressable flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#0E1013] font-bold text-xs px-3 py-2"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" /> Start Now
                  </button>
                  <button
                    type="button"
                    onClick={() => handleScheduleExisting(cw)}
                    className="pressable min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1F242D] hover:bg-[#29303C] text-[#E5E7EB] font-semibold text-xs px-3 py-2"
                  >
                    <CalendarPlus className="w-3.5 h-3.5 text-[#A3E635]" /> Today
                  </button>
                  <HoldToConfirmButton
                    label="Hold Delete"
                    holdingLabel="Deleting..."
                    onConfirm={() => handleDeleteCustomWorkout(cw)}
                    tone="rose"
                    className="!min-h-[42px] !py-2 !px-3 !text-xs"
                  />
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
