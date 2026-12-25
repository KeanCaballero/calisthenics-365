import React, { useMemo, useState } from 'react';
import { Info, Plus, Trash2, Utensils } from 'lucide-react';
import { FILIPINO_FOODS, type FilipinoFoodSuggestion } from '../data/foods';
import { db } from '../db/database';
import { useNutritionLogs, useProfile } from '../hooks/useAppData';
import { calculateProteinTarget } from '../services/metrics';
import type { MealCategory, NutritionLog } from '../types';
import { formatShortDate, getLocalDateString } from '../utils/dates';
import { Badge, Card, EmptyState, SectionHeader } from '../components/UiPrimitives';

const MEALS: MealCategory[] = ['Breakfast', 'Lunch', 'Snack', 'Dinner'];

export const NutritionPage: React.FC = () => {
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

  const dayLogs = useMemo(
    () => allLogs.filter((l) => l.date === selectedDate),
    [allLogs, selectedDate]
  );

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

  // Daily history summary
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

  if (!profile) return null;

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
  };

  const handleDelete = async (id: string) => {
    await db.nutritionLogs.delete(id);
  };

  return (
    <div className="space-y-6 panel-enter">
      <SectionHeader
        title="Nutrition & Protein Tracker"
        subtitle="Maintenance-oriented athletic nutrition built around hitting your daily protein range with practical, affordable Filipino staples."
        action={
          <input
            type="date"
            aria-label="Select nutrition date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded-xl bg-[#181A1E] border border-[#272B33] px-3 py-2 text-sm text-[#F3F4F6]"
          />
        }
      />

      {/* Daily Protein Progress Card */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#A3E635]">
              Daily Protein Target (1.6–2.0 g/kg · {profile.weightKg} kg)
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-bold font-display tabular-nums text-[#F3F4F6]">
                {Math.round(totals.protein)}g
              </span>
              <span className="text-sm text-[#9CA3AF]">
                / {proteinTarget.min}–{proteinTarget.max}g target
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 text-xs">
            <div className="rounded-xl bg-[#14161A] border border-[#242830] px-3.5 py-2">
              <span className="text-[#9CA3AF] block">Calories (logged)</span>
              <span className="font-mono font-semibold text-[#F3F4F6]">
                {totals.calories > 0 ? `${Math.round(totals.calories)} kcal` : 'Optional'}
                {profile.calorieTarget ? ` / ${profile.calorieTarget}` : ''}
              </span>
            </div>
            <div className="rounded-xl bg-[#14161A] border border-[#242830] px-3.5 py-2">
              <span className="text-[#9CA3AF] block">Carbs / Fat</span>
              <span className="font-mono font-semibold text-[#F3F4F6]">
                {Math.round(totals.carbs)}g / {Math.round(totals.fat)}g
              </span>
            </div>
          </div>
        </div>

        <div className="w-full h-2.5 rounded-full bg-[#242830] overflow-hidden">
          <div
            className="h-full bg-[#A3E635] rounded-full transition-all duration-300"
            style={{ width: `${proteinPct}%` }}
          />
        </div>

        <div className="rounded-xl bg-[#14161A] border border-[#242830] p-3.5 flex items-start gap-2.5 text-xs text-[#9CA3AF]">
          <Info className="w-4 h-4 text-[#A3E635] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="text-[#E5E7EB]">Maintenance-first guidance:</strong> Focus on
            hitting {proteinTarget.min}–{proteinTarget.max}g of protein across 3–4 meals to fuel
            recovery and lean muscle development. An aggressive calorie deficit is not prescribed
            at 55 kg. Optional calorie targets can be configured in Settings anytime.
          </p>
        </div>
      </Card>

      {/* Log Meal + Quick-Add Filipino Foods */}
      <div className="grid lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5 space-y-4">
          <h2 className="text-base font-bold text-[#F3F4F6]">Log Food Entry</h2>

          <form onSubmit={handleAddEntry} className="space-y-3">
            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Meal Category</label>
              <div className="grid grid-cols-4 gap-1.5">
                {MEALS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMeal(m)}
                    className={`pressable py-2 rounded-lg text-xs font-medium border ${
                      meal === m
                        ? 'bg-[#A3E635] border-[#A3E635] text-[#111214] font-semibold'
                        : 'bg-[#14161A] border-[#272B33] text-[#9CA3AF]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#9CA3AF] mb-1">Food Name</label>
              <input
                type="text"
                value={foodName}
                onChange={(e) => setFoodName(e.target.value)}
                placeholder="e.g. Boiled Eggs, Chicken Breast, Ginisang Monggo"
                className="w-full rounded-xl bg-[#14161A] border border-[#272B33] px-3 py-2 text-sm text-[#F3F4F6]"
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
                  className="w-full rounded-xl bg-[#14161A] border border-[#272B33] px-3 py-2 text-sm text-[#F3F4F6]"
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
                  className="w-full rounded-xl bg-[#14161A] border border-[#272B33] px-3 py-2 text-sm text-[#F3F4F6]"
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
                  className="w-full rounded-xl bg-[#14161A] border border-[#272B33] px-2.5 py-2 text-sm text-[#F3F4F6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Carbs (g)</label>
                <input
                  type="number"
                  value={carbsG}
                  onChange={(e) => setCarbsG(e.target.value)}
                  placeholder="Opt."
                  className="w-full rounded-xl bg-[#14161A] border border-[#272B33] px-2.5 py-2 text-sm text-[#F3F4F6]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#9CA3AF] mb-1">Fat (g)</label>
                <input
                  type="number"
                  value={fatG}
                  onChange={(e) => setFatG(e.target.value)}
                  placeholder="Opt."
                  className="w-full rounded-xl bg-[#14161A] border border-[#272B33] px-2.5 py-2 text-sm text-[#F3F4F6]"
                />
              </div>
            </div>

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <button
              type="submit"
              className="pressable w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#A3E635] hover:bg-[#BEF264] text-[#111214] font-semibold text-sm py-2.5"
            >
              <Plus className="w-4 h-4" /> Add to {meal}
            </button>
          </form>
        </Card>

        {/* Accessible Filipino Foods Quick-Add */}
        <Card className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#F3F4F6]">
                Affordable Filipino Food Staples
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                One-tap add to <strong className="text-[#E5E7EB]">{meal}</strong> for{' '}
                {formatShortDate(selectedDate)}
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
            {FILIPINO_FOODS.map((food) => (
              <div
                key={food.id}
                className="rounded-xl bg-[#14161A] border border-[#242830] p-3 flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F3F4F6] truncate">{food.name}</p>
                  <p className="text-[11px] text-[#9CA3AF]">
                    {food.serving} ·{' '}
                    <span className="text-[#BEF264] font-mono">{food.proteinG}g P</span> ·{' '}
                    {food.calories} kcal
                  </p>
                  <p className="text-[10px] text-[#6B7280] mt-1">{food.budgetTip}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleQuickAdd(food)}
                  aria-label={`Quick add ${food.name}`}
                  className="pressable shrink-0 p-2 rounded-lg bg-[#232730] hover:bg-[#A3E635] hover:text-[#111214] text-[#A3E635]"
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
        <h2 className="text-base font-bold text-[#F3F4F6]">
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
                <div
                  key={m}
                  className="rounded-xl bg-[#14161A] border border-[#242830] p-3.5 space-y-2"
                >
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
                        className="flex items-center justify-between gap-2 text-xs py-1.5 border-t border-[#22262E]"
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
                          onClick={() => handleDelete(item.id)}
                          aria-label={`Remove ${item.foodName}`}
                          className="pressable p-1 text-[#6B7280] hover:text-rose-400"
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
          <h3 className="text-base font-bold text-[#F3F4F6] mb-3">Recent Nutrition History</h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {dailyHistory.map(([d, stats]) => (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDate(d)}
                className="pressable text-left rounded-xl bg-[#14161A] border border-[#242830] hover:border-[#3A404D] p-3"
              >
                <p className="text-xs font-semibold text-[#F3F4F6]">{formatShortDate(d)}</p>
                <p className="text-lg font-bold font-display tabular-nums text-[#A3E635] mt-0.5">
                  {Math.round(stats.protein)}g protein
                </p>
                <p className="text-[11px] text-[#9CA3AF]">
                  {stats.count} entries{stats.calories > 0 ? ` · ${Math.round(stats.calories)} kcal` : ''}
                </p>
              </button>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
