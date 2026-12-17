// Status identifier colors: the approved defaults plus user overrides.
// Pure (no react-native imports) so unit tests can load it directly.
import { SHIFT_COLORS } from '../constants/calendar.ts';
import type { DayStatus } from './schedule.ts';

// The exact palette the app shipped with. Reset restores these values.
export const DEFAULT_STATUS_COLORS: Record<DayStatus, string> = { ...SHIFT_COLORS };

export type StatusColorOverrides = Partial<Record<DayStatus, string>>;

// Curated swatches for the picker, all high-contrast on OLED black.
export const STATUS_COLOR_PRESETS = [
  '#D98B96',
  '#EA6B7E',
  '#B84B60',
  '#858596',
  '#64D2FF',
  '#30D158',
  '#FFD60A',
  '#FF9F0A',
  '#BF5AF2',
  '#DA8FFF',
  '#FF453A',
  '#0A84FF',
  '#FFFFFF',
  '#636366',
] as const;

// Rows shown in Settings, in display order.
export const STATUS_COLOR_ROWS: { status: DayStatus; label: string }[] = [
  { status: 'PRE', label: 'Pre-Duty' },
  { status: 'DUTY', label: 'Duty' },
  { status: 'POST', label: 'Post-Duty / From-Duty' },
  { status: 'OFF', label: 'Off / Rest' },
  { status: 'LEAVE', label: 'Leave' },
];

export function isValidHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

// Applies only valid overrides; unknown statuses are ignored.
export function mergeStatusColors(overrides: StatusColorOverrides | null | undefined): Record<DayStatus, string> {
  const merged = { ...DEFAULT_STATUS_COLORS };
  if (!overrides) return merged;
  for (const [status, color] of Object.entries(overrides)) {
    if (status in merged && typeof color === 'string' && isValidHexColor(color)) {
      merged[status as DayStatus] = color;
    }
  }
  return merged;
}

export function withStatusColor(
  overrides: StatusColorOverrides,
  status: DayStatus,
  color: string,
): StatusColorOverrides {
  return { ...overrides, [status]: color };
}
