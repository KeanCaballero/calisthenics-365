import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  Eraser,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { EXERCISES } from '../data/exercises';
import { useAuth } from '../context/AuthContext';
import { useActivePlanSetup, usePlanSetups, useScheduleOverrides } from '../hooks/useAppData';
import { getPlanScheduleSummary } from '../services/metrics';
import {
  applyPlanSetup,
  buildPlanApplyDiff,
  deletePlanDraft,
  revertPlanSetup,
  savePlanDraft,
} from '../services/planApply';
import {
  generatePlanBuilderPromptForChatGpt,
  OFFICIAL_90_DAY_EXAMPLE_NAME,
  OFFICIAL_90_DAY_EXAMPLE_PROMPT,
  parseFitnessPlanPrompt,
  validatePlanConfig,
} from '../services/planParser';
import type {
  CalisthenicsPlanSchemaV1,
  Exercise,
  PlanSetupRecord,
  PlanSourceFormat,
  UserProfile,
  WorkoutTemplate,
} from '../types';
import { BlurIconSwap, ErrorShake } from './MicroInteractions';
import { PromptToPlanHistory } from './PromptToPlanHistory';
import { PromptToPlanPreview } from './PromptToPlanPreview';
import { useToast } from './ToastProvider';
import { Badge, Card } from './UiPrimitives';

interface Props {
  profile: UserProfile;
  customExercises: Exercise[];
  customWorkouts: WorkoutTemplate[];
}

export const PromptToPlanPanel: React.FC<Props> = ({
  profile,
  customExercises,
  customWorkouts,
}) => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user, syncNow } = useAuth();
  const planSetups = usePlanSetups();
  const activePlan = useActivePlanSetup(profile.activePlanId);
  const scheduleOverrides = useScheduleOverrides();

  // Step 1: ChatGPT Plan-Builder Helper
  const [showBuilderHelper, setShowBuilderHelper] = useState(false);
  const [builderGoal, setBuilderGoal] = useState('');
  const [copiedBuilder, setCopiedBuilder] = useState(false);

  // Step 2: Prompt Input & Parsed Preview State
  const [rawPrompt, setRawPrompt] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [editablePlan, setEditablePlan] = useState<CalisthenicsPlanSchemaV1 | null>(null);
  const [sourceFormat, setSourceFormat] = useState<PlanSourceFormat>('natural_language');
  const [editingDraftId, setEditingDraftId] = useState<string | undefined>(undefined);
  const [overrideConflictMode, setOverrideConflictMode] = useState<'keep' | 'replace_future'>(
    'keep'
  );
  const [confirmedApply, setConfirmedApply] = useState(false);
  const [applying, setApplying] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [revertingId, setRevertingId] = useState<string | null>(null);

  // Step 3: Inline Success View
  const [appliedSuccess, setAppliedSuccess] = useState<PlanSetupRecord | null>(null);

  const catalog = useMemo(() => [...EXERCISES, ...customExercises], [customExercises]);

  const builderPrompt = useMemo(
    () => generatePlanBuilderPromptForChatGpt(profile, builderGoal),
    [profile, builderGoal]
  );

  const liveValidation = useMemo(() => {
    if (!editablePlan) return null;
    return validatePlanConfig(editablePlan, customExercises, sourceFormat);
  }, [editablePlan, customExercises, sourceFormat]);

  const liveDiff = useMemo(() => {
    if (!editablePlan) return null;
    return buildPlanApplyDiff(
      editablePlan,
      profile,
      activePlan ?? null,
      scheduleOverrides,
      customWorkouts,
      customExercises
    );
  }, [editablePlan, profile, activePlan, scheduleOverrides, customWorkouts, customExercises]);

  const successScheduleSummary = useMemo(() => {
    if (!appliedSuccess) return null;
    return getPlanScheduleSummary(
      appliedSuccess.plan,
      customWorkouts,
      profile.availableEquipment,
      profile.intensityLevel ?? 'moderate'
    );
  }, [appliedSuccess, customWorkouts, profile.availableEquipment, profile.intensityLevel]);

  const handleCopyBuilderPrompt = async () => {
    try {
      await navigator.clipboard.writeText(builderPrompt);
      setCopiedBuilder(true);
      showToast({
        message: 'Copied Plan-Builder prompt — paste it into ChatGPT!',
        tone: 'lime',
      });
      window.setTimeout(() => setCopiedBuilder(false), 2400);
    } catch {
      showToast({
        message: 'Clipboard blocked — expand preview to copy manually.',
        tone: 'neutral',
      });
      setShowBuilderHelper(true);
    }
  };

  const handleAnalyze = (inputText: string = rawPrompt) => {
    setParseError(null);
    setAppliedSuccess(null);
    setConfirmedApply(false);

    if (!inputText.trim()) {
      setEditablePlan(null);
      setParseError('Prompt is empty. Paste your challenge prompt or load the 90-day example.');
      return;
    }

    const result = parseFitnessPlanPrompt(inputText, customExercises);
    setSourceFormat(result.sourceFormat);
    setEditablePlan(result.plan);
    if (!result.ok && result.errors.length > 0 && !result.plan.challenge.startDate && result.plan.workouts.length === 0) {
      setParseError(result.errors[0]);
    }
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        showToast({ message: 'Clipboard is empty.', tone: 'neutral' });
        return;
      }
      setRawPrompt(text);
      setEditingDraftId(undefined);
      handleAnalyze(text);
    } catch {
      showToast({
        message: 'Tap inside the prompt box and paste manually (Ctrl+V / Long-press Paste).',
        tone: 'neutral',
      });
    }
  };

  const handleLoadExample = () => {
    setRawPrompt(OFFICIAL_90_DAY_EXAMPLE_PROMPT);
    setEditingDraftId(undefined);
    handleAnalyze(OFFICIAL_90_DAY_EXAMPLE_PROMPT);
    showToast({ message: `Loaded "${OFFICIAL_90_DAY_EXAMPLE_NAME}"`, tone: 'lime' });
  };

  const handleClear = () => {
    setRawPrompt('');
    setParseError(null);
    setEditablePlan(null);
    setEditingDraftId(undefined);
    setConfirmedApply(false);
    setAppliedSuccess(null);
  };

  const handleSaveDraft = async () => {
    if (!editablePlan) return;
    setSavingDraft(true);
    try {
      const saved = await savePlanDraft({
        rawPrompt,
        plan: editablePlan,
        sourceFormat,
        draftId: editingDraftId,
      });
      setEditingDraftId(saved.id);
      if (user) void syncNow();
      showToast({ message: `Saved draft "${saved.name}"`, tone: 'lime' });
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Failed to save draft.',
        tone: 'neutral',
      });
    } finally {
      setSavingDraft(false);
    }
  };

  const handleApplyPlan = async () => {
    if (!editablePlan) return;
    setApplying(true);
    setParseError(null);
    try {
      const { setup } = await applyPlanSetup({
        rawPrompt,
        plan: editablePlan,
        sourceFormat,
        overrideConflictMode,
        existingDraftId: editingDraftId,
      });
      if (user) void syncNow();
      setAppliedSuccess(setup);
      setEditablePlan(null);
      setEditingDraftId(undefined);
      setConfirmedApply(false);
      showToast({ message: `Applied "${setup.name}" to Calisthenics 365!`, tone: 'lime' });
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Failed to apply plan setup.');
    } finally {
      setApplying(false);
    }
  };

  const handleReopenSetup = (setup: PlanSetupRecord) => {
    setAppliedSuccess(null);
    setRawPrompt(setup.rawPrompt);
    setEditablePlan(setup.plan);
    setSourceFormat(setup.sourceFormat);
    setEditingDraftId(setup.status === 'draft' ? setup.id : undefined);
    setConfirmedApply(false);
    setParseError(null);
    showToast({
      message:
        setup.status === 'draft'
          ? `Reopened draft "${setup.name}"`
          : `Loaded editable copy of "${setup.name}"`,
      tone: 'neutral',
    });
  };

  const handleDeleteDraft = async (draftId: string) => {
    await deletePlanDraft(draftId);
    if (editingDraftId === draftId) setEditingDraftId(undefined);
    if (user) void syncNow();
    showToast({ message: 'Draft deleted', tone: 'neutral' });
  };

  const handleRevertActive = async (setupId: string) => {
    setRevertingId(setupId);
    try {
      await revertPlanSetup(setupId);
      if (user) void syncNow();
      setAppliedSuccess(null);
      showToast({
        message: 'Reverted to your previous setup (all workout & nutrition logs preserved).',
        tone: 'lime',
      });
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Could not revert setup.',
        tone: 'neutral',
      });
    } finally {
      setRevertingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Intro Banner + Step 1 ChatGPT Plan-Builder Helper */}
      <Card className="border-[#9FE823]/30 bg-[#11150F] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5 min-w-0 flex-1 max-w-2xl">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone="lime">
                <Sparkles className="w-3 h-3" /> Prompt-to-Plan
              </Badge>
              <Badge tone="neutral">
                <ShieldCheck className="w-3 h-3" /> Local Parser · Zero API Keys
              </Badge>
            </div>
            <h2 className="text-lg sm:text-xl font-display font-extrabold tracking-tight text-white">
              Configure Your Entire Challenge From One Prompt
            </h2>
            <p className="text-xs sm:text-sm text-[#A5A5AA] leading-relaxed">
              Paste a full challenge prompt or ChatGPT plan below. Calisthenics 365 extracts your
              profile, phases, workouts, schedule, nutrition, and recovery targets locally for
              review before applying.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyBuilderPrompt}
              className="pressable min-h-[40px] inline-flex items-center gap-1.5 rounded-full bg-[#9FE823] hover:bg-[#B4F244] text-[#090A0C] px-4 py-2 text-xs font-bold"
            >
              <BlurIconSwap stateKey={copiedBuilder ? 'copied' : 'copy'}>
                {copiedBuilder ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              </BlurIconSwap>
              {copiedBuilder ? 'Copied for ChatGPT!' : 'Copy Plan-Builder Prompt'}
            </button>
            <a
              href="https://chatgpt.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="pressable min-h-[40px] inline-flex items-center gap-1.5 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] px-3.5 py-2 text-xs font-semibold text-white"
            >
              Open ChatGPT <ExternalLink className="w-3.5 h-3.5 text-[#9FE823]" />
            </a>
          </div>
        </div>

        <div className="border-t border-[#222731] pt-3">
          <button
            type="button"
            onClick={() => setShowBuilderHelper((v) => !v)}
            className="w-full flex items-center justify-between text-xs font-semibold text-[#9CA3AF] hover:text-white"
          >
            <span>Customize Plan-Builder Goal &amp; Inspect ChatGPT Prompt ({builderPrompt.length} chars)</span>
            {showBuilderHelper ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {showBuilderHelper && (
            <div className="mt-3 space-y-2.5">
              <input
                type="text"
                value={builderGoal}
                onChange={(e) => setBuilderGoal(e.target.value)}
                placeholder="Optional: e.g., 90-day home strength challenge, Mon/Wed/Fri, no pull-up bar, 100g protein"
                className="w-full min-h-[40px] rounded-xl bg-[#0A0C0F] border border-[#262B35] px-3 py-2 text-xs text-white placeholder:text-[#71717A]"
              />
              <pre className="max-h-52 overflow-y-auto rounded-xl bg-[#0A0C0F] border border-[#222731] p-3 text-[11px] font-mono text-[#D1D5DB] whitespace-pre-wrap leading-relaxed">
                {builderPrompt}
              </pre>
            </div>
          )}
        </div>
      </Card>

      {/* Inline Success Experience (shown only after verified Dexie commit) */}
      {appliedSuccess && (
        <Card className="border-[#9FE823]/60 bg-[#11170E] space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <Badge tone="lime">
                <CheckCircle2 className="w-3.5 h-3.5" /> Plan Applied &amp; Persisted
              </Badge>
              <h3 className="text-2xl font-display font-extrabold text-white mt-1">
                {appliedSuccess.name}
              </h3>
              <p className="text-xs text-[#A5A5AA]">
                {appliedSuccess.plan.challenge.startDate} → {appliedSuccess.plan.challenge.endDate}{' '}
                · {appliedSuccess.plan.challenge.durationDays} days (
                {appliedSuccess.plan.challenge.timezone})
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAppliedSuccess(null)}
              className="pressable text-xs font-semibold text-[#9CA3AF] hover:text-white px-3 py-1.5 rounded-lg bg-[#16191E] border border-[#262930]"
            >
              Start Another Setup
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-[#0A0C0F] border border-[#222731] p-3">
              <p className="text-[10px] font-mono uppercase text-[#9CA3AF]">Challenge Days</p>
              <p className="text-xl font-display font-extrabold text-white mt-0.5">
                {appliedSuccess.summary.durationDays}
              </p>
            </div>
            <div className="rounded-xl bg-[#0A0C0F] border border-[#222731] p-3">
              <p className="text-[10px] font-mono uppercase text-[#9CA3AF]">Training Phases</p>
              <p className="text-xl font-display font-extrabold text-white mt-0.5">
                {appliedSuccess.summary.phaseCount}
              </p>
            </div>
            <div className="rounded-xl bg-[#0A0C0F] border border-[#222731] p-3">
              <p className="text-[10px] font-mono uppercase text-[#9CA3AF]">Workout Templates</p>
              <p className="text-xl font-display font-extrabold text-white mt-0.5">
                {appliedSuccess.appliedTemplateIds.length}
              </p>
            </div>
            <div className="rounded-xl bg-[#0A0C0F] border border-[#222731] p-3">
              <p className="text-[10px] font-mono uppercase text-[#9CA3AF]">Protein Target</p>
              <p className="text-xl font-display font-extrabold text-[#D4FF94] mt-0.5">
                {appliedSuccess.plan.nutrition.proteinTargetGrams
                  ? `${appliedSuccess.plan.nutrition.proteinTargetGrams.min}–${appliedSuccess.plan.nutrition.proteinTargetGrams.max}g`
                  : 'Existing'}
              </p>
            </div>
          </div>

          {successScheduleSummary?.nextActivity && (
            <div className="rounded-xl bg-[#0A0C0F] border border-[#9FE823]/30 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#9CA3AF]">Next Scheduled Activity</span>
              <span className="font-semibold text-white">
                <span className="font-mono text-[#D4FF94] mr-2">
                  {successScheduleSummary.nextActivity.date}
                </span>
                {successScheduleSummary.nextActivity.label ||
                  successScheduleSummary.nextActivity.templateName}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/program')}
              className="pressable btn-electric-lime min-h-[46px] inline-flex items-center gap-2 rounded-full px-6 text-sm font-bold"
            >
              Go to My Challenge <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/calendar')}
              className="pressable min-h-[46px] inline-flex items-center gap-2 rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] px-5 text-xs font-semibold text-white"
            >
              <Calendar className="w-4 h-4 text-[#9FE823]" /> View Workout Schedule
            </button>
          </div>
        </Card>
      )}

      {/* Prompt Input Card */}
      {!appliedSuccess && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xl font-display font-bold text-white">Build Your Fitness Plan</h3>
              <p className="text-xs text-[#A5A5AA] mt-0.5">
                Paste your workout challenge, fitness goals, or training instructions. Calisthenics
                365 will analyze your prompt and prepare your personalized program.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handlePasteClipboard}
                className="pressable min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-[#1F242D] hover:bg-[#29303C] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <ClipboardPaste className="w-3.5 h-3.5 text-[#9FE823]" /> Paste
              </button>
              <button
                type="button"
                onClick={handleLoadExample}
                className="pressable min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-[#121710] hover:bg-[#192115] border border-[#9FE823]/40 px-3 py-1.5 text-xs font-semibold text-[#D4FF94]"
              >
                <Wand2 className="w-3.5 h-3.5" /> Load 90-Day Example
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={!rawPrompt && !editablePlan}
                className="pressable min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-[#101216] hover:bg-[#1A1E26] border border-[#262B35] px-3 py-1.5 text-xs font-semibold text-[#9CA3AF] hover:text-white disabled:opacity-40"
              >
                <Eraser className="w-3.5 h-3.5" /> Clear
              </button>
            </div>
          </div>

          <textarea
            value={rawPrompt}
            onChange={(e) => {
              setRawPrompt(e.target.value);
              if (parseError) setParseError(null);
            }}
            rows={9}
            placeholder="Example: Create a 90-day beginner calisthenics challenge. I want to train at home without equipment, improve my strength, build an athletic physique, and track my progress..."
            className="w-full rounded-xl bg-[#0A0C0F] border border-[#262B35] p-3.5 text-xs font-mono text-[#E5E7EB] placeholder:text-[#6B7280] leading-relaxed"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9CA3AF]">
            <span>Supports structured natural language &amp; calisthenics365-plan v1 JSON blocks</span>
            <span className="font-mono tabular-nums">{rawPrompt.length.toLocaleString()} chars</span>
          </div>

          <ErrorShake error={parseError} />

          <button
            type="button"
            disabled={!rawPrompt.trim()}
            onClick={() => handleAnalyze(rawPrompt)}
            className="pressable btn-electric-lime w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full text-sm font-bold disabled:opacity-40"
          >
            <Sparkles className="w-4 h-4" /> Analyze &amp; Generate Plan
          </button>
        </Card>
      )}

      {/* Editable Plan Preview & Conflict Diff */}
      {!appliedSuccess && editablePlan && liveValidation && liveDiff && (
        <PromptToPlanPreview
          plan={editablePlan}
          validation={liveValidation}
          diff={liveDiff}
          overrideConflictMode={overrideConflictMode}
          onChangeOverrideConflictMode={setOverrideConflictMode}
          confirmedApply={confirmedApply}
          onChangeConfirmedApply={setConfirmedApply}
          applying={applying}
          savingDraft={savingDraft}
          onChangePlan={(next) => {
            setEditablePlan(next);
            setConfirmedApply(false);
          }}
          onApply={handleApplyPlan}
          onSaveDraft={handleSaveDraft}
          catalog={catalog}
        />
      )}

      {/* Setup History & Drafts */}
      <PromptToPlanHistory
        setups={planSetups}
        onReopen={handleReopenSetup}
        onDeleteDraft={handleDeleteDraft}
        onRevertActive={handleRevertActive}
        revertingId={revertingId}
      />
    </div>
  );
};
