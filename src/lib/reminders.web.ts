/** The web preview has no background notifications; reminders run in the iPhone app. */
export async function syncReminders(): Promise<'ok' | 'off' | 'denied' | 'unsupported'> {
  return 'unsupported';
}
