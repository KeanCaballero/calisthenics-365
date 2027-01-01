import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import {
  createBackupPayload,
  importBackupPayload,
  validateBackupPayload,
} from './backup';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

let client: SupabaseClient | null = null;

export function isCloudSyncConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseKey);
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!supabaseUrl || !supabaseKey) return null;
  if (!client) {
    client = createClient(supabaseUrl, supabaseKey);
  }
  return client;
}

export async function getCloudUser(): Promise<User | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data } = await sb.auth.getUser();
  return data.user ?? null;
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<{ user: User | null; error: string | null }> {
  const sb = getSupabaseClient();
  if (!sb) return { user: null, error: 'Cloud sync is not configured.' };
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  return { user: data.user ?? null, error: error?.message ?? null };
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName?: string
): Promise<{ user: User | null; error: string | null }> {
  const sb = getSupabaseClient();
  if (!sb) return { user: null, error: 'Cloud sync is not configured.' };
  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}/auth` : undefined;
  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: redirectTo,
      data: displayName ? { name: displayName } : undefined,
    },
  });
  return { user: data.user ?? null, error: error?.message ?? null };
}

export async function sendPasswordResetEmail(
  email: string
): Promise<{ ok: boolean; error: string | null }> {
  const sb = getSupabaseClient();
  if (!sb) return { ok: false, error: 'Cloud sync is not configured.' };
  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}/auth?mode=recovery` : undefined;
  const { error } = await sb.auth.resetPasswordForEmail(email, {
    redirectTo,
  });
  return { ok: !error, error: error?.message ?? null };
}

export async function updateCloudPassword(
  newPassword: string
): Promise<{ ok: boolean; error: string | null }> {
  const sb = getSupabaseClient();
  if (!sb) return { ok: false, error: 'Cloud sync is not configured.' };
  const { error } = await sb.auth.updateUser({ password: newPassword });
  return { ok: !error, error: error?.message ?? null };
}

export async function signOutCloud(): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.auth.signOut();
}

export async function pushLocalSnapshotToCloud(): Promise<{
  ok: boolean;
  updatedAt?: string;
  error?: string;
}> {
  const sb = getSupabaseClient();
  if (!sb) return { ok: false, error: 'Cloud sync is not configured.' };

  const { data: userData } = await sb.auth.getUser();
  const user = userData.user;
  if (!user) return { ok: false, error: 'Please sign in first to sync to the cloud.' };

  const payload = await createBackupPayload();
  const updatedAt = new Date().toISOString();

  const { error } = await sb.from('user_snapshots').upsert(
    {
      user_id: user.id,
      schema_version: payload.schemaVersion,
      payload,
      updated_at: updatedAt,
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true, updatedAt };
}

export async function pullCloudSnapshotToLocal(
  mode: 'merge' | 'replace' = 'merge'
): Promise<{ ok: boolean; updatedAt?: string; error?: string }> {
  const sb = getSupabaseClient();
  if (!sb) return { ok: false, error: 'Cloud sync is not configured.' };

  const { data: userData } = await sb.auth.getUser();
  const user = userData.user;
  if (!user) return { ok: false, error: 'Please sign in first to pull from the cloud.' };

  const { data, error } = await sb
    .from('user_snapshots')
    .select('payload, updated_at')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: 'No cloud snapshot found for this account yet.' };

  const check = validateBackupPayload(data.payload);
  if (!check.valid || !check.payload) {
    return { ok: false, error: check.error ?? 'Cloud snapshot failed validation.' };
  }

  await importBackupPayload(check.payload, mode);
  return { ok: true, updatedAt: data.updated_at };
}
