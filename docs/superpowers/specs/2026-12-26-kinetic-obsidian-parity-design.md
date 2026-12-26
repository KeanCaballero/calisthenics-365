# Calisthenics 365 — Kinetic Obsidian & Electric Lime Parity & Bugfix Spec

**Date:** 2026-12-26
**Status:** Approved (`yes to all` on Q1–Q5)

## Approved Decisions (Q1–Q5)

1. **Q1 — Borderless 3D Motion-Site Videos (Zero Pause Buttons)**: Remove all floating `||` / replay controls and hard rounded container borders from `CinematicVideoStage`; feather all 4 Google Flow videos directly into `#090A0C` via soft directional/radial obsidian masks with automatic viewport & tab-aware looping (`prefers-reduced-motion` falls back cleanly to crisp HD poster frames).
2. **Q2 — Bidirectional Journey Circle ↔ Track Sync**: Clicking `Day 1` or `Day 90` syncs the track to 3M (`90d / 13w / 36 Sessions / Start 3M Track`); `Day 180` syncs to 6M (`180d / 26w / 72 Sessions / Start 6M Track`); `Day 365` syncs to 12M (`365d / 52w / 144 Sessions / Start 12M Track`). Top pills and milestone circles remain 100% synced in both directions.
3. **Q3 — Sculpted Phase Monument Emblems (Landing + `ProgramPage`)**: Build one shared `PhaseEmblem` component with bold duotone sculpted metallic-and-lime athletic emblems (Phase 1 Heavy Dumbbell, Phase 2 Flexed Strength Arm, Phase 3 Gymnastic Rings, Phase 4 Crown) and reuse the sculpted monument aesthetic inside `ProgramPage`.
4. **Q4 — Full App-Wide Kinetic Obsidian & Electric Lime Unification**:
   - Promote `#090A0C` / `#121418` / `#16191E` / `#1E2229` / `#262930` / `#9FE823` / `#C4F970` + `Wix Madefor Display` / `Radio Canada Big` / `Red Hat Mono` globally in `src/index.css` so landing and real app are one unified product.
   - Replace every Recharts `<Tooltip>` (landing + `DashboardPage` + `ProgressPage`) with a shared high-contrast `<ChartTooltip />` (zero black-on-black text).
   - Replace native `<select>` on `ProgressPage` with `OriginMenuSelect` and tighten mobile (`375px`) hit areas, wrapping, and spacing across `Layout` and core pages.
5. **Q5 — Real Deterministic XP & Athlete Rank**: Compute XP strictly from real IndexedDB records (`+50 XP` per completed workout, `+15 XP` per daily recovery check-in, `+100 XP` per unlocked milestone — `0 XP` on fresh profiles) via `calculateAthleteXp()` in `src/services/metrics.ts`, covered by Vitest unit tests, and surfaced across `DashboardPage`, `ProgressPage`, `ProgramPage`, and the landing showcase.
