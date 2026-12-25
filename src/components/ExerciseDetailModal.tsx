import React from 'react';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert, Wind } from 'lucide-react';
import { EXERCISE_MAP } from '../data/exercises';
import type { Exercise } from '../types';
import { ExerciseIllustration } from './ExerciseIllustration';
import { Badge, Modal } from './UiPrimitives';

interface Props {
  exercise: Exercise | null;
  onClose: () => void;
  onSelectVariation?: (exerciseId: string) => void;
}

export const ExerciseDetailModal: React.FC<Props> = ({
  exercise,
  onClose,
  onSelectVariation,
}) => {
  if (!exercise) return null;

  return (
    <Modal
      open={Boolean(exercise)}
      onClose={onClose}
      title={exercise.name}
      subtitle={`${exercise.category} · ${exercise.difficulty} · ${
        exercise.equipmentRequired.length === 0
          ? 'No equipment required'
          : `Requires: ${exercise.equipmentRequired.join(', ').replace(/_/g, ' ')}`
      }`}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5">
        <ExerciseIllustration
          kind={exercise.illustrationKey}
          exerciseName={exercise.name}
          interactive
          className="w-full h-52"
        />

        <div className="flex flex-wrap gap-2">
          {exercise.primaryMuscles.map((m) => (
            <Badge key={m} tone="lime">
              {m}
            </Badge>
          ))}
          {exercise.secondaryMuscles.map((m) => (
            <Badge key={m} tone="neutral">
              {m}
            </Badge>
          ))}
          {exercise.equipmentDependent && (
            <Badge tone="amber">Equipment-Dependent</Badge>
          )}
        </div>

        <div className="rounded-xl bg-[#14161A] border border-[#242830] p-4">
          <h3 className="text-xs font-semibold text-[#9CA3AF] uppercase tracking-wider mb-1.5">
            Starting Position
          </h3>
          <p className="text-sm text-[#E5E7EB] leading-relaxed">{exercise.startingPosition}</p>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-[#F3F4F6] mb-2 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#A3E635]" />
            Step-by-Step Execution
          </h3>
          <ol className="space-y-2">
            {exercise.steps.map((step, i) => (
              <li
                key={i}
                className="flex items-start gap-2.5 text-sm text-[#D1D5DB] leading-relaxed"
              >
                <span className="shrink-0 w-5 h-5 rounded-md bg-[#232730] text-[#A3E635] text-xs font-mono flex items-center justify-center mt-0.5">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div className="rounded-xl bg-[#14161A] border border-[#242830] p-3.5">
            <h4 className="text-xs font-semibold text-[#A3E635] flex items-center gap-1.5 mb-1">
              <Wind className="w-3.5 h-3.5" />
              Breathing Guidance
            </h4>
            <p className="text-xs text-[#D1D5DB] leading-relaxed">{exercise.breathingGuidance}</p>
          </div>
          <div className="rounded-xl bg-[#14161A] border border-[#242830] p-3.5">
            <h4 className="text-xs font-semibold text-amber-300 flex items-center gap-1.5 mb-1">
              <ShieldAlert className="w-3.5 h-3.5" />
              Safety Notes
            </h4>
            <p className="text-xs text-[#D1D5DB] leading-relaxed">{exercise.safetyNotes}</p>
          </div>
        </div>

        <div className="rounded-xl bg-[#14161A] border border-[#242830] p-4">
          <h4 className="text-xs font-semibold text-rose-300 flex items-center gap-1.5 mb-2">
            <AlertTriangle className="w-3.5 h-3.5" />
            Common Mistakes to Avoid
          </h4>
          <ul className="space-y-1.5">
            {exercise.commonMistakes.map((m, idx) => (
              <li key={idx} className="text-xs text-[#D1D5DB] flex items-start gap-2">
                <span className="text-rose-400 mt-0.5">•</span>
                <span>{m}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <p className="text-xs font-semibold text-[#9CA3AF] mb-2 flex items-center gap-1">
              <Info className="w-3.5 h-3.5" /> Easier Variations
            </p>
            <div className="flex flex-wrap gap-1.5">
              {exercise.easierVariations.map((id) => {
                const target = EXERCISE_MAP[id];
                const label = target ? target.name : id.replace(/-/g, ' ');
                return onSelectVariation && target ? (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectVariation(id)}
                    className="pressable text-xs px-2.5 py-1 rounded-lg bg-[#232730] hover:bg-[#2C313D] text-[#E5E7EB]"
                  >
                    {label}
                  </button>
                ) : (
                  <Badge key={id} tone="neutral">
                    {label}
                  </Badge>
                );
              })}
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-[#9CA3AF] mb-2">Harder Variations</p>
            <div className="flex flex-wrap gap-1.5">
              {exercise.harderVariations.map((id) => {
                const target = EXERCISE_MAP[id];
                const label = target ? target.name : id.replace(/-/g, ' ');
                return onSelectVariation && target ? (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectVariation(id)}
                    className="pressable text-xs px-2.5 py-1 rounded-lg bg-[#A3E635]/12 hover:bg-[#A3E635]/20 text-[#BEF264]"
                  >
                    {label}
                  </button>
                ) : (
                  <Badge key={id} tone="lime">
                    {label}
                  </Badge>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};
