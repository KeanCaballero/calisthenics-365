import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Droplets,
  HeartPulse,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  Utensils,
} from 'lucide-react';
import { FILIPINO_FOODS } from '../../data/foods';
import { calculateProteinTarget, calculateReadinessScore } from '../../services/metrics';
import { AnimatedCheckbox } from '../MicroInteractions';
import { ProgressRing } from '../UiPrimitives';

const FEATURED_FOOD_IDS = [
  'boiled-eggs-2',
  'chicken-breast-150g',
  'bangus-150g',
  'canned-tuna-water',
  'monggo-guisado',
  'tokwa-tofu-150g',
];

type FuelTab = 'nutrition' | 'recovery';

/**
 * Section 6 — Fuel Your Progress (Nutrition & Recovery Lab)
 * Combines studio-lit /images/landing/nutrition-bowl.jpg + electric-lime floating glass HUD cards
 * with live calculators powered by calculateProteinTarget(), FILIPINO_FOODS, and calculateReadinessScore().
 */
export const NutritionRecoverySection: React.FC = () => {
  const [activeTab, setActiveTab] = useState<FuelTab>('nutrition');

  const [bodyweightKg, setBodyweightKg] = useState(62);
  const [selectedFoodIds, setSelectedFoodIds] = useState<string[]>([
    'boiled-eggs-2',
    'chicken-breast-150g',
    'canned-tuna-water',
  ]);

  const featuredFoods = useMemo(
    () => FILIPINO_FOODS.filter((f) => FEATURED_FOOD_IDS.includes(f.id)),
    []
  );

  const proteinTarget = useMemo(() => calculateProteinTarget(bodyweightKg), [bodyweightKg]);

  const totals = useMemo(() => {
    return selectedFoodIds.reduce(
      (acc, id) => {
        const food = FILIPINO_FOODS.find((f) => f.id === id);
        return {
          protein: acc.protein + (food?.proteinG ?? 0),
          calories: acc.calories + (food?.calories ?? 0),
        };
      },
      { protein: 0, calories: 0 }
    );
  }, [selectedFoodIds]);

  const proteinPct = Math.min(100, Math.round((totals.protein / proteinTarget.min) * 100));

  const toggleFood = (id: string) => {
    setSelectedFoodIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const [sleepHours, setSleepHours] = useState(8.0);
  const [energyLevel, setEnergyLevel] = useState(4);
  const [sorenessLevel, setSorenessLevel] = useState(2);
  const [waterLiters, setWaterLiters] = useState(2.25);
  const [sharpPain, setSharpPain] = useState(false);

  const readiness = useMemo(
    () =>
      calculateReadinessScore({
        sleepHours,
        energyLevel,
        sorenessLevel,
        waterLiters,
        sharpPainReported: sharpPain,
      }),
    [sleepHours, energyLevel, sorenessLevel, waterLiters, sharpPain]
  );

  const readinessColor =
    readiness.label === 'Recover'
      ? '#EF4444'
      : readiness.label === 'Moderate'
        ? '#F59E0B'
        : '#9FE823';

  return (
    <section
      id="fuel"
      className="relative scroll-mt-20 py-20 sm:py-28 lg:py-32 bg-[#090A0C] overflow-hidden border-t border-white/[0.06]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Top Cinematic Split: Editorial Pillars + Studio Meal Bowl & Floating Glass HUD */}
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5 space-y-6 reveal-block">
            <div className="space-y-3">
              <p className="font-ko-mono text-xs font-semibold tracking-[0.12em] uppercase text-[#9FE823]">
                Nutrition &amp; Recovery
              </p>
              <h2 className="font-ko-display text-3xl sm:text-5xl font-extrabold text-white leading-[1.06]">
                Fuel Your <span className="text-[#9FE823]">Progress</span>
              </h2>
              <p className="text-base text-[#A5A5AA] leading-relaxed">
                Build better habits with practical protein tracking, affordable everyday food
                staples, and a transparent daily readiness check-in.
              </p>
            </div>

            <div className="space-y-3">
              {[
                {
                  id: 'nutrition' as const,
                  icon: Utensils,
                  title: 'Practical Protein Guidance',
                  desc: `Personalized 1.6–2.0 g/kg protein ring, ${FILIPINO_FOODS.length} affordable Filipino food staples, and 1-tap Copy Yesterday.`,
                },
                {
                  id: 'recovery' as const,
                  icon: Moon,
                  title: 'Transparent Readiness Index',
                  desc: 'Daily 0–100 score built from Sleep (35), Energy (25), Low Soreness (20), and Hydration (20).',
                },
                {
                  id: 'recovery' as const,
                  icon: HeartPulse,
                  title: 'Sharp-Pain Safety Guard',
                  desc: 'Automatically caps readiness at 25/100 and advises rest whenever sharp joint pain is reported.',
                },
              ].map((item) => {
                const Icon = item.icon;
                const highlighted =
                  (item.title === 'Practical Protein Guidance' && activeTab === 'nutrition') ||
                  (item.title === 'Transparent Readiness Index' && activeTab === 'recovery');
                return (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`pressable w-full text-left flex items-start gap-3.5 rounded-2xl p-3.5 border transition-colors ${
                      highlighted
                        ? 'bg-[#1C2115] border-[#9FE823]/40'
                        : 'bg-[#121418] border-[#262930] hover:border-[#4A4E57]'
                    }`}
                  >
                    <span className="w-9 h-9 shrink-0 rounded-xl bg-[#213600] border border-[#9FE823]/35 flex items-center justify-center text-[#9FE823]">
                      <Icon className="w-4 h-4" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-white">{item.title}</p>
                      <p className="text-xs text-[#A5A5AA] mt-0.5 leading-relaxed">{item.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT: Studio Meal Bowl + Floating Electric-Lime Frosted Glass HUD Cards */}
          <div className="lg:col-span-7 relative reveal-block">
            <div className="relative rounded-3xl overflow-hidden border border-[#262930] bg-[#060709] shadow-[0_32px_90px_-30px_rgba(0,0,0,0.95)]">
              <div className="relative aspect-[16/10] w-full">
                <img
                  src="/images/landing/nutrition-bowl.jpg"
                  alt="High-protein balanced meal bowl with grilled chicken, soft-boiled egg, rice, broccoli, edamame, and avocado on dark volcanic stone"
                  loading="lazy"
                  className="w-full h-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#090A0C]/80 via-transparent to-[#090A0C]/35"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-12 -bottom-12 w-72 h-72 rounded-full bg-[#9FE823]/16 blur-[85px]"
                />

                {/* Floating Glass HUD 1: Live Protein */}
                <button
                  type="button"
                  onClick={() => setActiveTab('nutrition')}
                  className="pressable absolute top-4 right-4 sm:top-6 sm:right-6 ko-glass rounded-2xl px-4 py-3 text-left border-[#9FE823]/35 hover:border-[#9FE823]/70"
                >
                  <span className="font-ko-mono text-[11px] font-semibold text-[#9FE823] block">
                    LIVE PROTEIN LOGGED
                  </span>
                  <span className="font-ko-mono text-xl sm:text-2xl font-bold text-white block leading-tight mt-0.5">
                    {totals.protein}g{' '}
                    <span className="text-xs font-normal text-[#A5A5AA]">
                      / {proteinTarget.min}–{proteinTarget.max}g
                    </span>
                  </span>
                  <span className="font-ko-mono text-[11px] text-[#A5A5AA]">
                    {totals.calories} kcal sample plate
                  </span>
                </button>

                {/* Floating Glass HUD 2: Live Readiness */}
                <button
                  type="button"
                  onClick={() => setActiveTab('recovery')}
                  className="pressable absolute bottom-4 left-4 sm:bottom-6 sm:left-6 ko-glass rounded-2xl px-4 py-3 text-left flex items-center gap-3 hover:border-[#9FE823]/60"
                >
                  <span className="w-9 h-9 rounded-full bg-[#213600] border border-[#9FE823]/45 flex items-center justify-center text-[#9FE823]">
                    <Moon className="w-4 h-4" />
                  </span>
                  <div>
                    <span className="text-[11px] font-medium text-[#A5A5AA] block">
                      Recovery Readiness
                    </span>
                    <span className="font-ko-mono text-base sm:text-lg font-bold text-white">
                      {readiness.score}/100 · {sleepHours.toFixed(1)}h
                    </span>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Dual Live Interactive Calculators */}
        <div className="grid lg:grid-cols-12 gap-6 reveal-block">
          {/* Protein Ring Simulator */}
          <div className="lg:col-span-6 ko-glass rounded-3xl p-6 sm:p-7 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-ko-display text-xl font-extrabold text-white flex items-center gap-2">
                  <Utensils className="w-4 h-4 text-[#9FE823]" />
                  Protein Ring Simulator
                </h3>
                <p className="text-xs text-[#A5A5AA] mt-0.5">
                  Adjust your bodyweight and tap everyday staples to fill your daily target.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedFoodIds([])}
                aria-label="Reset sample meals"
                className="pressable min-w-[40px] min-h-[40px] rounded-full bg-[#16191E] border border-[#262930] flex items-center justify-center text-[#A5A5AA] hover:text-white"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#090A0C]/70 border border-[#262930] p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-5">
              <ProgressRing
                percent={proteinPct}
                size={118}
                strokeWidth={9}
                color="#9FE823"
                trackColor="#262930"
                label="Daily Protein"
                valueText={`${totals.protein}g`}
                subText={`of ${proteinTarget.min}–${proteinTarget.max}g`}
              />

              <div className="flex-1 w-full space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="landing-bw-slider" className="text-[#A5A5AA] font-medium">
                    Your bodyweight
                  </label>
                  <span className="font-ko-mono font-bold text-white">{bodyweightKg} kg</span>
                </div>
                <input
                  id="landing-bw-slider"
                  type="range"
                  min={45}
                  max={105}
                  step={1}
                  value={bodyweightKg}
                  onChange={(e) => setBodyweightKg(Number(e.target.value))}
                  className="w-full accent-[#9FE823] cursor-pointer"
                />
                <div className="flex justify-between font-ko-mono text-[11px] text-[#7C8594]">
                  <span className="whitespace-nowrap">45 kg</span>
                  <span className="whitespace-nowrap">105 kg</span>
                </div>
                <p className="font-ko-mono text-xs text-[#C4F970]">
                  Target: {proteinTarget.min}–{proteinTarget.max} g/day (1.6–2.0 g/kg)
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              {featuredFoods.map((food) => {
                const active = selectedFoodIds.includes(food.id);
                return (
                  <button
                    key={food.id}
                    type="button"
                    onClick={() => toggleFood(food.id)}
                    aria-pressed={active}
                    className={`pressable text-left rounded-xl p-3 border transition-colors ${
                      active
                        ? 'bg-[#1C2115] border-[#9FE823]/50'
                        : 'bg-[#090A0C]/65 border-[#262930] hover:border-[#4A4E57]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-white leading-snug">
                        {food.name}
                      </span>
                      <span
                        className={`shrink-0 font-ko-mono text-xs font-bold ${
                          active ? 'text-[#9FE823]' : 'text-[#A5A5AA]'
                        }`}
                      >
                        +{food.proteinG}g
                      </span>
                    </div>
                    <span className="text-[11px] text-[#A5A5AA] block mt-0.5">{food.serving}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Transparent Readiness Index Simulator */}
          <div className="lg:col-span-6 ko-glass rounded-3xl p-6 sm:p-7 space-y-5">
            <div>
              <h3 className="font-ko-display text-xl font-extrabold text-white flex items-center gap-2">
                <Moon className="w-4 h-4 text-[#9FE823]" />
                Transparent Readiness Index
              </h3>
              <p className="text-xs text-[#A5A5AA] mt-0.5">
                Live calculation from Sleep (35), Energy (25), Low Soreness (20), and Hydration
                (20).
              </p>
            </div>

            <div className="rounded-2xl bg-[#090A0C]/70 border border-[#262930] p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-5">
              <ProgressRing
                percent={readiness.score}
                size={118}
                strokeWidth={9}
                color={readinessColor}
                trackColor="#262930"
                label="Readiness"
                valueText={`${readiness.score}`}
                subText={readiness.label}
              />

              <div className="flex-1 w-full space-y-2">
                {[
                  { label: 'Sleep', val: readiness.factors.sleep, max: 35, bar: 'bg-[#9FE823]' },
                  { label: 'Energy', val: readiness.factors.energy, max: 25, bar: 'bg-[#C4F970]' },
                  {
                    label: 'Low Soreness',
                    val: readiness.factors.soreness,
                    max: 20,
                    bar: 'bg-[#84CC16]',
                  },
                  {
                    label: 'Hydration',
                    val: readiness.factors.hydration,
                    max: 20,
                    bar: 'bg-[#D4FF94]',
                  },
                ].map((f) => (
                  <div key={f.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#A5A5AA]">{f.label}</span>
                      <span className="font-ko-mono text-white">
                        {f.val}/{f.max}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#262930] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${f.bar} transition-transform duration-300 origin-left`}
                        style={{ transform: `scaleX(${f.val / f.max})` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#090A0C]/65 border border-[#262930] p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#D1D5DB] font-medium">Sleep</span>
                  <span className="font-ko-mono font-bold text-white">{sleepHours.toFixed(1)} h</span>
                </div>
                <input
                  aria-label="Sleep hours"
                  type="range"
                  min={4.5}
                  max={9.5}
                  step={0.5}
                  value={sleepHours}
                  onChange={(e) => setSleepHours(Number(e.target.value))}
                  className="w-full accent-[#9FE823] cursor-pointer"
                />
              </div>

              <div className="rounded-xl bg-[#090A0C]/65 border border-[#262930] p-3.5 flex items-center justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#D1D5DB] font-medium">
                    <Droplets className="w-3.5 h-3.5 text-[#9FE823]" /> Water
                  </span>
                  <span className="font-ko-mono text-sm font-bold text-white block mt-0.5">
                    {waterLiters.toFixed(2)} L
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Decrease water by 250 ml"
                    onClick={() => setWaterLiters((v) => Math.max(0.25, +(v - 0.25).toFixed(2)))}
                    className="pressable w-10 h-10 rounded-lg bg-[#16191E] border border-[#262930] flex items-center justify-center text-white"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Increase water by 250 ml"
                    onClick={() => setWaterLiters((v) => Math.min(4.0, +(v + 0.25).toFixed(2)))}
                    className="pressable w-10 h-10 rounded-lg bg-[#16191E] border border-[#262930] flex items-center justify-center text-white"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-[#090A0C]/65 border border-[#262930] p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#D1D5DB] font-medium">Energy</span>
                  <span className="font-ko-mono text-white">{energyLevel}/5</span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setEnergyLevel(n)}
                      className={`pressable h-9 rounded-lg font-ko-mono text-xs font-bold border ${
                        energyLevel === n
                          ? 'bg-[#9FE823] text-[#090A0C] border-[#9FE823]'
                          : 'bg-[#16191E] text-[#A5A5AA] border-[#262930]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-[#090A0C]/65 border border-[#262930] p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#D1D5DB] font-medium">Soreness</span>
                  <span className="font-ko-mono text-white">{sorenessLevel}/5</span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setSorenessLevel(n)}
                      className={`pressable h-9 rounded-lg font-ko-mono text-xs font-bold border ${
                        sorenessLevel === n
                          ? 'bg-[#C4F970] text-[#090A0C] border-[#C4F970]'
                          : 'bg-[#16191E] text-[#A5A5AA] border-[#262930]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div
              className={`rounded-2xl p-3.5 border transition-colors ${
                sharpPain
                  ? 'bg-red-500/12 border-red-500/45'
                  : 'bg-[#090A0C]/65 border-[#262930]'
              }`}
            >
              <AnimatedCheckbox
                checked={sharpPain}
                onChange={setSharpPain}
                tone="rose"
                label="Test Sharp-Pain Safety Guard (caps readiness at 25/100 and advises rest)"
              />
              {sharpPain && (
                <div className="mt-2 pt-2 border-t border-red-500/20 flex items-start gap-2 text-xs text-red-200">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>
                    Stop &amp; Protect active: never train through sharp, pinching, or radiating
                    joint pain. Switch to recovery until cleared.
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
