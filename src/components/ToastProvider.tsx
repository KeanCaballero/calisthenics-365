import React, { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { motionTokens, springs } from '../lib/motionTokens';

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'lime' | 'neutral' | 'rose';
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastContextValue {
  showToast: (toast: Omit<ToastItem, 'id'>) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const reduced = useReducedMotion();

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-20 lg:bottom-6 right-4 z-50 flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
      >
        <AnimatePresence mode="sync">
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={
                reduced
                  ? { opacity: 0 }
                  : { opacity: 0, y: motionTokens.distance.md, scale: motionTokens.scale.subtle }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                reduced
                  ? { opacity: 0 }
                  : { opacity: 0, x: motionTokens.distance.lg, scale: motionTokens.scale.subtle }
              }
              transition={springs.snappy}
              className="pointer-events-auto rounded-2xl bg-[#181C23]/95 backdrop-blur border border-[#2F3644] shadow-xl px-4 py-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {t.tone === 'rose' ? (
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                ) : t.tone === 'neutral' ? (
                  <Info className="w-4 h-4 text-sky-400 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[#A3E635] shrink-0" />
                )}
                <p className="text-xs text-[#F3F4F6] font-medium truncate">{t.message}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {t.actionLabel && t.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      t.onAction?.();
                      dismiss(t.id);
                    }}
                    className="pressable px-2.5 py-1 rounded-lg bg-[#A3E635]/15 text-[#BEF264] text-xs font-semibold hover:bg-[#A3E635]/25"
                  >
                    {t.actionLabel}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  aria-label="Dismiss notification"
                  className="pressable p-1 rounded-lg text-[#9CA3AF] hover:text-[#F3F4F6]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: () => {},
    };
  }
  return ctx;
}
