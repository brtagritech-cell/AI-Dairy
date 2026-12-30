import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import type { AppData } from '../types';
import { createSeedData } from '../data/seedData';
import {
  fetchCloudAccount,
  hasMeaningfulAppData,
  saveCloudAccount,
  supabase,
} from '../services/supabaseClient';

const STORAGE_KEY = 'ai_dairy_organizer_v1';

export type CloudSyncState = 'offline' | 'idle' | 'loading' | 'saving' | 'synced' | 'error';

export function loadInitialData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedData();
    const parsed = JSON.parse(raw) as AppData;
    if (!parsed || !Array.isArray(parsed.todos) || !Array.isArray(parsed.reminders)) {
      return createSeedData();
    }
    return {
      ...createSeedData(),
      ...parsed,
      settings: {
        ...createSeedData().settings,
        ...(parsed.settings || {}),
      },
    };
  } catch {
    return createSeedData();
  }
}

export function usePersistedAppData() {
  const [data, setData] = useState<AppData>(() => loadInitialData());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(!supabase);
  const [syncState, setSyncState] = useState<CloudSyncState>(supabase ? 'offline' : 'offline');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const dataRef = useRef(data);
  dataRef.current = data;

  const userRef = useRef<User | null>(null);
  userRef.current = user;

  // Prevent immediately writing back the exact snapshot we just loaded from cloud
  const skipNextCloudSaveRef = useRef(false);
  const initialHydrationDoneRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);

  // Always keep fast localStorage copy
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota issues
    }
  }, [data]);

  // Keep dark mode class synced
  useEffect(() => {
    document.documentElement.classList.toggle('dark', data.settings.darkMode);
  }, [data.settings.darkMode]);

  const hydrateFromCloud = useCallback(async (signedInUser: User) => {
    if (!supabase) return;
    setSyncState('loading');
    setSyncError(null);

    const { row, error } = await fetchCloudAccount(signedInUser.id);
    if (error) {
      setSyncState('error');
      setSyncError(error);
      initialHydrationDoneRef.current = true;
      return;
    }

    if (row && hasMeaningfulAppData(row.app_data)) {
      // Cloud already has saved data — load it while keeping local Gemini API key
      skipNextCloudSaveRef.current = true;
      setData((prev) => ({
        ...createSeedData(),
        ...prev,
        ...row.app_data,
        settings: {
          ...createSeedData().settings,
          ...(row.app_data?.settings || {}),
          geminiApiKey: prev.settings.geminiApiKey,
          userName: row.user_name || row.app_data?.settings?.userName || prev.settings.userName,
        },
      }));
      setLastSyncedAt(row.updated_at || new Date().toISOString());
      setSyncState('synced');
      initialHydrationDoneRef.current = true;
      return;
    }

    // First login or empty cloud row: push current local diary immediately
    const saveRes = await saveCloudAccount(signedInUser, dataRef.current, {
      updateLoginTimestamp: true,
    });
    if (saveRes.ok) {
      setLastSyncedAt(saveRes.updatedAt || new Date().toISOString());
      setSyncState('synced');
    } else {
      setSyncState('error');
      setSyncError(saveRes.error || 'Could not save initial data to Supabase.');
    }
    initialHydrationDoneRef.current = true;
  }, []);

  // Listen to Supabase Auth session changes
  useEffect(() => {
    if (!supabase) return;
    let active = true;

    supabase.auth.getSession().then(({ data: sessionData }) => {
      if (!active) return;
      const currentUser = sessionData.session?.user ?? null;
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        hydrateFromCloud(currentUser);
      } else {
        setSyncState('offline');
        initialHydrationDoneRef.current = false;
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const nextUser = session?.user ?? null;
      const prevId = userRef.current?.id;
      setUser(nextUser);

      if (nextUser && nextUser.id !== prevId) {
        initialHydrationDoneRef.current = false;
        hydrateFromCloud(nextUser);
      } else if (!nextUser) {
        setSyncState('offline');
        setSyncError(null);
        initialHydrationDoneRef.current = false;
      }
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [hydrateFromCloud]);

  // Debounced auto-save to Supabase whenever data changes while signed in
  useEffect(() => {
    if (!supabase || !user || !initialHydrationDoneRef.current) return;

    if (skipNextCloudSaveRef.current) {
      skipNextCloudSaveRef.current = false;
      return;
    }

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = window.setTimeout(async () => {
      setSyncState('saving');
      setSyncError(null);
      const res = await saveCloudAccount(user, dataRef.current);
      if (res.ok) {
        setLastSyncedAt(res.updatedAt || new Date().toISOString());
        setSyncState('synced');
      } else {
        setSyncState('error');
        setSyncError(res.error || 'Failed to save to Supabase.');
      }
    }, 600);

    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [data, user]);

  const syncNow = useCallback(async () => {
    if (!supabase || !userRef.current) return;
    setSyncState('saving');
    setSyncError(null);
    const res = await saveCloudAccount(userRef.current, dataRef.current, {
      updateLoginTimestamp: true,
    });
    if (res.ok) {
      setLastSyncedAt(res.updatedAt || new Date().toISOString());
      setSyncState('synced');
    } else {
      setSyncState('error');
      setSyncError(res.error || 'Failed to save to Supabase.');
    }
  }, []);

  return [
    data,
    setData,
    {
      user,
      authReady,
      syncState,
      syncError,
      lastSyncedAt,
      syncNow,
    },
  ] as const;
}
