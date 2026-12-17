// Web appearance storage. Same exports as theme-preference.ts.
import { parseThemePreference, type ThemePreference } from './theme-mode';

const KEY = 'dute.theme';

export function readThemePreference(): ThemePreference {
  try {
    return parseThemePreference(window.localStorage.getItem(KEY));
  } catch {
    return 'system'; // storage blocked by the browser
  }
}

export function storeThemePreference(preference: ThemePreference): void {
  try {
    window.localStorage.setItem(KEY, preference);
  } catch (e) {
    console.warn('Theme preference not saved', e);
  }
}

// Native form controls and scrollbars follow this; app colors come from useColorScheme.
export function applyThemePreference(preference: ThemePreference): void {
  document.documentElement.style.colorScheme = preference === 'system' ? 'light dark' : preference;
}
