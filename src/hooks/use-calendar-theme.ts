import { useColorScheme } from 'react-native';

import { calendarPalette, type CalendarPalette } from '@/constants/calendar';

export function useCalendarTheme(): CalendarPalette {
  return calendarPalette(useColorScheme());
}
