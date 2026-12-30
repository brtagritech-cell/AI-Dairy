import { useEffect, useState } from 'react';
import type { AppData } from '../types';
import { createSeedData } from '../data/seedData';

const STORAGE_KEY = 'ai_dairy_organizer_v1';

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

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota issues
    }
  }, [data]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', data.settings.darkMode);
  }, [data.settings.darkMode]);

  return [data, setData] as const;
}
