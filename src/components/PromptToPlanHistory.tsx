import React from 'react';
import { Clock, FolderOpen, RotateCcw, Trash2 } from 'lucide-react';
import type { PlanSetupRecord } from '../types';
import { formatShortDate } from '../utils/dates';
import { HoldToConfirmButton } from './MicroInteractions';
import { Badge, Card } from './UiPrimitives';

interface Props {
  setups: PlanSetupRecord[];
  onReopen: (setup: PlanSetupRecord) => void;
  onDeleteDraft: (draftId: string) => void;
  onRevertActive: (setupId: string) => void;
  revertingId: string | null;
}

function statusBadgeTone(
  status: PlanSetupRecord['status']
): 'lime' | 'sky' | 'neutral' | 'amber' {
  if (status === 'active') return 'lime';
  if (status === 'draft') return 'sky';
  if (status === 'reverted') return 'amber';
  return 'neutral';
}

export const PromptToPlanHistory: React.FC<Props> = ({
  setups,
  onReopen,
  onDeleteDraft,
  onRevertActive,
  revertingId,
}) => {
  if (setups.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-display font-bold uppercase tracking-wide text-[#F3F4F6]">
          Setup History &amp; Drafts ({setups.length})
        </h3>
        <span className="text-xs text-[#9CA3AF]">
          Drafts never alter your active challenge · Active plans support one-click revert
        </span>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {setups.map((item) => (
          <Card
            key={item.id}
            className={`flex flex-col justify-between gap-3 ${
              item.status === 'active' ? 'border-[#9FE823]/45 bg-[#11150F]' : ''
            }`}
          >
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Badge tone={statusBadgeTone(item.status)}>
                    {item.status === 'active'
                      ? 'Active'
                      : item.status === 'draft'
                        ? 'Draft'
                        : item.status === 'reverted'
                          ? 'Reverted'
                          : 'Superseded'}
                  </Badge>
                  <span className="text-[10px] font-mono text-[#71717A]">
                    v{item.schemaVersion} · {item.sourceFormat.replace('_', ' ')}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-[#9CA3AF] inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {formatShortDate(item.updatedAt.slice(0, 10))}
                </span>
              </div>

              <h4 className="text-base font-bold text-white">{item.name}</h4>
              <p className="text-xs text-[#A5A5AA]">
                {item.summary.startDate && item.summary.endDate
                  ? `${item.summary.startDate} → ${item.summary.endDate} (${item.summary.durationDays}d)`
                  : 'Dates unresolved'}{' '}
                · {item.summary.phaseCount} phases · {item.summary.workoutTemplateCount} workouts
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#222731]">
              <button
                type="button"
                onClick={() => onReopen(item)}
                className="pressable min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#1F242D] hover:bg-[#29303C] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <FolderOpen className="w-3.5 h-3.5 text-[#9FE823]" />
                {item.status === 'draft' ? 'Resume Draft' : 'Inspect / Edit Copy'}
              </button>

              {item.status === 'draft' && (
                <button
                  type="button"
                  onClick={() => onDeleteDraft(item.id)}
                  className="pressable min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#15181D] hover:bg-rose-500/15 border border-[#262B35] px-3 py-1.5 text-xs font-semibold text-[#9CA3AF] hover:text-rose-300"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              )}

              {item.status === 'active' && item.preApplySnapshot && (
                <HoldToConfirmButton
                  label={revertingId === item.id ? 'Reverting...' : 'Hold to Revert'}
                  holdingLabel="Reverting Setup..."
                  onConfirm={() => onRevertActive(item.id)}
                  tone="rose"
                  className="!min-h-[38px] !py-1.5 !px-3 !text-xs ml-auto"
                />
              )}

              {item.status === 'reverted' && (
                <span className="text-[11px] text-amber-300/90 inline-flex items-center gap-1 ml-auto">
                  <RotateCcw className="w-3 h-3" /> Restored prior setup
                </span>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};
