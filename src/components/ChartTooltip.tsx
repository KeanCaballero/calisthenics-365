import React from 'react';

interface TooltipPayloadItem {
  name?: string;
  value?: number | string;
  color?: string;
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
  unit?: string;
  valueLabel?: string;
}

/**
 * Shared high-contrast Kinetic Obsidian & Electric Lime Recharts Tooltip.
 * Fixes dark-on-dark Recharts default item text across landing and all real app charts.
 */
export const ChartTooltip: React.FC<ChartTooltipProps> = ({
  active,
  payload,
  label,
  unit = '',
  valueLabel,
}) => {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-xl bg-[#121418]/96 border border-[#9FE823]/45 px-3.5 py-2.5 shadow-[0_14px_34px_-8px_rgba(0,0,0,0.92)] backdrop-blur-md">
      {label && (
        <p className="text-xs font-bold text-white leading-tight mb-1">{label}</p>
      )}
      <div className="space-y-0.5">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-3 text-xs">
            <span className="text-[#A5A5AA]">
              {valueLabel ?? entry.name ?? 'Value'}
            </span>
            <span className="font-mono font-bold text-[#9FE823] tabular-nums">
              {entry.value}
              {unit ? ` ${unit}` : ''}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
