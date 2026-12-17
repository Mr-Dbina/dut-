// Shared status palette. A module store keeps every screen (grid dots, badges, legends) in sync;
// useSyncExternalStore re-renders subscribers the moment a color changes.
import { useSyncExternalStore } from 'react';

import type { DayStatus } from '@/lib/schedule';
import { DEFAULT_STATUS_COLORS, mergeStatusColors, withStatusColor, type StatusColorOverrides } from '@/lib/status-colors';

let overrides: StatusColorOverrides = {};
let colors: Record<DayStatus, string> = DEFAULT_STATUS_COLORS;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function hydrateStatusColors(next: StatusColorOverrides | null | undefined) {
  overrides = next ?? {};
  colors = mergeStatusColors(overrides);
  emit();
}

export function setStatusColor(status: DayStatus, color: string) {
  overrides = withStatusColor(overrides, status, color);
  colors = mergeStatusColors(overrides);
  emit();
}

export function resetStatusColors() {
  overrides = {};
  colors = DEFAULT_STATUS_COLORS;
  emit();
}

export function currentStatusColorOverrides(): StatusColorOverrides {
  return overrides;
}

export function useStatusColors(): Record<DayStatus, string> {
  return useSyncExternalStore(subscribe, () => colors, () => colors);
}
