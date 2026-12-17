// Native appearance storage: one small file on the device, read synchronously before first paint.
import { File, Paths } from 'expo-file-system';
import { Appearance } from 'react-native';

import { parseThemePreference, type ThemePreference } from './theme-mode';

const FILE_NAME = 'theme-preference.txt';

export function readThemePreference(): ThemePreference {
  try {
    const file = new File(Paths.document, FILE_NAME);
    return file.exists ? parseThemePreference(file.textSync()) : 'system';
  } catch (e) {
    console.warn('Theme preference not read', e);
    return 'system';
  }
}

export function storeThemePreference(preference: ThemePreference): void {
  try {
    new File(Paths.document, FILE_NAME).writeSync(preference);
  } catch (e) {
    console.warn('Theme preference not saved', e);
  }
}

// Also switches native pickers, keyboards and alerts.
export function applyThemePreference(preference: ThemePreference): void {
  Appearance.setColorScheme(preference === 'system' ? 'auto' : preference);
}
