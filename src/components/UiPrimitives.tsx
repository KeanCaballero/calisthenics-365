import React from 'react';
import { X } from 'lucide-react';

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`rounded-2xl bg-[#181A1E] border border-[#272B33] p-5 ${className}`}
  >
    {children}
  </div>
);

export const SectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}> = ({ title, subtitle, action }) => (
  <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
    <div>
      <h1 className="text-2xl sm:text-3xl font-bold text-[#F3F4F6] tracking-tight">
        {title}
      </h1>
      {subtitle && (
        <p className="text-sm text-[#9CA3AF] mt-1 max-w-2xl leading-relaxed">
          {subtitle}
        </p>
      )}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: 'lime' | 'neutral' | 'amber' | 'rose' | 'sky';
  className?: string;
}> = ({ children, tone = 'neutral', className = '' }) => {
  const styles: Record<string, string> = {
    lime: 'bg-[#A3E635]/12 text-[#BEF264] border-[#A3E635]/25',
    neutral: 'bg-[#232730] text-[#D1D5DB] border-[#323744]',
    amber: 'bg-amber-500/12 text-amber-300 border-amber-500/25',
    rose: 'bg-rose-500/12 text-rose-300 border-rose-500/25',
    sky: 'bg-sky-500/12 text-sky-300 border-sky-500/25',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${styles[tone]} ${className}`}
    >
      {children}
    </span>
  );
};

export const StatTile: React.FC<{
  label: string;
  value: string | number;
  sublabel?: string;
  accent?: boolean;
}> = ({ label, value, sublabel, accent = false }) => (
  <div className="rounded-xl bg-[#14161A] border border-[#242830] p-4">
    <p className="text-xs font-medium text-[#9CA3AF]">{label}</p>
    <p
      className={`text-2xl font-bold font-display tabular-nums mt-1 ${
        accent ? 'text-[#A3E635]' : 'text-[#F3F4F6]'
      }`}
    >
      {value}
    </p>
    {sublabel && <p className="text-xs text-[#6B7280] mt-1">{sublabel}</p>}
  </div>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="rounded-2xl border border-dashed border-[#2E333E] bg-[#14161A]/60 px-6 py-10 text-center flex flex-col items-center">
    <div className="w-11 h-11 rounded-xl bg-[#1F2228] border border-[#2C313C] flex items-center justify-center text-[#9CA3AF] mb-3">
      {icon}
    </div>
    <h3 className="text-base font-semibold text-[#F3F4F6]">{title}</h3>
    <p className="text-sm text-[#9CA3AF] mt-1 max-w-md">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}> = ({ open, onClose, title, subtitle, children, maxWidthClass = 'max-w-xl' }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-[#181A1E] border border-[#2D323D] p-5 sm:p-6 panel-enter`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg font-bold text-[#F3F4F6]">{title}</h2>
            {subtitle && <p className="text-xs text-[#9CA3AF] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="pressable p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#242830]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};
