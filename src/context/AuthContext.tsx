import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { resetLocalDatabaseForNewUser } from '../db/database';
import {
  getSupabaseClient,
  isCloudSyncConfigured,
  pullCloudSnapshotToLocal,
  pushLocalSnapshotToCloud,
  signInWithEmail,
  signOutCloud,
  signUpWithEmail,
} from '../services/cloudSync';

const GUEST_MODE_KEY = 'cali365_guest_mode';
const LAST_SYNCED_UID_KEY = 'cali365_last_uid';

interface AuthContextValue {
  user: User | null;
  authLoading: boolean;
  syncingAccount: boolean;
  guestMode: boolean;
  enterGuestMode: () => void;
  exitGuestMode: () => void;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string,
    displayName?: string
  ) => Promise<{ error: string | null; needsConfirmation: boolean }>;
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

  const hydrateForUser = useCallback(async (authedUser: User, fallbackName?: string) => {
    setSyncingAccount(true);
    try {
      const lastUid = window.localStorage.getItem(LAST_SYNCED_UID_KEY);
      const pullRes = await pullCloudSnapshotToLocal('replace');

      if (pullRes.ok) {
        window.localStorage.setItem(LAST_SYNCED_UID_KEY, authedUser.id);
        return;
      }

      // No cloud snapshot yet: if switching to a brand-new user account, give them a clean onboarding workspace
      if (lastUid !== authedUser.id) {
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

    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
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
  }, []);

  const exitGuestMode = useCallback(() => {
    setGuestMode(false);
    try {
      window.localStorage.removeItem(GUEST_MODE_KEY);
    } catch {
      // ignore
    }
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
      const res = await signUpWithEmail(email, password);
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
        enterGuestMode,
        exitGuestMode,
        signIn,
        signUp,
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
