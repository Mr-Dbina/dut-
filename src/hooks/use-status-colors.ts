// Shared status palette. A module store keeps every screen (grid dots, badges, legends) in sync;
// useSyncExternalStore re-renders subscribers the moment a color changes.
import { useMemo, useSyncExternalStore } from 'react';

import { useColorScheme } from '@/hooks/use-color-scheme';
import type { DayStatus } from '@/lib/schedule';
import { mergeStatusColors, withStatusColor, type StatusColorOverrides } from '@/lib/status-colors';

let overrides: StatusColorOverrides = {};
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
  emit();
}

export function setStatusColor(status: DayStatus, color: string) {
  overrides = withStatusColor(overrides, status, color);
  emit();
}

export function resetStatusColors() {
  overrides = {};
  emit();
}

export function currentStatusColorOverrides(): StatusColorOverrides {
  return overrides;
}

export function useStatusColors(): Record<DayStatus, string> {
  const scheme = useColorScheme();
  const current = useSyncExternalStore(subscribe, currentStatusColorOverrides, currentStatusColorOverrides);
  return useMemo(() => mergeStatusColors(current, scheme), [current, scheme]);
}
