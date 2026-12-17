import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

import { useThemePreference } from './use-theme-preference';

function subscribe(onStoreChange: () => void) {
  const subscription = Appearance.addChangeListener(onStoreChange);
  return () => subscription.remove();
}

export function useColorScheme() {
  const preference = useThemePreference();
  // Match the server's fallback during hydration before reading the browser's color scheme.
  const system = useSyncExternalStore(subscribe, Appearance.getColorScheme, () => 'light' as const);
  return preference === 'system' ? system : preference;
}
