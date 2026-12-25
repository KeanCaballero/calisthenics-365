import React, { useMemo, useState } from 'react';
import { Lock, Search } from 'lucide-react';
import { EXERCISE_MAP, EXERCISES } from '../data/exercises';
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
}

export const ExerciseLibraryTab: React.FC<Props> = ({ availableEquipment }) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | ExerciseCategory>('All');
  const [showEquipmentDependent, setShowEquipmentDependent] = useState(false);
  const [selected, setSelected] = useState<Exercise | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXERCISES.filter((ex) => {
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
  }, [query, category, showEquipmentDependent, availableEquipment]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search exercises or muscles..."
            className="w-full rounded-xl bg-[#181A1E] border border-[#272B33] pl-10 pr-4 py-2.5 text-sm text-[#F3F4F6] placeholder:text-[#6B7280] focus:outline-none focus:border-[#A3E635]"
          />
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[#9CA3AF] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showEquipmentDependent}
            onChange={(e) => setShowEquipmentDependent(e.target.checked)}
            className="accent-[#A3E635] w-4 h-4 rounded"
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
            className={`pressable shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium border ${
              category === cat
                ? 'bg-[#A3E635] border-[#A3E635] text-[#111214] font-semibold'
                : 'bg-[#181A1E] border-[#272B33] text-[#9CA3AF] hover:text-[#F3F4F6]'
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
            <Card
              key={ex.id}
              className="hover-lift flex flex-col justify-between gap-3 p-4"
            >
              <div className="space-y-3">
                <ExerciseIllustration kind={ex.illustrationKey} className="w-full h-32" />
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="lime">{ex.category}</Badge>
                  <Badge tone="neutral">{ex.difficulty}</Badge>
                  {missingEq.length > 0 && (
                    <Badge tone="amber">
                      <Lock className="w-3 h-3" />
                      Needs {missingEq.join(', ').replace(/_/g, ' ')}
                    </Badge>
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#F3F4F6]">{ex.name}</h3>
                  <p className="text-xs text-[#9CA3AF] mt-0.5">
                    {ex.primaryMuscles.join(' · ')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelected(ex)}
                className="pressable w-full rounded-xl bg-[#232730] hover:bg-[#2C313D] text-xs font-semibold text-[#F3F4F6] py-2.5"
              >
                View Technique & Variations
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
        onSelectVariation={(id) => setSelected(EXERCISE_MAP[id] ?? null)}
      />
    </div>
  );
};
