import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { Layout } from './components/Layout';
import { ToastProvider } from './components/ToastProvider';
import { ErrorBoundary, PageSkeleton } from './components/UiPrimitives';
import { AuthProvider, useAuth } from './context/AuthContext';
import { useAppInit, useProfile } from './hooks/useAppData';

// Route-level code splitting (ECC frontend-patterns)
const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const AuthPage = lazy(() =>
  import('./pages/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const OnboardingPage = lazy(() =>
  import('./pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage }))
);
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
  const { user, authLoading, syncingAccount, guestMode, passwordRecoveryMode } = useAuth();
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
      <div className="min-h-screen flex items-center justify-center bg-[#090A0C] p-6 text-center">
        <div className="max-w-md surface-card rounded-2xl border-rose-500/30 p-6">
          <h1 className="text-xl font-display font-bold text-white">Local Storage Error</h1>
          <p className="text-sm text-[#A5A5AA] mt-2">{error}</p>
        </div>
      </div>
    );
  }

  if (!ready || authLoading || syncingAccount) {
    return (
      <div className="min-h-screen bg-[#090A0C] max-w-6xl mx-auto p-6">
        <PageSkeleton />
      </div>
    );
  }

  const isEntered = Boolean(user || guestMode);
  const needsOnboarding = Boolean(user && profile && profile.onboardingCompleted === false);

  return (
    <Suspense fallback={<div className="min-h-screen bg-[#090A0C] max-w-6xl mx-auto p-6"><PageSkeleton /></div>}>
      <Routes>
        <Route path="/welcome" element={<LandingPage />} />
        <Route
          path="/auth"
          element={
            user && !needsOnboarding && !passwordRecoveryMode ? (
              <Navigate to="/" replace />
            ) : (
              <AuthPage />
            )
          }
        />
        <Route path="/onboarding" element={<OnboardingPage />} />

        {/* Protected App Routes (or Public Landing Page at `/` if not signed in) */}
        <Route
          path="/"
          element={
            passwordRecoveryMode ? (
              <Navigate to="/auth?mode=recovery" replace />
            ) : !isEntered ? (
              <LandingPage />
            ) : needsOnboarding ? (
              <Navigate to="/onboarding" replace />
            ) : (
              <Layout>
                <DashboardPage />
              </Layout>
            )
          }
        />
        <Route
          path="/workouts"
          element={
            !isEntered ? (
              <Navigate to="/auth" replace />
            ) : (
              <Layout>
                <WorkoutsPage />
              </Layout>
            )
          }
        />
        <Route
          path="/program"
          element={
            !isEntered ? (
              <Navigate to="/auth" replace />
            ) : (
              <Layout>
                <ProgramPage />
              </Layout>
            )
          }
        />
        <Route
          path="/progress"
          element={
            !isEntered ? (
              <Navigate to="/auth" replace />
            ) : (
              <Layout>
                <ProgressPage />
              </Layout>
            )
          }
        />
        <Route
          path="/nutrition"
          element={
            !isEntered ? (
              <Navigate to="/auth" replace />
            ) : (
              <Layout>
                <NutritionPage />
              </Layout>
            )
          }
        />
        <Route
          path="/recovery"
          element={
            !isEntered ? (
              <Navigate to="/auth" replace />
            ) : (
              <Layout>
                <RecoveryPage />
              </Layout>
            )
          }
        />
        <Route
          path="/calendar"
          element={
            !isEntered ? (
              <Navigate to="/auth" replace />
            ) : (
              <Layout>
                <CalendarPage />
              </Layout>
            )
          }
        />
        <Route
          path="/settings"
          element={
            !isEntered ? (
              <Navigate to="/auth" replace />
            ) : (
              <Layout>
                <SettingsPage />
              </Layout>
            )
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
};

export const App: React.FC = () => (
  <ErrorBoundary>
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppShell />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </MotionConfig>
  </ErrorBoundary>
);

export default App;
