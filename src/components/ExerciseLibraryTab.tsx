import React, { useMemo, useState } from 'react';
import { Lock, Search } from 'lucide-react';
import { EXERCISE_MAP, EXERCISES } from '../data/exercises';
import { useDebounce } from '../hooks/useDebounce';
import type { EquipmentItem, Exercise, ExerciseCategory } from '../types';
import { ExerciseDetailModal } from './ExerciseDetailModal';
import { ExerciseIllustration } from './ExerciseIllustration';
import { Badge, Card } from './UiPrimitives';

const CATEGORIES: ('All' | ExerciseCategory)[] = [
  'All',
  'Chest',
  'Back',
  'Shoulders',
  'Arms',
  'Core',
  'Quadriceps',
  'Hamstrings',
  'Glutes',
  'Calves',
  'Cardio',
  'Mobility',
];

interface Props {
  availableEquipment: EquipmentItem[];
  customExercises?: Exercise[];
}

export const ExerciseLibraryTab: React.FC<Props> = ({
  availableEquipment,
  customExercises = [],
}) => {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 180);
  const [category, setCategory] = useState<'All' | ExerciseCategory>('All');
  const [showEquipmentDependent, setShowEquipmentDependent] = useState(false);
  const [selected, setSelected] = useState<Exercise | null>(null);

  const allExercises = useMemo(
    () => [...EXERCISES, ...customExercises],
    [customExercises]
  );
  const mergedMap = useMemo(
    () => ({
      ...EXERCISE_MAP,
      ...Object.fromEntries(customExercises.map((e) => [e.id, e])),
    }),
    [customExercises]
  );

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return allExercises.filter((ex) => {
      const hasEquipment = ex.equipmentRequired.every((eq) =>
        availableEquipment.includes(eq)
      );
      if (!hasEquipment && !showEquipmentDependent) return false;
      if (category !== 'All' && ex.category !== category) return false;
      if (!q) return true;
      return (
        ex.name.toLowerCase().includes(q) ||
        ex.category.toLowerCase().includes(q) ||
        ex.primaryMuscles.some((m) => m.toLowerCase().includes(q))
      );
    });
  }, [allExercises, debouncedQuery, category, showEquipmentDependent, availableEquipment]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search exercises or muscles..."
            className="w-full min-h-[44px] rounded-xl bg-[#060709] border border-[#262930] pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-[#71717A]"
          />
        </div>

        <label className="inline-flex items-center gap-2.5 text-xs text-[#A5A5AA] cursor-pointer select-none min-h-[44px]">
          <input
            type="checkbox"
            checked={showEquipmentDependent}
            onChange={(e) => setShowEquipmentDependent(e.target.checked)}
            className="accent-[#9FE823] w-4 h-4 rounded"
          />
          Show equipment-dependent exercises (e.g. Pull-ups)
        </label>
      </div>

      {/* Category Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`pressable shrink-0 min-h-[38px] px-4 py-1.5 rounded-full text-xs font-medium border ${
              category === cat
                ? 'bg-[#9FE823] border-[#9FE823] text-[#090A0C] font-bold'
                : 'bg-[#121418] border-[#262930] text-[#A5A5AA] hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Exercise Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((ex) => {
          const missingEq = ex.equipmentRequired.filter(
            (eq) => !availableEquipment.includes(eq)
          );
          return (
            <Card key={ex.id} className="hover-lift flex flex-col justify-between gap-3 p-4">
              <div className="space-y-3">
                <ExerciseIllustration
                  kind={ex.illustrationKey}
                  exerciseName={ex.name}
                  className="w-full h-36"
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="lime">{ex.category}</Badge>
                  <Badge tone="neutral">{ex.difficulty}</Badge>
                  {ex.isCustom && <Badge tone="sky">AI Custom</Badge>}
                  {missingEq.length > 0 && (
                    <Badge tone="amber">
                      <Lock className="w-3 h-3" />
                      Needs {missingEq.join(', ').replace(/_/g, ' ')}
                    </Badge>
                  )}
                </div>
                <div>
                  <h3 className="text-base font-display font-bold tracking-tight text-white">
                    {ex.name}
                  </h3>
                  <p className="text-xs text-[#A5A5AA] mt-0.5">
                    {ex.primaryMuscles.join(' · ')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelected(ex)}
                className="pressable w-full min-h-[42px] rounded-full bg-[#16191E] hover:bg-[#1E2229] border border-[#262930] text-xs font-semibold text-white py-2.5"
              >
                View Technique &amp; Variations
              </button>
            </Card>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <p className="text-sm text-[#9CA3AF] text-center py-8">
          No exercises match your current filter.
        </p>
      )}

      <ExerciseDetailModal
        exercise={selected}
        onClose={() => setSelected(null)}
        onSelectVariation={(id) => setSelected(mergedMap[id] ?? null)}
      />
    </div>
  );
};
