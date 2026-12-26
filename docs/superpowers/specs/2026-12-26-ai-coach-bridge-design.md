# AI Coach Bridge (ChatGPT 2-Way Export + Import) — Design Spec

**Date:** 2026-12-26  
**Project:** Calisthenics 365  
**Status:** Approved via Grilling Rounds 1–2

## 1. Goal
Give Calisthenics 365 users a zero-API-key, zero-backend-cost **2-way ChatGPT coaching loop**:
1. **Export to ChatGPT:** Copy a compact, privacy-safe 30-day training/nutrition/recovery summary paired with a 1-tap coaching prompt preset and strict JSON reply instructions.
2. **Import from ChatGPT:** Paste ChatGPT's entire reply back into Calisthenics 365, automatically extract and validate the workout JSON, match built-in exercises, auto-create any unknown exercises into a persisted Custom Exercises library, preview/edit before saving, and save as a non-destructive Custom Workout (with 1-tap **Start Now** or **Schedule on Calendar**).

## 2. Privacy & Safety Boundaries
- Export packets **never** include email addresses, Supabase user IDs, progress photos (`photoDataUrl`), or internal DB primary keys.
- Imported workouts are always saved as **Custom Workouts** (`isCustom: true`) and never overwrite Workout A or Workout B.
- Existing IndexedDB v1 data is preserved seamlessly via Dexie `version(2)` migration; v1 JSON backups remain 100% importable.

## 3. Data Model Changes (Schema v2)
- `Exercise` gains optional `isCustom?: boolean` and `createdAt?: string`.
- `WorkoutTemplate` gains optional `isCustom?: boolean`, `source?: 'chatgpt' | 'manual'`, `coachNotes?: string`, and `createdAt?: string`.
- `CalisthenicsDB` bumps `CURRENT_SCHEMA_VERSION` from `1` to `2`, adding:
  - `customExercises: 'id, category, name, createdAt'`
  - `customWorkouts: 'id, type, createdAt'`
- `BackupPayload['data']` adds optional `customExercises` and `customWorkouts` arrays, automatically carried by both JSON Backup export/import and Supabase `user_snapshots` cloud sync.

## 4. Export Packet Presets
1. **Build Me a New Workout** (`build_workout`, default) — asks ChatGPT for a tailored equipment-compatible workout + strict JSON schema block.
2. **Review My Progress** (`review_progress`) — critiques 30-day consistency, PRs, recovery, and suggests an optional adjustment workout JSON.
3. **Break a Plateau** (`break_plateau`) — targets stalled exercises or equipment constraints and returns a paste-ready workout JSON.
4. **Filipino Meal & Protein Plan** (`meal_plan`) — uses bodyweight, 1.6–2.0 g/kg protein range, and recent nutrition logs to suggest affordable Filipino meals.

## 5. Forgiving Parser & Exercise Matching
- Accepts full ChatGPT replies (markdown prose + ```` ```json ```` blocks or raw JSON).
- Tolerates common LLM formatting variations (`reps: "8-12"`, `sets: 3`, `rest: 90`, `title` vs `name`).
- Matches exercises against built-in `EXERCISES` + existing `customExercises` by exact ID, slug, or case-insensitive name.
- Unknown exercises auto-create a valid `Exercise` record with inferred `category` and `illustrationKey` so live animated demos and voice tempo cues work immediately.

## 6. UI Entry Points
- Primary home: 3rd tab **AI Coach Bridge** inside `/workouts` (`Sessions` · `Exercise Library` · `AI Coach Bridge`), plus saved Custom Workouts shown directly in `/workouts` Sessions & Calendar rescheduler.
- Quick-launch shortcuts on **Dashboard** and **Settings**.
