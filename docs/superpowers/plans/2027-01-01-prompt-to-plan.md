# Calisthenics 365 — Prompt-to-Plan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement a local-first, two-way **Prompt-to-Plan** feature in `/workouts?tab=ai` that lets users generate or paste a full fitness challenge prompt, inspect an honest 8-domain diagnostic preview, edit extracted settings, and atomically apply or revert the plan across Calisthenics 365 without losing any historical logs.

**Architecture:** Upgrade Dexie from v2 to v3 with one additive `planSetups` table (and optional target fields on `UserProfile`) wired into JSON backup and Supabase cloud snapshots. Build a zero-API-key hybrid parser (`calisthenics365-plan` v1 JSON + deterministic natural-language extraction behind a `PlanParserAdapter` interface), a transactional apply/revert engine with `preApplySnapshot`, rule-based active-plan scheduling in `metrics.ts`, and a focused Prompt-to-Plan UI alongside the untouched `AiCoachBridgePanel`.

**Tech Stack:** React 19, TypeScript (strict), Vite 6, Tailwind CSS v4, Dexie 4 + `dexie-react-hooks`, `lucide-react`, Vitest 3 + `fake-indexeddb`.

**Spec:** [improved-prompt-to-plan-spec.md](file:///C:/Users/keanc/.gemini/antigravity/brain/f6d75091-acbc-48a8-afae-2ebe2c8b7427/improved-prompt-to-plan-spec.md)

## Global Constraints

- Zero API keys and zero external network calls for parsing; never `eval` or execute pasted text.
- Preserve all existing user history (`workoutSessions`, `setLogs`, `bodyMeasurements`, `nutritionLogs`, `recoveryLogs`, `achievements`, built-in `EXERCISES`) and the existing ChatGPT Coaching Bridge (`AiCoachBridgePanel`).
- Never fake processing progress or report success before Dexie commits.
- Strict TypeScript (`npm run typecheck`), all Vitest tests passing (`npm run test`), clean production build (`npm run build`).
- Match Calisthenics 365 dark charcoal (`#060709` / `#101216` / `#11150F`) + electric lime (`#9FE823` / `#A3E635`) UI identity and reuse existing primitives (`Card`, `Badge`, `SquashToggle`, `HoldToConfirmButton`, `ErrorShake`, `useToast`).
- No unnecessary new npm dependencies.

## Review Focus

1. **Timezone off-by-one dates around `Asia/Manila` & Jan 1–4, 2027:** `parseLocalDate` / `addDays` / weekday checks must resolve `2027-01-01` as Friday (Workout A), `2027-01-02` as Saturday (Cardio), `2027-01-03` as Sunday (Rest), and `2027-01-04` as Monday (start of normal Mon/Wed/Fri A/B rotation) regardless of UTC offset. *(Pinned in Task 2 & Task 4 tests.)*
2. **Legacy v1/v2 backup & Supabase snapshot imports:** Importing an older backup without `planSetups` must still validate and import cleanly without wiping data or throwing. *(Pinned in Task 1 tests.)*
3. **Partial or contradictory prompts (equipment mismatch / unresolved fields / invalid dates):** Pasting a prompt with pull-ups when equipment is `None` must emit an explicit warning, missing start date must block apply with a clear diagnostic, and unresolved fields must never be silently fabricated. *(Pinned in Task 2 tests.)*
4. **Revert after logging new workouts:** Reverting an applied plan must restore `preApplySnapshot` (`profile`, prior `activePlanId`, replaced future `scheduleOverrides`) while preserving any `workoutSessions`, `setLogs`, `nutritionLogs`, or `recoveryLogs` recorded after the plan was applied. *(Pinned in Task 3 tests.)*
5. **Re-applying the same plan twice or conflicting future overrides:** Duplicate active plan application must be blocked via `fingerprint`, and future `scheduleOverrides` must honor `keep` vs. `replace_future` without ever touching past dates. *(Pinned in Task 3 tests.)*

---

### Task 1: Schema Types, Dexie v3 Migration, Hooks & Backup Compatibility

**Files:**
- Modify: `src/types/index.ts`
- Modify: `src/db/database.ts`
- Modify: `src/hooks/useAppData.ts`
- Modify: `src/services/backup.ts`
- Test: `src/tests/planSchemaAndDb.test.ts`

**Interfaces:**
- Produces in `src/types/index.ts`:
  - `RecoveryTargets`, `AssessmentTargets`, `PlanPhaseConfig`, `PlanSpecialDate`, `PlanScheduleConfig`, `PlanWorkoutExerciseConfig`, `PlanWorkoutConfig`, `CalisthenicsPlanSchemaV1`
  - `PlanDiagnosticDomain`, `PlanDiagnosticStatus`, `PlanParseDiagnostic`
  - `PlanSetupStatus` (`'draft' | 'active' | 'superseded' | 'reverted'`), `PlanSourceFormat` (`'json' | 'natural_language' | 'hybrid' | 'example'`), `PlanPreApplySnapshot`, `PlanSetupRecord`
  - Extended `UserProfile` optional fields: `activePlanId?: string | null`, `timezone?: string`, `recoveryTargets?: RecoveryTargets | null`, `assessmentTargets?: AssessmentTargets | null`, `nutritionGuidance?: string[]`
  - Extended `WorkoutTemplate`: `source?: 'chatgpt' | 'manual' | 'prompt-to-plan'`, `planId?: string`
  - Extended `BackupPayload.data`: `planSetups?: PlanSetupRecord[]`
- Produces in `src/db/database.ts`:
  - `CURRENT_SCHEMA_VERSION = 3`
  - `CalisthenicsDB.planSetups: Table<PlanSetupRecord, string>`
- Produces in `src/hooks/useAppData.ts`:
  - `usePlanSetups(): PlanSetupRecord[]`
  - `useActivePlanSetup(activePlanId?: string | null): PlanSetupRecord | null | undefined`

- [ ] **Step 1: Write failing tests in `src/tests/planSchemaAndDb.test.ts`**
  Test:
  1. `CalisthenicsDB` v3 creates `planSetups` table and stores/reads a `PlanSetupRecord` alongside existing tables.
  2. `createBackupPayload()` exports `schemaVersion === 3` and includes `data.planSetups`.
  3. `validateBackupPayload()` and `importBackupPayload()` accept both v3 backups (restoring `planSetups`) and legacy v2 backups (without `planSetups`) cleanly.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run src/tests/planSchemaAndDb.test.ts`
  Expected: FAIL (missing `planSetups` table / `CURRENT_SCHEMA_VERSION` is 2).

- [ ] **Step 3: Implement types, Dexie v3, hooks, and backup updates**
  - Add the interfaces and optional fields in `src/types/index.ts`.
  - Bump `CURRENT_SCHEMA_VERSION = 3` and add `this.version(3).stores({ ..., planSetups: 'id, status, fingerprint, createdAt, updatedAt, appliedAt' })` in `src/db/database.ts` (and include `db.planSetups` in `resetLocalDatabaseForNewUser`).
  - Add `usePlanSetups()` and `useActivePlanSetup(activePlanId)` in `src/hooks/useAppData.ts`.
  - Update `src/services/backup.ts` (`createBackupPayload`, `importBackupPayload`) to read/clear/bulkPut `db.planSetups` while treating `payload.data.planSetups` as optional for v1/v2 compatibility.

- [ ] **Step 4: Run tests and typecheck**
  Run: `npx vitest run src/tests/planSchemaAndDb.test.ts && npm run typecheck`
  Expected: PASS.

---

### Task 2: Built-In 90-Day Example, ChatGPT Plan-Builder Prompt & Hybrid Local Parser

**Files:**
- Create: `src/services/planParser.ts`
- Test: `src/tests/planParser.test.ts`

**Interfaces:**
- Consumes: `CalisthenicsPlanSchemaV1`, `PlanParseDiagnostic`, `Exercise`, `UserProfile` from `src/types/index.ts`; `EXERCISES` from `src/data/exercises.ts`; `inferIllustrationKey` / category helpers from `src/services/aiBridge.ts`.
- Produces in `src/services/planParser.ts`:
  - `OFFICIAL_90_DAY_EXAMPLE_NAME = 'Calisthenics 365 — New Year, New Strength'`
  - `OFFICIAL_90_DAY_EXAMPLE_PROMPT: string`
  - `generatePlanBuilderPromptForChatGpt(profile: UserProfile, extraGoal?: string): string`
  - `PlanParserAdapter` interface (`id: string; parse(rawText: string, existingCustomExercises?: Exercise[]): PlanParseResult`)
  - `PlanParseResult`: `{ ok: boolean; plan: CalisthenicsPlanSchemaV1; sourceFormat: PlanSourceFormat; diagnostics: PlanParseDiagnostic[]; errors: string[]; warnings: string[]; unresolvedFields: string[]; fingerprint: string; matchedExerciseCount: number; newExerciseNames: string[] }`
  - `validatePlanConfig(plan: CalisthenicsPlanSchemaV1, existingCustomExercises?: Exercise[]): { diagnostics: PlanParseDiagnostic[]; errors: string[]; warnings: string[]; unresolvedFields: string[]; fingerprint: string; matchedExerciseCount: number; newExerciseNames: string[] }`
  - `parseFitnessPlanPrompt(rawText: string, existingCustomExercises?: Exercise[], adapter?: PlanParserAdapter): PlanParseResult`
  - `computePlanFingerprint(plan: CalisthenicsPlanSchemaV1): string`

- [ ] **Step 1: Write failing tests in `src/tests/planParser.test.ts`**
  Test:
  1. Parsing `OFFICIAL_90_DAY_EXAMPLE_PROMPT` extracts: name, `2027-01-01` → `2027-03-31`, `90` days, `Asia/Manila`, 4 phases (Phase 1 Foundation Jan 1–28, Phase 2 Muscle and Strength Jan 29–Feb 25, Phase 3 Athletic Development Feb 26–Mar 25, Final Assessment Mar 26–31), profile (21, 167, 55, Beginner, Home, `[]` equipment, pushups 5–10, pullups 4–8 no bar), Mon/Wed/Fri strength + Tue/Sat cardio + Thu recovery + Sun rest, Jan 1–3 special dates + Jan 4 normal start, Workout A (5 exercises) & Workout B (6 exercises), protein 90–110g/day, no aggressive deficit, zero blocking errors.
  2. Parsing fenced `calisthenics365-plan` v1 JSON (with surrounding ChatGPT prose and trailing commas) succeeds and populates all 8 diagnostics as `parsed`.
  3. Empty prompt, unsupported gibberish, malformed JSON, missing start date, `endDate < startDate`, overlapping phase dates, invalid protein range (`min > max`), and equipment conflict (pull-ups with `equipment: []`) produce exact errors/warnings without fabricating data.
  4. `generatePlanBuilderPromptForChatGpt(profile, '90-day core focus')` includes `calisthenics365-plan`, `schemaVersion`, the user's equipment constraint, and excludes emails/IDs.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run src/tests/planParser.test.ts`
  Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/services/planParser.ts`**
  - Implement `OFFICIAL_90_DAY_EXAMPLE_PROMPT` as a rich, readable natural-language prompt matching every detail of Section 7 of the spec.
  - Implement `generatePlanBuilderPromptForChatGpt` (privacy-safe, embeds minimal valid `calisthenics365-plan` v1 JSON example).
  - Implement `deterministicPlanParser` (`PlanParserAdapter`):
    - Try embedded JSON extraction first (`type === 'calisthenics365-plan'` and `schemaVersion === 1`).
    - Parse structured natural language for challenge header/dates/timezone, profile fields, phases, weekly schedule + Jan 1–3 special dates, workout templates + exercise sets/reps/per-side/seconds, nutrition, recovery, and progress targets.
    - Merge hybrid JSON + text (JSON authoritative, NL fills only missing non-sensitive fields).
  - Implement `validatePlanConfig` and 8-domain `diagnostics` builder + deterministic `computePlanFingerprint`.

- [ ] **Step 4: Run tests and typecheck**
  Run: `npx vitest run src/tests/planParser.test.ts && npm run typecheck`
  Expected: PASS.

---

### Task 3: Plan Apply Engine, Conflict Diff, Drafts & One-Click Revert

**Files:**
- Create: `src/services/planApply.ts`
- Test: `src/tests/planApply.test.ts`

**Interfaces:**
- Consumes: `db`, `CalisthenicsDB` from `src/db/database.ts`; `EXERCISES` from `src/data/exercises.ts`; `BASE_WORKOUT_TEMPLATES` from `src/data/program.ts`; `validatePlanConfig`, `computePlanFingerprint` from `src/services/planParser.ts`; `inferIllustrationKey` from `src/services/aiBridge.ts`.
- Produces in `src/services/planApply.ts`:
  - `PlanApplyDiff`: `{ profileChanges: { field: string; label: string; before: string; after: string }[]; existingActivePlan: PlanSetupRecord | null; isDuplicateActivePlan: boolean; conflictingFutureOverrides: ScheduleOverride[]; templatesToReuse: string[]; templatesToCreate: string[]; newExercisesToCreate: string[] }`
  - `buildPlanApplyDiff(plan, currentProfile, activePlan, existingOverrides, existingCustomWorkouts, existingCustomExercises, todayStr?): PlanApplyDiff`
  - `savePlanDraft(params: { rawPrompt: string; plan: CalisthenicsPlanSchemaV1; sourceFormat: PlanSourceFormat; draftId?: string }, database?: CalisthenicsDB): Promise<PlanSetupRecord>`
  - `deletePlanDraft(draftId: string, database?: CalisthenicsDB): Promise<void>`
  - `applyPlanSetup(params: { rawPrompt: string; plan: CalisthenicsPlanSchemaV1; sourceFormat: PlanSourceFormat; overrideConflictMode: 'keep' | 'replace_future'; existingDraftId?: string; todayStr?: string }, database?: CalisthenicsDB): Promise<{ setup: PlanSetupRecord; createdTemplates: WorkoutTemplate[]; createdExercises: Exercise[] }>`
  - `revertPlanSetup(setupId: string, database?: CalisthenicsDB): Promise<{ revertedSetup: PlanSetupRecord }>`

- [ ] **Step 1: Write failing tests in `src/tests/planApply.test.ts`**
  Test:
  1. `applyPlanSetup` with the parsed 90-day example updates `profile` (preserving `name`, `appearance`, `notificationsEnabled`), creates/reuses workouts without duplicates, sets `activePlanId`, and preserves pre-existing `workoutSessions`, `setLogs`, `nutritionLogs`, `recoveryLogs`, `bodyMeasurements`, and `achievements`.
  2. Applying the exact same active plan again throws a clear duplicate-challenge error (`isDuplicateActivePlan === true`).
  3. Conflicting future `scheduleOverrides`: `'keep'` preserves them; `'replace_future'` removes only future overrides in the challenge window while leaving past overrides untouched.
  4. Applying a second plan marks the first plan `superseded`, and `revertPlanSetup` restores `preApplySnapshot` (`profile`, prior `activePlanId`, replaced future overrides) while preserving any `workoutSessions` / `nutritionLogs` logged *after* the second plan was applied.
  5. `savePlanDraft` saves a `'draft'` without modifying `profile.activePlanId`, and `deletePlanDraft` removes only that draft.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run src/tests/planApply.test.ts`
  Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/services/planApply.ts`**
  - Implement `buildPlanApplyDiff`, `savePlanDraft`, `deletePlanDraft`, `applyPlanSetup`, and `revertPlanSetup` using atomic `database.transaction('rw', ...)` with full validation before writes.

- [ ] **Step 4: Run tests and typecheck**
  Run: `npx vitest run src/tests/planApply.test.ts && npm run typecheck`
  Expected: PASS.

---

### Task 4: Active-Plan Scheduler & Module Integration

**Files:**
- Modify: `src/services/metrics.ts`
- Modify: `src/pages/DashboardPage.tsx`
- Modify: `src/pages/ProgramPage.tsx`
- Modify: `src/pages/CalendarPage.tsx`
- Modify: `src/pages/RecoveryPage.tsx`
- Modify: `src/pages/NutritionPage.tsx`
- Modify: `src/pages/ProgressPage.tsx`
- Test: `src/tests/planSchedule.test.ts`

**Interfaces:**
- Consumes: `PlanSetupRecord` from `src/types/index.ts`; `useActivePlanSetup` from `src/hooks/useAppData.ts`.
- Produces in `src/services/metrics.ts`:
  - Updated `getProgramDayAndWeek(programStartDate, todayStr?, challengeMonths?, activePlan?)`
  - Updated `getScheduledTemplateForDate(dateStr, profile, overrides?, customWorkouts?, activePlan?)`
  - Updated `getWeeklySummary(sessions, recoveryLogs, profile, overrides?, referenceDate?, customWorkouts?, activePlan?)`
  - New `getPlanScheduleSummary(plan, customWorkouts?, availableEquipment?, intensity?, todayStr?)`: `{ totalDays, plannedStrengthDays, plannedCardioDays, plannedRecoveryDays, plannedRestDays, nextActivity: { date: string; templateName: string; label?: string } | null }`

- [ ] **Step 1: Write failing tests in `src/tests/planSchedule.test.ts`**
  Test:
  1. With the 90-day active plan (`2027-01-01` → `2027-03-31`), `getScheduledTemplateForDate` returns:
     - `2027-01-01` (Fri) → Workout A
     - `2027-01-02` (Sat) → Cardio (`cardio-walk`)
     - `2027-01-03` (Sun) → Rest (`rest`)
     - `2027-01-04` (Mon) → Workout A (start of normal sequence)
     - `2027-01-06` (Wed) → Workout B
     - `2027-01-08` (Fri) → Workout A
     - `2027-01-11` (Mon, Week 2) → Workout B
  2. Explicit `scheduleOverrides` still take priority over active plan schedule.
  3. `getProgramDayAndWeek` returns `totalDays: 90` when active 90-day plan is provided, and falls back to `challengeMonths` track when `activePlan` is null.
  4. `getWeeklySummary` passes `customWorkouts` & `activePlan` so custom plan workouts are counted accurately.

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run src/tests/planSchedule.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement scheduler updates in `src/services/metrics.ts` and wire existing pages**
  - Update `metrics.ts` cleanly with backward-compatible optional `activePlan` parameter.
  - Wire `DashboardPage.tsx`, `ProgramPage.tsx`, `CalendarPage.tsx`, `RecoveryPage.tsx`, `NutritionPage.tsx`, and `ProgressPage.tsx` to read `useActivePlanSetup(profile?.activePlanId)` and `profile.recoveryTargets` / `profile.assessmentTargets` / `profile.nutritionGuidance` with seamless fallback to built-in 365-day defaults.

- [ ] **Step 4: Run all tests and typecheck**
  Run: `npm run test && npm run typecheck`
  Expected: PASS (both new and all existing `core.test.ts`, `aiBridge.test.ts`, `guidedWorkout.test.ts`).

---

### Task 5: Prompt-to-Plan UI Components & `/workouts?tab=ai` Mode Switcher

**Files:**
- Create: `src/components/PromptToPlanPreview.tsx`
- Create: `src/components/PromptToPlanHistory.tsx`
- Create: `src/components/PromptToPlanPanel.tsx`
- Modify: `src/pages/WorkoutsPage.tsx`

**Interfaces:**
- Consumes: `generatePlanBuilderPromptForChatGpt`, `OFFICIAL_90_DAY_EXAMPLE_NAME`, `OFFICIAL_90_DAY_EXAMPLE_PROMPT`, `parseFitnessPlanPrompt`, `validatePlanConfig` from `src/services/planParser.ts`; `applyPlanSetup`, `buildPlanApplyDiff`, `deletePlanDraft`, `revertPlanSetup`, `savePlanDraft` from `src/services/planApply.ts`; `getPlanScheduleSummary` from `src/services/metrics.ts`; `usePlanSetups`, `useActivePlanSetup`, `useScheduleOverrides` from `src/hooks/useAppData.ts`; `useAuth` from `src/context/AuthContext.tsx`.
- Produces:
  - `PromptToPlanPanel` mounted in `WorkoutsPage.tsx` under `/workouts?tab=ai` alongside `AiCoachBridgePanel` via a clean 2-mode segmented toggle (`ChatGPT Coach` | `Prompt-to-Plan`, synced with `?tab=ai&mode=plan`).

- [ ] **Step 1: Build `src/components/PromptToPlanPreview.tsx`**
  - Renders the 8-domain **Parse Diagnostic Checklist** (`Parsed` / `Needs Review` / `Unresolved` / `Error`).
  - Renders inline-editable sections for Challenge & Dates, Profile & Equipment, Phases, Weekly Schedule & Exceptions, Workout Templates & Exercises, Nutrition, Recovery, and Progress Benchmarks.
  - Renders the **Change Diff & Conflict Resolution** card (shows profile/setting diffs, active plan archival notice, future `scheduleOverrides` keep vs. replace choice) and confirmation gate before `Apply to Calisthenics 365`, plus `Save as Draft`.

- [ ] **Step 2: Build `src/components/PromptToPlanHistory.tsx`**
  - Lists saved `planSetups` with status badges (`Active`, `Draft`, `Superseded`, `Reverted`), date ranges, schema version, and summary.
  - Supports Reopen Draft / Plan into editor, Delete Draft, and `HoldToConfirmButton` **Revert to Previous Setup** on the active plan (calling `revertPlanSetup` + `syncNow()`).

- [ ] **Step 3: Build `src/components/PromptToPlanPanel.tsx` and wire into `src/pages/WorkoutsPage.tsx`**
  - Step 1: Compact **Copy Plan-Builder Prompt for ChatGPT** helper card + Open ChatGPT link.
  - Step 2: **Build Your Fitness Plan** editor (Paste, Clear, Load Example, character count, `Analyze & Generate Plan`).
  - Inline **Plan Applied Success View** after verified Dexie commit with metrics + `Go to My Challenge` (`/program`) and `View Workout Schedule` (`/calendar`) + option to start another setup.
  - Wire mode switcher into `WorkoutsPage.tsx` (`tab === 'ai'`) without altering `AiCoachBridgePanel`.

- [ ] **Step 4: Run typecheck, tests, and production build**
  Run: `npm run typecheck && npm run test && npm run build`
  Expected: All PASS with zero TypeScript or Vite build errors.

---

### Task 6: Final End-to-End Verification

- [ ] **Step 1: Run full automated suite**
  Run: `npm run typecheck && npm run test && npm run build`
  Expected: 0 errors, all unit/integration tests green.

- [ ] **Step 2: Verify live UI in browser (desktop & mobile)**
  - Start Vite dev server, open `/workouts?tab=ai`, verify `ChatGPT Coach` still works, switch to `Prompt-to-Plan`, click `Load Example`, click `Analyze & Generate Plan`, verify 8-domain diagnostic checklist and preview, apply plan, confirm inline success view, navigate to `/program`, `/calendar`, `/nutrition`, `/recovery`, reload page to confirm Dexie persistence, and verify `Revert to Previous Setup` works cleanly.
