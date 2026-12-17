// Appearance choice. Pure (no react-native imports) so unit tests can load it directly.
export type ThemePreference = 'system' | 'light' | 'dark';

export const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

// Missing or unknown saved values follow the system.
export function parseThemePreference(raw: string | null | undefined): ThemePreference {
  const value = raw?.trim();
  return value === 'light' || value === 'dark' ? value : 'system';
}
