import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { resetLocalDatabaseForNewUser } from '../db/database';
import {
  clearOfflineDemoData,
  DEMO_DATA_KEY,
  isDemoDataActive,
  isDemoDismissedByUser,
  seedOfflineDemoData,
} from '../db/demoSeed';
import {
  getSupabaseClient,
  isCloudSyncConfigured,
  pullCloudSnapshotToLocal,
  pushLocalSnapshotToCloud,
  sendPasswordResetEmail,
  signInWithEmail,
  signOutCloud,
  signUpWithEmail,
  updateCloudPassword,
} from '../services/cloudSync';

const GUEST_MODE_KEY = 'cali365_guest_mode';
const LAST_SYNCED_UID_KEY = 'cali365_last_uid';

interface AuthContextValue {
  user: User | null;
  authLoading: boolean;
  syncingAccount: boolean;
  guestMode: boolean;
  demoDataActive: boolean;
  passwordRecoveryMode: boolean;
  enterGuestMode: () => void;
  exitGuestMode: () => void;
  resetDemoData: () => Promise<void>;
  loadDemoData: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string,
    displayName?: string
  ) => Promise<{ error: string | null; needsConfirmation: boolean }>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; error: string | null }>;
  completePasswordReset: (newPassword: string) => Promise<{ ok: boolean; error: string | null }>;
  clearPasswordRecovery: () => void;
  signOut: () => Promise<void>;
  syncNow: () => Promise<{ ok: boolean; error?: string }>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [syncingAccount, setSyncingAccount] = useState(false);
  const [guestMode, setGuestMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(GUEST_MODE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [demoDataActive, setDemoDataActive] = useState<boolean>(() => isDemoDataActive());
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.location.hash.includes('type=recovery') ||
      window.location.search.includes('mode=recovery')
    );
  });

  const hydrateForUser = useCallback(async (authedUser: User, fallbackName?: string) => {
    setSyncingAccount(true);
    try {
      const wasDemoActive = isDemoDataActive();
      setDemoDataActive(false);
      try {
        window.localStorage.setItem(DEMO_DATA_KEY, '0');
      } catch {
        // ignore
      }
      const lastUid = window.localStorage.getItem(LAST_SYNCED_UID_KEY);
      const pullRes = await pullCloudSnapshotToLocal('replace');

      if (pullRes.ok) {
        window.localStorage.setItem(LAST_SYNCED_UID_KEY, authedUser.id);
        return;
      }

      // No cloud snapshot yet: if switching to a brand-new user account (or coming from demo mode), give them a clean onboarding workspace
      if (lastUid !== authedUser.id || wasDemoActive) {
        const metaName =
          fallbackName ||
          (typeof authedUser.user_metadata?.name === 'string'
            ? authedUser.user_metadata.name
            : authedUser.email?.split('@')[0] || 'Athlete');
        await resetLocalDatabaseForNewUser({
          name: metaName,
          onboardingCompleted: false,
          challengeDurationMonths: 3,
          intensityLevel: 'moderate',
        });
        window.localStorage.setItem(LAST_SYNCED_UID_KEY, authedUser.id);
      }
    } finally {
      setSyncingAccount(false);
    }
  }, []);

  // Auto-populate rich 4-week showcase dataset for empty Offline Preview Mode (unless user explicitly reset it)
  useEffect(() => {
    if (authLoading || user || !guestMode) return;
    if (isDemoDismissedByUser()) return;
    let cancelled = false;
    seedOfflineDemoData()
      .then((res) => {
        if (!cancelled && res.seeded) {
          setDemoDataActive(true);
        }
      })
      .catch(() => {
        // graceful fallback
      });
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, guestMode]);

  useEffect(() => {
    if (!isCloudSyncConfigured()) {
      setAuthLoading(false);
      return;
    }
    const sb = getSupabaseClient();
    if (!sb) {
      setAuthLoading(false);
      return;
    }

    let active = true;
    sb.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setUser(data.session?.user ?? null);
        setAuthLoading(false);
      })
      .catch(() => {
        if (active) setAuthLoading(false);
      });

    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryMode(true);
      }
      setUser(session?.user ?? null);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const enterGuestMode = useCallback(() => {
    setGuestMode(true);
    try {
      window.localStorage.setItem(GUEST_MODE_KEY, '1');
    } catch {
      // ignore
    }
    if (!isDemoDismissedByUser()) {
      void seedOfflineDemoData().then((res) => {
        if (res.seeded) setDemoDataActive(true);
      });
    }
  }, []);

  const exitGuestMode = useCallback(() => {
    setGuestMode(false);
    try {
      window.localStorage.removeItem(GUEST_MODE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const resetDemoData = useCallback(async () => {
    await clearOfflineDemoData();
    setDemoDataActive(false);
  }, []);

  const loadDemoData = useCallback(async () => {
    const res = await seedOfflineDemoData(undefined, { force: true });
    if (res.seeded) setDemoDataActive(true);
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const res = await signInWithEmail(email, password);
      if (res.error || !res.user) {
        return { error: res.error ?? 'Could not sign in.' };
      }
      setUser(res.user);
      await hydrateForUser(res.user);
      return { error: null };
    },
    [hydrateForUser]
  );

  const signUp = useCallback(
    async (email: string, password: string, displayName?: string) => {
      const res = await signUpWithEmail(email, password, displayName);
      if (res.error) {
        return { error: res.error, needsConfirmation: false };
      }
      const sb = getSupabaseClient();
      const sessionRes = sb ? await sb.auth.getSession() : null;
      const activeUser = sessionRes?.data.session?.user ?? null;
      if (activeUser) {
        setUser(activeUser);
        await hydrateForUser(activeUser, displayName);
        return { error: null, needsConfirmation: false };
      }
      return { error: null, needsConfirmation: true };
    },
    [hydrateForUser]
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    return sendPasswordResetEmail(email);
  }, []);

  const completePasswordReset = useCallback(async (newPassword: string) => {
    const res = await updateCloudPassword(newPassword);
    if (res.ok) {
      setPasswordRecoveryMode(false);
    }
    return res;
  }, []);

  const clearPasswordRecovery = useCallback(() => {
    setPasswordRecoveryMode(false);
  }, []);

  const signOut = useCallback(async () => {
    if (user) {
      await pushLocalSnapshotToCloud().catch(() => {});
    }
    await signOutCloud();
    setUser(null);
    exitGuestMode();
  }, [user, exitGuestMode]);

  const syncNow = useCallback(async () => {
    if (!user) return { ok: false, error: 'Not signed in' };
    return pushLocalSnapshotToCloud();
  }, [user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        syncingAccount,
        guestMode,
        demoDataActive,
        passwordRecoveryMode,
        enterGuestMode,
        exitGuestMode,
        resetDemoData,
        loadDemoData,
        signIn,
        signUp,
        requestPasswordReset,
        completePasswordReset,
        clearPasswordRecovery,
        signOut,
        syncNow,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
