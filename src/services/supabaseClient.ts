import { createClient, type User } from '@supabase/supabase-js';
import type { AppData } from '../types';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl.includes('YOUR_PROJECT_ID') &&
  !supabaseAnonKey.includes('YOUR_SUPABASE_ANON');

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/**
 * Strips private browser-only keys (like geminiApiKey) before persisting to
 * Supabase so secrets never leave the user's device.
 */
export function sanitizeAppDataForCloud(data: AppData): AppData {
  return {
    ...data,
    settings: {
      ...data.settings,
      geminiApiKey: '',
    },
  };
}

export function hasMeaningfulAppData(raw: unknown): raw is Partial<AppData> {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Partial<AppData>;
  return (
    (Array.isArray(obj.todos) && obj.todos.length > 0) ||
    (Array.isArray(obj.reminders) && obj.reminders.length > 0) ||
    (Array.isArray(obj.shopping) && obj.shopping.length > 0) ||
    (Array.isArray(obj.notes) && obj.notes.length > 0) ||
    (Array.isArray(obj.dumps) && obj.dumps.length > 0)
  );
}

export interface CloudAccountRow {
  id: string;
  email: string;
  user_name: string;
  language: string;
  app_data: Partial<AppData> | null;
  updated_at: string;
}

export async function fetchCloudAccount(userId: string): Promise<{
  row: CloudAccountRow | null;
  error: string | null;
}> {
  if (!supabase) return { row: null, error: 'Supabase is not configured.' };
  const { data, error } = await supabase
    .from('ai_dairy_accounts')
    .select('id, email, user_name, language, app_data, updated_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    return { row: null, error: error.message };
  }
  return { row: (data as CloudAccountRow | null) ?? null, error: null };
}

export async function saveCloudAccount(
  user: User,
  appData: AppData,
  opts?: { updateLoginTimestamp?: boolean }
): Promise<{ ok: boolean; error: string | null; updatedAt?: string }> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };

  const cleanData = sanitizeAppDataForCloud(appData);
  const payload: Record<string, unknown> = {
    id: user.id,
    email: user.email || '',
    user_name: appData.settings.userName || (user.user_metadata?.user_name as string) || '',
    language: appData.settings.language || 'en-IN',
    app_data: cleanData,
  };
  if (opts?.updateLoginTimestamp) {
    payload.last_login_at = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from('ai_dairy_accounts')
    .upsert(payload, { onConflict: 'id' })
    .select('updated_at')
    .single();

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null, updatedAt: data?.updated_at };
}
