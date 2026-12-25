# Calisthenics 365 — AAA Polish & Staged Upgrade Design Specification

**Date:** 2026-12-26
**Status:** Approved (Grill-Me Rounds 1 & 2 settled Q1–Q9)
**Target Deployment:** https://calisthenics365.vercel.app (`keancaballeros-projects`)

---

## 1. Intent & Goals

Elevate Calisthenics 365 from a complete functional v1 into a tactile, athletic AAA personal fitness companion while strictly preserving its local-first IndexedDB integrity, zero-fabricated-data honesty, and optional Supabase cloud sync.

### Non-Goals / Anti-Goals
- No social feeds, leaderboards, subscriptions, or AI chatbots.
- No fabricated metrics or fake chart data on fresh profiles.
- No heavy/noisy animations (`transition: all`, layout thrashing, or un-dismissible confetti).

---

## 2. Approved Architectural Decisions (Q1–Q9)

| Decision | Choice |
| --- | --- |
| **Q1. Staged Rollout** | 3 verified waves aligned to priority 1→8: Wave 1 (Foundation + Stages 1–3), Wave 2 (Stages 4–6), Wave 3 (Stages 7–8 + ECC splitting/tests + live verification). |
| **Q2. Visual Identity** | Dark Charcoal (`#0E1013` / `#15181D` / `#1B1F26`) + Electric Lime (`#A3E635`) + restrained semantic accents (sky for cardio/hydration, amber for effort/caution) + **`Barlow Condensed`** display typography paired with `Inter` & `JetBrains Mono` tabular numerals. |
| **Q3. Motion Engine** | **`motion/react`** (`motion-foundations` + `motion-patterns` + `motion-advanced`) with centralized `motionTokens`, named `springs`, `useSafeMotion`, `prefers-reduced-motion` + low-end device guards, and GPU-only properties (`transform`, `opacity`, SVG `strokeDashoffset`/`pathLength`). |
| **Q4. Active Workout Focus Mode** | `48px` `−`/`+` rep & RIR steppers, circular SVG rest countdown ring, optional Web Audio double-chime + mobile haptic vibrate, built-in isometric hold stopwatch, and automatic mid-workout draft recovery. |
| **Q5. ECC Engineering Bar** | Route-based `React.lazy` + Vite manual vendor chunks, root `ErrorBoundary`, accessible modals (Escape-close, scroll lock, focus restore, mobile drag-to-dismiss), `44px` minimum hit areas, debounced search, expanded Vitest coverage, conventional commits. |
| **Q6. Dashboard Bento Hero** | Left: **Today's Mission Card** (program day/week, exercise preview chips, Start CTA). Right: **Dual Animated SVG Rings** (Weekly Completion % + Daily Protein %) above interactive 7-day strip. |
| **Q7. Audio & Celebrations** | Zero-dependency Web Audio double-chime (with mute toggle) + haptics on rest completion; animated SVG `pathLength` checkmark + counter roll-up on workout completion. |
| **Q8. 10-Second Daily Logs** | Nutrition: SVG Protein Ring, category filter chips, Copy Yesterday's Meals, Undo toasts. Recovery: Transparent Readiness Score Ring (0–100) with visible factor weights + 1-tap `±250 ml` hydration buttons. |
| **Q9. PWA & Dual-Viewport QA** | Dismissible real `beforeinstallprompt` install banner + iOS Add-to-Home-Screen guide + offline indicator; verified live on Desktop (1280×800) and Mobile (375×812). |
