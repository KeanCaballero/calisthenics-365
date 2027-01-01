import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Copy, Info, Plus, Search, Trash2, Utensils, X } from 'lucide-react';
import { FILIPINO_FOODS, type FilipinoFoodSuggestion } from '../data/foods';
import { db } from '../db/database';
import { useNutritionLogs, useProfile } from '../hooks/useAppData';
import { springs } from '../lib/motionTokens';
import { calculateProteinTarget } from '../services/metrics';
import type { MealCategory, NutritionLog } from '../types';
import { addDays, formatShortDate, getLocalDateString } from '../utils/dates';
import { ErrorShake } from '../components/MicroInteractions';
import { useToast } from '../components/ToastProvider';
import {
  Badge,
  Card,
  EmptyState,
  PageSkeleton,
  ProgressRing,
  SectionHeader,
} from '../components/UiPrimitives';

const MEALS: MealCategory[] = ['Breakfast', 'Lunch', 'Snack', 'Dinner'];
const FOOD_CATEGORIES = ['All', 'Protein', 'Balanced', 'Carb', 'Produce'] as const;

export const NutritionPage: React.FC = () => {
  const { showToast } = useToast();
  const profile = useProfile();
  const [selectedDate, setSelectedDate] = useState(getLocalDateString());
  const allLogs = useNutritionLogs();

  const [meal, setMeal] = useState<MealCategory>('Lunch');
  const [foodName, setFoodName] = useState('');
  const [servingQuantity, setServingQuantity] = useState('1 serving');
  const [proteinG, setProteinG] = useState('');
  const [calories, setCalories] = useState('');
  const [carbsG, setCarbsG] = useState('');
  const [fatG, setFatG] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [foodCategory, setFoodCategory] = useState<(typeof FOOD_CATEGORIES)[number]>('All');
  const [foodSearch, setFoodSearch] = useState('');

  const dayLogs = useMemo(
    () => allLogs.filter((l) => l.date === selectedDate),
    [allLogs, selectedDate]
  );

  const yesterdayDate = addDays(selectedDate, -1);
  const yesterdayLogs = useMemo(
    () => allLogs.filter((l) => l.date === yesterdayDate),
    [allLogs, yesterdayDate]
  );

  const filteredFoods = useMemo(() => {
    const q = foodSearch.trim().toLowerCase();
    return FILIPINO_FOODS.filter((f) => {
      if (foodCategory !== 'All' && f.category !== foodCategory) return false;
      if (!q) return true;
      return f.name.toLowerCase().includes(q) || f.budgetTip.toLowerCase().includes(q);
    });
  }, [foodCategory, foodSearch]);

  const totals = useMemo(() => {
    return dayLogs.reduce(
      (acc, l) => ({
        protein: acc.protein + l.proteinG,
        calories: acc.calories + (l.calories ?? 0),
        carbs: acc.carbs + (l.carbsG ?? 0),
        fat: acc.fat + (l.fatG ?? 0),
      }),
      { protein: 0, calories: 0, carbs: 0, fat: 0 }
    );
  }, [dayLogs]);

  const dailyHistory = useMemo(() => {
    const byDate = new Map<string, { protein: number; calories: number; count: number }>();
    for (const l of allLogs) {
      const cur = byDate.get(l.date) ?? { protein: 0, calories: 0, count: 0 };
      byDate.set(l.date, {
        protein: cur.protein + l.proteinG,
        calories: cur.calories + (l.calories ?? 0),
        count: cur.count + 1,
      });
    }
    return Array.from(byDate.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 7);
  }, [allLogs]);

  if (!profile) return <PageSkeleton />;

  const proteinTarget = calculateProteinTarget(
    profile.weightKg,
    profile.proteinTargetOverride
  );
  const proteinPct = Math.min(100, Math.round((totals.protein / proteinTarget.min) * 100));

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!foodName.trim()) {
      setError('Please enter a food name.');
      return;
    }
    const p = Number(proteinG);
    if (Number.isNaN(p) || p < 0 || p > 300) {
      setError('Enter a valid protein amount (0–300 g).');
      return;
    }

    const entry: NutritionLog = {
      id: `nut-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: selectedDate,
      meal,
      foodName: foodName.trim(),
      servingQuantity: servingQuantity.trim() || '1 serving',
      proteinG: Math.round(p * 10) / 10,
      calories: calories !== '' ? Math.max(0, Number(calories)) : null,
      carbsG: carbsG !== '' ? Math.max(0, Number(carbsG)) : null,
      fatG: fatG !== '' ? Math.max(0, Number(fatG)) : null,
      createdAt: new Date().toISOString(),
    };

    await db.nutritionLogs.put(entry);
    setFoodName('');
    setServingQuantity('1 serving');
    setProteinG('');
    setCalories('');
    setCarbsG('');
    setFatG('');
    showToast({
      message: `Added ${entry.foodName} (+${entry.proteinG}g protein)`,
      tone: 'lime',
      actionLabel: 'Undo',
      onAction: () => {
        void db.nutritionLogs.delete(entry.id);
      },
    });
  };

  const handleQuickAdd = async (food: FilipinoFoodSuggestion) => {
    const entry: NutritionLog = {
      id: `nut-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: selectedDate,
      meal,
      foodName: food.name,
      servingQuantity: food.serving,
      proteinG: food.proteinG,
      calories: food.calories,
      carbsG: food.carbsG,
      fatG: food.fatG,
      createdAt: new Date().toISOString(),
    };
    await db.nutritionLogs.put(entry);
    showToast({
      message: `${food.name} → ${meal} (+${food.proteinG}g P)`,
      tone: 'lime',
      actionLabel: 'Undo',
      onAction: () => {
        void db.nutritionLogs.delete(entry.id);
      },
    });
  };

  const handleCopyYesterday = async () => {
    if (yesterdayLogs.length === 0) {
      showToast({ message: 'No meals logged yesterday to copy.', tone: 'neutral' });
      return;
    }
    const now = new Date().toISOString();
    const cloned: NutritionLog[] = yesterdayLogs.map((l, idx) => ({
      ...l,
      id: `nut-copy-${Date.now()}-${idx}`,
      date: selectedDate,
      createdAt: now,
    }));
    await db.nutritionLogs.bulkPut(cloned);
    showToast({
      message: `Copied ${cloned.length} entries from ${formatShortDate(yesterdayDate)}`,
      tone: 'lime',
      actionLabel: 'Undo',
      onAction: () => {
        void db.nutritionLogs.bulkDelete(cloned.map((c) => c.id));
      },
    });
  };

  const handleDelete = async (item: NutritionLog) => {
    await db.nutritionLogs.delete(item.id);
    showToast({
      message: `Removed ${item.foodName}`,
      tone: 'neutral',
      actionLabel: 'Undo',
      onAction: () => {
        void db.nutritionLogs.put(item);
      },
    });
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Nutrition & Protein Tracker"
        subtitle={
          profile.nutritionGuidance && profile.nutritionGuidance.length > 0
            ? `Active plan guidance: ${profile.nutritionGuidance.join(' · ')}`
            : 'Maintenance-oriented athletic nutrition built around hitting your daily protein range with practical, affordable Filipino staples.'
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            {yesterdayLogs.length > 0 && (
              <button
                type="button"
                onClick={handleCopyYesterday}
                className="pressable min-h-[42px] inline-flex items-center gap-1.5 rounded-xl bg-[#1F242D] hover:bg-[#29303C] border border-[#2E3543] px-3.5 text-xs font-semibold text-[#E5E7EB]"
              >
                <Copy className="w-3.5 h-3.5 text-[#A3E635]" /> Copy Yesterday
              </button>
            )}
            <input
              type="date"
              aria-label="Select nutrition date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="min-h-[42px] rounded-xl bg-[#15181D] border border-[#262B35] px-3 py-2 text-sm text-[#F3F4F6]"
            />
          </div>
        }
      />

      {/* Daily Protein Ring + Macro Summary */}
      <Card className="grid md:grid-cols-12 gap-5 items-center">
        <div className="md:col-span-4 flex justify-center">
          <ProgressRing
            percent={proteinPct}
            size={132}
            strokeWidth={10}
            color="#9FE823"
            label={`Target: ${proteinTarget.min}–${proteinTarget.max}g/day`}
            valueText={`${Math.round(totals.protein)}g`}
            subText={`${proteinPct}% of min`}
          />
        </div>

        <div className="md:col-span-8 space-y-3.5">
          <div>
            <p className="text-xs font-mono font-semibold uppercase tracking-widest text-[#9FE823]">
              Daily Protein Range (1.6–2.0 g/kg · {profile.weightKg} kg)
            </p>
            <div className="grid grid-cols-3 gap-2.5 mt-3 text-xs">
              <div className="surface-inset rounded-xl p-3">
                <span className="text-[#9CA3AF] block">Calories</span>
                <span className="font-display text-2xl font-bold tabular-nums text-[#F3F4F6]">
                  {totals.calories > 0 ? `${Math.round(totals.calories)}` : 'Opt.'}
                </span>
                <span className="text-[11px] text-[#6B7280] block">
                  {profile.calorieTarget ? `/ ${profile.calorieTarget} kcal` : 'kcal logged'}
                </span>
              </div>
              <div className="surface-inset rounded-xl p-3">
                <span className="text-[#9CA3AF] block">Carbs</span>
                <span className="font-display text-2xl font-bold tabular-nums text-[#F3F4F6]">
                  {Math.round(totals.carbs)}g
                </span>
                <span className="text-[11px] text-[#6B7280] block">training fuel</span>
              </div>
              <div className="surface-inset rounded-xl p-3">
                <span className="text-[#9CA3AF] block">Fats</span>
                <span className="font-display text-2xl font-bold tabular-nums text-[#F3F4F6]">
                  {Math.round(totals.fat)}g
                </span>
                <span className="text-[11px] text-[#6B7280] block">hormone &amp; joint health</span>
              </div>
            </div>
          </div>

          <div className="surface-inset rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-[#9CA3AF]">
            <Info className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong className="text-[#E5E7EB]">Maintenance-first approach:</strong> Aim for{' '}
              {proteinTarget.min}–{proteinTarget.max}g protein across 3–4 meals to support
              strength and recovery. No aggressive deficit is prescribed at {profile.weightKg} kg.
            </p>
          </div>
        </div>
      </Card>

      {/* Log Meal + Filtered Quick-Add Filipino Foods */}
      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5 space-y-4">
          <h2 className="text-xl font-bold uppercase tracking-wide text-[#F3F4F6]">
            Log Food Entry
          </h2>

          <form onSubmit={handleAddEntry} className="space-y-3">
            <div>
              <label className="block text-xs text-[#A5A5AA] mb-1">Meal Category</label>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#060709] border border-[#262930]">
                {MEALS.map((m) => {
                  const active = meal === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMeal(m)}
                      className={`pressable relative min-h-[38px] py-1.5 rounded-lg text-xs font-semibold ${
                        active ? 'text-[#090A0C]' : 'text-[#A5A5AA] hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="nutrition-meal-pill"
                          transition={springs.snappy}
                          className="absolute inset-0 rounded-lg bg-[#9FE823]"
                        />
                      )}
                      <span className="relative z-10">{m}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Food Name</label>
              <input
                type="text"
                value={foodName}
                onChange={(e) => setFoodName(e.target.value)}
                placeholder="e.g. Boiled Eggs, Chicken Breast, Ginisang Monggo"
                className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3 py-2 text-sm text-[#F3F4F6]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Serving</label>
                <input
                  type="text"
                  value={servingQuantity}
                  onChange={(e) => setServingQuantity(e.target.value)}
                  placeholder="150 g / 2 pcs"
                  className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3 py-2 text-sm text-[#F3F4F6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Protein (g) *</label>
                <input
                  type="number"
                  step="0.5"
                  value={proteinG}
                  onChange={(e) => setProteinG(e.target.value)}
                  placeholder="25"
                  className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-3 py-2 text-sm text-[#F3F4F6]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Calories</label>
                <input
                  type="number"
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  placeholder="Opt."
                  className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-2.5 py-2 text-sm text-[#F3F4F6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Carbs (g)</label>
                <input
                  type="number"
                  value={carbsG}
                  onChange={(e) => setCarbsG(e.target.value)}
                  placeholder="Opt."
                  className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-2.5 py-2 text-sm text-[#F3F4F6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Fat (g)</label>
                <input
                  type="number"
                  value={fatG}
                  onChange={(e) => setFatG(e.target.value)}
                  placeholder="Opt."
                  className="w-full min-h-[44px] rounded-xl bg-[#101216] border border-[#262B35] px-2.5 py-2 text-sm text-[#F3F4F6]"
                />
              </div>
            </div>

            <ErrorShake error={error} />

            <button
              type="submit"
              className="pressable btn-electric-lime w-full min-h-[46px] inline-flex items-center justify-center gap-1.5 rounded-full text-sm py-2.5"
            >
              <Plus className="w-4 h-4" /> Add to {meal}
            </button>
          </form>
        </Card>

        {/* Accessible Filipino Foods Quick-Add with Filter Chips */}
        <Card className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold uppercase tracking-wide text-[#F3F4F6]">
                Affordable Filipino Food Staples
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                One-tap add to <strong className="text-[#E5E7EB]">{meal}</strong> for{' '}
                {formatShortDate(selectedDate)}
              </p>
            </div>
            <div className="relative w-full sm:w-52">
              <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={foodSearch}
                onChange={(e) => setFoodSearch(e.target.value)}
                placeholder="Filter foods..."
                className="w-full min-h-[38px] rounded-xl bg-[#101216] border border-[#262B35] pl-8 pr-8 text-xs text-[#F3F4F6]"
              />
              <AnimatePresence>
                {foodSearch && (
                  <motion.button
                    key="clear-food"
                    type="button"
                    aria-label="Clear food filter"
                    initial={{ opacity: 0, scale: 0.7 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.7 }}
                    transition={springs.snappy}
                    onClick={() => setFoodSearch('')}
                    className="pressable absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#9CA3AF] hover:text-[#F3F4F6]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {FOOD_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFoodCategory(cat)}
                className={`pressable shrink-0 min-h-[34px] px-3.5 rounded-full text-xs font-medium border ${
                  foodCategory === cat
                    ? 'bg-[#9FE823] border-[#9FE823] text-[#090A0C] font-bold'
                    : 'bg-[#060709] border-[#262930] text-[#A5A5AA]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5 max-h-[350px] overflow-y-auto pr-1">
            {filteredFoods.map((food) => (
              <div
                key={food.id}
                className="surface-inset rounded-xl p-3 flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F3F4F6] truncate">{food.name}</p>
                  <p className="text-[11px] text-[#9CA3AF]">
                    {food.serving} ·{' '}
                    <span className="text-[#BEF264] font-mono font-semibold">
                      {food.proteinG}g P
                    </span>{' '}
                    · {food.calories} kcal
                  </p>
                  <p className="text-[10px] text-[#6B7280] mt-1">{food.budgetTip}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleQuickAdd(food)}
                  aria-label={`Quick add ${food.name}`}
                  className="pressable shrink-0 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#1F242D] hover:bg-[#A3E635] hover:text-[#0E1013] text-[#A3E635]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Logged Meals for Selected Date */}
      <Card className="space-y-4">
        <h2 className="text-xl font-bold uppercase tracking-wide text-[#F3F4F6]">
          Logged Meals — {formatShortDate(selectedDate)}
        </h2>
        {dayLogs.length === 0 ? (
          <EmptyState
            icon={<Utensils className="w-5 h-5" />}
            title="No food entries logged for this day"
            description="Use the form or one-tap Filipino food suggestions above to track your daily protein."
          />
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {MEALS.map((m) => {
              const items = dayLogs.filter((l) => l.meal === m);
              const mealProtein = items.reduce((s, i) => s + i.proteinG, 0);
              return (
                <div key={m} className="surface-inset rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#F3F4F6]">{m}</span>
                    <Badge tone={mealProtein > 0 ? 'lime' : 'neutral'}>
                      {Math.round(mealProtein)}g protein
                    </Badge>
                  </div>
                  {items.length === 0 ? (
                    <p className="text-xs text-[#6B7280]">No items logged.</p>
                  ) : (
                    items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 text-xs py-1.5 border-t border-[#212630]"
                      >
                        <div>
                          <p className="text-[#E5E7EB] font-medium">{item.foodName}</p>
                          <p className="text-[11px] text-[#9CA3AF]">
                            {item.servingQuantity} · {item.proteinG}g protein
                            {item.calories !== null ? ` · ${item.calories} kcal` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          aria-label={`Remove ${item.foodName}`}
                          className="pressable min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#6B7280] hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Recent Daily Nutrition History */}
      {dailyHistory.length > 0 && (
        <Card>
          <h3 className="text-xl font-bold uppercase tracking-wide text-[#F3F4F6] mb-3">
            Recent Nutrition History
          </h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {dailyHistory.map(([d, stats]) => (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDate(d)}
                className="pressable text-left surface-inset hover:border-[#373E4D] rounded-xl p-3"
              >
                <p className="text-xs font-semibold text-[#F3F4F6]">{formatShortDate(d)}</p>
                <p className="text-2xl font-bold font-display tabular-nums text-[#A3E635] mt-0.5">
                  {Math.round(stats.protein)}g protein
                </p>
                <p className="text-[11px] text-[#9CA3AF]">
                  {stats.count} entries
                  {stats.calories > 0 ? ` · ${Math.round(stats.calories)} kcal` : ''}
                </p>
              </button>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
