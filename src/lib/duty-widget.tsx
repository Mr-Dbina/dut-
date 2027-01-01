// iOS and web: no home screen widget. Same export as duty-widget.android.tsx so callers stay platform-free.
// Keep this file .tsx: Metro tries every .ts name before .tsx, so a .ts here would win over .android.tsx on Android.
import type { WidgetState } from './widget-plan';

export function updateDutyWidget(_states: WidgetState[]): void {}
