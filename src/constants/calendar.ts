// OLED dark palette for the calendar, matching Apple Calendar in iOS Dark Mode.
// Kept free of react-native imports so pure helpers and unit tests can load it.
export const Calendar = {
  canvas: '#000000', // OLED black, the whole screen
  card: '#1C1C1E', // grouped sections and floating pills
  elevated: '#2C2C2E', // pressed states, selected day circle, popovers
  separator: '#38383A', // hairlines inside grouped cards
  label: '#FFFFFF',
  labelSecondary: '#98989F',
  labelTertiary: '#6C6C70',
  today: '#FF453A', // coral Today circle, current month title
  todayTint: 'rgba(255, 69, 58, 0.16)',
  scrim: 'rgba(0, 0, 0, 0.65)',
  event: '#0A84FF', // personal events (Apple calendar blue)
} as const;

// Shift dot / pill colors. Every color stays above 4.5:1 against #000000 and
// stays distinct from its neighbours at 5px, not just on a large pill.
export const SHIFT_COLORS = {
  PRE: '#64D2FF', // cyan
  DUTY: '#FF375F', // pink
  POST: '#FF9F0A', // orange, replaces the old low-contrast mahogany
  AM: '#FFD60A', // yellow
  PM: '#BF5AF2', // purple
  OFF: '#98989F', // gray
  AVAILABLE: '#30D158', // green
  ON_LEAVE: '#DA8FFF', // lilac
} as const;
