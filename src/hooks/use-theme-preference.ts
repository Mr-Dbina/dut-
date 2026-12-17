// The user's System / Light / Dark choice. Loaded and applied on import, before the first render.
import { useSyncExternalStore } from 'react';

import type { ThemePreference } from '@/lib/theme-mode';
import { applyThemePreference, readThemePreference, storeThemePreference } from '@/lib/theme-preference';

let preference = readThemePreference();
applyThemePreference(preference);
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setThemePreference(next: ThemePreference) {
  preference = next;
  applyThemePreference(next);
  storeThemePreference(next);
  listeners.forEach((listener) => listener());
}

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(subscribe, () => preference, () => preference);
}
