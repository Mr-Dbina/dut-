// Web date picker: the browser's native <input type="date">. min/max grey out past and far-future dates;
// a typed out-of-range date is still caught by the caller's validation.

import { Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

import type { DateFieldProps } from './date-field';

export function DateField({ value, onChange, min, max, label }: DateFieldProps) {
  const theme = useTheme();
  const scheme = useColorScheme();
  return (
    <input
      type="date"
      aria-label={label}
      value={value}
      min={min}
      max={max}
      onChange={(e) => onChange(e.target.value)}
      style={{
        font: 'inherit',
        fontSize: 16,
        padding: Spacing.three,
        borderRadius: Spacing.two,
        border: 'none',
        color: theme.text,
        backgroundColor: theme.backgroundElement,
        colorScheme: scheme === 'dark' ? 'dark' : 'light',
      }}
    />
  );
}
