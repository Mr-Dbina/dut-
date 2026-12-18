// Web: no local notifications. Same exports as reminders.ts so callers stay platform-free.
export async function rescheduleReminders(_uid: string, _reminderTime: string, _days?: unknown): Promise<number> {
  return 0;
}

export function useReminderConfirm(_uid: string | undefined, _onConfirmed: () => void) {}

export async function syncEventAlert(_event: unknown): Promise<void> {}

export async function cancelEventAlert(_eventId: string): Promise<void> {}
