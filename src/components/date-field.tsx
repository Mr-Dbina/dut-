// iOS/Android date picker. Dates outside min..max cannot be selected.
import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { format, parseISO } from 'date-fns';

export type DateFieldProps = {
  value: string; // yyyy-MM-dd or ''
  onChange: (value: string) => void;
  min: string; // yyyy-MM-dd
  max: string; // yyyy-MM-dd
  label: string;
};

export function DateField({ value, onChange, min, max, label }: DateFieldProps) {
  return (
    <DateTimePicker
      testID={label}
      mode="date"
      presentation="inline"
      display="inline"
      value={parseISO(value || min)}
      minimumDate={parseISO(min)}
      maximumDate={parseISO(max)}
      onValueChange={(_, date) => onChange(format(date, 'yyyy-MM-dd'))}
    />
  );
}
