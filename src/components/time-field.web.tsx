// Web time picker: the browser's native <input type="time">, styled like date-field.web.tsx.
import { Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';

import type { TimeFieldProps } from './time-field';

export function TimeField({ value, onChange, label }: TimeFieldProps) {
  const theme = useTheme();
  const scheme = useColorScheme();
  return (
    <input
      type="time"
      aria-label={label}
      value={value}
      onChange={(e) => {
        if (e.target.value) onChange(e.target.value); // '' while a part is cleared
      }}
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
