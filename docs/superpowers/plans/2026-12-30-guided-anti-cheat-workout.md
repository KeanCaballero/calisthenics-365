# Hands-Free Anti-Cheat Guided Workout Coach Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade `/workouts` (`ActiveWorkoutSession`) into a hands-free, anti-cheat Guided Workout Coach where per-exercise tempo, the 2.5D animated athlete, Voice Coach rep/hold callouts, set logging, and unskippable rest timers run in 1:1 lockstep.

**Architecture:** Extract all guided-workout timing and transition rules into a pure, deterministic state machine (`src/services/guidedWorkoutEngine.ts`) driven by a single `performance.now()` delta clock hook (`src/hooks/useGuidedWorkoutEngine.ts`). Pass the engine's exact `0 → 1` rep progress directly into `ExerciseIllustration` via a new `controlledProgress` prop so visual animation and speech never drift, and wire `ActiveWorkoutSession.tsx` to enforce pre-start target locking, hands-free auto-looping, Hit Failure partial logging, and rest-time RIR rating.

**Tech Stack:** React 19, TypeScript 5.7, Vite 6, Tailwind CSS 4, `motion/react`, Dexie (IndexedDB), Web Speech API (`window.speechSynthesis`), Vitest 3.

**Spec:** [docs/superpowers/specs/2026-12-30-guided-anti-cheat-workout-design.md](../specs/2026-12-30-guided-anti-cheat-workout-design.md)

## Global Constraints

- Offline-first PWA: zero external audio files, zero camera/ML dependencies, zero IndexedDB/Supabase schema changes (`WorkoutSession`, `SetLog` unchanged).
- StrictMode safety: zero side effects inside React `setState` updaters; all timer ticks driven by `performance.now()` deltas with ref guards for speech/chime emission.
- Backwards compatibility: `ExerciseIllustration` without `controlledProgress` must retain its existing self-looping rAF behavior in `ExerciseLibraryTab` and `ExerciseDetailModal`.
- Audio degradation: muting Voice Coach or lacking `speechSynthesis` must never block or slow down guided progression.
- Existing scripts must stay green: `npm test` (`vitest run`), `npm run typecheck` (`tsc -b --noEmit`), and `npm run build` (`tsc -b && vite build`).

## Review Focus

- **Page refresh mid-rest or mid-set:** Refreshing during `resting` must hydrate directly into a locked `paused` state with remaining `restSecondsLeft` intact so refreshing cannot skip rest or unlock target editing (pinned in Task 2 & Task 4).
- **Tab backgrounding / huge frame delta:** Switching away from the tab must auto-pause the engine, and `tickGuidedState` must clamp `dtMs` to `<= 100ms` so a backgrounded frame jump can never credit multiple fake reps at once (pinned in Task 2).
- **Hit Failure at 0 completed reps or mid-per-side exercise:** Tapping Hit Failure during Rep 1 (0 completed) logs `0` and still triggers rest; tapping Hit Failure on Right side of a `reps_per_side`/`seconds_per_side` exercise logs `Math.min(leftCompleted, rightCompleted)` (pinned in Task 2).
- **Exercises with `restSeconds === 0`:** Must fall back to a 5-second `get_ready` transition instead of instantly snapping into Rep 1 or looping endlessly (pinned in Task 2).
- **End Workout Early with 0 completed sets:** Must disable/hide "Save Partial Workout" and only allow "Hold to Discard" so users cannot farm `+50 XP` without completing at least one set (pinned in Task 4).

---

### Task 1: Per-Exercise Tempo Profiles & Weighted Phase Mapping

**Files:**
- Modify: `src/utils/voiceCoach.ts`
- Test: `src/tests/guidedWorkout.test.ts`

**Interfaces:**
- Consumes: `IllustrationKey` from `src/types/index.ts`, existing `TempoVoiceProfile` and `EXERCISE_TEMPO_PROFILES` in `src/utils/voiceCoach.ts`.
- Produces (exported from `src/utils/voiceCoach.ts`):
  - `TempoVoiceProfile` extended with optional `phaseWeights?: number[]`
  - `EXERCISE_TEMPO_BY_ID: Partial<Record<string, TempoVoiceProfile>>`
  - `getExerciseTempoProfile(exerciseId: string, illustrationKey: IllustrationKey): TempoVoiceProfile`
  - `getTempoPhaseIndex(progress: number, profile: TempoVoiceProfile): number`
  - `getGuidedRepVoiceCue(phaseIdx: number, repNumber: number, targetReps: number, profile: TempoVoiceProfile): { text: string; priority: 'rep' | 'phase' } | null`

- [ ] **Step 1: Write the failing tests in `src/tests/guidedWorkout.test.ts`**

Create `src/tests/guidedWorkout.test.ts` testing:
1. `getExerciseTempoProfile('slow-tempo-pushups', 'pushup')` returns a slower `cycleSec` (`>= 5.0`) and `3s DOWN` label than `getExerciseTempoProfile('standard-pushups', 'pushup')` (`cycleSec === 4.0`).
2. `getExerciseTempoProfile('slow-tempo-squats', 'squat')` returns a slower `cycleSec` (`>= 5.0`) than `getExerciseTempoProfile('bodyweight-squats', 'squat')` (`cycleSec === 4.0`).
3. Unknown/custom exercise IDs fall back cleanly to `EXERCISE_TEMPO_PROFILES[illustrationKey]`.
4. `getTempoPhaseIndex(progress, profile)` respects `phaseWeights` (e.g., `[0.6, 0.2, 0.2]` maps `0.55 → 0`, `0.65 → 1`, `0.85 → 2`) and falls back to equal slices when `phaseWeights` is omitted.
5. `getGuidedRepVoiceCue` returns `{ priority: 'phase' }` on early phases and `{ priority: 'rep', text }` containing the rep number (and `"Last rep"` on final rep) on the final phase.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/tests/guidedWorkout.test.ts`
Expected: FAIL because `getExerciseTempoProfile`, `getTempoPhaseIndex`, and `getGuidedRepVoiceCue` are not exported yet.

- [ ] **Step 3: Implement per-exercise tempo profiles and helpers in `src/utils/voiceCoach.ts`**

Add `phaseWeights?: number[]` to `TempoVoiceProfile`, define `EXERCISE_TEMPO_BY_ID` with calibrated tempos for key exercises (`standard-pushups` 4.0s, `incline-pushups` 3.8s, `slow-tempo-pushups` 5.0s with `[0.6, 0.2, 0.2]`, `diamond-pushups` 4.6s, `archer-pushups` 4.8s, `bodyweight-squats` 4.0s, `slow-tempo-squats` 5.2s with `[0.58, 0.2, 0.22]`, `split-squats` 4.4s, `bulgarian-split-squats` 4.6s, `pistol-squat-progression` 5.0s, `pull-ups` 4.4s, `chin-ups` 4.4s, `inverted-rows` 4.2s, `pike-pushups` 4.4s, `elevated-pike-pushups` 4.6s, `dead-bugs` 5.0s), and implement `getExerciseTempoProfile`, `getTempoPhaseIndex`, and `getGuidedRepVoiceCue`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/tests/guidedWorkout.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/utils/voiceCoach.ts src/tests/guidedWorkout.test.ts
git commit -m "feat(voice): add per-exercise tempo profiles and weighted phase mapping"
```

---

### Task 2: Pure Guided Workout State Machine & Master-Clock Hook

**Files:**
- Create: `src/services/guidedWorkoutEngine.ts`
- Create: `src/hooks/useGuidedWorkoutEngine.ts`
- Modify: `src/tests/guidedWorkout.test.ts`

**Interfaces:**
- Consumes: `TrackingType`, `IllustrationKey`, `TemplateExercise` from `src/types/index.ts`; `getExerciseTempoProfile`, `getTempoPhaseIndex`, `getGuidedRepVoiceCue`, `getRestCountdownVoiceCue`, `getHoldStopwatchVoiceCue`, `speakCoach`, `stopVoiceCoach` from `src/utils/voiceCoach.ts`; `playRestCompleteChime`, `triggerHaptic` from `src/utils/audio.ts`.
- Produces:
  - In `src/services/guidedWorkoutEngine.ts`:
    - `GuidedPhase = 'pre_start' | 'get_ready' | 'active_rep' | 'active_hold' | 'switch_side' | 'resting' | 'workout_complete'`
    - `GuidedSide = 'none' | 'left' | 'right'`
    - `GuidedExercisePlanItem = { exerciseId: string; name: string; illustrationKey: IllustrationKey; trackingType: TrackingType; restSeconds: number; setTargets: number[]; completedSetCount: number; skipped: boolean }`
    - `GuidedCueEvent = { type: 'speak'; text: string; interrupt: boolean; skipIfBusy?: boolean; rate?: number } | { type: 'chime' } | { type: 'haptic'; pattern: number | number[] } | { type: 'set_completed'; exerciseId: string; setIndex: number; completedValue: number; failedEarly: boolean } | { type: 'exercise_preview'; exerciseIndex: number } | { type: 'workout_complete' }`
    - `GuidedEngineState` (serializable for `SavedWorkoutDraft`: `phase`, `isPaused`, `targetsLocked`, `exerciseIndex`, `setIndex`, `side`, `currentRep`, `completedRepsThisSide`, `leftSideCompleted`, `repProgress`, `lastPhaseIdx`, `countdownSecondsLeft`, `holdElapsedSeconds`, `holdTargetSeconds`, `restTotalSeconds`, `restSecondsLeft`, `lastAnnouncedSecond`, `lastCompletedSetRef: { exerciseId: string; setNumber: number } | null`)
    - `createInitialGuidedState(plan: GuidedExercisePlanItem[]): GuidedEngineState`
    - `hydrateGuidedState(saved: Partial<GuidedEngineState>, plan: GuidedExercisePlanItem[]): GuidedEngineState`
    - `startGuidedWorkout(state: GuidedEngineState, plan: GuidedExercisePlanItem[]): { state: GuidedEngineState; events: GuidedCueEvent[] }`
    - `tickGuidedState(state: GuidedEngineState, dtMs: number, plan: GuidedExercisePlanItem[]): { state: GuidedEngineState; events: GuidedCueEvent[] }`
    - `hitFailure(state: GuidedEngineState, plan: GuidedExercisePlanItem[]): { state: GuidedEngineState; events: GuidedCueEvent[] }`
    - `toggleGuidedPause(state: GuidedEngineState, forcePause?: boolean): { state: GuidedEngineState; events: GuidedCueEvent[] }`
    - `addExtraRest(state: GuidedEngineState, extraSeconds: number): GuidedEngineState`
    - `applyPauseSkipExercise(state: GuidedEngineState, planAfterSkip: GuidedExercisePlanItem[]): { state: GuidedEngineState; events: GuidedCueEvent[] }`
    - `applyPauseSwapExercise(state: GuidedEngineState, planAfterSwap: GuidedExercisePlanItem[]): { state: GuidedEngineState; events: GuidedCueEvent[] }`
  - In `src/hooks/useGuidedWorkoutEngine.ts`:
    - `useGuidedWorkoutEngine(options)` returning `{ engine, start, togglePause, triggerHitFailure, extendRest, onExerciseSkipped, onExerciseSwapped }` and managing `requestAnimationFrame`, `visibilitychange` auto-pause, `navigator.wakeLock?.request('screen')`, and `GuidedCueEvent` dispatch.

- [ ] **Step 1: Write the failing state-machine tests in `src/tests/guidedWorkout.test.ts`**

Add a `describe('Guided Workout Anti-Cheat Engine', ...)` block testing:
1. `startGuidedWorkout` locks `targetsLocked = true`, enters `get_ready` (5s), and emits intro speech.
2. Standard `reps` exercise (`standard-pushups`, target 3): ticking through 5s `get_ready` → 3 full tempo cycles (`3 × 4.0s`) emits rep 1, 2, 3 cues, emits `set_completed` with `completedValue: 3, failedEarly: false`, and automatically enters `resting` with `restSecondsLeft === 60`.
3. `dtMs` clamping: passing a huge `dtMs = 15000` in a single tick advances by at most `100ms` (cannot jump/cheat multiple reps on tab resume).
4. `hitFailure`: tapping mid-rep 3 (after 2 completed reps) emits `set_completed` with `completedValue: 2, failedEarly: true` and immediately starts `resting`. Tapping during rep 1 logs `0` and starts `resting`.
5. `reps_per_side` (`reverse-lunges`, target 2): finishes Left (2 reps) → enters 5s `switch_side` → finishes Right (2 reps) → auto-completes & starts `resting`. Hit Failure on Right at 1 rep logs `Math.min(2, 1) = 1`.
6. `seconds` (`hollow-body-hold`, target 20s): counts elapsed seconds, emits 10s callout, completes at 20s, starts `resting`. `seconds_per_side` (`side-planks`, target 15s): Left 15s → 5s `switch_side` → Right 15s → auto-rest.
7. `minutes` (`brisk-walking`, target 2 min): counts 120s, completes with `completedValue: 2`; Hit Failure at 75s logs `1` whole minute.
8. Unskippable rest & auto-loop: during `resting`, `addExtraRest(state, 15)` extends rest (never shortens); at 10s left before a new exercise emits `exercise_preview` for the next exercise; at `0s` automatically starts the next set/exercise; final set of final exercise transitions directly to `workout_complete`.
9. `restSeconds === 0` falls back to 5s `get_ready` before next set/exercise.
10. `hydrateGuidedState` from a saved mid-rest draft preserves `targetsLocked: true`, `isPaused: true`, and `restSecondsLeft` (refresh cannot bypass rest).
11. `applyPauseSkipExercise` and `applyPauseSwapExercise` clear active rest and reset cleanly to `get_ready` (or `workout_complete` if last exercise was skipped).

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/tests/guidedWorkout.test.ts`
Expected: FAIL because `src/services/guidedWorkoutEngine.ts` does not exist yet.

- [ ] **Step 3: Implement `src/services/guidedWorkoutEngine.ts` and `src/hooks/useGuidedWorkoutEngine.ts`**

Implement the pure state machine in `src/services/guidedWorkoutEngine.ts` with exact `dtMs` clamping (`Math.min(100, Math.max(0, dtMs))`), weighted tempo phase tracking via `getTempoPhaseIndex`, smooth isometric hold oscillation (`0.35 + 0.3 * (0.5 + 0.5 * Math.sin(...))`), and clean transitions. Then implement `src/hooks/useGuidedWorkoutEngine.ts` driving the rAF loop, `visibilitychange` auto-pause, `wakeLock`, and `speakCoach` / `playRestCompleteChime` / `triggerHaptic` side effects.

- [ ] **Step 4: Run tests and typecheck to verify they pass**

Run: `npx vitest run src/tests/guidedWorkout.test.ts; npm run typecheck`
Expected: PASS and 0 TypeScript errors.

- [ ] **Step 5: Commit**

```bash
git add src/services/guidedWorkoutEngine.ts src/hooks/useGuidedWorkoutEngine.ts src/tests/guidedWorkout.test.ts
git commit -m "feat(workout): add drift-free guided workout state machine and master clock hook"
```

---

### Task 3: Controlled 1:1 Synced `ExerciseIllustration`

**Files:**
- Modify: `src/components/ExerciseIllustration.tsx`

**Interfaces:**
- Consumes: `TempoVoiceProfile` from `src/utils/voiceCoach.ts`.
- Produces: Optional props on `ExerciseIllustration`:
  - `controlledProgress?: number` (clamped `0..1`; when defined, disables internal rAF loop and internal voice pacer speech)
  - `controlledPhaseLabel?: string`
  - `controlledTempoLabel?: string`
  - `guidedBadge?: string` (e.g., `'REP 4 / 6'` or `'LEFT SIDE · 12s'`)

- [ ] **Step 1: Inspect the bottom JSX of `src/components/ExerciseIllustration.tsx`**

Read the remaining JSX controls/footer in `src/components/ExerciseIllustration.tsx` so we cleanly hide the manual Play/Pause/SlowMo/VoicePacer controls when `controlledProgress !== undefined` (avoiding conflicting controls during Strict Guided Mode) while showing the live synced `controlledPhaseLabel` and `guidedBadge`.

- [ ] **Step 2: Add controlled sync props to `src/components/ExerciseIllustration.tsx`**

When `controlledProgress !== undefined`:
- Use `Math.max(0, Math.min(1, controlledProgress))` instead of internal `progress` state.
- Skip the internal rAF `useEffect` and internal `shouldSpeakPacer` `useEffect`.
- Render `controlledTempoLabel ?? meta.label`, `controlledPhaseLabel ?? meta.phases[phaseIdx]`, and an optional Electric Lime `guidedBadge` pill.
- Keep `interactive` mode without `controlledProgress` 100% unchanged for `ExerciseDetailModal` and `ExerciseLibraryTab`.

- [ ] **Step 3: Verify typecheck and existing tests**

Run: `npm run typecheck; npm test`
Expected: PASS with 0 errors.

- [ ] **Step 4: Commit**

```bash
git add src/components/ExerciseIllustration.tsx
git commit -m "feat(illustration): support controlled 1:1 progress sync for guided mode"
```

---

### Task 4: Wire Strict Hands-Free Guided Mode into `ActiveWorkoutSession`

**Files:**
- Modify: `src/components/ActiveWorkoutSession.tsx`

**Interfaces:**
- Consumes: `useGuidedWorkoutEngine` from `src/hooks/useGuidedWorkoutEngine.ts`, `getExerciseTempoProfile`, `getTempoPhaseIndex` from `src/utils/voiceCoach.ts`, and `controlledProgress` / `controlledPhaseLabel` / `controlledTempoLabel` / `guidedBadge` on `ExerciseIllustration`.
- Produces: Updated `SavedWorkoutDraft` (with optional `guidedState?: Partial<GuidedEngineState>` and `sessionIntensity?: IntensityLevel` for backwards-compatible refresh persistence) and full Strict Guided Mode UI in `ActiveWorkoutSession`.

- [ ] **Step 1: Update `SavedWorkoutDraft` & state wiring in `src/components/ActiveWorkoutSession.tsx`**

- Add optional `guidedState?: Partial<GuidedEngineState>` and `sessionIntensity?: IntensityLevel` to `SavedWorkoutDraft`.
- Remove the old manual rest countdown intervals, manual hold stopwatch intervals, and manual exercise-transition `useEffect` speech (now owned cleanly by `useGuidedWorkoutEngine`).
- Wire `useGuidedWorkoutEngine` callbacks (`onSetCompleted`, `onExercisePreview`, `onWorkoutComplete`) to update `setsByEx`, `currentIndex`, and transition to the `review` phase (`'active' | 'review' | 'summary'`).

- [ ] **Step 2: Build the Pre-Start, Live Guided Stage, Rest-Phase RIR Picker, and Pre-Save Review UI**

- **`pre_start` view:**
  - Intensity switcher active; per-exercise set count `+ / -` clamped to `[setsMin, setsMax]`; per-set target `+/-` clamped to `[Math.max(1, targetMin), targetMax]`.
  - Prominent **"Start Guided Workout"** button (triggers `start()` and locks targets).
- **Locked Guided Active view (`get_ready`, `active_rep`, `active_hold`, `switch_side`, `resting`):**
  - Intensity bar shows `"Locked in Strict Mode"` badge and disables switching.
  - Exercise stepper pills & Prev/Next buttons disabled (visual progress indicator only); card horizontal drag-swipe disabled while locked.
  - `ExerciseIllustration` receives `controlledProgress={engine.repProgress}`, `controlledPhaseLabel`, `controlledTempoLabel`, and `guidedBadge`.
  - Prominent live HUD:
    - During `get_ready` / `switch_side`: giant countdown (`5… 4… 3… 2… 1…`) + `"Get in position"` / `"Switch sides"`.
    - During `active_rep`: big `REP X / Y`, live tempo phase label, smooth progress bar, **Pause / Resume**, and **"Hit Failure (Log X)"** button.
    - During `active_hold`: big live hold timer (`12s / 30s` or `01:15 / 02:00`), **Pause / Resume**, and **"Hit Failure (Log Xs)"** button.
    - During `resting`: prominent circular SVG Rest Countdown ring, `+15s` button (no skip/reset), `"Up Next"` exercise/set callout, and non-blocking **"How did Set #X feel?"** RIR (`0, 1, 2, 3+`) + Effort (`Easy / Moderate / Hard / Max`) quick-pick updating `lastCompletedSetRef`.
  - Compact read-only Set Status Pills (`✓ #1: 6 reps`, `▶ #2: live`, `🔒 #3: 6 reps`) replacing manual set checkboxes.
  - **Skip / Swap** buttons only enabled while `isPaused` or `pre_start` (calling `onExerciseSkipped` / `onExerciseSwapped`).
- **Pre-Save Review (`phase === 'review'`):**
  - Displays completed sets summary, 1–5 `perceivedDifficulty` selector, `sessionNotes` input, and **"Save & Claim +50 XP"** button calling `handleCompleteWorkout()`.
- **End Workout Early Modal:**
  - If completed sets `>= 1`: offers **Continue**, **Hold to Discard**, and **Save Partial Workout**.
  - If completed sets `=== 0`: offers **Continue** and **Hold to Discard** only (anti-cheat: no free XP for 0 sets).

- [ ] **Step 3: Run full verification suite**

Run: `npm test; npm run typecheck; npm run build`
Expected: All Vitest tests pass, 0 TypeScript errors, clean production Vite build.

- [ ] **Step 4: Commit**

```bash
git add src/components/ActiveWorkoutSession.tsx
git commit -m "feat(workouts): integrate hands-free anti-cheat guided workout coach"
```
