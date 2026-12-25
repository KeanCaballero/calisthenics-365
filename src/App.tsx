import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { useAppInit, useProfile } from './hooks/useAppData';
import { CalendarPage } from './pages/CalendarPage';
import { DashboardPage } from './pages/DashboardPage';
import { NutritionPage } from './pages/NutritionPage';
import { ProgramPage } from './pages/ProgramPage';
import { ProgressPage } from './pages/ProgressPage';
import { RecoveryPage } from './pages/RecoveryPage';
import { SettingsPage } from './pages/SettingsPage';
import { WorkoutsPage } from './pages/WorkoutsPage';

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
      <div className="min-h-screen flex items-center justify-center bg-[#111214] p-6 text-center">
        <div className="max-w-md rounded-2xl bg-[#181A1E] border border-rose-500/30 p-6">
          <h1 className="text-lg font-bold text-[#F3F4F6]">Local Storage Error</h1>
          <p className="text-sm text-[#9CA3AF] mt-2">{error}</p>
        </div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#111214] text-sm text-[#9CA3AF]">
        Initializing Calisthenics 365...
      </div>
    );
  }

  return (
    <Layout>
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
    </Layout>
  );
};

export const App: React.FC = () => (
  <BrowserRouter>
    <AppShell />
  </BrowserRouter>
);

export default App;
