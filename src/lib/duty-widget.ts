// iOS and web: no home screen widget. Same export as duty-widget.android.tsx so callers stay platform-free.
import type { WidgetEntry } from './widget-plan';

export function updateDutyWidget(_entries: WidgetEntry[]): void {}
