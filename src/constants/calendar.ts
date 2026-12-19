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
  pillBorder: string; // brighter rim on pills and the view menu
};

export const CalendarPalettes: { light: CalendarPalette; dark: CalendarPalette } = {
  light: {
    canvas: '#FFF1F4', // blush, matches the sign-in screen
    card: '#FFFFFF',
    elevated: '#FFE4EA',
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
    glass: 'rgba(255, 255, 255, 0.82)',
    glassBorder: 'rgba(0, 0, 0, 0.08)',
    pillBorder: 'rgba(0, 0, 0, 0.16)',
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
    pillBorder: 'rgba(255, 255, 255, 0.42)',
  },
};

export function calendarPalette(scheme: string | null | undefined): CalendarPalette {
  return scheme === 'dark' ? CalendarPalettes.dark : CalendarPalettes.light;
}

// Dark palette alias for pure helpers that run outside React.
export const Calendar = CalendarPalettes.dark;

// Approved shift status palette. PRE, DUTY and POST follow the three dots in the app icon.
// Dark mode values: the icon's near-black burgundy would vanish on black.
export const SHIFT_COLORS = {
  PRE: '#FFB0C4', // light pink
  DUTY: '#F0476F', // bright crimson
  POST: '#B84B60', // rose burgundy
  AM: '#FFD60A', // yellow
  PM: '#BF5AF2', // purple
  OFF: '#858596', // fixed gray
  AVAILABLE: '#30D158', // green
  ON_LEAVE: '#DA8FFF', // lilac
  LEAVE: '#64D2FF', // high-contrast cyan
} as const;

// Light mode: the same statuses, dark enough to read on white.
export const SHIFT_COLORS_LIGHT = {
  ...SHIFT_COLORS,
  PRE: '#E56C8C', // icon pink
  DUTY: '#C4274E', // icon crimson
  POST: '#4F0A1B', // icon burgundy
} as const;
