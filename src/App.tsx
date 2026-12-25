import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { Layout } from './components/Layout';
import { ToastProvider } from './components/ToastProvider';
import { ErrorBoundary, PageSkeleton } from './components/UiPrimitives';
import { useAppInit, useProfile } from './hooks/useAppData';

// Route-level code splitting (ECC frontend-patterns)
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const WorkoutsPage = lazy(() =>
  import('./pages/WorkoutsPage').then((m) => ({ default: m.WorkoutsPage }))
);
const ProgramPage = lazy(() =>
  import('./pages/ProgramPage').then((m) => ({ default: m.ProgramPage }))
);
const ProgressPage = lazy(() =>
  import('./pages/ProgressPage').then((m) => ({ default: m.ProgressPage }))
);
const NutritionPage = lazy(() =>
  import('./pages/NutritionPage').then((m) => ({ default: m.NutritionPage }))
);
const RecoveryPage = lazy(() =>
  import('./pages/RecoveryPage').then((m) => ({ default: m.RecoveryPage }))
);
const CalendarPage = lazy(() =>
  import('./pages/CalendarPage').then((m) => ({ default: m.CalendarPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

const AppShell: React.FC = () => {
  const { ready, error } = useAppInit();
  const profile = useProfile();

  useEffect(() => {
    if (profile?.appearance === 'oled') {
      document.documentElement.classList.add('oled');
    } else {
      document.documentElement.classList.remove('oled');
    }
  }, [profile?.appearance]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0E1013] p-6 text-center">
        <div className="max-w-md surface-card rounded-2xl border-rose-500/30 p-6">
          <h1 className="text-xl font-bold uppercase text-[#F3F4F6]">Local Storage Error</h1>
          <p className="text-sm text-[#9CA3AF] mt-2">{error}</p>
        </div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="min-h-screen bg-[#0E1013] max-w-6xl mx-auto p-6">
        <PageSkeleton />
      </div>
    );
  }

  return (
    <Layout>
      <Suspense fallback={<PageSkeleton />}>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/workouts" element={<WorkoutsPage />} />
          <Route path="/program" element={<ProgramPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/nutrition" element={<NutritionPage />} />
          <Route path="/recovery" element={<RecoveryPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Layout>
  );
};

export const App: React.FC = () => (
  <ErrorBoundary>
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </ToastProvider>
    </MotionConfig>
  </ErrorBoundary>
);

export default App;
