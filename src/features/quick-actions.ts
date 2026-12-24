import { router } from 'expo-router';

import type { IconName } from '@/components/icon';
import { toast } from '@/components/overlays';
import { openDailyNote } from '@/domain/notes';
import type { QuickAction } from '@/domain/types';

export const QUICK_ACTIONS: Record<QuickAction, { icon: IconName; label: string }> = {
  note: { icon: 'note', label: 'Note' },
  journal: { icon: 'journal', label: 'Journal' },
  task: { icon: 'task', label: 'Task' },
  voice: { icon: 'mic', label: 'Voice' },
  daily: { icon: 'daily', label: 'Daily note' },
  inbox: { icon: 'inbox', label: 'Inbox' },
  habit: { icon: 'habit', label: 'Habit' },
};

/** What each Today quick tile does. */
export function runQuickAction(q: QuickAction) {
  switch (q) {
    case 'note':
      return router.push({ pathname: '/note/[id]', params: { id: 'new' } });
    case 'journal':
      return router.push({ pathname: '/entry/[id]', params: { id: 'new' } });
    case 'task':
      return router.push({ pathname: '/task/[id]', params: { id: 'new' } });
    case 'voice':
      router.push({ pathname: '/note/[id]', params: { id: 'new', folder: 'Inbox' } });
      return toast('Tap the mic on the keyboard to dictate');
    case 'daily':
      return router.push({ pathname: '/note/[id]', params: { id: openDailyNote() } });
    case 'inbox':
      return router.navigate({ pathname: '/notes', params: { filter: 'Inbox' } });
    case 'habit':
      return router.push('/habits');
  }
}
