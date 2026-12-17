// Black-and-white Apple Calendar palette for Light and Dark mode.
// Kept free of react-native imports so pure helpers and unit tests can load it.
export type CalendarPalette = {
  canvas: string; // OLED black / white canvas
  card: string; // grouped sections and floating pills
  elevated: string; // pressed states, selected day circle, popovers
  separator: string; // hairlines inside grouped cards
  label: string;
  labelSecondary: string;
  labelTertiary: string;
  today: string; // coral Today circle, primary action accent
  todayTint: string;
  scrim: string;
  event: string; // personal events
  onToday: string;
  pressed: string;
  glass: string; // translucent floating chrome
  glassBorder: string; // 1px light-catching hairline on glass
};

export const CalendarPalettes: { light: CalendarPalette; dark: CalendarPalette } = {
  light: {
    canvas: '#FFFFFF',
    card: '#F2F2F7',
    elevated: '#E5E5EA',
    separator: '#C6C6C8',
    label: '#000000',
    labelSecondary: '#6C6C70',
    labelTertiary: '#AEAEB2',
    today: '#FF3B30',
    todayTint: 'rgba(255, 59, 48, 0.14)',
    scrim: 'rgba(0, 0, 0, 0.35)',
    event: '#007AFF',
    onToday: '#FFFFFF',
    pressed: 'rgba(0, 0, 0, 0.06)',
    glass: 'rgba(242, 242, 247, 0.82)',
    glassBorder: 'rgba(0, 0, 0, 0.08)',
  },
  dark: {
    canvas: '#000000',
    card: '#1C1C1E',
    elevated: '#2C2C2E',
    separator: '#38383A',
    label: '#FFFFFF',
    labelSecondary: '#98989F',
    labelTertiary: '#6C6C70',
    today: '#FF453A',
    todayTint: 'rgba(255, 69, 58, 0.16)',
    scrim: 'rgba(0, 0, 0, 0.65)',
    event: '#0A84FF',
    onToday: '#FFFFFF',
    pressed: 'rgba(255, 255, 255, 0.08)',
    glass: 'rgba(28, 28, 30, 0.78)',
    glassBorder: 'rgba(255, 255, 255, 0.14)',
  },
};

export function calendarPalette(scheme: string | null | undefined): CalendarPalette {
  return scheme === 'dark' ? CalendarPalettes.dark : CalendarPalettes.light;
}

// Dark palette alias for pure helpers that run outside React.
export const Calendar = CalendarPalettes.dark;

// Approved shift status palette.
export const SHIFT_COLORS = {
  PRE: '#D98B96', // dusty rose
  DUTY: '#EA6B7E', // bubblegum pink
  POST: '#B84B60', // deep rose
  AM: '#FFD60A', // yellow
  PM: '#BF5AF2', // purple
  OFF: '#858596', // fixed gray
  AVAILABLE: '#30D158', // green
  ON_LEAVE: '#DA8FFF', // lilac
  LEAVE: '#64D2FF', // high-contrast cyan
} as const;
