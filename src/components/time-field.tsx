// iOS/Android time picker, shown inline.
import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { format, parseISO } from 'date-fns';

import { useCalendarTheme } from '@/hooks/use-calendar-theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export type TimeFieldProps = {
  value: string; // HH:mm
  onChange: (value: string) => void;
  label: string;
};

export function TimeField({ value, onChange, label }: TimeFieldProps) {
  const theme = useCalendarTheme();
  const scheme = useColorScheme();
  return (
    <DateTimePicker
      testID={label}
      value={parseISO(`2000-01-01T${value}:00`)}
      mode="time"
      display="spinner"
      presentation="inline"
      is24Hour={false}
      accentColor={theme.today}
      themeVariant={scheme === 'dark' ? 'dark' : 'light'}
      onValueChange={(_, date) => onChange(format(date, 'HH:mm'))}
    />
  );
}
