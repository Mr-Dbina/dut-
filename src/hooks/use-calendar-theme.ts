import { calendarPalette, type CalendarPalette } from '@/constants/calendar';
import { useColorScheme } from '@/hooks/use-color-scheme';

export function useCalendarTheme(): CalendarPalette {
  return calendarPalette(useColorScheme());
}
