import { toast } from '@/components/overlays';
import { plannedReminders } from '@/domain/reminders';
import { getWorkspace } from '@/storage/store';

const timers = new Map<string, ReturnType<typeof setTimeout>>();
const fired = new Set<string>(); // never alert the same reminder twice in a session
const DAY = 24 * 60 * 60 * 1000;

/** In-app reminders while Jotvelo is open: a toast, plus a browser notification when allowed. */
export async function syncReminders(): Promise<'ok' | 'off' | 'denied'> {
  timers.forEach(clearTimeout);
  timers.clear();
  const w = getWorkspace();
  if (!w.mobilePrefs.browserReminders) return 'off';
  let allowed = typeof Notification !== 'undefined' && Notification.permission === 'granted';
  if (typeof Notification !== 'undefined' && Notification.permission === 'default') allowed = (await Notification.requestPermission()) === 'granted';
  const now = Date.now();
  for (const r of plannedReminders(w)) {
    const ms = r.at.getTime() - now;
    if (ms > DAY || fired.has(r.key)) continue;
    timers.set(
      r.key,
      setTimeout(() => {
        fired.add(r.key);
        toast(`${r.title} · ${r.body}`);
        if (allowed) new Notification(r.title, { body: r.body, tag: r.key });
      }, ms),
    );
  }
  return 'ok';
}
