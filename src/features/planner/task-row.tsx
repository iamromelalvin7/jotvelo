import { router } from 'expo-router';
import { View } from 'react-native';

import { Check } from '@/components/check';
import { Icon } from '@/components/icon';
import { showActions, toast } from '@/components/overlays';
import { Press } from '@/components/press';
import { T } from '@/components/ui';
import { toggleTask } from '@/domain/actions';
import { addDays, formatDate, todayLocal } from '@/domain/dates';
import { deleteTask, rescheduleTask } from '@/domain/planner';
import type { Task } from '@/domain/types';
import { useTheme } from '@/theme/theme';

export const openTask = (id: string, params: Record<string, string> = {}) => router.push({ pathname: '/task/[id]', params: { id, ...params } });

/** Reschedule menu (replaces the prototype's drag-to-reschedule with a touch-friendly sheet). */
export function taskMenu(t: Task) {
  const today = todayLocal();
  showActions(t.title, [
    { label: 'Today', onPress: () => rescheduleTask(t.id, today) },
    { label: 'Tomorrow', onPress: () => rescheduleTask(t.id, addDays(today, 1)) },
    { label: 'Next week', onPress: () => rescheduleTask(t.id, addDays(today, 7)) },
    { label: 'No date', onPress: () => rescheduleTask(t.id, '') },
    { label: 'Edit…', onPress: () => openTask(t.id) },
    { label: 'Delete', destructive: true, onPress: () => (deleteTask(t.id), toast('Task deleted')) },
  ]);
}

export function TaskRow({ task: t, showDate, project }: { task: Task; showDate?: boolean; project?: string }) {
  const theme = useTheme();
  const subDone = t.subtasks.filter((s) => s.done).length;
  const meta = [
    showDate && t.date ? formatDate(t.date, { weekday: 'short', month: 'short', day: 'numeric' }) : null,
    t.time ? t.time + (t.duration ? ` · ${t.duration} min` : '') : null,
    t.subtasks.length ? `${subDone}/${t.subtasks.length} subtasks` : null,
    t.repeat && t.repeat !== 'Never' ? t.repeat : null,
    project,
  ].filter(Boolean);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16, paddingRight: 12, minHeight: 58 }}>
      <Check done={t.done} label={`${t.done ? 'Reopen' : 'Complete'} ${t.title}`} onToggle={() => toggleTask(t.id)} />
      <Press role="button" aria-label={t.title} pressedScale={0.99} onPress={() => openTask(t.id)} onLongPress={() => taskMenu(t)} delayLongPress={350} style={{ flex: 1, paddingVertical: 10, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <T kind="body" numberOfLines={2} color={t.done ? 'muted' : 'text'} style={[{ flexShrink: 1 }, t.done && { textDecorationLine: 'line-through' }]}>
            {t.title}
          </T>
          {t.priority === 'High' && !t.done && <Icon name="flag" size={14} color={theme.danger} />}
          {t.reminder && t.time && !t.done && <Icon name="bell" size={13} color={theme.textMuted} />}
        </View>
        {meta.length > 0 && (
          <T kind="caption" color="muted" numberOfLines={1}>
            {meta.join(' · ')}
          </T>
        )}
      </Press>
    </View>
  );
}
