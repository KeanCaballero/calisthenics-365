# Calisthenics 365 — Populated Offline Preview & AAA 2.5D Anatomical Athlete Demonstrator

**Date:** 2026-12-26  
**Status:** Approved (`yes to all` in Round 1 grilling)  
**Design System:** Kinetic Obsidian & Electric Lime (`#090A0C`, `#060709`, `#121418`, `#16191E`, `#262930`, `#9FE823`, `#C4F970`, `#D4FF94`, `Wix Madefor Display`, `Radio Canada Big`, `Red Hat Mono`)

## 1. Populated Offline Preview Mode (`src/db/demoSeed.ts`)
- **Trigger & Safety**:
  - When entering Offline Preview Mode (`enterGuestMode()` from Landing `"Preview Offline Mode"` or Auth `"continue offline"`), or booting already in guest mode with an empty database and no prior explicit reset, automatically run `seedOfflineDemoData()`.
  - **Never overwrites user logs**: If IndexedDB already contains any workout sessions, body measurements, nutrition logs, or recovery logs, seeding is a strict no-op.
  - **Signed-in accounts stay clean**: Signing up or signing into a real Supabase account clears the demo flag and preserves/initializes a clean `0 XP` workspace.
- **4-Week "Strength Momentum" Showcase Dataset (all relative to today)**:
  - **Profile**: `programStartDate = today - 28d`, `currentPhaseId = 'phase-2'`, `challengeDurationMonths = 12`, `intensityLevel = 'moderate'`.
  - **16 Completed Workouts**: 12 alternating strength sessions (6× Workout A, 6× Workout B) + 4 brisk walking cardio sessions (`30–35 min`).
  - **Progressive Set Logs**: Upward strength curves across `standard-pushups` (`6 → 14`), `bodyweight-squats` (`12 → 22`), `pike-pushups` (`5 → 10`), `side-planks` (`25s → 48s`), `dead-bugs` (`8 → 14`), plus full supporting movements with realistic RIR (`1–2`) so the Live Progressive Overload Engine displays genuine `Progress` and `Maintain` cues.
  - **6 Body Measurements**: `54.6 → 55.6 kg` across 28 days for real bodyweight trend charts on Dashboard and Progress.
  - **4 Days of Filipino Nutrition Logs**: ~102g protein logged today (Boiled Eggs, Chicken Breast, Tokwa, Rice, Sardines) so today's Protein Ring glows in Electric Lime.
  - **7 Daily Recovery Check-Ins**: Sleep `7.5–8.5h`, Water `2.25–2.75L`, Readiness `86–95`.
  - **Real Computed Achievements & Athlete XP**: Computed via `syncAchievementsToDb()` and `calculateAthleteXp()` (zero hardcoded XP/badges).
- **1-Tap Reset & Reload**:
  - Unobtrusive obsidian banner in Offline Preview Mode when demo data is active: `Interactive Preview Data · Reset to Fresh Start (0 XP)` (calls `clearOfflineDemoData()`).
  - Settings page also offers a 1-tap `Load 4-Week Preview Data` / `Reset to Fresh Start` toggle when in offline guest mode.

## 2. AAA Sculpted 2.5D Anatomical Kinetic Athlete (`src/components/biomechanics/athleteRig.ts` + `ExerciseIllustration.tsx`)
- **Kinematic Articulated Athlete Engine**:
  - Normalized `240×136` studio coordinate system with cosine-eased 60fps interpolation across keyframes for all 18 `IllustrationKey` movements (`pushup`, `squat`, `snow_angel`, `glute_bridge`, `dead_bug`, `pike_pushup`, `lunge`, `bicep_curl`, `hip_hinge`, `side_plank`, `ytw_raise`, `pullup`, `hollow_hold`, `l_sit`, `handstand`, `cardio`, `mobility`, `calf_raise`).
  - Every pose renders complete anatomy: sculpted obsidian head + neck with rim highlight, tapered athletic torso, separate depth-shaded far limbs (`#3A414E`) behind the torso and platinum near limbs (`#DCE3EC`) in front, hands & athletic shoes, soft floor shadow tracking center of mass, and pulsing Electric Lime (`#9FE823`) active-muscle highlights + subtle directional trajectory cue.
  - Automatically pauses rAF when offscreen (`IntersectionObserver`), tab hidden (`visibilitychange`), paused, or `prefers-reduced-motion`.
- **Studio Stage HUD**:
  - Clean single-line (`whitespace-nowrap`) live tempo phase badge + 3-segment hairline progress bar + compact unified obsidian pill control bar (`Voice`, `1× / 0.5×`, `Play/Pause`) in interactive mode.
  - Compact library mode (`!interactive`) removes top/bottom chrome and displays a subtle muscle-focus pill on the obsidian studio stage.

## 3. Focus Mode, Exercise Library & Form Modal Unification
- Harmonize `ActiveWorkoutSession.tsx`, `ExerciseLibraryTab.tsx`, and `ExerciseDetailModal.tsx` onto `#090A0C` / `#121418` / `#16191E` / `#262930` / `#9FE823` / `#C4F970`, removing all legacy `#0E1013`, `#15181D`, `#A3E635`, and `bg-sky-400` accents.
