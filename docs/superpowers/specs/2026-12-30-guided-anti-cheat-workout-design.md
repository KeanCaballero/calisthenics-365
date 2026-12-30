# Hands-Free Anti-Cheat Guided Workout Coach — Design Spec

**Date:** 2026-12-30  
**Target Route:** `/workouts` (`ActiveWorkoutSession`)  
**Status:** Ready for User Approval (Builder Check Complete)

---

## 1. Intent & The Why

Today on `/workouts`, [ActiveWorkoutSession.tsx](../../../src/components/ActiveWorkoutSession.tsx) already includes a Web Speech Voice Coach ([voiceCoach.ts](../../../src/utils/voiceCoach.ts)), a 2.5D animated biomechanical athlete ([ExerciseIllustration.tsx](../../../src/components/ExerciseIllustration.tsx)), and a circular rest countdown timer. However, none of them are synchronized:
- The animated athlete loops endlessly on its own clock without counting reps.
- Set logging is 100% manual—a user can tap every green checkmark in 2 seconds and log a full workout without doing a single rep.
- The rest timer can be reset/skipped immediately, and the user can rush through reps at any speed.

The user wants a **live, hands-free Guided Workout Coach** that enforces honest training: when a workout starts, the coach announces the exercise, counts down to get in position, and then paces every rep or hold in **1:1 lockstep** between the animated athlete and voice cues at that specific exercise's real tempo (e.g., Slow Tempo Push-ups pacing noticeably slower than Standard Push-ups). When a set finishes, it automatically logs the set and starts an **unskippable rest timer**, then automatically launches the next set/exercise when rest hits zero.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **No Skipping Reps:** Disable manual set checkmarks and mid-set rep inflation. Reps/seconds are only credited as the live synced pacer completes them.
- **No Rushing Reps:** Each rep advances strictly on that exercise's real tempo cycle, locked 1:1 to the animated athlete and Voice Coach phase + rep count callouts.
- **No Skipping Rest:** Finishing a set automatically triggers the rest timer and locks the next set/exercise until rest hits `0` (no skip/reset rest button).
- **Full Hands-Free Auto-Loop:** Start once → 5s "Get in position" countdown → synced set → auto-complete & auto-rest → 10s warning → auto-start next set (and auto-advance to next exercise after the final set).
- **Honest Failure Handling:** A single **"Hit Failure / Stop Set"** button lets a user stop early when genuinely fatigued, logging *only* the exact reps/seconds completed so far and immediately starting the rest timer.
- **All 5 Tracking Types Supported:** `reps`, `reps_per_side`, `seconds`, `seconds_per_side`, and `minutes`.
- **Per-Exercise Tempo Profiles:** Distinct tempos for specific exercises (e.g., `slow-tempo-pushups` vs. `standard-pushups`, `slow-tempo-squats` vs. `bodyweight-squats`) rather than only generic `IllustrationKey` fallbacks.

### Non-Goals
- Camera-based computer vision / pose detection (staying 100% offline-first PWA with zero camera permissions or ML bundle bloat).
- Rewriting the workout templates, progression algorithm, or IndexedDB/Supabase schemas (`WorkoutSession`, `SetLog` remain unchanged).
- Changing how `ExerciseIllustration` behaves in the non-interactive Exercise Library grid (thumbnails keep their existing lightweight self-looping rAF).

### Anti-Goals (Failure Modes to Avoid)
- **Visual/Voice Drift:** The athlete animation and the voice rep counter drifting out of sync over a 12–15 rep set or after Pause/Resume.
- **Speech Queue Backlog:** Overlapping or delayed Web Speech utterances piling up during faster tempos or rapid phase transitions.
- **Getting Trapped Without Escape:** Blocking real emergencies—Pause must freeze the entire engine cleanly, and "End Workout Early" (hold-to-confirm) + Skip/Swap Exercise (with logged reason) must remain reachable.
- **Silent Failure on Muted/Unsupported Audio:** If the user mutes Voice Coach or uses a browser without `speechSynthesis`, the visual tempo bar, live rep counter, and synced athlete must still run identically without blocking progression.

---

## 3. Constraints

- **Stack:** React 19 + TypeScript + Vite + Tailwind CSS + Framer Motion (`motion/react`) + Dexie (IndexedDB) + Web Speech API (`window.speechSynthesis`).
- **Offline PWA:** Zero external audio files or API calls required; all voice cues use the existing `speakCoach` engine in `src/utils/voiceCoach.ts` and Web Audio chimes in `src/utils/audio.ts`.
- **StrictMode Safety:** React 18/19 StrictMode double-invokes effects in dev. All timer ticks, rep increments, and voice callouts must be strictly ref-guarded and driven by `performance.now()` deltas—never side effects inside `setState` updaters.
- **Crash-Safe Drafts (Our Call):** `SavedWorkoutDraft` in `localStorage` (`ACTIVE_DRAFT_STORAGE_KEY`) persists `targetsLocked`, `guidedPhase`, `restSecondsLeft`, and `sessionIntensity` alongside completed sets. Refreshing mid-workout hydrates directly into a locked `paused` state (preserving remaining rest if refreshed during `resting`), so a page refresh cannot bypass rest or unlock target editing.

---

## 4. Approaches Considered

### Approach A — Unified Guided Workout Engine (Selected)
- Create a dedicated, unit-testable state machine + master clock hook (`src/hooks/useGuidedWorkoutEngine.ts`) owning all phases (`pre_start`, `get_ready`, `active_rep`, `active_hold`, `switch_side`, `resting`, `paused`, `workout_complete`).
- Add an optional `controlledProgress?: number` (0 → 1) and `guidedOverlay?: { currentRep, targetReps, phaseLabel, sideLabel }` prop to `ExerciseIllustration.tsx`. When provided, `ExerciseIllustration` disables its internal rAF loop and renders the exact biomechanical pose for `controlledProgress`, guaranteeing mathematical 1:1 lockstep with rep counting and voice cues.
- Add `EXERCISE_TEMPO_BY_ID` overrides in `src/utils/voiceCoach.ts` with a helper `getExerciseTempoProfile(exerciseId, illustrationKey)`.
- Refactor `ActiveWorkoutSession.tsx` to render the locked Guided Stage (pre-start target setup → live hands-free execution → rest-phase RIR/effort picker → summary).
- **Trade-offs:** Larger refactor of `ActiveWorkoutSession.tsx`, but single source of truth, zero drift, clean unit testing, and seamless draft/intensity/swap integration.

### Approach B — Full-Screen Guided Player Overlay
- Keep `ActiveWorkoutSession.tsx` largely untouched and mount a separate full-screen Guided Player modal on top that syncs completed sets back down.
- **Trade-offs:** Smaller initial diff, but duplicates state for drafts, intensity switching, exercise swapping/skipping, and timed holds, increasing desync risk.

### Approach C — Loose Separate Timers (Rejected)
- Keep `ExerciseIllustration`'s internal rAF loop and run a separate `setInterval` for rep counting.
- **Why Rejected:** Guarantees visible drift between athlete limbs and spoken rep numbers over multi-rep sets and pause/resume cycles, directly violating the core sync requirement.

---

## 5. Detailed Design

### 5.1 Pre-Start Setup & Target Locking (User Decision: Fixed Target Per Set)
- When a user opens a workout from `/workouts`, the session starts in **`pre_start`** state (paused, clock at `00:00`).
- In `pre_start`, each exercise's sets default to `setsMin` sets at `targetMin`. Before starting, the user may:
  - Adjust per-set targets within **`[Math.max(1, targetMin), targetMax]`** *(Our Call: prevents cheesing targets down to 1 rep before locking)*.
  - Add or remove sets within **`[setsMin, setsMax]`** *(Our Call: preserves `evaluateExerciseProgression` compatibility, which requires reaching `setsMax` to trigger `Progress`)*.
  - Switch session intensity (`Easy / Moderate / Hard / Max`).
- Tapping **"Start Guided Workout"** locks all set counts, targets, and intensity for the session (`targetsLocked = true`) and transitions to `get_ready`.
- Once started:
  - Manual set checkmarks (`PulseConfirmButton`), manual rep `+/-` steppers, `+ Add Another Set`, and the old manual `Start Rest` / `Reset Rest` buttons are **removed/locked** so the user cannot skip reps, inflate numbers, or skip rest.
  - Session intensity switching is locked while `targetsLocked` is true (with a subtle `"Locked in Strict Mode"` badge).

### 5.2 State Machine (`useGuidedWorkoutEngine`)

```
pre_start
   │ (Start Guided Workout)
   ▼
get_ready (5s countdown: announces exercise, set #, target, "3, 2, 1, Go!")
   │
   ├──[reps / reps_per_side]────────► active_rep
   │                                    │
   │                                    ├─ (if reps_per_side & side === 'left' finished)
   │                                    │     └─► switch_side (5s: "Switch sides! 3, 2, 1, Go!") ──► active_rep (right)
   │                                    │
   │                                    ├─ (final rep reached OR user taps "Hit Failure")
   │                                    ▼
   └──[seconds / seconds_per_side / minutes]──► active_hold
                                        │
                                        ├─ (if seconds_per_side & side === 'left' finished)
                                        │     └─► switch_side (5s) ──► active_hold (right)
                                        │
                                        ├─ (target duration reached OR user taps "Hit Failure")
                                        ▼
                                   [Auto-log set]
                                        │
                    ┌───────────────────┴────────────────────┐
                    ▼ (more sets or more exercises remain)    ▼ (last set of last exercise)
                 resting                               workout_complete
          (unskippable countdown;                      (triggers handleCompleteWorkout)
           10s warning; RIR/effort
           tap allowed during rest)
                    │ (rest hits 0)
                    ▼
           [Auto-advance to next set
            or next exercise]
                    │
                    ▼
                get_ready (or direct go for same-exercise next set? See 5.4)
```

- **Pause (`isPaused`):** Can be toggled during `get_ready`, `active_rep`, `active_hold`, `switch_side`, or `resting`. Freezes the master clock (`performance.now()` delta stops accumulating), pauses the athlete at its exact current pose, stops speech (`stopVoiceCoach()`), and displays a clear **Paused** banner with **Resume** and **End Workout** controls. Resuming continues seamlessly from the exact millisecond/phase where it froze.

### 5.3 Per-Exercise Tempo Profiles & 1:1 Sync
In `src/utils/voiceCoach.ts`, add `EXERCISE_TEMPO_BY_ID: Partial<Record<string, TempoVoiceProfile>>` and `getExerciseTempoProfile(exerciseId: string, illustrationKey: IllustrationKey): TempoVoiceProfile`.

Each `TempoVoiceProfile` defines:
- `label`: Display badge (e.g., `'3s DOWN · 1s PAUSE · 1s PRESS'`)
- `phases`: Visual phase labels (e.g., `['Lowering slowly', 'Pause at bottom', 'Press to lockout']`)
- `spokenPhases`: Short spoken cues aligned 1:1 with `phases` (e.g., `['Down slow', 'Hold', 'Press']`)
- `phaseWeights`: Optional relative duration weights summing to `1.0` (e.g., `[0.55, 0.20, 0.25]` for a 3-1-1 slow push-up so the lowering phase genuinely takes 3s while pause takes 1s and press takes 1s, rather than equal thirds!)
- `cycleSec`: Exact seconds per rep (e.g., `5.0` for `slow-tempo-pushups`, `4.0` for `standard-pushups`, `5.2` for `slow-tempo-squats`, `4.0` for `bodyweight-squats`, `4.6` for `diamond-pushups`, `4.8` for `archer-pushups`, `5.0` for `pistol-squat-progression`, etc.)

**Voice Cue Cadence During `active_rep`:**
- When a rep starts (`phaseIdx === 0`), speak the eccentric cue (e.g., `"Down"` / `"Down slow"`).
- At peak/pause (`phaseIdx === 1`), speak `"Hold"` (or skip if voice is busy).
- On the concentric/finish phase (`phaseIdx === last`), speak the **rep number** prominently (e.g., `"Press — 1!"` or `"1!"`, `"2!"`, ..., `"Last rep — 10!"`).
- Use `skipIfBusy: false` with `interrupt: true` for rep numbers so a rep count is **never** dropped, and `skipIfBusy: true` for mid-rep phase cues so speech never queues up or lags behind the animation.

### 5.4 Transitions Between Sets & Exercises (Our Call — Confirmable)
- **Start of Workout / New Exercise:** `get_ready` runs for **5 seconds** (`"Starting Standard Push-ups, Set 1 of 3. Target: 6 reps. Get in position… 3, 2, 1, Go!"`).
- **Between Sets of the Same Exercise:** During `resting`, at `10s` left the coach says `"10 seconds. Get ready for Set 2."`, then counts `"5… 3, 2, 1, Go!"` and transitions **directly** into `active_rep` / `active_hold` at `0s` (no redundant extra 5s wait since the rest countdown already gave the 10s + 3-2-1 lead-in!).
- **Transition to Next Exercise:** When the final set of Exercise N finishes, `resting` runs for Exercise N's `restSeconds` (default 60s), announces the *upcoming* Exercise N+1 at the start of rest (`"Set 3 complete! Rest 60 seconds. Up next: Bodyweight Squats."`), auto-advances `currentIndex` to Exercise N+1 when rest hits `10s` (so the athlete preview and form cues are already on screen while you get ready!), and launches `active_rep`/`active_hold` at `0s`.
- **If an exercise has `restSeconds === 0`:** Run a brief 5s `get_ready` transition before the next set/exercise.

### 5.5 All 5 Tracking Types Behavior
1. **`reps`:** Runs `target` full tempo cycles (`1 → target`), syncing `controlledProgress` (`0 → 1`) per rep.
2. **`reps_per_side`:** Runs `target` reps on **Left Side**, then transitions to `switch_side` (5s countdown: *"Switch sides! 3, 2, 1, Go!"*), then runs `target` reps on **Right Side**. Logs `completedValue = target` on full completion (or if user hits failure on Right side, logs `Math.min(leftCompleted, rightCompleted)` — or if on Left side, logs `leftCompleted`).
3. **`seconds`:** Runs a continuous live countdown from `target` seconds to `0` while `ExerciseIllustration` gently pulses the isometric hold pose (`controlledProgress` oscillating smoothly in the hold range). Calls out every 10 seconds elapsed (`"10 seconds"`, `"20 seconds"`) and final `"3, 2, 1, Done!"`.
4. **`seconds_per_side`:** Same as `seconds`, running Left Side (`target` s) → 5s `switch_side` → Right Side (`target` s).
5. **`minutes`:** Converts `target * 60` seconds into a steady countdown timer with periodic encouragement callouts (every 1 minute + final 10s countdown). Logs completed minutes (rounded down to whole minutes on early failure, minimum 0).

### 5.6 Anti-Cheat & Failure Rules
- **Hit Failure / Stop Set Button:** Always visible during `active_rep`, `active_hold`, and `switch_side`.
  - Tapping it immediately ends the current set, records **only** the integer reps or seconds actually completed before tapping (e.g., `6` if stopped mid-rep 7), marks the set `completed: true` with `rir: 0` and `difficulty: 'max'` as defaults (editable during rest), plays a short tone, and **immediately starts the unskippable rest timer**.
- **No Cheating Rest:**
  - Rest countdown has **no** "Reset", "Skip", or `-15s` button.
  - Exercise stepper pills (`1. Push-ups`, `2. Squats`, …) and `Previous / Next Exercise` buttons are **disabled** while the guided engine is actively running or resting (preventing jumping ahead to skip sets or rest).
  - User *can* still add `+15s` rest if they genuinely need *more* recovery (adding rest is not cheating; shortening rest is blocked).
- **Skip / Swap Exercise (Our Call):**
  - Only accessible while **Paused** or in `pre_start` (with the existing required skip-reason modal so skipped exercises are transparently recorded in `WorkoutSession.skippedExercises`).
  - **On Skip:** Marks the exercise skipped (existing `handleCompleteWorkout` excludes skipped exercises from `SetLog`), cancels any active rest timer for that exercise, and moves to the next uncompleted exercise in `get_ready` (or transitions to `workout_complete` if it was the final remaining exercise).
  - **On Swap:** Replaces the exercise at `currentIndex` with the selected compatible alternative, initializes `setsMin` fresh sets locked at the replacement's `targetMin`, cancels any active rest timer, and resumes into `get_ready` at Set 1.
- **Workout Completion & End Workout Early (Our Call):**
  - Reaching `workout_complete` transitions to a **Pre-Save Review** step where the user can set `perceivedDifficulty` (1–5) and `sessionNotes` before tapping **Save & Claim XP** (preserving existing progression & journal data).
  - **"End Workout Early"** (from the Stop button) requires **≥ 1 completed set** to allow *"Save Partial Workout"*; if `0` sets are completed, only **Hold to Discard** is offered (preventing free `+50 XP` from starting and immediately quitting).
- **Tab Backgrounding / Screen Wake Lock:**
  - Request `navigator.wakeLock?.request('screen')` when the guided engine is active (graceful no-op if unsupported) so mobile screens don't dim/sleep mid-set.
  - If the browser tab becomes hidden (`visibilitychange`), automatically **Pause** the guided engine so the pacer doesn't silently rack up fake reps in the background while the user is in another app!

### 5.7 Rest-Phase Effort / RIR Quick-Pick
- During `resting`, display a compact, non-blocking **"How did Set #X feel?"** card directly below the rest countdown ring with the existing `RIR (0, 1, 2, 3+)` pills and `Effort (Easy / Moderate / Hard / Max)` selector. Tapping updates the just-completed set's `rir` and `difficulty` without pausing or resetting the rest timer.

### 5.8 Visual Layout of Guided Stage (Text Sketch)
```
┌──────────────────────────────────────────────────────────┐
│ ● STRICT GUIDED MODE · AUTO-SAVED    [Voice ON] [04:12]  │
│ Push & Core Foundation                [Pause]   [Stop]   │
├──────────────────────────────────────────────────────────┤
│  Exercise 1 of 5 · Set 2 of 3          [2s DOWN·1s·1s]   │
│                                                          │
│  ┌──────────────────────┐   STANDARD PUSH-UPS            │
│  │                      │   PHASE: LOWERING CHEST        │
│  │   [2.5D Synced       │   ┌─────────────────────────┐  │
│  │    Athlete SVG]      │   │   REP   4  /  6         │  │
│  │                      │   │   ████████████░░░░░░    │  │
│  └──────────────────────┘   └─────────────────────────┘  │
│                                                          │
│  [ ⏸ Pause ]              [ 🛑 Hit Failure (Log 3 reps) ] │
├──────────────────────────────────────────────────────────┤
│  Sets:  [✓ #1: 6 reps]  [▶ #2: 4/6 live]  [🔒 #3: 6]    │
└──────────────────────────────────────────────────────────┘
```
*(During `resting`, the right side switches to the prominent circular Rest Countdown ring, "Up Next" preview, `+15s` button, and the optional RIR/Effort quick-pick for the set just completed.)*

---

## 6. What's Left to the Builder

- Exact visual polish, Tailwind classes, and Framer Motion transitions for the Guided Stage and Rep Progress Bar (matching the existing Electric Lime `#9FE823` + Obsidian `#090A0C` design system).
- Exact `cycleSec` and `phaseWeights` tuning for all 31 exercises in `EXERCISE_TEMPO_BY_ID` (with clear differentiation for `slow-tempo-*` exercises).
- Unit test coverage in `src/tests/` verifying state machine transitions, anti-cheat invariants (cannot skip rest, Hit Failure logs exact completed reps, tab hide auto-pauses), and all 5 `trackingType` flows.
- Ensuring existing `ExerciseIllustration` tests/usages (like `ExerciseLibraryTab` and `ExerciseDetailModal`) remain 100% backwards compatible when `controlledProgress` is omitted.
